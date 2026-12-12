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
        CancellationToken cancellationToken = default,
        string? distrito = null)
    {
        var q = ExpandAddress(NormalizeQuery(query));
        if (q.Length < 3)
        {
            return [];
        }

        var zona = NormalizeQuery(distrito ?? string.Empty);
        var cacheKey = "geo:search:v2:" + q.ToLowerInvariant() + "|" + zona.ToLowerInvariant();
        if (cache.TryGetValue(cacheKey, out IReadOnlyList<GeoSearchHitDto>? cached) && cached is not null)
        {
            return cached;
        }

        IReadOnlyList<GeoSearchHitDto>? hits = null;
        var upstreamOk = false;

        // Búsqueda estructurada: calle + distrito en una sola llamada a Nominatim.
        if (zona.Length >= 3 && !q.Equals(zona, StringComparison.OrdinalIgnoreCase))
        {
            hits = await SearchStructuredAsync(q, zona, cancellationToken).ConfigureAwait(false);
            if (hits is not null)
            {
                upstreamOk = true;
            }
        }

        if (hits is null || hits.Count == 0)
        {
            var lugar = zona.Split(["·", " - "], StringSplitOptions.TrimEntries | StringSplitOptions.RemoveEmptyEntries)
                .FirstOrDefault() ?? zona;
            var libre = lugar.Length >= 3 && !q.Contains(lugar, StringComparison.OrdinalIgnoreCase)
                ? q + ", " + lugar + ", Ayacucho, Peru"
                : q;
            var batch = await SearchOnceAsync(libre, cancellationToken).ConfigureAwait(false);
            if (batch is not null)
            {
                upstreamOk = true;
                hits = batch;
            }
        }

        if (!HasLocalHit(hits))
        {
            var calle = SinNumero(q);
            var local = calle.Contains("Ayacucho", StringComparison.OrdinalIgnoreCase)
                ? calle
                : calle + ", Ayacucho, Peru";
            var batch = await SearchOnceAsync(local, cancellationToken).ConfigureAwait(false);
            if (batch is not null)
            {
                upstreamOk = true;
                if (HasLocalHit(batch) || hits is null || hits.Count == 0)
                {
                    hits = batch;
                }
            }
        }

        hits ??= [];

        // No cachear fallos de red/429: un vacío temporal no debe “congelarse” 12h.
        if (upstreamOk)
        {
            cache.Set(cacheKey, hits, CacheTtl);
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
    private Task<IReadOnlyList<GeoSearchHitDto>?> SearchOnceAsync(
        string q,
        CancellationToken cancellationToken) =>
        SearchNominatimAsync(
            Query(
                ("q", q),
                ("format", "json"),
                ("addressdetails", "1"),
                ("limit", "8"),
                ("countrycodes", "pe"),
                ("viewbox", ViewBox),
                ("bounded", "0")),
            cancellationToken);

    private Task<IReadOnlyList<GeoSearchHitDto>?> SearchStructuredAsync(
        string direccion,
        string distrito,
        CancellationToken cancellationToken)
    {
        var partes = distrito.Split(["·", " - "], StringSplitOptions.TrimEntries | StringSplitOptions.RemoveEmptyEntries);
        var lugar = partes.Length > 0 ? partes[0] : distrito;
        var provincia = partes.Length > 1 ? partes[1] : string.Empty;
        var pairs = new List<(string Key, string Value)>
        {
            ("street", direccion),
            ("city", lugar),
            ("state", "Ayacucho"),
            ("country", "Peru"),
            ("format", "json"),
            ("addressdetails", "1"),
            ("limit", "8"),
            ("countrycodes", "pe"),
            ("viewbox", ViewBox),
            ("bounded", "0"),
        };
        if (provincia.Length > 0)
        {
            pairs.Add(("county", provincia));
        }

        return SearchNominatimAsync(Query(pairs.ToArray()), cancellationToken);
    }

    private async Task<IReadOnlyList<GeoSearchHitDto>?> SearchNominatimAsync(
        string qs,
        CancellationToken cancellationToken)
    {
        await ThrottleAsync(cancellationToken).ConfigureAwait(false);
        var client = httpClientFactory.CreateClient(HttpClientName);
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

            var addr = r.Address;
            list.Add(new GeoSearchHitDto(
                r.DisplayName.Trim(),
                lat,
                lng,
                r.Type,
                r.Class,
                r.Importance,
                FirstNonEmpty(addr?.Road, addr?.Pedestrian, addr?.Residential),
                addr?.HouseNumber,
                FirstNonEmpty(addr?.CityDistrict, addr?.Suburb, addr?.Town, addr?.City, addr?.Village, addr?.Municipality),
                FirstNonEmpty(addr?.County, addr?.StateDistrict),
                addr?.State));
        }

        return list;
    }

    private static string? FirstNonEmpty(params string?[] values)
    {
        foreach (var value in values)
        {
            if (!string.IsNullOrWhiteSpace(value))
            {
                return value.Trim();
            }
        }

        return null;
    }

    private static string NormalizeQuery(string query) =>
        string.Join(' ', (query ?? string.Empty).Split(' ', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries));

    private static string ExpandAddress(string query)
    {
        var tokens = query.Split(' ', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
        for (var i = 0; i < tokens.Length; i++)
        {
            tokens[i] = tokens[i].TrimEnd('.').ToLowerInvariant() switch
            {
                "jr" or "jiron" or "jirón" => "Jiron",
                "av" or "avda" or "avenida" => "Avenida",
                "cll" or "calle" => "Calle",
                "psje" or "pasaje" => "Pasaje",
                _ => tokens[i],
            };
        }

        return string.Join(' ', tokens);
    }

    private static string SinNumero(string query) =>
        string.Join(' ', query.Split(' ', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Where(token => !token.All(char.IsDigit)));

    private static bool HasLocalHit(IReadOnlyList<GeoSearchHitDto>? hits) =>
        hits is not null && hits.Any(h => h.Lat is <= -12.2 and >= -13.7 && h.Lng is >= -74.9 and <= -73.5);

    private static bool IsValidCoord(double lat, double lng) =>
        lat is >= -90 and <= 90 && lng is >= -180 and <= 180 && lat != 0 && lng != 0;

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

        [JsonPropertyName("class")]
        public string? Class { get; init; }

        [JsonPropertyName("importance")]
        public double? Importance { get; init; }

        [JsonPropertyName("address")]
        public NominatimAddress? Address { get; init; }
    }

    private sealed class NominatimAddress
    {
        [JsonPropertyName("house_number")]
        public string? HouseNumber { get; init; }

        [JsonPropertyName("road")]
        public string? Road { get; init; }

        [JsonPropertyName("pedestrian")]
        public string? Pedestrian { get; init; }

        [JsonPropertyName("residential")]
        public string? Residential { get; init; }

        [JsonPropertyName("suburb")]
        public string? Suburb { get; init; }

        [JsonPropertyName("city_district")]
        public string? CityDistrict { get; init; }

        [JsonPropertyName("town")]
        public string? Town { get; init; }

        [JsonPropertyName("city")]
        public string? City { get; init; }

        [JsonPropertyName("village")]
        public string? Village { get; init; }

        [JsonPropertyName("municipality")]
        public string? Municipality { get; init; }

        [JsonPropertyName("county")]
        public string? County { get; init; }

        [JsonPropertyName("state_district")]
        public string? StateDistrict { get; init; }

        [JsonPropertyName("state")]
        public string? State { get; init; }
    }
}
