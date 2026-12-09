using System.Data.Common;
using Credito.Modern.Api.Auth;
using Credito.Modern.Application.Dashboard;
using Credito.Modern.Application.Oficinas;
using Microsoft.AspNetCore.Http.HttpResults;

namespace Credito.Modern.Api.Dashboard;

internal static class DashboardAdminEndpoints
{
    public static void MapDashboardAdminEndpoints(this WebApplication app)
    {
        app.MapGet(
                "/api/v1/dashboard/admin",
                async Task<Results<Ok<DashboardAdminDto>, ProblemHttpResult>> (
                    HttpContext httpContext,
                    int? sedeId,
                    IDashboardAdminReadService dashboard,
                    IOficinaReadService oficinas,
                    ILoggerFactory loggerFactory,
                    IHostEnvironment env,
                    CancellationToken ct) =>
                {
                    var (info, oficinaProblem) = await SesionOficina
                        .ResolverAsync(httpContext, oficinas, sedeId, ct)
                        .ConfigureAwait(false);
                    if (oficinaProblem is not null)
                    {
                        return oficinaProblem;
                    }

                    var esAdmin = CreditoAuthorizationPolicies.HasAdministrador(
                        httpContext.User.FindAll(System.Security.Claims.ClaimTypes.Role).Select(c => c.Value));
                    if (!esAdmin && sedeId is >= 1 && sedeId.Value != info!.OficinaId)
                    {
                        return TypedResults.Problem(
                            statusCode: StatusCodes.Status403Forbidden,
                            title: "Prohibido",
                            detail: "Solo puede consultar el tablero gerencial de su propia oficina.");
                    }

                    var oficinaId = esAdmin
                        ? (SesionOficina.OficinaLectura(info!, sedeId, allowRed: false) ?? info!.OficinaId)
                        : info!.OficinaId;

                    var log = loggerFactory.CreateLogger("DashboardAdmin");
                    try
                    {
                        var dto = await dashboard
                            .ObtenerAsync(oficinaId, ct)
                            .ConfigureAwait(false);
                        return TypedResults.Ok(dto);
                    }
                    catch (Exception ex) when (ex is InvalidOperationException or DbException or TimeoutException)
                    {
                        return ReadError(log, env, ex);
                    }
                })
            .WithName("DashboardAdmin")
            .WithSummary("Tablero gerencial de la oficina del JWT (Admin o Encargado de sede).")
            .WithTags("dashboard")
            .RequireAuthorization(CreditoAuthorizationPolicies.CreditoRolEncargadoOAdministrador)
            .Produces<DashboardAdminDto>(StatusCodes.Status200OK, "application/json")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status503ServiceUnavailable);

