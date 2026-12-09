using System.Data.Common;
using System.Security.Claims;
using Credito.Modern.Api.Auth;
using Credito.Modern.Application.CreditoPlanes;
using Credito.Modern.Application.Oficinas;
using Microsoft.AspNetCore.Http.HttpResults;

namespace Credito.Modern.Api.Credito;

/// <summary>
/// Lectura de historial/informe de bóveda:
/// sucursal y Central no-admin → JWT estricto;
/// Central + ADMINISTRADOR → puede consultar otra sede activa (paridad informes).
/// No usar en escrituras (fondeo, cierre, transferencias).
/// </summary>
internal static class BovedaConsultaAccess
{
    internal static async Task<(int OficinaId, ProblemHttpResult? Error)> EnsureOficinaLecturaAsync(
        HttpContext httpContext,
        IOficinaReadService oficinas,
        int? oficinaId,
        CancellationToken ct)
    {
        if (oficinaId is null or < 1)
        {
            return (
                0,
                TypedResults.Problem(
                    statusCode: StatusCodes.Status400BadRequest,
                    title: "Solicitud inválida",
                    detail: "oficinaId es obligatorio y debe ser un entero >= 1."));
        }

        if (!PuedeConsultarRed(httpContext.User))
        {
            var jwtErr = CajaCreditoWriteGuards.ValidateJwtOficina(httpContext, oficinaId.Value);
            return jwtErr is null ? (oficinaId.Value, null) : (0, jwtErr);
        }

        return await GestorInformeReportAccess
            .EnsureOficinaConsultaAsync(httpContext, oficinas, oficinaId, ct)
            .ConfigureAwait(false);
    }

    /// <summary>
    /// Resuelve la oficina de la bóveda y aplica <see cref="EnsureOficinaLecturaAsync"/>.
    /// </summary>
    internal static async Task<(int OficinaId, ProblemHttpResult? Error)> EnsureBovedaLecturaAsync(
        HttpContext httpContext,
        IOficinaReadService oficinas,
        IBovedaOficinaReadService bovedaOficina,
        int bovedaId,
        CancellationToken ct)
    {
        if (bovedaId < 1)
        {
            return (
                0,
                TypedResults.Problem(
                    statusCode: StatusCodes.Status400BadRequest,
                    title: "Parámetros inválidos",
                    detail: "bovedaId es obligatorio y debe ser un entero >= 1."));
        }

        int? oficinaBoveda;
        try
        {
            oficinaBoveda = await bovedaOficina
                .GetOficinaIdByBovedaIdAsync(bovedaId, ct)
                .ConfigureAwait(false);
        }
        catch (InvalidOperationException)
        {
            return (
                0,
                TypedResults.Problem(
                    detail: "No se pudo completar la operación por configuración incompleta del servidor.",
                    statusCode: StatusCodes.Status503ServiceUnavailable,
                    title: "Configuración incompleta"));
        }
        catch (DbException ex)
        {
            return (
                0,
                TypedResults.Problem(
                    detail: $"No se pudo validar la bóveda. Detalle: {ex.Message}",
                    statusCode: StatusCodes.Status503ServiceUnavailable,
                    title: "Error de base de datos"));
        }

        if (oficinaBoveda is null)
        {
            return (
                0,
                TypedResults.Problem(
                    statusCode: StatusCodes.Status404NotFound,
                    title: "No encontrado",
                    detail: "No existe una bóveda con el bovedaId indicado."));
        }

        return await EnsureOficinaLecturaAsync(httpContext, oficinas, oficinaBoveda.Value, ct)
            .ConfigureAwait(false);
    }

    internal static bool PuedeConsultarRed(ClaimsPrincipal user)
    {
        var roles = user.FindAll(ClaimTypes.Role).Select(static c => c.Value);
        return CreditoAuthorizationPolicies.HasAdministrador(roles);
        // EsCentral se valida dentro de EnsureOficinaConsultaAsync / ValidateJwtOficina.
        // Admin en sucursal sigue restringido al JWT (EnsureOficinaConsultaAsync exige Central para cruzar).
    }
}
