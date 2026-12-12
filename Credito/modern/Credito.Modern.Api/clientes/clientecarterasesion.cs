using System.Security.Claims;
using Credito.Modern.Api.Auth;
using Credito.Modern.Application.Clientes;
using Credito.Modern.Application.Oficinas;
using Microsoft.AspNetCore.Http.HttpResults;

namespace Credito.Modern.Api.Clientes;

internal static class ClienteCarteraSesion
{
    public static async Task<(ClienteCarteraFiltro? Filtro, ProblemHttpResult? Error)> ResolverListadoAsync(
        HttpContext http,
        IOficinaReadService oficinas,
        CancellationToken ct)
    {
        var (info, usuarioId, error) = await ResolverSesionAsync(http, oficinas, ct).ConfigureAwait(false);
        if (error is not null || info is null)
        {
            return (null, error);
        }

        var roles = Roles(http);
        var filtro = ClienteCarteraAlcance.ParaListado(
            usuarioId,
            info.OficinaId,
            info.EsCentral,
            info.Oficina,
            CreditoAuthorizationPolicies.HasAdministrador(roles),
            CreditoAuthorizationPolicies.HasEncargado(roles),
            CreditoAuthorizationPolicies.HasAnalista(roles)
                || CreditoAuthorizationPolicies.HasGestor(roles));
        return (filtro, null);
    }

    public static async Task<(ClienteCarteraFiltro? Filtro, ProblemHttpResult? Error)> ResolverBusquedaAsync(
        HttpContext http,
        IOficinaReadService oficinas,
        CancellationToken ct)
    {
        var (info, usuarioId, error) = await ResolverSesionAsync(http, oficinas, ct).ConfigureAwait(false);
        if (error is not null || info is null)
        {
            return (null, error);
        }

        var roles = Roles(http);
        var filtro = ClienteCarteraAlcance.ParaBusquedaOperativa(
            usuarioId,
            info.OficinaId,
            info.EsCentral,
            info.Oficina,
            CreditoAuthorizationPolicies.HasAdministrador(roles));
        return (filtro, null);
    }

    private static async Task<(SesionOficinaInfo? Info, int UsuarioId, ProblemHttpResult? Error)> ResolverSesionAsync(
        HttpContext http,
        IOficinaReadService oficinas,
        CancellationToken ct)
    {
        if (!MenuIdentity.TryGetUsuarioIdFromJwt(http.User, out var usuarioId))
        {
            return (null, 0, TypedResults.Problem(
                statusCode: StatusCodes.Status403Forbidden,
                title: "Prohibido",
                detail: "El token debe incluir vendix:usuario_id."));
        }

        var (info, ofProblem) = await SesionOficina
            .ResolverAsync(http, oficinas, null, ct)
            .ConfigureAwait(false);
        if (ofProblem is not null)
        {
            return (null, usuarioId, ofProblem);
        }

        return (info, usuarioId, null);
    }

    private static IReadOnlyList<string> Roles(HttpContext http) =>
        http.User.FindAll(ClaimTypes.Role)
            .Select(c => c.Value)
            .Where(v => !string.IsNullOrWhiteSpace(v))
            .ToList();
}
