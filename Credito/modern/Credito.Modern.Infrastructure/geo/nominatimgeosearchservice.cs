using System.Globalization;
using System.Net.Http.Json;
using System.Text.Json.Serialization;
using Credito.Modern.Application.Geo;
using Microsoft.Extensions.Caching.Memory;

namespace Credito.Modern.Infrastructure.Geo;

/// <summary>
/// Cliente Nominatim (OSM) con rate-limit ~1 rps, caché y sesgo Ayacucho/PE.
/// </summary>
public sealed class NominatimGeoSearchService(
    IHttpClientFactory httpClientFactory,
    IMemoryCache cache) : IGeoSearchService
{
    public const string HttpClientName = "NominatimGeo";

    private static readonly TimeSpan CacheTtl = TimeSpan.FromHours(12);
    private static readonly object Gate = new();
    private static DateTimeOffset _nextAllowedUtc = DateTimeOffset.MinValue;

    // Caja aprox. Ayacucho / Huamanga para priorizar resultados locales.
    private const string ViewBox = "-74.55,-12.85,-73.85,-13.45";

    public async Task<IReadOnlyList<GeoSearchHitDto>> SearchAsync(
        string query,
        CancellationToken cancellationToken = default)
    {
        var q = NormalizeQuery(query);
        if (q.Length < 3)
        {
            return [];
        }

        var cacheKey = "geo:search:" + q.ToLowerInvariant();
        if (cache.TryGetValue(cacheKey, out IReadOnlyList<GeoSearchHitDto>? cached) && cached is not null)
        {
            return cached;
        }

        var variants = BuildSearchVariants(q);
        List<GeoSearchHitDto> hits = [];
        var upstreamOk = false;
        foreach (var variant in variants)
        {
            var batch = await SearchOnceAsync(variant, cancellationToken).ConfigureAwait(false);
            if (batch is null)
            {
                continue;
            }

            upstreamOk = true;
            foreach (var h in batch)
            {
                if (hits.Any(x => AlmostSame(x.Lat, h.Lat) && AlmostSame(x.Lng, h.Lng)))
                {
                    continue;
                }

                hits.Add(h);
                if (hits.Count >= 8)
                {
                    break;
                }
            }

            if (hits.Count >= 3)
            {
                break;
            }
        }

        // No cachear fallos de red/429: un vacío temporal no debe “congelarse” 12h.
        if (upstreamOk)
        {
            cache.Set(cacheKey, (IReadOnlyList<GeoSearchHitDto>)hits, CacheTtl);
        }

        return hits;
    }

    public async Task<GeoReverseDto?> ReverseAsync(
        double lat,
        double lng,
        CancellationToken cancellationToken = default)
    {
        if (!IsValidCoord(lat, lng))
        {
            return null;
        }

        var key =
            "geo:rev:" +
            lat.ToString("F5", CultureInfo.InvariantCulture) +
            ":" +
            lng.ToString("F5", CultureInfo.InvariantCulture);
        if (cache.TryGetValue(key, out GeoReverseDto? cached))
        {
            return cached;
        }

        await ThrottleAsync(cancellationToken).ConfigureAwait(false);
        var client = httpClientFactory.CreateClient(HttpClientName);
        var qs = Query(
            ("lat", lat.ToString(CultureInfo.InvariantCulture)),
            ("lon", lng.ToString(CultureInfo.InvariantCulture)),
            ("format", "json"),
            ("zoom", "18"),
            ("addressdetails", "0"));
        using var res = await client.GetAsync("reverse?" + qs, cancellationToken).ConfigureAwait(false);
        if (!res.IsSuccessStatusCode)
        {
            return null;
        }

        var row = await res.Content.ReadFromJsonAsync<NominatimItem>(cancellationToken).ConfigureAwait(false);
        if (row is null || string.IsNullOrWhiteSpace(row.DisplayName))
        {
            return null;
        }

        var dto = new GeoReverseDto(row.DisplayName.Trim(), lat, lng);
        cache.Set(key, dto, CacheTtl);
        return dto;
    }

    /// <returns>Lista (posiblemente vacía) si Nominatim respondió OK; null si fallo HTTP.</returns>
    private async Task<IReadOnlyList<GeoSearchHitDto>?> SearchOnceAsync(
        string q,
        CancellationToken cancellationToken)
    {
        await ThrottleAsync(cancellationToken).ConfigureAwait(false);
        var client = httpClientFactory.CreateClient(HttpClientName);
        var qs = Query(
            ("q", q),
            ("format", "json"),
            ("addressdetails", "0"),
            ("limit", "6"),
            ("countrycodes", "pe"),
            ("viewbox", ViewBox),
            ("bounded", "0"));
        using var res = await client.GetAsync("search?" + qs, cancellationToken).ConfigureAwait(false);
        if (!res.IsSuccessStatusCode)
        {
            return null;
        }

        var rows = await res.Content.ReadFromJsonAsync<List<NominatimItem>>(cancellationToken)
            .ConfigureAwait(false);
        if (rows is null || rows.Count == 0)
        {
            return [];
        }

        var list = new List<GeoSearchHitDto>();
        foreach (var r in rows)
        {
            if (string.IsNullOrWhiteSpace(r.DisplayName))
            {
                continue;
            }

            if (!double.TryParse(r.Lat, NumberStyles.Float, CultureInfo.InvariantCulture, out var lat))
            {
                continue;
            }

            if (!double.TryParse(r.Lon, NumberStyles.Float, CultureInfo.InvariantCulture, out var lng))
            {
                continue;
            }

            if (!IsValidCoord(lat, lng))
            {
                continue;
            }

            list.Add(new GeoSearchHitDto(r.DisplayName.Trim(), lat, lng, r.Type));
        }

        return list;
    }

    private static IEnumerable<string> BuildSearchVariants(string q)
    {
        yield return q;
        if (!q.Contains("Ayacucho", StringComparison.OrdinalIgnoreCase)
            && !q.Contains("Peru", StringComparison.OrdinalIgnoreCase)
            && !q.Contains("Perú", StringComparison.OrdinalIgnoreCase))
        {
            yield return q + ", Ayacucho, Peru";
            yield return q + ", Huamanga, Ayacucho, Peru";
        }
    }

    private static string NormalizeQuery(string query) =>
        string.Join(' ', (query ?? string.Empty).Split(' ', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries));

    private static bool IsValidCoord(double lat, double lng) =>
        lat is >= -90 and <= 90 && lng is >= -180 and <= 180 && lat != 0 && lng != 0;

    private static bool AlmostSame(double a, double b) => Math.Abs(a - b) < 1e-5;

    private static string Query(params (string Key, string Value)[] pairs) =>
        string.Join('&', pairs.Select(p => $"{Uri.EscapeDataString(p.Key)}={Uri.EscapeDataString(p.Value)}"));

    private static async Task ThrottleAsync(CancellationToken cancellationToken)
    {
        TimeSpan delay;
        lock (Gate)
        {
            var now = DateTimeOffset.UtcNow;
            if (now < _nextAllowedUtc)
            {
                delay = _nextAllowedUtc - now;
            }
            else
            {
                delay = TimeSpan.Zero;
            }

            _nextAllowedUtc = (now > _nextAllowedUtc ? now : _nextAllowedUtc).AddMilliseconds(1100);
        }

        if (delay > TimeSpan.Zero)
        {
            await Task.Delay(delay, cancellationToken).ConfigureAwait(false);
        }
    }

    private sealed class NominatimItem
    {
        [JsonPropertyName("display_name")]
        public string? DisplayName { get; init; }

        [JsonPropertyName("lat")]
        public string? Lat { get; init; }

        [JsonPropertyName("lon")]
        public string? Lon { get; init; }

        [JsonPropertyName("type")]
        public string? Type { get; init; }
    }
}
