using System.Data.Common;
using System.Globalization;
using System.Security.Claims;
using Credito.Modern.Api.Auth;
using Credito.Modern.Application.CreditoPlanes;
using Credito.Modern.Application.Oficinas;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.Data.SqlClient;

namespace Credito.Modern.Api.Credito;

internal static class CierreGerencialEndpoints
{
    public static void MapCierreGerencialEndpoints(this WebApplication app)
    {
        app.MapGet(
                "/api/v1/cierre-gerencial/permisos",
                Results<Ok<CierreGerencialPermisosResponse>, ProblemHttpResult> (
                    HttpContext httpContext,
                    ICierreGerencialAccessService access) =>
                {
                    if (!TryUsuarioYRoles(httpContext, out var usuarioId, out var roles, out var problem))
                    {
                        return problem!;
                    }

                    return TypedResults.Ok(new CierreGerencialPermisosResponse(
                        access.PuedeConsultar(usuarioId, roles),
                        access.PuedeGestionarMetas(usuarioId, roles)));
                })
            .WithName("CierreGerencialPermisos")
            .WithTags("cierre-gerencial")
            .RequireAuthorization(CreditoAuthorizationPolicies.CreditoUser)
            .Produces<CierreGerencialPermisosResponse>()
            .ProducesProblem(StatusCodes.Status401Unauthorized);

        app.MapGet(
                "/api/v1/cierre-gerencial/avance",
                async Task<Results<Ok<CierreGerencialAvanceResponse>, ProblemHttpResult>> (
                    HttpContext httpContext,
                    DateTime periodo,
                    int? sedeId,
                    ICierreGerencialAccessService access,
                    ICierreGerencialReadService read,
                    IOficinaReadService oficinas,
                    ILoggerFactory loggerFactory,
                    IHostEnvironment env,
                    CancellationToken ct) =>
                {
                    if (!TryUsuarioYRoles(httpContext, out var usuarioId, out var roles, out var problem))
                    {
                        return problem!;
                    }

                    if (!access.PuedeConsultar(usuarioId, roles))
                    {
                        return ForbiddenConsulta();
                    }

                    var (info, oficinaProblem) = await SesionOficina
                        .ResolverAsync(httpContext, oficinas, sedeId, ct)
                        .ConfigureAwait(false);
                    if (oficinaProblem is not null)
                    {
                        return oficinaProblem;
                    }

                    var log = loggerFactory.CreateLogger("CierreGerencialAvance");
                    try
                    {
                        var (filas, aviso) = await ObtenerAvanceRedAsync(read, periodo, info!, ct)
                            .ConfigureAwait(false);
                        var periodoIso = PrimerDia(periodo).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
                        var hayFilas = filas.Count > 0;
                        // Sin filas no se etiqueta como «cierre oficial» (antes AvanceNoOficial=false engañaba).
                        var noOficial = !hayFilas || filas[0].AvanceNoOficial;
                        return TypedResults.Ok(new CierreGerencialAvanceResponse(
                            periodoIso,
                            hayFilas
                                ? filas[0].FechaCalculo.ToString("yyyy-MM-dd HH:mm:ss", CultureInfo.InvariantCulture)
                                : null,
                            noOficial,
                            filas.Count,
                            filas,
                            info!.EsCentral,
                            info.OficinaId,
                            info.Oficina,
                            aviso));
                    }
                    catch (ArgumentOutOfRangeException ex)
                    {
                        return TypedResults.Problem(
                            statusCode: StatusCodes.Status400BadRequest,
                            title: "Solicitud inválida",
                            detail: ex.Message);
                    }
                    catch (SqlException ex) when (EsPeriodoFuturo(ex))
                    {
                        return TypedResults.Problem(
                            statusCode: StatusCodes.Status400BadRequest,
                            title: "Periodo no disponible",
                            detail: MensajeSqlNegocio(ex));
                    }
                    catch (SqlException ex)
                    {
                        log.LogError(ex, "Error SQL al obtener avance gerencial");
                        return SqlConflict(ex, env);
                    }
                    catch (DbException ex)
                    {
                        log.LogError(ex, "Error DB al obtener avance gerencial");
                        return DbUnavailable(ex, env);
                    }
                })
            .WithName("CierreGerencialAvance")
            .WithSummary("Paridad CierreGerencialController.ObtenerAvance → usp_ObtenerAvanceMetasGerenciales.")
            .WithTags("cierre-gerencial")
            .RequireAuthorization(CreditoAuthorizationPolicies.CreditoUser)
            .Produces<CierreGerencialAvanceResponse>()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status409Conflict)
            .ProducesProblem(StatusCodes.Status503ServiceUnavailable);