        app.MapGet(
                "/api/v1/dashboard/admin/shell",
                async Task<Results<Ok<DashboardAdminShellDto>, ProblemHttpResult>> (
                    HttpContext httpContext,
                    int? sedeId,
                    IDashboardAdminReadService dashboard,
                    IOficinaReadService oficinas,
                    ILoggerFactory loggerFactory,
                    IHostEnvironment env,
                    CancellationToken ct) =>
                {
                    var (info, oficinaProblem) = await SesionOficina
                        .ResolverAsync(httpContext, oficinas, sedeId, ct)
                        .ConfigureAwait(false);
                    if (oficinaProblem is not null)
                    {
                        return oficinaProblem;
                    }

                    var esAdmin = CreditoAuthorizationPolicies.HasAdministrador(
                        httpContext.User.FindAll(System.Security.Claims.ClaimTypes.Role).Select(c => c.Value));
                    if (!esAdmin && sedeId is >= 1 && sedeId.Value != info!.OficinaId)
                    {
                        return TypedResults.Problem(
                            statusCode: StatusCodes.Status403Forbidden,
                            title: "Prohibido",
                            detail: "Solo puede consultar el tablero gerencial de su propia oficina.");
                    }

                    var oficinaId = esAdmin
                        ? (SesionOficina.OficinaLectura(info!, sedeId, allowRed: false) ?? info!.OficinaId)
                        : info!.OficinaId;

                    var log = loggerFactory.CreateLogger("DashboardAdmin");
                    try
                    {
                        var dto = await dashboard
                            .ObtenerShellAsync(oficinaId, ct)
                            .ConfigureAwait(false);
                        return TypedResults.Ok(dto);
                    }
                    catch (Exception ex) when (ex is InvalidOperationException or DbException or TimeoutException)
                    {
                        return ReadError(log, env, ex);
                    }
                })
            .WithName("DashboardAdminShell")
            .WithSummary("KPIs del tablero gerencial (carga rápida; Admin o Encargado de sede).")
            .WithTags("dashboard")
            .RequireAuthorization(CreditoAuthorizationPolicies.CreditoRolEncargadoOAdministrador)
            .Produces<DashboardAdminShellDto>(StatusCodes.Status200OK, "application/json")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status503ServiceUnavailable);

        app.MapGet(
                "/api/v1/dashboard/admin/detalle",
                async Task<Results<Ok<DashboardAdminDetalleDto>, ProblemHttpResult>> (
                    HttpContext httpContext,
                    int? sedeId,
                    IDashboardAdminReadService dashboard,
                    IOficinaReadService oficinas,
                    ILoggerFactory loggerFactory,
                    IHostEnvironment env,
                    CancellationToken ct) =>
                {
                    var (info, oficinaProblem) = await SesionOficina
                        .ResolverAsync(httpContext, oficinas, sedeId, ct)
                        .ConfigureAwait(false);
                    if (oficinaProblem is not null)
                    {
                        return oficinaProblem;
                    }

                    var esAdmin = CreditoAuthorizationPolicies.HasAdministrador(
                        httpContext.User.FindAll(System.Security.Claims.ClaimTypes.Role).Select(c => c.Value));
                    if (!esAdmin && sedeId is >= 1 && sedeId.Value != info!.OficinaId)
                    {
                        return TypedResults.Problem(
                            statusCode: StatusCodes.Status403Forbidden,
                            title: "Prohibido",
                            detail: "Solo puede consultar el tablero gerencial de su propia oficina.");
                    }

                    var oficinaId = esAdmin
                        ? (SesionOficina.OficinaLectura(info!, sedeId, allowRed: false) ?? info!.OficinaId)
                        : info!.OficinaId;

                    var log = loggerFactory.CreateLogger("DashboardAdmin");
                    try
                    {
                        var dto = await dashboard
                            .ObtenerDetalleAsync(oficinaId, ct)
                            .ConfigureAwait(false);
                        return TypedResults.Ok(dto);
                    }
                    catch (Exception ex) when (ex is InvalidOperationException or DbException or TimeoutException)
                    {
                        return ReadError(log, env, ex);
                    }
                })
            .WithName("DashboardAdminDetalle")
            .WithSummary("Cartera, flujo, históricos y analistas del tablero gerencial (Admin o Encargado de sede).")
            .WithTags("dashboard")
            .RequireAuthorization(CreditoAuthorizationPolicies.CreditoRolEncargadoOAdministrador)
            .Produces<DashboardAdminDetalleDto>(StatusCodes.Status200OK, "application/json")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status503ServiceUnavailable);

        app.MapGet(
                "/api/v1/dashboard/admin/red",
                async Task<Results<Ok<DashboardAdminRedDto>, ProblemHttpResult>> (
                    HttpContext httpContext,
                    IDashboardAdminReadService dashboard,
                    IOficinaReadService oficinas,
                    ILoggerFactory loggerFactory,
                    IHostEnvironment env,
                    CancellationToken ct) =>
                {
                    var (info, oficinaProblem) = await SesionOficina
                        .ResolverAsync(httpContext, oficinas, sedeId: null, ct)
                        .ConfigureAwait(false);
                    if (oficinaProblem is not null)
                    {
                        return oficinaProblem;
                    }

                    if (!info!.EsCentral)
                    {
                        return TypedResults.Problem(
                            statusCode: StatusCodes.Status403Forbidden,
                            title: "Prohibido",
                            detail: "El tablero de red solo está disponible desde la oficina Central.");
                    }

                    var sedes = info.Destinos
                        .Where(d => d.OficinaId >= 1)
                        .Select(d => (d.OficinaId, Nombre: d.Denominacion?.Trim() ?? $"Sede {d.OficinaId}"))
                        .ToList();

                    if (sedes.Count == 0)
                    {
                        return TypedResults.Problem(
                            statusCode: StatusCodes.Status400BadRequest,
                            title: "Sin sedes",
                            detail: "No hay oficinas activas para consolidar la red.");
                    }

                    var log = loggerFactory.CreateLogger("DashboardAdminRed");
                    try
                    {
                        var dto = await dashboard
                            .ObtenerRedAsync(sedes, ct)
                            .ConfigureAwait(false);
                        return TypedResults.Ok(dto);
                    }
                    catch (Exception ex) when (ex is InvalidOperationException or DbException or TimeoutException)
                    {
                        return ReadError(log, env, ex);
                    }
                })
            .WithName("DashboardAdminRed")
            .WithSummary("Consolidado de red y ranking de sedes (solo Central).")
            .WithTags("dashboard")
            .RequireAuthorization(CreditoAuthorizationPolicies.CreditoRolAdministrador)
            .Produces<DashboardAdminRedDto>(StatusCodes.Status200OK, "application/json")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status503ServiceUnavailable);

        app.MapGet(
                "/api/v1/dashboard/admin/red/pdf",
                async Task<Results<FileContentHttpResult, ProblemHttpResult>> (
                    HttpContext httpContext,
                    IDashboardAdminReadService dashboard,
                    IOficinaReadService oficinas,
                    ILoggerFactory loggerFactory,
                    IHostEnvironment env,
                    CancellationToken ct) =>
                {
                    var (info, oficinaProblem) = await SesionOficina
                        .ResolverAsync(httpContext, oficinas, sedeId: null, ct)
                        .ConfigureAwait(false);
                    if (oficinaProblem is not null)
                    {
                        return oficinaProblem;
                    }

                    if (!info!.EsCentral)
                    {
                        return TypedResults.Problem(
                            statusCode: StatusCodes.Status403Forbidden,
                            title: "Prohibido",
                            detail: "El comparativo de sedes solo está disponible desde la oficina Central.");
                    }

                    var sedes = info.Destinos
                        .Where(d => d.OficinaId >= 1)
                        .Select(d => (d.OficinaId, Nombre: d.Denominacion?.Trim() ?? $"Sede {d.OficinaId}"))
                        .ToList();
                    if (sedes.Count == 0)
                    {
                        return TypedResults.Problem(
                            statusCode: StatusCodes.Status400BadRequest,
                            title: "Sin sedes",
                            detail: "No hay oficinas activas para consolidar la red.");
                    }

                    var log = loggerFactory.CreateLogger("DashboardAdminRedPdf");
                    try
                    {
                        var dto = await dashboard.ObtenerRedAsync(sedes, ct).ConfigureAwait(false);
                        var bytes = ComparativoSedesPdfDocument.Build(dto);
                        return TypedResults.File(bytes, "application/pdf", fileDownloadName: "comparativo-sedes.pdf");
                    }
                    catch (Exception ex) when (ex is InvalidOperationException or DbException or TimeoutException)
                    {
                        return ReadError(log, env, ex);
                    }
                })
            .WithName("DashboardAdminRedPdf")
            .WithSummary("PDF del comparativo de sedes (solo Central).")
            .WithTags("dashboard")
            .RequireAuthorization(CreditoAuthorizationPolicies.CreditoRolAdministrador)
            .Produces(StatusCodes.Status200OK, contentType: "application/pdf")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status503ServiceUnavailable);

        app.MapGet(
                "/api/v1/dashboard/admin/mapa-clientes",
                async Task<Results<Ok<DashboardMapaClientesDto>, ProblemHttpResult>> (
                    HttpContext httpContext,
                    int? sedeId,
                    IDashboardAdminReadService dashboard,
                    IOficinaReadService oficinas,
                    ILoggerFactory loggerFactory,
                    IHostEnvironment env,
                    CancellationToken ct) =>
                {
                    var (info, oficinaProblem) = await SesionOficina
                        .ResolverAsync(httpContext, oficinas, sedeId, ct)
                        .ConfigureAwait(false);
                    if (oficinaProblem is not null)
                    {
                        return oficinaProblem;
                    }

                    var esAdmin = CreditoAuthorizationPolicies.HasAdministrador(
                        httpContext.User.FindAll(System.Security.Claims.ClaimTypes.Role).Select(c => c.Value));
                    if (!esAdmin && sedeId is >= 1 && sedeId.Value != info!.OficinaId)
                    {
                        return TypedResults.Problem(
                            statusCode: StatusCodes.Status403Forbidden,
                            title: "Prohibido",
                            detail: "Solo puede consultar el mapa de clientes de su propia oficina.");
                    }

                    // Admin en Central sin sedeId = red completa; Encargado o sede elegida = una oficina.
                    var oficinaFiltro = esAdmin
                        ? SesionOficina.OficinaLectura(info!, sedeId, allowRed: true)
                        : info!.OficinaId;
                    var alcanceRed = esAdmin && info!.EsCentral && oficinaFiltro is null;

                    var log = loggerFactory.CreateLogger("DashboardAdminMapaClientes");
                    try
                    {
                        var dto = await dashboard
                            .ObtenerMapaClientesAsync(oficinaFiltro, alcanceRed, ct)
                            .ConfigureAwait(false);
                        return TypedResults.Ok(dto);
                    }
                    catch (Exception ex) when (ex is InvalidOperationException or DbException or TimeoutException)
                    {
                        return ReadError(log, env, ex);
                    }
                })
            .WithName("DashboardAdminMapaClientes")
            .WithSummary("Mapa de clientes DES por distrito (Admin Central=red o sede; Encargado/sucursal=JWT).")
            .WithTags("dashboard")
            .RequireAuthorization(CreditoAuthorizationPolicies.CreditoRolEncargadoOAdministrador)
            .Produces<DashboardMapaClientesDto>(StatusCodes.Status200OK, "application/json")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status503ServiceUnavailable);
    }

    private static ProblemHttpResult ReadError(ILogger log, IHostEnvironment env, Exception ex)
    {
        if (ex is InvalidOperationException)
        {
            log.LogWarning(ex, "Dashboard admin: configuración");
            return TypedResults.Problem(
                detail: "No se pudo completar la operación por configuración incompleta del servidor.",
                statusCode: StatusCodes.Status503ServiceUnavailable,
                title: "Configuración incompleta");
        }

        var isTimeout = ex is TimeoutException
            || (ex is Microsoft.Data.SqlClient.SqlException sql && (sql.Number == -2 || sql.Number == 1222));
        log.LogError(ex, "Dashboard admin");
        var detail = isTimeout
            ? "El tablero tardó demasiado en responder. Reintente; si persiste, revise el plan de Azure SQL / índices."
            : "No se pudieron obtener los indicadores gerenciales.";
        if (env.IsDevelopment())
        {
            detail += $" Detalle: {ex.Message}";
        }

        return TypedResults.Problem(
            detail: detail,
            statusCode: StatusCodes.Status503ServiceUnavailable,
            title: isTimeout ? "Tiempo de espera agotado" : "Error de base de datos");
    }
}
