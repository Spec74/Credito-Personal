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

                    var scope = await ResolveOficinaEfectivaAsync(httpContext, oficinas, oficinaId, roles, ct)
                        .ConfigureAwait(false);
                    if (scope.Problem is not null)
                    {
                        return scope.Problem;
                    }

                    if (!TryResolveRango(fechaIni, fechaFin, fechaCorte, dias, out var ini, out var fin, out var corte, out var rangoProblem))
                    {
                        return rangoProblem!;
                    }

                    var log = loggerFactory.CreateLogger("ControlCobranzaDiaria");
                    try
                    {
                        var rows = await read
                            .ObtenerPlanPagoRangoAsync(ini, fin, scope.OficinaEfectiva, gestorId, ct)
                            .ConfigureAwait(false);

                        var response = ControlCobranzaDiariaBuilder.Build(
                            rows,
                            ini,
                            fin,
                            corte,
                            scope.Info!.EsCentral,
                            scope.Info.OficinaId,
                            scope.OficinaEfectiva,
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

        app.MapPost(
                "/api/v1/cobranzas/control-diario/alertas/sync",
                async Task<Results<Ok<CobranzaAlertaSyncResult>, ProblemHttpResult>> (
                    HttpContext httpContext,
                    string? fechaCorte,
                    string? fechaIni,
                    int? oficinaId,
                    int? gestorId,
                    int? dias,
                    ICobranzaAlertaService alertas,
                    IOficinaReadService oficinas,
                    ILoggerFactory loggerFactory,
                    IHostEnvironment env,
                    CancellationToken ct) =>
                {
                    if (!TryUsuarioYRoles(httpContext, out var usuarioId, out var roles, out var problem))
                    {
                        return problem!;
                    }

                    if (!CreditoAuthorizationPolicies.HasEncargadoOAdministrador(roles))
                    {
                        return Forbidden();
                    }

                    var scope = await ResolveOficinaEfectivaAsync(httpContext, oficinas, oficinaId, roles, ct)
                        .ConfigureAwait(false);
                    if (scope.Problem is not null)
                    {
                        return scope.Problem;
                    }

                    // fechaFin = corte: conserva fechaIni del SPA; si falta, recalcula por dias.
                    if (!TryResolveRango(fechaIni, fechaCorte, fechaCorte, dias, out var ini, out _, out var corte, out var rangoProblem))
                    {
                        return rangoProblem!;
                    }

                    var log = loggerFactory.CreateLogger("CobranzaAlertaSync");
                    try
                    {
                        var result = await alertas
                            .SincronizarAsync(corte, ini, scope.OficinaEfectiva, gestorId, usuarioId, ct)
                            .ConfigureAwait(false);
                        return TypedResults.Ok(result);
                    }
                    catch (SqlException ex) when (ex.Number is 208 or 207)
                    {
                        log.LogWarning(ex, "Tablas de alerta no desplegadas");
                        return EsquemaIncompleto();
                    }
                    catch (SqlException ex) when (ex.Number is 2601 or 2627)
                    {
                        log.LogWarning(ex, "Conflicto de alerta activa (índice único)");
                        return TypedResults.Problem(
                            statusCode: StatusCodes.Status409Conflict,
                            title: "Alerta duplicada",
                            detail: "Ya existe una alerta activa para el crédito. Amplíe el filtro (sin analista) y reintente sincronizar.");
                    }
                    catch (SqlException ex)
                    {
                        log.LogError(ex, "Error SQL sync alertas");
                        return SqlConflict(ex, env);
                    }
                    catch (DbException ex)
                    {
                        log.LogError(ex, "Error DB sync alertas");
                        return DbUnavailable(ex, env);
                    }
                    catch (InvalidOperationException ex)
                    {
                        return TypedResults.Problem(
                            statusCode: StatusCodes.Status503ServiceUnavailable,
                            title: "Configuración incompleta",
                            detail: ex.Message);
                    }
                })
            .WithName("ControlCobranzaAlertasSync")
            .WithSummary("Sincroniza alertas desde rachas del corte (crea / escala / auto-resuelve).")
            .WithTags("cobranzas")
            .RequireAuthorization(CreditoAuthorizationPolicies.CreditoRolEncargadoOAdministrador);

        app.MapGet(
                "/api/v1/cobranzas/control-diario/alertas",
                async Task<Results<Ok<CobranzaAlertasResponse>, ProblemHttpResult>> (
                    HttpContext httpContext,
                    string? fechaCorte,
                    int? oficinaId,
                    int? gestorId,
                    string? prioridad,
                    string? estado,
                    ICobranzaAlertaService alertas,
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

                    var scope = await ResolveOficinaEfectivaAsync(httpContext, oficinas, oficinaId, roles, ct)
                        .ConfigureAwait(false);
                    if (scope.Problem is not null)
                    {
                        return scope.Problem;
                    }

                    DateOnly? corte = TryParseDate(fechaCorte, out var c) ? c : null;
                    var log = loggerFactory.CreateLogger("CobranzaAlertasList");
                    try
                    {
                        var rows = await alertas
                            .ListarActivasAsync(corte, scope.OficinaEfectiva, gestorId, prioridad, estado, ct)
                            .ConfigureAwait(false);

                        var dtos = rows.Select(MapAlerta).ToList();
                        var resumen = new CobranzaAlertaResumenDto(
                            dtos.Count(x => x.Estado == CobranzaAlertaRules.EstadoAbierta),
                            dtos.Count(x => x.Estado == CobranzaAlertaRules.EstadoEnGestion),
                            dtos.Count(x => x.Prioridad == CobranzaAlertaRules.PrioridadCritico),
                            dtos.Count(x => x.Prioridad == CobranzaAlertaRules.PrioridadAlto),
                            dtos.Count);

                        return TypedResults.Ok(new CobranzaAlertasResponse(
                            true,
                            corte?.ToString("yyyy-MM-dd")
                                ?? DateOnly.FromDateTime(DateTime.Now).ToString("yyyy-MM-dd"),
                            resumen,
                            dtos,
                            null));
                    }
                    catch (SqlException ex) when (ex.Number is 208 or 207)
                    {
                        log.LogWarning(ex, "Tablas de alerta no desplegadas");
                        return EsquemaIncompleto();
                    }
                    catch (SqlException ex)
                    {
                        log.LogError(ex, "Error SQL listar alertas");
                        return SqlConflict(ex, env);
                    }
                    catch (DbException ex)
                    {
                        log.LogError(ex, "Error DB listar alertas");
                        return DbUnavailable(ex, env);
                    }
                })
            .WithName("ControlCobranzaAlertasList")
            .WithTags("cobranzas")
            .RequireAuthorization(CreditoAuthorizationPolicies.CreditoRolEncargadoOAdministrador);

        app.MapGet(
                "/api/v1/cobranzas/control-diario/alertas/{alertaId:int}",
                async Task<Results<Ok<CobranzaAlertaDetalleResponse>, ProblemHttpResult>> (
                    HttpContext httpContext,
                    int alertaId,
                    ICobranzaAlertaService alertas,
                    IOficinaReadService oficinas,
                    ILoggerFactory loggerFactory,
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

                    var scope = await ResolveOficinaEfectivaAsync(httpContext, oficinas, null, roles, ct)
                        .ConfigureAwait(false);
                    if (scope.Problem is not null)
                    {
                        return scope.Problem;
                    }

                    var log = loggerFactory.CreateLogger("CobranzaAlertaDetalle");
                    try
                    {
                        var alerta = await alertas.ObtenerAsync(alertaId, ct).ConfigureAwait(false);
                        if (alerta is null)
                        {
                            return TypedResults.Problem(
                                statusCode: StatusCodes.Status404NotFound,
                                title: "No encontrada",
                                detail: "No existe la alerta indicada.");
                        }

                        if (scope.OficinaEfectiva is >= 1 && alerta.OficinaId != scope.OficinaEfectiva.Value)
                        {
                            return Forbidden();
                        }

                        var gestiones = await alertas.ListarGestionesAsync(alertaId, ct).ConfigureAwait(false);
                        return TypedResults.Ok(new CobranzaAlertaDetalleResponse(
                            true,
                            MapAlerta(alerta),
                            gestiones.Select(MapGestion).ToList()));
                    }
                    catch (SqlException ex) when (ex.Number is 208 or 207)
                    {
                        log.LogWarning(ex, "Tablas de alerta no desplegadas");
                        return EsquemaIncompleto();
                    }
                })
            .WithName("ControlCobranzaAlertaDetalle")
            .WithTags("cobranzas")
            .RequireAuthorization(CreditoAuthorizationPolicies.CreditoRolEncargadoOAdministrador);

        app.MapPost(
                "/api/v1/cobranzas/control-diario/alertas/{alertaId:int}/gestiones",
                async Task<Results<Ok<CobranzaAlertaDetalleResponse>, ProblemHttpResult>> (
                    HttpContext httpContext,
                    int alertaId,
                    CobranzaAlertaGestionRequest body,
                    ICobranzaAlertaService alertas,
                    IOficinaReadService oficinas,
                    ILoggerFactory loggerFactory,
                    IHostEnvironment env,
                    CancellationToken ct) =>
                {
                    if (!TryUsuarioYRoles(httpContext, out var usuarioId, out var roles, out var problem))
                    {
                        return problem!;
                    }

                    if (!CreditoAuthorizationPolicies.HasEncargadoOAdministrador(roles))
                    {
                        return Forbidden();
                    }

                    var scope = await ResolveOficinaEfectivaAsync(httpContext, oficinas, null, roles, ct)
                        .ConfigureAwait(false);
                    if (scope.Problem is not null)
                    {
                        return scope.Problem;
                    }

                    DateOnly? compromiso = null;
                    if (!string.IsNullOrWhiteSpace(body.FechaCompromiso))
                    {
                        if (!TryParseDate(body.FechaCompromiso, out var fc))
                        {
                            return TypedResults.Problem(
                                statusCode: StatusCodes.Status400BadRequest,
                                title: "Fecha inválida",
                                detail: "fechaCompromiso debe ser yyyy-MM-dd.");
                        }

                        compromiso = fc;
                    }

                    var log = loggerFactory.CreateLogger("CobranzaAlertaGestion");
                    try
                    {
                        var existente = await alertas.ObtenerAsync(alertaId, ct).ConfigureAwait(false);
                        if (existente is null)
                        {
                            return TypedResults.Problem(
                                statusCode: StatusCodes.Status404NotFound,
                                title: "No encontrada",
                                detail: "No existe la alerta indicada.");
                        }

                        if (scope.OficinaEfectiva is >= 1 && existente.OficinaId != scope.OficinaEfectiva.Value)
                        {
                            return Forbidden();
                        }

                        var (alerta, error) = await alertas
                            .RegistrarGestionAsync(
                                alertaId,
                                usuarioId,
                                body.Estado,
                                body.Comentario,
                                compromiso,
                                body.EvidenciaUrl,
                                ct)
                            .ConfigureAwait(false);

                        if (error is not null || alerta is null)
                        {
                            return TypedResults.Problem(
                                statusCode: StatusCodes.Status400BadRequest,
                                title: "Gestión rechazada",
                                detail: error ?? "No se pudo registrar la gestión.");
                        }

                        var gestiones = await alertas.ListarGestionesAsync(alertaId, ct).ConfigureAwait(false);
                        return TypedResults.Ok(new CobranzaAlertaDetalleResponse(
                            true,
                            MapAlerta(alerta),
                            gestiones.Select(MapGestion).ToList()));
                    }
                    catch (SqlException ex) when (ex.Number is 208 or 207)
                    {
                        log.LogWarning(ex, "Tablas de alerta no desplegadas");
                        return EsquemaIncompleto();
                    }
                    catch (SqlException ex)
                    {
                        log.LogError(ex, "Error SQL gestión alerta");
                        return SqlConflict(ex, env);
                    }
                    catch (DbException ex)
                    {
                        log.LogError(ex, "Error DB gestión alerta");
                        return DbUnavailable(ex, env);
                    }
                })
            .WithName("ControlCobranzaAlertaGestion")
            .WithSummary("Registra gestión (ABIERTA → EN_GESTION → RESUELTA) con comentario y compromiso.")
            .WithTags("cobranzas")
            .RequireAuthorization(CreditoAuthorizationPolicies.CreditoRolEncargadoOAdministrador);
    }

    private static async Task<(
        SesionOficinaInfo? Info,
        int? OficinaEfectiva,
        ProblemHttpResult? Problem)> ResolveOficinaEfectivaAsync(
        HttpContext httpContext,
        IOficinaReadService oficinas,
        int? oficinaId,
        List<string> roles,
        CancellationToken ct)
    {
        var (info, oficinaProblem) = await SesionOficina
            .ResolverAsync(httpContext, oficinas, oficinaId, ct)
            .ConfigureAwait(false);
        if (oficinaProblem is not null)
        {
            return (null, null, oficinaProblem);
        }

        var esAdmin = CreditoAuthorizationPolicies.HasAdministrador(roles);
        var alcanceRed = esAdmin && info!.EsCentral;
        int? oficinaEfectiva = !alcanceRed
            ? info!.OficinaId
            : oficinaId is >= 1 ? oficinaId : null;
        return (info, oficinaEfectiva, null);
    }

    private static CobranzaAlertaDto MapAlerta(CobranzaAlertaRow a) =>
        new(
            a.CobranzaAlertaId,
            a.CreditoId,
            a.PersonaId,
            a.Cliente,
            a.Documento,
            a.OficinaId,
            a.Oficina,
            a.GestorId,
            a.Gestor,
            a.Tipo,
            a.Prioridad,
            a.Estado,
            DateOnly.FromDateTime(a.FechaCorte).ToString("yyyy-MM-dd"),
            a.RachaIncumplimiento,
            a.RachaSinPago,
            a.AtrasoAcumulado,
            a.ResponsableUsuarioId,
            a.Responsable,
            a.FechaCompromiso is { } fc ? DateOnly.FromDateTime(fc).ToString("yyyy-MM-dd") : null,
            a.Comentario,
            a.FechaAlta.ToString("yyyy-MM-dd'T'HH:mm:ss'Z'", CultureInfo.InvariantCulture),
            a.GestionesCount);

    private static CobranzaAlertaGestionDto MapGestion(CobranzaAlertaGestionRow g) =>
        new(
            g.CobranzaAlertaGestionId,
            g.CobranzaAlertaId,
            g.EstadoAnterior,
            g.EstadoNuevo,
            g.Comentario,
            g.FechaCompromiso is { } fc ? DateOnly.FromDateTime(fc).ToString("yyyy-MM-dd") : null,
            g.EvidenciaUrl,
            g.FechaReg.ToString("yyyy-MM-dd'T'HH:mm:ss'Z'", CultureInfo.InvariantCulture),
            g.UsuarioRegId,
            g.UsuarioReg);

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
        var hoy = DateOnly.FromDateTime(DateTime.Now);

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

    private static ProblemHttpResult EsquemaIncompleto() =>
        TypedResults.Problem(
            statusCode: StatusCodes.Status503ServiceUnavailable,
            title: "Esquema incompleto",
            detail: "Ejecute deploy/sql/2026-12-05-cobranza-alerta-fase2.sql en la base CREDITO.");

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
