using Credito.Modern.Api.Auth;
using Credito.Modern.Application.Contabilidad;
using Credito.Modern.Application.Oficinas;
using Microsoft.AspNetCore.Http.HttpResults;

namespace Credito.Modern.Api.Contabilidad;

public static class ContabilidadEndpoints
{
    public static IEndpointRouteBuilder MapContabilidadEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/contabilidad")
            .WithTags("Contabilidad")
            .RequireAuthorization(CreditoAuthorizationPolicies.CreditoUser);

        group.MapGet("/resumen", async Task<Results<Ok<ContabilidadResumenMensualDto>, ProblemHttpResult>> (
            string periodo,
            int? sedeId,
            int? productoId,
            HttpContext httpContext,
            IContabilidadService contabilidad,
            IOficinaReadService oficinas,
            CancellationToken ct) =>
        {
            var (oficinaFiltro, problem) = await ResolverAlcanceLecturaAsync(httpContext, oficinas, sedeId, ct).ConfigureAwait(false);
            if (problem is not null) return problem;

            try
            {
                var dto = await contabilidad.ObtenerResumenMensualAsync(periodo, oficinaFiltro, productoId, ct).ConfigureAwait(false);
                return TypedResults.Ok(dto);
            }
            catch (ArgumentException ex)
            {
                return TypedResults.Problem(detail: ex.Message, statusCode: StatusCodes.Status400BadRequest);
            }
        });

        group.MapGet("/devengados", async Task<Results<Ok<ContabilidadCreditoDetallePageDto>, ProblemHttpResult>> (
            string periodo,
            int? sedeId,
            int? productoId,
            int? analistaId,
            string? estado,
            string? buscar,
            int? page,
            int? pageSize,
            HttpContext httpContext,
            IContabilidadService contabilidad,
            IOficinaReadService oficinas,
            CancellationToken ct) =>
        {
            var (oficinaFiltro, problem) = await ResolverAlcanceLecturaAsync(httpContext, oficinas, sedeId, ct).ConfigureAwait(false);
            if (problem is not null) return problem;

            try
            {
                var dto = await contabilidad.ListarDetalleCreditosAsync(
                    periodo, oficinaFiltro, productoId, analistaId, estado, buscar, page ?? 1, pageSize ?? 25, ct)
                    .ConfigureAwait(false);
                return TypedResults.Ok(dto);
            }
            catch (ArgumentException ex)
            {
                return TypedResults.Problem(detail: ex.Message, statusCode: StatusCodes.Status400BadRequest);
            }
        });

        group.MapGet("/cobrados", async Task<Results<Ok<ContabilidadPagoDesglosePageDto>, ProblemHttpResult>> (
            string periodo,
            int? sedeId,
            int? page,
            int? pageSize,
            HttpContext httpContext,
            IContabilidadService contabilidad,
            IOficinaReadService oficinas,
            CancellationToken ct) =>
        {
            var (oficinaFiltro, problem) = await ResolverAlcanceLecturaAsync(httpContext, oficinas, sedeId, ct).ConfigureAwait(false);
            if (problem is not null) return problem;

            try
            {
                var dto = await contabilidad.ListarCobradosAsync(periodo, oficinaFiltro, page ?? 1, pageSize ?? 25, ct)
                    .ConfigureAwait(false);
                return TypedResults.Ok(dto);
            }
            catch (ArgumentException ex)
            {
                return TypedResults.Problem(detail: ex.Message, statusCode: StatusCodes.Status400BadRequest);
            }
        });

        group.MapPost("/ejecutar-periodo", async Task<Results<Ok<ContabilidadEjecutarProcesoResultDto>, ProblemHttpResult>> (
            ContabilidadEjecutarProcesoRequest request,
            HttpContext httpContext,
            IContabilidadService contabilidad,
            IOficinaReadService oficinas,
            CancellationToken ct) =>
        {
            if (!PuedeOperarContabilidad(httpContext))
            {
                return TypedResults.Problem(detail: "Solo ADMINISTRADOR o CONTADOR pueden ejecutar el proceso contable.", statusCode: StatusCodes.Status403Forbidden);
            }

            var (oficinaFiltro, problem) = await ResolverAlcanceLecturaAsync(httpContext, oficinas, request.OficinaId, ct).ConfigureAwait(false);
            if (problem is not null) return problem;

            var usuarioId = ObtenerUsuarioId(httpContext);
            try
            {
                var res = await contabilidad.EjecutarProcesoPeriodoAsync(request.Periodo, oficinaFiltro, usuarioId, ct)
                    .ConfigureAwait(false);
                return TypedResults.Ok(res);
            }
            catch (Exception ex) when (ex is ArgumentException or InvalidOperationException)
            {
                return TypedResults.Problem(detail: ex.Message, statusCode: StatusCodes.Status400BadRequest);
            }
        });

        group.MapGet("/cierres", async Task<Results<Ok<IReadOnlyList<ContabilidadCierreMensualDto>>, ProblemHttpResult>> (
            int? sedeId,
            HttpContext httpContext,
            IContabilidadService contabilidad,
            IOficinaReadService oficinas,
            CancellationToken ct) =>
        {
            var (oficinaFiltro, problem) = await ResolverAlcanceLecturaAsync(httpContext, oficinas, sedeId, ct).ConfigureAwait(false);
            if (problem is not null) return problem;

            var list = await contabilidad.ListarCierresAsync(oficinaFiltro, ct).ConfigureAwait(false);
            return TypedResults.Ok(list);
        });