        app.MapGet(
                "/api/v1/cierre-gerencial/metas",
                async Task<Results<Ok<CierreGerencialMetasResponse>, ProblemHttpResult>> (
                    HttpContext httpContext,
                    DateTime periodo,
                    int? sedeId,
                    ICierreGerencialAccessService access,
                    ICierreGerencialReadService read,
                    IOficinaReadService oficinas,
                    ILoggerFactory loggerFactory,
                    IHostEnvironment env,
                    CancellationToken ct) =>
                {
                    if (!TryUsuarioYRoles(httpContext, out var usuarioId, out var roles, out var problem))
                    {
                        return problem!;
                    }

                    if (!access.PuedeConsultar(usuarioId, roles))
                    {
                        return ForbiddenConsulta();
                    }

                    var (info, oficinaProblem) = await SesionOficina
                        .ResolverAsync(httpContext, oficinas, sedeId, ct)
                        .ConfigureAwait(false);
                    if (oficinaProblem is not null)
                    {
                        return oficinaProblem;
                    }

                    var log = loggerFactory.CreateLogger("CierreGerencialMetas");
                    try
                    {
                        var metas = await FiltrarMetasPorSedeAsync(read, periodo, info!, sedeId, ct)
                            .ConfigureAwait(false);
                        var puedeEditar =
                            access.PuedeGestionarMetas(usuarioId, roles) &&
                            metas.Count > 0 &&
                            metas[0].PuedeEditar;

                        return TypedResults.Ok(new CierreGerencialMetasResponse(
                            PrimerDia(periodo).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
                            metas.Count > 0 && metas[0].PeriodoCerrado,
                            puedeEditar,
                            metas.Count > 0
                                ? metas[0].FechaLimiteEdicion.ToString("yyyy-MM-dd HH:mm:ss", CultureInfo.InvariantCulture)
                                : null,
                            metas,
                            info!.EsCentral,
                            info.OficinaId,
                            info.Oficina));
                    }
                    catch (SqlException ex)
                    {
                        log.LogError(ex, "Error SQL al listar metas gerenciales");
                        return SqlConflict(ex, env);
                    }
                    catch (DbException ex)
                    {
                        log.LogError(ex, "Error DB al listar metas gerenciales");
                        return DbUnavailable(ex, env);
                    }
                })
            .WithName("CierreGerencialMetas")
            .WithSummary("Paridad CierreGerencialController.ListarMetas → usp_ListarMetasGerencialesDefinitivas.")
            .WithTags("cierre-gerencial")
            .RequireAuthorization(CreditoAuthorizationPolicies.CreditoUser)
            .Produces<CierreGerencialMetasResponse>()
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status409Conflict)
            .ProducesProblem(StatusCodes.Status503ServiceUnavailable);

        app.MapGet(
                "/api/v1/cierre-gerencial/excel",
                async Task<Results<FileContentHttpResult, ProblemHttpResult>> (
                    HttpContext httpContext,
                    DateTime periodo,
                    int? sedeId,
                    ICierreGerencialAccessService access,
                    ICierreGerencialReadService read,
                    IOficinaReadService oficinas,
                    ILoggerFactory loggerFactory,
                    IHostEnvironment env,
                    CancellationToken ct) =>
                {
                    if (!TryUsuarioYRoles(httpContext, out var usuarioId, out var roles, out var problem))
                    {
                        return problem!;
                    }

                    if (!access.PuedeConsultar(usuarioId, roles))
                    {
                        return ForbiddenConsulta();
                    }

                    var (info, oficinaProblem) = await SesionOficina
                        .ResolverAsync(httpContext, oficinas, sedeId, ct)
                        .ConfigureAwait(false);
                    if (oficinaProblem is not null)
                    {
                        return oficinaProblem;
                    }

                    var log = loggerFactory.CreateLogger("CierreGerencialExcel");
                    try
                    {
                        var periodoNormalizado = PrimerDia(periodo);
                        var (filas, aviso) = await ObtenerAvanceRedAsync(read, periodoNormalizado, info!, ct)
                            .ConfigureAwait(false);
                        if (filas.Count == 0)
                        {
                            return TypedResults.Problem(
                                statusCode: StatusCodes.Status409Conflict,
                                title: "Sin datos para exportar",
                                detail: aviso
                                    ?? "No hay avance gerencial para el periodo o sede seleccionados. Elija un mes con cierre oficial o con carteras configuradas.");
                        }

                        var bytes = CierreGerencialXlsxFormatter.ToXlsx(filas);
                        var estado = filas[0].AvanceNoOficial ? "AVANCE_NO_OFICIAL" : "CIERRE_OFICIAL";
                        var nombre =
                            $"VENDIX_{estado}_{periodoNormalizado:yyyy_MM}_{filas[0].FechaCalculo:yyyyMMdd_HHmm}.xlsx";

                        return TypedResults.File(
                            bytes,
                            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                            nombre);
                    }
                    catch (InvalidOperationException ex)
                    {
                        return TypedResults.Problem(
                            statusCode: StatusCodes.Status409Conflict,
                            title: "Sin datos",
                            detail: ex.Message);
                    }
                    catch (SqlException ex)
                    {
                        log.LogError(ex, "Error SQL al exportar Excel gerencial");
                        return SqlConflict(ex, env);
                    }
                    catch (DbException ex)
                    {
                        log.LogError(ex, "Error DB al exportar Excel gerencial");
                        return DbUnavailable(ex, env);
                    }
                })
            .WithName("CierreGerencialExcel")
            .WithSummary("Paridad CierreGerencialController.ExportarExcel (ClosedXML).")
            .WithTags("cierre-gerencial")
            .RequireAuthorization(CreditoAuthorizationPolicies.CreditoUser)
            .Produces(StatusCodes.Status200OK, contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status409Conflict)
            .ProducesProblem(StatusCodes.Status503ServiceUnavailable);

        app.MapPost(
                "/api/v1/cierre-gerencial/metas",
                async Task<Results<Ok<object>, ProblemHttpResult>> (
                    HttpContext httpContext,
                    GuardarMetasGerencialesRequest body,
                    ICierreGerencialAccessService access,
                    ICierreGerencialReadService read,
                    ICierreGerencialWriteService write,
                    IOficinaReadService oficinas,
                    ILoggerFactory loggerFactory,
                    IHostEnvironment env,
                    CancellationToken ct) =>
                {
                    if (!TryUsuarioYRoles(httpContext, out var usuarioId, out var roles, out var problem))
                    {
                        return problem!;
                    }

                    if (!access.PuedeGestionarMetas(usuarioId, roles))
                    {
                        return TypedResults.Problem(
                            statusCode: StatusCodes.Status403Forbidden,
                            title: "Sin permiso",
                            detail: "Su usuario no está autorizado para registrar o modificar las metas.");
                    }

                    var (info, oficinaProblem) = await SesionOficina
                        .ResolverAsync(httpContext, oficinas, sedeId: null, ct)
                        .ConfigureAwait(false);
                    if (oficinaProblem is not null)
                    {
                        return oficinaProblem;
                    }

                    if (!info!.EsCentral)
                    {
                        var idsSede = await read.ListarUsuarioIdsDeOficinaAsync(info.OficinaId, ct)
                            .ConfigureAwait(false);
                        if (body.Metas is not null &&
                            body.Metas.Any(m => !idsSede.Contains(m.UsuarioId)))
                        {
                            return TypedResults.Problem(
                                statusCode: StatusCodes.Status403Forbidden,
                                title: "Sin permiso",
                                detail: "Solo puede editar metas de analistas asignados a su sede.");
                        }
                    }

                    var log = loggerFactory.CreateLogger("CierreGerencialGuardarMetas");
                    try
                    {
                        await write.GuardarMetasAsync(body.Periodo, body.Metas, usuarioId, ct)
                            .ConfigureAwait(false);

                        return TypedResults.Ok<object>(new
                        {
                            success = true,
                            message = "Las metas fueron guardadas correctamente.",
                            periodo = PrimerDia(body.Periodo).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
                            total = body.Metas?.Count ?? 0,
                        });
                    }
                    catch (ArgumentException ex)
                    {
                        return TypedResults.Problem(
                            statusCode: StatusCodes.Status400BadRequest,
                            title: "Solicitud inválida",
                            detail: ex.Message);
                    }
                    catch (SqlException ex)
                    {
                        log.LogError(ex, "Error SQL al guardar metas gerenciales");
                        return SqlConflict(ex, env);
                    }
                    catch (DbException ex)
                    {
                        log.LogError(ex, "Error DB al guardar metas gerenciales");
                        return DbUnavailable(ex, env);
                    }
                })
            .WithName("CierreGerencialGuardarMetas")
            .WithSummary("Paridad CierreGerencialController.GuardarMetas → usp_GuardarMetaGerencialDefinitiva.")
            .WithTags("cierre-gerencial")
            .RequireAuthorization(CreditoAuthorizationPolicies.CreditoUser)
            .Produces(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status409Conflict)
            .ProducesProblem(StatusCodes.Status503ServiceUnavailable);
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

    private static ProblemHttpResult ForbiddenConsulta() =>
        TypedResults.Problem(
            statusCode: StatusCodes.Status403Forbidden,
            title: "Sin permiso",
            detail: "Su usuario no está autorizado para consultar el módulo gerencial.");

    private static ProblemHttpResult SqlConflict(SqlException ex, IHostEnvironment env)
    {
        // THROW de negocio CREDITO (53xxx) y rango clásico 50100–50699.
        var esNegocio = EsErrorNegocioSql(ex);
        var detail = esNegocio
            ? MensajeSqlNegocio(ex)
            : "La base de datos no pudo procesar la operación gerencial.";
        if (env.IsDevelopment() && !esNegocio)
        {
            detail += $" Detalle: {ex.Message}";
        }

        return TypedResults.Problem(
            statusCode: StatusCodes.Status409Conflict,
            title: "Conflicto de base de datos",
            detail: detail);
    }

    private static bool EsErrorNegocioSql(SqlException ex) =>
        ex.Number is (>= 50100 and <= 50699) or (>= 53000 and <= 53999);

    private static bool EsSinCierreOficial(SqlException ex) =>
        ex.Number == 53031
        || (ex.Message?.Contains("cierre oficial", StringComparison.OrdinalIgnoreCase) ?? false);

    private static bool EsPeriodoFuturo(SqlException ex) =>
        ex.Number == 53030
        || (ex.Message?.Contains("periodo futuro", StringComparison.OrdinalIgnoreCase) ?? false);

    private static string MensajeSqlNegocio(SqlException ex)
    {
        var msg = (ex.Message ?? string.Empty).Trim();
        return string.IsNullOrEmpty(msg)
            ? "La base de datos rechazó la operación gerencial."
            : msg;
    }

    private static ProblemHttpResult DbUnavailable(DbException ex, IHostEnvironment env)
    {
        var detail = "No se pudo completar la operación gerencial.";
        if (env.IsDevelopment())
        {
            detail += $" Detalle: {ex.Message}";
        }

        return TypedResults.Problem(
            statusCode: StatusCodes.Status503ServiceUnavailable,
            title: "Error de base de datos",
            detail: detail);
    }

    private static DateTime PrimerDia(DateTime periodo) =>
        new(periodo.Year, periodo.Month, 1);

    private static async Task<(IReadOnlyList<AvanceMetaGerencialDto> Filas, string? Aviso)> ObtenerAvanceRedAsync(
        ICierreGerencialReadService read,
        DateTime periodo,
        SesionOficinaInfo info,
        CancellationToken ct)
    {
        var destinos = info.Destinos;
        if (destinos.Count == 0)
        {
            return ([], "No hay sedes activas para consultar el avance gerencial.");
        }

        var all = new List<AvanceMetaGerencialDto>();
        var sedesSinCierre = 0;
        foreach (var dest in destinos)
        {
            try
            {
                var filas = await read.ObtenerAvanceAsync(periodo, dest.OficinaId, ct).ConfigureAwait(false);
                foreach (var fila in filas)
                {
                    fila.OficinaId = dest.OficinaId;
                    fila.Oficina = dest.Denominacion;
                }

                all.AddRange(filas);
            }
            catch (SqlException ex) when (EsSinCierreOficial(ex))
            {
                // Periodo pasado sin CER: no tumba la red entera; se informa en aviso.
                sedesSinCierre += 1;
            }
        }

        string? aviso = null;
        if (all.Count == 0 && sedesSinCierre > 0)
        {
            aviso =
                "No existe un cierre oficial (estado CER) para el periodo solicitado. " +
                "Elija el mes en curso para ver el avance vivo, o un mes ya cerrado.";
        }
        else if (sedesSinCierre > 0)
        {
            aviso =
                $"{sedesSinCierre} sede(s) no tienen cierre oficial en este periodo; se muestran solo las que sí.";
        }

        return (all, aviso);
    }

    private static async Task<IReadOnlyList<MetaGerencialDefinitivaDto>> FiltrarMetasPorSedeAsync(
        ICierreGerencialReadService read,
        DateTime periodo,
        SesionOficinaInfo info,
        int? sedeId,
        CancellationToken ct)
    {
        var metas = await read.ListarMetasAsync(periodo, ct).ConfigureAwait(false);
        if (info.EsCentral && sedeId is not >= 1)
        {
            return metas;
        }

        var oficinaFiltro = info.EsCentral ? sedeId!.Value : info.OficinaId;
        var ids = await read.ListarUsuarioIdsDeOficinaAsync(oficinaFiltro, ct).ConfigureAwait(false);
        var dest = info.Destinos.FirstOrDefault();
        var filtradas = metas.Where(m => ids.Contains(m.UsuarioId)).ToList();
        foreach (var meta in filtradas)
        {
            meta.OficinaId = oficinaFiltro;
            meta.Oficina = dest?.Denominacion ?? info.Oficina;
        }

        return filtradas;
    }
}
