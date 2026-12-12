using Credito.Modern.Api.Auth;
using Credito.Modern.Application.Geo;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace Credito.Modern.Api.Geo;

internal static class GeoEndpoints
{
    public const string RateLimitPolicy = "geo-nominatim";
    private const int MaxQueryLength = 200;

    public static void MapGeoEndpoints(this WebApplication app)
    {
        app.MapGet(
                "/api/v1/geo/search",
                async Task<Results<Ok<IReadOnlyList<GeoSearchHitDto>>, ProblemHttpResult>> (
                    [FromQuery] string? q,
                    [FromQuery] string? distrito,
                    IGeoSearchService geo,
                    ILoggerFactory loggerFactory,
                    CancellationToken ct) =>
                {
                    var term = (q ?? string.Empty).Trim();
                    var zona = (distrito ?? string.Empty).Trim();
                    if (zona.Length > 80)
                    {
                        zona = zona[..80];
                    }

                    if (term.Length < 3)
                    {
                        return TypedResults.Ok<IReadOnlyList<GeoSearchHitDto>>([]);
                    }

                    if (term.Length > MaxQueryLength)
                    {
                        term = term[..MaxQueryLength];
                    }

                    var log = loggerFactory.CreateLogger("GeoSearch");
                    try
                    {
                        var hits = await geo.SearchAsync(term, ct, zona.Length > 0 ? zona : null)
                            .ConfigureAwait(false);
                        return TypedResults.Ok(hits);
                    }
                    catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException or InvalidOperationException)
                    {
                        log.LogWarning(ex, "Fallo geocodificación Nominatim (search)");
                        return TypedResults.Problem(
                            statusCode: StatusCodes.Status502BadGateway,
                            title: "Geocodificación no disponible",
                            detail: "No se pudo consultar OpenStreetMap. Reintente en unos segundos.");
                    }
                })
            .WithName("GeoSearch")
            .WithSummary("Busca direcciones vía Nominatim (proxy servidor, PE + sesgo Ayacucho).")
            .WithTags("geo")
            .RequireAuthorization(CreditoAuthorizationPolicies.CreditoUser)
            .RequireRateLimiting(RateLimitPolicy)
            .Produces<IReadOnlyList<GeoSearchHitDto>>(StatusCodes.Status200OK, "application/json")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status429TooManyRequests)
            .ProducesProblem(StatusCodes.Status502BadGateway);

        app.MapGet(
                "/api/v1/geo/reverse",
                async Task<Results<Ok<GeoReverseDto>, ProblemHttpResult>> (
                    [FromQuery] double lat,
                    [FromQuery] double lng,
                    IGeoSearchService geo,
                    ILoggerFactory loggerFactory,
                    CancellationToken ct) =>
                {
                    if (lat is < -90 or > 90 || lng is < -180 or > 180 || (lat == 0 && lng == 0))
                    {
                        return TypedResults.Problem(
                            statusCode: StatusCodes.Status400BadRequest,
                            title: "Coordenadas inválidas",
                            detail: "Indique latitud/longitud válidas (no 0,0).");
                    }

                    var log = loggerFactory.CreateLogger("GeoReverse");
                    try
                    {
                        var hit = await geo.ReverseAsync(lat, lng, ct).ConfigureAwait(false);
                        if (hit is null)
                        {
                            return TypedResults.Problem(
                                statusCode: StatusCodes.Status404NotFound,
                                title: "Sin dirección",
                                detail: "No hay etiqueta OSM para esas coordenadas.");
                        }

                        return TypedResults.Ok(hit);
                    }
                    catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException or InvalidOperationException)
                    {
                        log.LogWarning(ex, "Fallo geocodificación Nominatim (reverse)");
                        return TypedResults.Problem(
                            statusCode: StatusCodes.Status502BadGateway,
                            title: "Geocodificación no disponible",
                            detail: "No se pudo consultar OpenStreetMap. Reintente en unos segundos.");
                    }
                })
            .WithName("GeoReverse")
            .WithSummary("Reverse geocode Nominatim (proxy servidor).")
            .WithTags("geo")
            .RequireAuthorization(CreditoAuthorizationPolicies.CreditoUser)
            .RequireRateLimiting(RateLimitPolicy)
            .Produces<GeoReverseDto>(StatusCodes.Status200OK, "application/json")
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status429TooManyRequests)
            .ProducesProblem(StatusCodes.Status502BadGateway);
    }
}