        group.MapPost("/cierres/cerrar", async Task<Results<Ok<ContabilidadCierreMensualDto>, ProblemHttpResult>> (
            ContabilidadCerrarPeriodoRequest request,
            HttpContext httpContext,
            IContabilidadService contabilidad,
            IOficinaReadService oficinas,
            CancellationToken ct) =>
        {
            if (!EsAdministrador(httpContext))
            {
                return TypedResults.Problem(detail: "Solo ADMINISTRADOR (Gerencia) puede autorizar el cierre mensual.", statusCode: StatusCodes.Status403Forbidden);
            }

            var (oficinaFiltro, problem) = await ResolverAlcanceLecturaAsync(httpContext, oficinas, request.OficinaId, ct).ConfigureAwait(false);
            if (problem is not null) return problem;

            var usuarioId = ObtenerUsuarioId(httpContext);
            try
            {
                var res = await contabilidad.CerrarPeriodoAsync(request.Periodo, oficinaFiltro, usuarioId, ct).ConfigureAwait(false);
                return TypedResults.Ok(res);
            }
            catch (Exception ex) when (ex is ArgumentException or InvalidOperationException)
            {
                return TypedResults.Problem(detail: ex.Message, statusCode: StatusCodes.Status400BadRequest);
            }
        });

        group.MapPost("/cierres/reabrir", async Task<Results<Ok<ContabilidadCierreMensualDto>, ProblemHttpResult>> (
            ContabilidadReabrirPeriodoRequest request,
            HttpContext httpContext,
            IContabilidadService contabilidad,
            IOficinaReadService oficinas,
            CancellationToken ct) =>
        {
            if (!EsAdministrador(httpContext))
            {
                return TypedResults.Problem(detail: "Solo ADMINISTRADOR (Gerencia) puede reabrir un periodo cerrado.", statusCode: StatusCodes.Status403Forbidden);
            }

            var (oficinaFiltro, problem) = await ResolverAlcanceLecturaAsync(httpContext, oficinas, request.OficinaId, ct).ConfigureAwait(false);
            if (problem is not null) return problem;

            var usuarioId = ObtenerUsuarioId(httpContext);
            try
            {
                var res = await contabilidad.ReabrirPeriodoAsync(request.Periodo, oficinaFiltro, request.Motivo, usuarioId, ct).ConfigureAwait(false);
                return TypedResults.Ok(res);
            }
            catch (Exception ex) when (ex is ArgumentException or InvalidOperationException)
            {
                return TypedResults.Problem(detail: ex.Message, statusCode: StatusCodes.Status400BadRequest);
            }
        });

        group.MapGet("/bitacora", async Task<Results<Ok<IReadOnlyList<ContabilidadBitacoraRowDto>>, ProblemHttpResult>> (
            int? top,
            HttpContext httpContext,
            IContabilidadService contabilidad,
            CancellationToken ct) =>
        {
            if (!PuedeVerContabilidad(httpContext))
            {
                return TypedResults.Problem(detail: "Sin permisos para consultar la bitácora contable.", statusCode: StatusCodes.Status403Forbidden);
            }

            var rows = await contabilidad.ListarBitacoraAsync(top ?? 50, ct).ConfigureAwait(false);
            return TypedResults.Ok(rows);
        });

        return app;
    }

    private static async Task<(int? OficinaFiltro, ProblemHttpResult? Problem)> ResolverAlcanceLecturaAsync(
        HttpContext httpContext,
        IOficinaReadService oficinas,
        int? sedeId,
        CancellationToken ct)
    {
        if (!PuedeVerContabilidad(httpContext))
        {
            return (null, TypedResults.Problem(
                detail: "Requiere rol ADMINISTRADOR, CONTADOR, AUDITOR o ENCARGADO.",
                statusCode: StatusCodes.Status403Forbidden));
        }

        var (info, oficinaProblem) = await SesionOficina.ResolverAsync(httpContext, oficinas, sedeId, ct).ConfigureAwait(false);
        if (oficinaProblem is not null) return (null, oficinaProblem);

        var puedeRed = info!.EsCentral && (EsAdministrador(httpContext) || TieneRol(httpContext, "CONTADOR") || TieneRol(httpContext, "AUDITOR"));
        var filtro = puedeRed
            ? (sedeId is >= 1 ? sedeId : null)
            : info.OficinaId;

        return (filtro, null);
    }

    private static bool EsAdministrador(HttpContext ctx) =>
        TieneRol(ctx, "ADMINISTRADOR") || TieneRol(ctx, "ADMIN");

    private static bool PuedeVerContabilidad(HttpContext ctx) =>
        EsAdministrador(ctx) ||
        TieneRol(ctx, "ENCARGADO") ||
        TieneRol(ctx, "CONTADOR") ||
        TieneRol(ctx, "AUDITOR");

    private static bool PuedeOperarContabilidad(HttpContext ctx) =>
        EsAdministrador(ctx) ||
        TieneRol(ctx, "CONTADOR");

    private static bool TieneRol(HttpContext ctx, string rol) =>
        ctx.User.Claims.Any(c =>
            (c.Type == System.Security.Claims.ClaimTypes.Role || c.Type == "role") &&
            string.Equals(c.Value.Trim(), rol, StringComparison.OrdinalIgnoreCase));

    private static int ObtenerUsuarioId(HttpContext ctx)
    {
        var raw = ctx.User.FindFirst("vendix:usuario_id")?.Value;
        return int.TryParse(raw, out var id) ? id : 0;
    }
}
