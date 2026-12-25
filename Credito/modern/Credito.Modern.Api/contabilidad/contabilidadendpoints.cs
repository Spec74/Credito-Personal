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
            .RequireAuthorization(CreditoAuthorizationPolicies.CreditoUser)
            .AddEndpointFilter(async (context, next) =>
            {
                // Entradas invalidas (periodo mal formado, parametros fuera de rango) son error del cliente: 400, no 500.
                try
                {
                    return await next(context).ConfigureAwait(false);
                }
                catch (ArgumentException ex)
                {
                    return TypedResults.Problem(detail: ex.Message, statusCode: StatusCodes.Status400BadRequest);
                }
            });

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

            // Alcance: en Central, ADMINISTRADOR/CONTADOR pueden operar toda la red o una sede; en sucursal,
            // solo su propia oficina (ResolverAlcanceLecturaAsync).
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

        // ---- Fase 2: Asientos PCGE, Conciliación, Gastos, Tributario y Export CSV ----

        group.MapPost("/asientos/generar", async Task<Results<Ok<ContabilidadGenerarAsientosResultDto>, ProblemHttpResult>> (
            ContabilidadEjecutarProcesoRequest request,
            HttpContext httpContext,
            IContabilidadService contabilidad,
            IOficinaReadService oficinas,
            CancellationToken ct) =>
        {
            if (!PuedeOperarContabilidad(httpContext))
            {
                return TypedResults.Problem(detail: "Solo ADMINISTRADOR o CONTADOR pueden generar asientos.", statusCode: StatusCodes.Status403Forbidden);
            }

            var (oficinaFiltro, problem) = await ResolverAlcanceLecturaAsync(httpContext, oficinas, request.OficinaId, ct).ConfigureAwait(false);
            if (problem is not null) return problem;

            try
            {
                var res = await contabilidad.GenerarAsientosPeriodoAsync(request.Periodo, oficinaFiltro, ObtenerUsuarioId(httpContext), ct)
                    .ConfigureAwait(false);
                return TypedResults.Ok(res);
            }
            catch (Exception ex) when (ex is ArgumentException or InvalidOperationException)
            {
                return TypedResults.Problem(detail: ex.Message, statusCode: StatusCodes.Status400BadRequest);
            }
        });

        group.MapGet("/asientos", async Task<Results<Ok<IReadOnlyList<ContabilidadAsientoDto>>, ProblemHttpResult>> (
            string periodo,
            int? sedeId,
            HttpContext httpContext,
            IContabilidadService contabilidad,
            IOficinaReadService oficinas,
            CancellationToken ct) =>
        {
            var (oficinaFiltro, problem) = await ResolverAlcanceLecturaAsync(httpContext, oficinas, sedeId, ct).ConfigureAwait(false);
            if (problem is not null) return problem;

            var list = await contabilidad.ListarAsientosAsync(periodo, oficinaFiltro, ct).ConfigureAwait(false);
            return TypedResults.Ok(list);
        });

        group.MapGet("/conciliacion", async Task<Results<Ok<ContabilidadConciliacionDto>, ProblemHttpResult>> (
            string periodo,
            int? sedeId,
            HttpContext httpContext,
            IContabilidadService contabilidad,
            IOficinaReadService oficinas,
            CancellationToken ct) =>
        {
            var (oficinaFiltro, problem) = await ResolverAlcanceLecturaAsync(httpContext, oficinas, sedeId, ct).ConfigureAwait(false);
            if (problem is not null) return problem;

            var dto = await contabilidad.ObtenerConciliacionAsync(periodo, oficinaFiltro, ct).ConfigureAwait(false);
            return TypedResults.Ok(dto);
        });

        group.MapGet("/gastos", async Task<Results<Ok<IReadOnlyList<ContabilidadGastoDto>>, ProblemHttpResult>> (
            string periodo,
            int? sedeId,
            HttpContext httpContext,
            IContabilidadService contabilidad,
            IOficinaReadService oficinas,
            CancellationToken ct) =>
        {
            var (oficinaFiltro, problem) = await ResolverAlcanceLecturaAsync(httpContext, oficinas, sedeId, ct).ConfigureAwait(false);
            if (problem is not null) return problem;

            var list = await contabilidad.ListarGastosAsync(periodo, oficinaFiltro, ct).ConfigureAwait(false);
            return TypedResults.Ok(list);
        });

        group.MapPost("/gastos", async Task<Results<Ok<ContabilidadGastoDto>, ProblemHttpResult>> (
            ContabilidadRegistrarGastoRequest request,
            HttpContext httpContext,
            IContabilidadService contabilidad,
            IOficinaReadService oficinas,
            CancellationToken ct) =>
        {
            if (!PuedeOperarContabilidad(httpContext))
            {
                return TypedResults.Problem(detail: "Solo ADMINISTRADOR o CONTADOR pueden registrar gastos.", statusCode: StatusCodes.Status403Forbidden);
            }

            var (oficinaFiltro, problem) = await ResolverAlcanceLecturaAsync(httpContext, oficinas, request.OficinaId, ct).ConfigureAwait(false);
            if (problem is not null) return problem;

            var reqEf = request with { OficinaId = oficinaFiltro ?? request.OficinaId };
            try
            {
                var created = await contabilidad.RegistrarGastoAsync(reqEf, ObtenerUsuarioId(httpContext), ct).ConfigureAwait(false);
                return TypedResults.Ok(created);
            }
            catch (Exception ex) when (ex is ArgumentException or InvalidOperationException)
            {
                return TypedResults.Problem(detail: ex.Message, statusCode: StatusCodes.Status400BadRequest);
            }
        });

        group.MapGet("/tributario", async Task<Results<Ok<ContabilidadReporteTributarioDto>, ProblemHttpResult>> (
            string periodo,
            int? sedeId,
            HttpContext httpContext,
            IContabilidadService contabilidad,
            IOficinaReadService oficinas,
            CancellationToken ct) =>
        {
            var (oficinaFiltro, problem) = await ResolverAlcanceLecturaAsync(httpContext, oficinas, sedeId, ct).ConfigureAwait(false);
            if (problem is not null) return problem;

            var dto = await contabilidad.ObtenerReporteTributarioAsync(periodo, oficinaFiltro, ct).ConfigureAwait(false);
            return TypedResults.Ok(dto);
        });

        group.MapGet("/estados-financieros", async Task<Results<Ok<ContabilidadEstadosFinancierosDto>, ProblemHttpResult>> (
            string periodo,
            int? sedeId,
            HttpContext httpContext,
            IContabilidadService contabilidad,
            IOficinaReadService oficinas,
            CancellationToken ct) =>
        {
            var (oficinaFiltro, problem) = await ResolverAlcanceLecturaAsync(httpContext, oficinas, sedeId, ct).ConfigureAwait(false);
            if (problem is not null) return problem;

            var dto = await contabilidad.ObtenerEstadosFinancierosAsync(periodo, oficinaFiltro, ct).ConfigureAwait(false);
            return TypedResults.Ok(dto);
        });

        group.MapGet("/export/devengados-csv", async Task<IResult> (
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

            var resumen = await contabilidad.ObtenerResumenMensualAsync(periodo, oficinaFiltro, productoId, ct).ConfigureAwait(false);
            var page = await contabilidad.ListarDetalleCreditosAsync(periodo, oficinaFiltro, productoId, null, null, null, 1, 50000, ct).ConfigureAwait(false);
            var usuario = httpContext.User.Identity?.Name ?? $"Usuario #{ObtenerUsuarioId(httpContext)}";

            var sb = new System.Text.StringBuilder();
            sb.AppendLine($"\"Inversiones CrediConfiable S.A.C. — Detalle Contable de Devengos\"");
            sb.AppendLine($"\"Periodo: {periodo}\",\"Alcance: {resumen.AlcanceLabel}\",\"Cierre: {resumen.EstadoCierre} v{resumen.VersionCierre}\",\"Emitido: {DateTime.UtcNow.AddHours(-5):yyyy-MM-dd HH:mm} America/Lima\",\"Usuario: {usuario}\"");
            sb.AppendLine("CreditoId,Cliente,Agencia,Analista,Producto,CapitalInicial,CapitalSaldo,InteresContractual,DevengoAnterior,DevengoPeriodo,DevengoAcumulado,InteresCobradoPeriodo,InteresPorCobrarCierre,InteresFuturo,Mora,Ajustes,Estado");
            foreach (var x in page.Items)
            {
                var cli = x.Cliente.Replace("\"", "\"\"");
                var age = x.Agencia.Replace("\"", "\"\"");
                sb.AppendLine(
                    $"{x.CreditoId},\"{cli}\",\"{age}\",\"{x.Analista}\",\"{x.Producto}\"," +
                    $"{x.CapitalInicial:0.00},{x.CapitalSaldo:0.00},{x.InteresContractual:0.00}," +
                    $"{x.DevengoAnterior:0.00},{x.DevengoPeriodo:0.00},{x.DevengoAcumulado:0.00}," +
                    $"{x.InteresCobradoPeriodo:0.00},{x.InteresPorCobrarCierre:0.00},{x.InteresFuturo:0.00}," +
                    $"{x.Mora:0.00},{x.Ajustes:0.00},{x.Estado}");
            }

            sb.AppendLine(
                $"\"TOTALES\",\"{page.Items.Count} creditos\",\"\",\"\",\"\"," +
                $"{page.Items.Sum(x => x.CapitalInicial):0.00},{page.Items.Sum(x => x.CapitalSaldo):0.00},{page.Items.Sum(x => x.InteresContractual):0.00}," +
                $"{page.Items.Sum(x => x.DevengoAnterior):0.00},{page.Items.Sum(x => x.DevengoPeriodo):0.00},{page.Items.Sum(x => x.DevengoAcumulado):0.00}," +
                $"{page.Items.Sum(x => x.InteresCobradoPeriodo):0.00},{page.Items.Sum(x => x.InteresPorCobrarCierre):0.00},{page.Items.Sum(x => x.InteresFuturo):0.00}," +
                $"{page.Items.Sum(x => x.Mora):0.00},{page.Items.Sum(x => x.Ajustes):0.00},\"\"");

            var bytes = System.Text.Encoding.UTF8.GetPreamble().Concat(System.Text.Encoding.UTF8.GetBytes(sb.ToString())).ToArray();
            return Results.File(bytes, "text/csv; charset=utf-8", $"contabilidad-devengados-{periodo}.csv");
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
