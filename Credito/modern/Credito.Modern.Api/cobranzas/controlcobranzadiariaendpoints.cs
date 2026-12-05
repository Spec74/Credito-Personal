using System.Data.Common;
using System.Globalization;
using System.Security.Claims;
using Credito.Modern.Api.Auth;
using Credito.Modern.Application.Cobranzas;
using Credito.Modern.Application.Oficinas;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.Data.SqlClient;

namespace Credito.Modern.Api.Cobranzas;

internal static class ControlCobranzaDiariaEndpoints
{
    public static void MapControlCobranzaDiariaEndpoints(this WebApplication app)
    {
        app.MapGet(
                "/api/v1/cobranzas/control-diario/permisos",
                async Task<Results<Ok<ControlCobranzaPermisosResponse>, ProblemHttpResult>> (
                    HttpContext httpContext,
                    IOficinaReadService oficinas,
                    CancellationToken ct) =>
                {
                    if (!TryUsuarioYRoles(httpContext, out _, out var roles, out var problem))
                    {
                        return problem!;
                    }

                    var puede = CreditoAuthorizationPolicies.HasEncargadoOAdministrador(roles);
                    var (info, oficinaProblem) = await SesionOficina
                        .ResolverAsync(httpContext, oficinas, null, ct)
                        .ConfigureAwait(false);
                    if (oficinaProblem is not null)
                    {
                        return oficinaProblem;
                    }

                    return TypedResults.Ok(new ControlCobranzaPermisosResponse(
                        puede,
                        puede && CreditoAuthorizationPolicies.HasAdministrador(roles) && info!.EsCentral,
                        info!.OficinaId,
                        info.Oficina));
                })
            .WithName("ControlCobranzaDiariaPermisos")
            .WithTags("cobranzas")
            .RequireAuthorization(CreditoAuthorizationPolicies.CreditoUser)
            .Produces<ControlCobranzaPermisosResponse>()
            .ProducesProblem(StatusCodes.Status401Unauthorized);

        app.MapGet(
                "/api/v1/cobranzas/control-diario",
                async Task<Results<Ok<ControlCobranzaDiariaResponse>, ProblemHttpResult>> (
                    HttpContext httpContext,
                    string? fechaIni,
                    string? fechaFin,
                    string? fechaCorte,
                    int? oficinaId,
                    int? gestorId,
                    int? dias,
                    IControlCobranzaDiariaReadService read,
                    IOficinaReadService oficinas,
                    ILoggerFactory loggerFactory,
                    IHostEnvironment env,
                    CancellationToken ct) =>
                {
                    if (!TryUsuarioYRoles(httpContext, out _, out var roles, out var problem))
                    {
                        return problem!;
                    }

                    if (!CreditoAuthorizationPolicies.HasEncargadoOAdministrador(roles))
                    {
                        return Forbidden();
                    }

                    var (info, oficinaProblem) = await SesionOficina
                        .ResolverAsync(httpContext, oficinas, oficinaId, ct)
                        .ConfigureAwait(false);
                    if (oficinaProblem is not null)
                    {
                        return oficinaProblem;
                    }

                    var esAdmin = CreditoAuthorizationPolicies.HasAdministrador(roles);
                    var alcanceRed = esAdmin && info!.EsCentral;
                    // Encargado / admin en sucursal: solo su sede. Admin central: sede opcional o red.
                    int? oficinaEfectiva;
                    if (!alcanceRed)
                    {
                        oficinaEfectiva = info!.OficinaId;
                    }
                    else
                    {
                        oficinaEfectiva = oficinaId is >= 1 ? oficinaId : null;
                    }

                    if (!TryResolveRango(fechaIni, fechaFin, fechaCorte, dias, out var ini, out var fin, out var corte, out var rangoProblem))
                    {
                        return rangoProblem!;
                    }

                    var log = loggerFactory.CreateLogger("ControlCobranzaDiaria");
                    try
                    {
                        var rows = await read
                            .ObtenerPlanPagoRangoAsync(ini, fin, oficinaEfectiva, gestorId, ct)
                            .ConfigureAwait(false);

                        var response = ControlCobranzaDiariaBuilder.Build(
                            rows,
                            ini,
                            fin,
                            corte,
                            info!.EsCentral,
                            info.OficinaId,
                            oficinaEfectiva,
                            gestorId is >= 1 ? gestorId : null,
                            DateTimeOffset.UtcNow);

                        return TypedResults.Ok(response);
                    }
                    catch (SqlException ex)
                    {
                        log.LogError(ex, "Error SQL control cobranza diaria");
                        return SqlConflict(ex, env);
                    }
                    catch (DbException ex)
                    {
                        log.LogError(ex, "Error DB control cobranza diaria");
                        return DbUnavailable(ex, env);
                    }
                    catch (InvalidOperationException ex)
                    {
                        log.LogWarning(ex, "Configuración incompleta");
                        return TypedResults.Problem(
                            statusCode: StatusCodes.Status503ServiceUnavailable,
                            title: "Configuración incompleta",
                            detail: ex.Message);
                    }
                })
            .WithName("ControlCobranzaDiaria")
            .WithSummary(
                "Control cobranza diaria (FormaPago=D): KPIs del corte, resumen por analista y matriz de celdas. ADMIN (red en Central) o ENCARGADO (sede).")
            .WithTags("cobranzas")
            .RequireAuthorization(CreditoAuthorizationPolicies.CreditoRolEncargadoOAdministrador)
            .Produces<ControlCobranzaDiariaResponse>()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status409Conflict)
            .ProducesProblem(StatusCodes.Status503ServiceUnavailable);
    }

    private static bool TryResolveRango(
        string? fechaIni,
        string? fechaFin,
        string? fechaCorte,
        int? dias,
        out DateOnly ini,
        out DateOnly fin,
        out DateOnly corte,
        out ProblemHttpResult? problem)
    {
        problem = null;
        var hoy = DateOnly.FromDateTime(DateTime.Now); // America/Lima vía reloj del host

        corte = TryParseDate(fechaCorte, out var c) ? c : hoy;
        var ventana = dias is 7 or 15 or 26 ? dias.Value : 7;

        if (TryParseDate(fechaIni, out var i) && TryParseDate(fechaFin, out var f))
        {
            ini = i;
            fin = f;
        }
        else if (TryParseDate(fechaFin, out var soloFin))
        {
            fin = soloFin;
            ini = soloFin.AddDays(-(ventana - 1));
        }
        else
        {
            fin = corte;
            ini = corte.AddDays(-(ventana - 1));
        }

        if (fin < ini)
        {
            (ini, fin) = (fin, ini);
        }

        if (fin.DayNumber - ini.DayNumber > 62)
        {
            problem = TypedResults.Problem(
                statusCode: StatusCodes.Status400BadRequest,
                title: "Rango inválido",
                detail: "El periodo máximo es de 63 días calendario.");
            return false;
        }

        if (corte < ini) corte = ini;
        if (corte > fin) corte = fin;
        return true;
    }

    private static bool TryParseDate(string? valor, out DateOnly fecha)
    {
        fecha = default;
        if (string.IsNullOrWhiteSpace(valor))
        {
            return false;
        }

        var formatos = new[] { "yyyy-MM-dd", "dd/MM/yyyy", "d/M/yyyy" };
        if (DateTime.TryParseExact(
                valor.Trim(),
                formatos,
                CultureInfo.InvariantCulture,
                DateTimeStyles.None,
                out var dt))
        {
            fecha = DateOnly.FromDateTime(dt);
            return true;
        }

        return DateOnly.TryParse(valor.Trim(), CultureInfo.InvariantCulture, DateTimeStyles.None, out fecha);
    }

    private static bool TryUsuarioYRoles(
        HttpContext httpContext,
        out int usuarioId,
        out List<string> roles,
        out ProblemHttpResult? problem)
    {
        roles = httpContext.User.FindAll(ClaimTypes.Role).Select(c => c.Value).ToList();
        if (!MenuIdentity.TryGetUsuarioIdFromJwt(httpContext.User, out usuarioId))
        {
            problem = TypedResults.Problem(
                statusCode: StatusCodes.Status401Unauthorized,
                title: "Sesión inválida",
                detail: "La sesión del usuario ha expirado.");
            return false;
        }

        problem = null;
        return true;
    }

    private static ProblemHttpResult Forbidden() =>
        TypedResults.Problem(
            statusCode: StatusCodes.Status403Forbidden,
            title: "Sin permiso",
            detail: "Solo ADMINISTRADOR o ENCARGADO pueden consultar el control de cobranza diaria.");

    private static ProblemHttpResult SqlConflict(SqlException ex, IHostEnvironment env)
    {
        var detail = ex.Number is >= 50001 and <= 50099
            ? ex.Message
            : "La base de datos no pudo procesar el control de cobranza diaria.";
        if (env.IsDevelopment() && ex.Number is < 50001 or > 50099)
        {
            detail += $" Detalle: {ex.Message}";
        }

        return TypedResults.Problem(
            statusCode: StatusCodes.Status409Conflict,
            title: "Conflicto de base de datos",
            detail: detail);
    }

    private static ProblemHttpResult DbUnavailable(DbException ex, IHostEnvironment env)
    {
        var detail = "No se pudo cargar el control de cobranza diaria.";
        if (env.IsDevelopment())
        {
            detail += $" Detalle: {ex.Message}";
        }

        return TypedResults.Problem(
            statusCode: StatusCodes.Status503ServiceUnavailable,
            title: "Error de base de datos",
            detail: detail);
    }
}
