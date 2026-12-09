using System.Data.Common;
using System.Globalization;
using System.Security.Claims;
using Credito.Modern.Api.Auth;
using Credito.Modern.Application.Oficinas;
using Credito.Modern.Application.Proyecciones;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.Data.SqlClient;

namespace Credito.Modern.Api.Proyecciones;

internal static class ProyeccionDiariaEndpoints
{
    public static void MapProyeccionDiariaEndpoints(this WebApplication app)
    {
        app.MapGet(
                "/api/v1/proyecciones/permisos",
                async Task<Results<Ok<ProyeccionPermisosResponse>, ProblemHttpResult>> (
                    HttpContext httpContext,
                    IOficinaReadService oficinas,
                    CancellationToken ct) =>
                {
                    if (!TryUsuarioYRoles(httpContext, out _, out var roles, out var problem))
                    {
                        return problem!;
                    }

                    var puede = CreditoAuthorizationPolicies.HasEncargadoOAdministrador(roles);
                    var esAdmin = CreditoAuthorizationPolicies.HasAdministrador(roles);
                    var (info, ofProblem) = await SesionOficina
                        .ResolverAsync(httpContext, oficinas, null, ct)
                        .ConfigureAwait(false);
                    if (ofProblem is not null) return ofProblem;

                    return TypedResults.Ok(new ProyeccionPermisosResponse(
                        PuedeConsultar: puede,
                        PuedeEditar: puede,
                        AlcanceRed: puede && esAdmin && info!.EsCentral,
                        PuedeReabrir: puede && esAdmin,
                        OficinaId: info!.OficinaId,
                        Oficina: info.Oficina));
                })
            .WithName("ProyeccionesPermisos")
            .WithTags("proyecciones")
            .RequireAuthorization(CreditoAuthorizationPolicies.CreditoUser)
            .Produces<ProyeccionPermisosResponse>()
            .ProducesProblem(StatusCodes.Status401Unauthorized);

        app.MapGet(
                "/api/v1/proyecciones/diaria",
                async Task<Results<Ok<ProyeccionDiariaResponse>, ProblemHttpResult>> (
                    HttpContext httpContext,
                    string? fecha,
                    int? oficinaId,
                    IProyeccionDiariaReadService read,
                    IOficinaReadService oficinas,
                    ILoggerFactory loggerFactory,
                    IHostEnvironment env,
                    CancellationToken ct) =>
                {
                    var (data, err) = await CargarEvaluacionAsync(
                        httpContext, fecha, oficinaId, read, oficinas, loggerFactory, env, ct)
                        .ConfigureAwait(false);
                    return err is not null ? err : TypedResults.Ok(data!);
                })
            .WithName("ProyeccionDiariaGet")
            .WithSummary("Proyección diaria por sede o red con medición real contra créditos aprobados (MontoCredito).")
            .WithTags("proyecciones")
            .RequireAuthorization(CreditoAuthorizationPolicies.CreditoRolEncargadoOAdministrador)
            .Produces<ProyeccionDiariaResponse>()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden);

