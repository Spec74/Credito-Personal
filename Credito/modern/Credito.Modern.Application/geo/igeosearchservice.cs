namespace Credito.Modern.Application.Geo;

/// <summary>
/// Geocodificación OpenStreetMap (Nominatim) vía servidor: User-Agent, rate-limit y caché.
/// </summary>
public interface IGeoSearchService
{
    Task<IReadOnlyList<GeoSearchHitDto>> SearchAsync(
        string query,
        CancellationToken cancellationToken = default,
        string? distrito = null);

    Task<GeoReverseDto?> ReverseAsync(
        double lat,
        double lng,
        CancellationToken cancellationToken = default);
}