        app.MapPost(
                "/api/v1/proyecciones/diaria",
                async Task<Results<Ok<ProyeccionGuardarResponse>, ProblemHttpResult>> (
                    HttpContext httpContext,
                    ProyeccionGuardarRequest body,
                    IProyeccionDiariaWriteService write,
                    IOficinaReadService oficinas,
                    ILoggerFactory loggerFactory,
                    IHostEnvironment env,
                    CancellationToken ct) =>
                {
                    if (!TryUsuarioYRoles(httpContext, out var usuarioId, out var roles, out var problem))
                        return problem!;
                    if (!CreditoAuthorizationPolicies.HasEncargadoOAdministrador(roles))
                        return Forbidden();
                    if (!TryParseFecha(body.Fecha, out var fechaVal, out var fechaErr))
                        return fechaErr!;

                    var esAdmin = CreditoAuthorizationPolicies.HasAdministrador(roles);
                    var (oficinaEfectiva, ofErr) = await ResolverOficinaEscrituraAsync(
                        httpContext, oficinas, body.OficinaId, esAdmin, ct).ConfigureAwait(false);
                    if (ofErr is not null) return ofErr;

                    var log = loggerFactory.CreateLogger("ProyeccionDiaria");
                    try
                    {
                        var res = await write.GuardarAsync(
                            fechaVal,
                            oficinaEfectiva,
                            usuarioId,
                            esAdmin,
                            body.ObservacionBrechas,
                            body.Detalles,
                            ct).ConfigureAwait(false);
                        return TypedResults.Ok(res);
                    }
                    catch (ArgumentException ex)
                    {
                        return BadRequest(ex.Message);
                    }
                    catch (InvalidOperationException ex)
                    {
                        return Conflict(ex.Message);
                    }
                    catch (SqlException ex)
                    {
                        log.LogError(ex, "Error SQL al guardar proyección diaria");
                        return DbProblem(ex, env);
                    }
                    catch (DbException ex)
                    {
                        log.LogError(ex, "Error DB al guardar proyección diaria");
                        return DbProblem(ex, env);
                    }
                })
            .WithName("ProyeccionDiariaGuardar")
            .WithTags("proyecciones")
            .RequireAuthorization(CreditoAuthorizationPolicies.CreditoRolEncargadoOAdministrador)
            .Produces<ProyeccionGuardarResponse>()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status409Conflict);

        app.MapPost(
                "/api/v1/proyecciones/diaria/estado",
                async Task<Results<Ok<ProyeccionGuardarResponse>, ProblemHttpResult>> (
                    HttpContext httpContext,
                    ProyeccionEstadoRequest body,
                    string estado,
                    IProyeccionDiariaWriteService write,
                    IOficinaReadService oficinas,
                    ILoggerFactory loggerFactory,
                    IHostEnvironment env,
                    CancellationToken ct) =>
                {
                    if (!TryUsuarioYRoles(httpContext, out var usuarioId, out var roles, out var problem))
                        return problem!;
                    if (!CreditoAuthorizationPolicies.HasEncargadoOAdministrador(roles))
                        return Forbidden();
                    if (!TryParseFecha(body.Fecha, out var fechaVal, out var fechaErr))
                        return fechaErr!;

                    var esAdmin = CreditoAuthorizationPolicies.HasAdministrador(roles);
                    var (oficinaEfectiva, ofErr) = await ResolverOficinaEscrituraAsync(
                        httpContext, oficinas, body.OficinaId, esAdmin, ct).ConfigureAwait(false);
                    if (ofErr is not null) return ofErr;

                    var log = loggerFactory.CreateLogger("ProyeccionDiaria");
                    try
                    {
                        var res = await write.CambiarEstadoAsync(
                            fechaVal, oficinaEfectiva, usuarioId, esAdmin, estado, body.Motivo, ct)
                            .ConfigureAwait(false);
                        return TypedResults.Ok(res);
                    }
                    catch (ArgumentException ex) { return BadRequest(ex.Message); }
                    catch (UnauthorizedAccessException ex) { return Forbidden(ex.Message); }
                    catch (KeyNotFoundException ex) { return Conflict(ex.Message); }
                    catch (SqlException ex) { log.LogError(ex, "Error SQL estado proyección"); return DbProblem(ex, env); }
                    catch (DbException ex) { log.LogError(ex, "Error DB estado proyección"); return DbProblem(ex, env); }
                })
            .WithName("ProyeccionDiariaCambiarEstado")
            .WithTags("proyecciones")
            .RequireAuthorization(CreditoAuthorizationPolicies.CreditoRolEncargadoOAdministrador)
            .Produces<ProyeccionGuardarResponse>()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status409Conflict);

        app.MapPost(
                "/api/v1/proyecciones/diaria/copiar-anterior",
                async Task<Results<Ok<ProyeccionCopiarAnteriorResponse>, ProblemHttpResult>> (
                    HttpContext httpContext,
                    ProyeccionCopiarAnteriorRequest body,
                    IProyeccionDiariaWriteService write,
                    IOficinaReadService oficinas,
                    ILoggerFactory loggerFactory,
                    IHostEnvironment env,
                    CancellationToken ct) =>
                {
                    if (!TryUsuarioYRoles(httpContext, out var usuarioId, out var roles, out var problem))
                        return problem!;
                    if (!CreditoAuthorizationPolicies.HasEncargadoOAdministrador(roles))
                        return Forbidden();
                    if (!TryParseFecha(body.FechaDestino, out var fechaVal, out var fechaErr))
                        return fechaErr!;

                    var esAdmin = CreditoAuthorizationPolicies.HasAdministrador(roles);
                    var (oficinaEfectiva, ofErr) = await ResolverOficinaEscrituraAsync(
                        httpContext, oficinas, body.OficinaId, esAdmin, ct).ConfigureAwait(false);
                    if (ofErr is not null) return ofErr;

                    var log = loggerFactory.CreateLogger("ProyeccionDiaria");
                    try
                    {
                        var res = await write.CopiarDiaAnteriorAsync(
                            fechaVal, oficinaEfectiva, usuarioId, esAdmin, ct).ConfigureAwait(false);
                        return TypedResults.Ok(res);
                    }
                    catch (KeyNotFoundException ex) { return Conflict(ex.Message); }
                    catch (InvalidOperationException ex) { return Conflict(ex.Message); }
                    catch (SqlException ex) { log.LogError(ex, "Error SQL copiar proyección"); return DbProblem(ex, env); }
                    catch (DbException ex) { log.LogError(ex, "Error DB copiar proyección"); return DbProblem(ex, env); }
                })
            .WithName("ProyeccionDiariaCopiarAnterior")
            .WithTags("proyecciones")
            .RequireAuthorization(CreditoAuthorizationPolicies.CreditoRolEncargadoOAdministrador)
            .Produces<ProyeccionCopiarAnteriorResponse>()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status409Conflict);

        app.MapGet(
                "/api/v1/proyecciones/diaria/pdf",
                async Task<Results<FileContentHttpResult, ProblemHttpResult>> (
                    HttpContext httpContext,
                    string? fecha,
                    int? oficinaId,
                    IProyeccionDiariaReadService read,
                    IOficinaReadService oficinas,
                    ILoggerFactory loggerFactory,
                    IHostEnvironment env,
                    CancellationToken ct) =>
                {
                    var (data, err) = await CargarEvaluacionAsync(
                        httpContext, fecha, oficinaId, read, oficinas, loggerFactory, env, ct)
                        .ConfigureAwait(false);
                    if (err is not null) return err;

                    var pdf = ProyeccionDiariaPdfDocument.Build(data!);
                    var fileName = $"proyeccion-diaria-{data!.Fecha}.pdf";
                    return TypedResults.File(pdf, "application/pdf", fileName);
                })
            .WithName("ProyeccionDiariaPdf")
            .WithTags("proyecciones")
            .RequireAuthorization(CreditoAuthorizationPolicies.CreditoRolEncargadoOAdministrador);

        app.MapGet(
                "/api/v1/proyecciones/diaria/excel",
                async Task<Results<FileContentHttpResult, ProblemHttpResult>> (
                    HttpContext httpContext,
                    string? fecha,
                    int? oficinaId,
                    IProyeccionDiariaReadService read,
                    IOficinaReadService oficinas,
                    ILoggerFactory loggerFactory,
                    IHostEnvironment env,
                    CancellationToken ct) =>
                {
                    var (data, err) = await CargarEvaluacionAsync(
                        httpContext, fecha, oficinaId, read, oficinas, loggerFactory, env, ct)
                        .ConfigureAwait(false);
                    if (err is not null) return err;

                    var bytes = ProyeccionDiariaXlsxFormatter.Format(data!);
                    var fileName = $"proyeccion-diaria-{data!.Fecha}.xlsx";
                    return TypedResults.File(
                        bytes,
                        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                        fileName);
                })
            .WithName("ProyeccionDiariaExcel")
            .WithTags("proyecciones")
            .RequireAuthorization(CreditoAuthorizationPolicies.CreditoRolEncargadoOAdministrador);
    }

    private static async Task<(ProyeccionDiariaResponse? Data, ProblemHttpResult? Error)> CargarEvaluacionAsync(
        HttpContext httpContext,
        string? fecha,
        int? oficinaId,
        IProyeccionDiariaReadService read,
        IOficinaReadService oficinas,
        ILoggerFactory loggerFactory,
        IHostEnvironment env,
        CancellationToken ct)
    {
        if (!TryUsuarioYRoles(httpContext, out _, out var roles, out var problem))
            return (null, problem);
        if (!CreditoAuthorizationPolicies.HasEncargadoOAdministrador(roles))
            return (null, Forbidden());

        var fechaVal = HoyPeru();
        if (!string.IsNullOrWhiteSpace(fecha))
        {
            if (!TryParseFecha(fecha, out fechaVal, out var fErr))
                return (null, fErr);
        }

        var esAdmin = CreditoAuthorizationPolicies.HasAdministrador(roles);
        var (info, ofProblem) = await SesionOficina
            .ResolverAsync(httpContext, oficinas, null, ct)
            .ConfigureAwait(false);
        if (ofProblem is not null) return (null, ofProblem);

        var alcanceRed = esAdmin && info!.EsCentral;
        int? oficinaFiltro;
        if (alcanceRed)
        {
            oficinaFiltro = oficinaId is >= 1 ? oficinaId.Value : null;
        }
        else
        {
            if (oficinaId is >= 1 && oficinaId.Value != info!.OficinaId)
            {
                return (null, Forbidden("Solo puede consultar proyecciones de su propia oficina."));
            }
            oficinaFiltro = info!.OficinaId;
        }

        var log = loggerFactory.CreateLogger("ProyeccionDiaria");
        try
        {
            var analistasTask = read.ListarAnalistasActivosAsync(oficinaFiltro, ct);
            var cabTask = read.ObtenerCabecerasAsync(fechaVal, oficinaFiltro, ct);
            var detTask = read.ObtenerDetallesAsync(fechaVal, oficinaFiltro, ct);
            var credTask = read.ObtenerCreditosAprobadosDiaAsync(fechaVal, oficinaFiltro, ct);
            var histTask = read.ListarHistorialAsync(fechaVal, oficinaFiltro, ct);

            await Task.WhenAll(analistasTask, cabTask, detTask, credTask, histTask).ConfigureAwait(false);

            var response = ProyeccionDiariaEvaluador.Build(
                fechaVal,
                alcanceRed,
                esAdmin,
                info!.OficinaId,
                oficinaFiltro,
                analistasTask.Result,
                cabTask.Result,
                detTask.Result,
                credTask.Result,
                histTask.Result,
                DateTimeOffset.UtcNow);

            return (response, null);
        }
        catch (SqlException ex)
        {
            log.LogError(ex, "Error SQL al consultar proyección diaria");
            return (null, DbProblem(ex, env));
        }
        catch (DbException ex)
        {
            log.LogError(ex, "Error DB al consultar proyección diaria");
            return (null, DbProblem(ex, env));
        }
    }

    private static async Task<(int OficinaId, ProblemHttpResult? Error)> ResolverOficinaEscrituraAsync(
        HttpContext httpContext,
        IOficinaReadService oficinas,
        int? oficinaBody,
        bool esAdmin,
        CancellationToken ct)
    {
        var (info, ofProblem) = await SesionOficina
            .ResolverAsync(httpContext, oficinas, null, ct)
            .ConfigureAwait(false);
        if (ofProblem is not null) return (0, ofProblem);

        if (esAdmin && info!.EsCentral)
        {
            var target = oficinaBody is >= 1 ? oficinaBody.Value : info.OficinaId;
            return (target, null);
        }

        if (oficinaBody is >= 1 && oficinaBody.Value != info!.OficinaId)
        {
            return (0, Forbidden("Solo puede registrar o modificar proyecciones de su propia oficina."));
        }

        return (info!.OficinaId, null);
    }

    private static bool TryUsuarioYRoles(
        HttpContext httpContext,
        out int usuarioId,
        out IReadOnlyList<string> roles,
        out ProblemHttpResult? problem)
    {
        usuarioId = 0;
        roles = [];
        problem = null;
        var uidStr = httpContext.User.FindFirstValue(ClaimTypes.NameIdentifier)
                     ?? httpContext.User.FindFirstValue("sub");
        if (!int.TryParse(uidStr, NumberStyles.Integer, CultureInfo.InvariantCulture, out usuarioId) || usuarioId < 1)
        {
            problem = TypedResults.Problem(
                statusCode: StatusCodes.Status401Unauthorized,
                title: "Sesión inválida",
                detail: "Token sin usuario válido.");
            return false;
        }

        roles = httpContext.User.FindAll(ClaimTypes.Role)
            .Select(c => c.Value)
            .Where(v => !string.IsNullOrWhiteSpace(v))
            .ToList();
        return true;
    }

    private static bool TryParseFecha(string? raw, out DateTime fecha, out ProblemHttpResult? problem)
    {
        fecha = default;
        problem = null;
        if (string.IsNullOrWhiteSpace(raw)
            || !DateTime.TryParseExact(
                raw.Trim(),
                "yyyy-MM-dd",
                CultureInfo.InvariantCulture,
                DateTimeStyles.None,
                out fecha))
        {
            problem = BadRequest("Fecha inválida. Use formato YYYY-MM-DD.");
            return false;
        }

        if (fecha.Year < 2000 || fecha.Year > 2100)
        {
            problem = BadRequest("Año fuera de rango permitido.");
            return false;
        }

        return true;
    }

    private static DateTime HoyPeru()
    {
        try
        {
            var tz = TimeZoneInfo.FindSystemTimeZoneById(
                OperatingSystem.IsWindows() ? "SA Pacific Standard Time" : "America/Lima");
            return TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, tz).Date;
        }
        catch
        {
            return DateTime.UtcNow.AddHours(-5).Date;
        }
    }

    private static ProblemHttpResult BadRequest(string detail) =>
        TypedResults.Problem(statusCode: StatusCodes.Status400BadRequest, title: "Solicitud inválida", detail: detail);

    private static ProblemHttpResult Forbidden(string detail = "No tiene permiso para el módulo de Proyecciones.") =>
        TypedResults.Problem(statusCode: StatusCodes.Status403Forbidden, title: "Acceso denegado", detail: detail);

    private static ProblemHttpResult Conflict(string detail) =>
        TypedResults.Problem(statusCode: StatusCodes.Status409Conflict, title: "Conflicto de estado", detail: detail);

    private static ProblemHttpResult DbProblem(Exception ex, IHostEnvironment env) =>
        TypedResults.Problem(
            statusCode: StatusCodes.Status503ServiceUnavailable,
            title: "Error de base de datos",
            detail: env.IsDevelopment() ? ex.Message : "No se pudo completar la operación en base de datos.");
}
