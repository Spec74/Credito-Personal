using System.Data.Common;
using System.Globalization;
using System.Security.Claims;
using Credito.Modern.Api.Auth;
using Credito.Modern.Application.CreditoPlanes;
using Credito.Modern.Application.PortalClientes;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.Data.SqlClient;

namespace Credito.Modern.Api.PortalClientes;

internal static class PortalClienteEndpoints
{
    public static void MapPortalClienteEndpoints(this WebApplication app)
    {
        // ==================== PORTAL CLIENTES (PWA) ====================

        app.MapPost(
                "/api/v1/portal-cliente/auth/login",
                async Task<Results<Ok<PortalClienteLoginResponse>, ProblemHttpResult>> (
                    PortalClienteLoginRequest body,
                    IPortalClienteAuthService auth,
                    PortalClienteTokenIssuer issuer,
                    ILoggerFactory loggerFactory,
                    IHostEnvironment env,
                    CancellationToken ct) =>
                {
                    var log = loggerFactory.CreateLogger("PortalClienteAuth");
                    try
                    {
                        var res = await auth.AutenticarAsync(body.Dni, body.Clave, ct).ConfigureAwait(false);
                        if (!res.Exito || res.Cliente is null)
                        {
                            return TypedResults.Problem(
                                statusCode: res.StatusCode,
                                title: res.StatusCode == 429 ? "Acceso bloqueado" : "No se pudo iniciar sesión",
                                detail: res.Error ?? "Credenciales inválidas.");
                        }

                        var (token, exp) = issuer.Issue(res.Cliente);
                        return TypedResults.Ok(new PortalClienteLoginResponse(token, exp, res.Cliente));
                    }
                    catch (Exception ex) when (ex is SqlException or DbException)
                    {
                        log.LogError(ex, "Error DB en login de portal cliente");
                        return DbProblem(ex, env);
                    }
                })
            .WithName("PortalClienteLogin")
            .WithTags("portal-cliente")
            .AllowAnonymous()
            .RequireRateLimiting("auth-login")
            .Produces<PortalClienteLoginResponse>()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status429TooManyRequests);

        app.MapPost(
                "/api/v1/portal-cliente/auth/activar",
                async Task<Results<Ok<PortalClienteLoginResponse>, ProblemHttpResult>> (
                    PortalClienteActivarRequest body,
                    IPortalClienteAuthService auth,
                    PortalClienteTokenIssuer issuer,
                    ILoggerFactory loggerFactory,
                    IHostEnvironment env,
                    CancellationToken ct) =>
                {
                    var log = loggerFactory.CreateLogger("PortalClienteAuth");
                    try
                    {
                        var res = await auth.ActivarAsync(body.Dni, body.Codigo, body.Pin, ct).ConfigureAwait(false);
                        if (!res.Exito || res.Cliente is null)
                        {
                            return TypedResults.Problem(
                                statusCode: res.StatusCode,
                                title: res.StatusCode == 429 ? "Código bloqueado" : "No se pudo activar el acceso",
                                detail: res.Error ?? "Datos inválidos.");
                        }

                        var (token, exp) = issuer.Issue(res.Cliente);
                        return TypedResults.Ok(new PortalClienteLoginResponse(token, exp, res.Cliente));
                    }
                    catch (Exception ex) when (ex is SqlException or DbException)
                    {
                        log.LogError(ex, "Error DB al activar acceso de portal cliente");
                        return DbProblem(ex, env);
                    }
                })
            .WithName("PortalClienteActivar")
            .WithSummary("Primer ingreso: DNI + código de activación (un solo uso, 72 h) + PIN nuevo. Devuelve sesión.")
            .WithTags("portal-cliente")
            .AllowAnonymous()
            .RequireRateLimiting("auth-login")
            .Produces<PortalClienteLoginResponse>()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status429TooManyRequests);

        app.MapGet(
                "/api/v1/portal-cliente/auth/me",
                async Task<Results<Ok<PortalClientePerfilDto>, ProblemHttpResult>> (
                    HttpContext httpContext,
                    IPortalClienteAuthService auth,
                    CancellationToken ct) =>
                {
                    if (!TryPersonaId(httpContext, out var personaId, out var err)) return err!;
                    var perfil = await auth.ObtenerPerfilAsync(personaId, ct).ConfigureAwait(false);
                    return perfil is null
                        ? Unauthorized("Sesión no disponible.")
                        : TypedResults.Ok(perfil);
                })
            .WithName("PortalClienteMe")
            .WithTags("portal-cliente")
            .RequireAuthorization(PortalClienteTokenIssuer.Policy)
            .Produces<PortalClientePerfilDto>()
            .ProducesProblem(StatusCodes.Status401Unauthorized);

        app.MapPost(
                "/api/v1/portal-cliente/auth/cambiar-clave",
                async Task<Results<Ok<PortalClienteCambiarClaveResponse>, ProblemHttpResult>> (
                    HttpContext httpContext,
                    PortalClienteCambiarClaveRequest body,
                    IPortalClienteAuthService auth,
                    ILoggerFactory loggerFactory,
                    IHostEnvironment env,
                    CancellationToken ct) =>
                {
                    if (!TryPersonaId(httpContext, out var personaId, out var err)) return err!;
                    var log = loggerFactory.CreateLogger("PortalClienteAuth");
                    try
                    {
                        await auth.CambiarClaveAsync(personaId, body.ClaveActual, body.NuevaClave, ct)
                            .ConfigureAwait(false);
                        return TypedResults.Ok(new PortalClienteCambiarClaveResponse(
                            "Tu PIN se actualizó correctamente.",
                            DebeCambiarClave: false));
                    }
                    catch (ArgumentException ex) { return BadRequest(ex.Message); }
                    catch (UnauthorizedAccessException ex) { return Unauthorized(ex.Message); }
                    catch (Exception ex) when (ex is SqlException or DbException)
                    {
                        log.LogError(ex, "Error DB al cambiar clave en portal cliente");
                        return DbProblem(ex, env);
                    }
                })
            .WithName("PortalClienteCambiarClave")
            .WithTags("portal-cliente")
            .RequireAuthorization(PortalClienteTokenIssuer.Policy)
            .Produces<PortalClienteCambiarClaveResponse>()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status401Unauthorized);

        app.MapGet(
                "/api/v1/portal-cliente/mis-creditos",
                async Task<Results<Ok<PortalMisCreditosResponse>, ProblemHttpResult>> (
                    HttpContext httpContext,
                    IPortalClienteAuthService auth,
                    IPortalClienteReadService read,
                    ILoggerFactory loggerFactory,
                    IHostEnvironment env,
                    CancellationToken ct) =>
                {
                    if (!TryPersonaId(httpContext, out var personaId, out var err)) return err!;
                    var bloqueadoClave = await VerificarCambioClaveObligatorioAsync(auth, personaId, ct)
                        .ConfigureAwait(false);
                    if (bloqueadoClave is not null) return bloqueadoClave;

                    var log = loggerFactory.CreateLogger("PortalClienteRead");
                    try
                    {
                        var data = await read.ListarMisCreditosAsync(personaId, ct).ConfigureAwait(false);
                        return data is null
                            ? Unauthorized("Acceso no disponible.")
                            : TypedResults.Ok(data);
                    }
                    catch (Exception ex) when (ex is SqlException or DbException)
                    {
                        log.LogError(ex, "Error DB al listar créditos del portal cliente");
                        return DbProblem(ex, env);
                    }
                })
            .WithName("PortalClienteMisCreditos")
            .WithTags("portal-cliente")
            .RequireAuthorization(PortalClienteTokenIssuer.Policy)
            .Produces<PortalMisCreditosResponse>()
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden);

        app.MapGet(
                "/api/v1/portal-cliente/mis-creditos/{creditoId:int}",
                async Task<Results<Ok<PortalCreditoDetalleDto>, ProblemHttpResult>> (
                    HttpContext httpContext,
                    int creditoId,
                    IPortalClienteAuthService auth,
                    IPortalClienteReadService read,
                    ILoggerFactory loggerFactory,
                    IHostEnvironment env,
                    CancellationToken ct) =>
                {
                    if (!TryPersonaId(httpContext, out var personaId, out var err)) return err!;
                    if (creditoId < 1) return BadRequest("Crédito inválido.");

                    var bloqueadoClave = await VerificarCambioClaveObligatorioAsync(auth, personaId, ct)
                        .ConfigureAwait(false);
                    if (bloqueadoClave is not null) return bloqueadoClave;

                    var log = loggerFactory.CreateLogger("PortalClienteRead");
                    try
                    {
                        var det = await read.ObtenerDetalleCreditoAsync(personaId, creditoId, ct)
                            .ConfigureAwait(false);
                        return det is null
                            ? NotFound("Crédito no encontrado para tu cuenta.")
                            : TypedResults.Ok(det);
                    }
                    catch (Exception ex) when (ex is SqlException or DbException)
                    {
                        log.LogError(ex, "Error DB al consultar detalle de crédito en portal cliente");
                        return DbProblem(ex, env);
                    }
                })
            .WithName("PortalClienteDetalleCredito")
            .WithTags("portal-cliente")
            .RequireAuthorization(PortalClienteTokenIssuer.Policy)
            .Produces<PortalCreditoDetalleDto>()
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound);

        app.MapGet(
                "/api/v1/portal-cliente/mis-creditos/{creditoId:int}/plan-pagos-pdf",
                async Task<Results<FileContentHttpResult, ProblemHttpResult>> (
                    HttpContext httpContext,
                    int creditoId,
                    IPortalClienteAuthService auth,
                    IPortalClienteReadService read,
                    ILoggerFactory loggerFactory,
                    IHostEnvironment env,
                    CancellationToken ct) =>
                {
                    if (!TryPersonaId(httpContext, out var personaId, out var err)) return err!;
                    if (creditoId < 1) return BadRequest("Crédito inválido.");

                    var bloqueadoClave = await VerificarCambioClaveObligatorioAsync(auth, personaId, ct)
                        .ConfigureAwait(false);
                    if (bloqueadoClave is not null) return bloqueadoClave;

                    var log = loggerFactory.CreateLogger("PortalClientePdf");
                    try
                    {
                        var detalle = await read.ObtenerDetalleCreditoAsync(personaId, creditoId, ct)
                            .ConfigureAwait(false);
                        if (detalle is null) return NotFound("Crédito no encontrado para tu cuenta.");
                        if (detalle.Cuotas.Count == 0) return NotFound("Este crédito aún no tiene un cronograma generado.");

                        var perfil = await auth.ObtenerPerfilAsync(personaId, ct).ConfigureAwait(false);
                        var bytes = PortalClienteCronogramaPdfDocument.Build(
                            detalle,
                            perfil?.NombreCompleto ?? "Cliente",
                            perfil?.Dni ?? "");
                        return TypedResults.File(bytes, "application/pdf", $"cronograma-credito-{creditoId}.pdf");
                    }
                    catch (Exception ex) when (ex is SqlException or DbException)
                    {
                        log.LogError(ex, "Error DB al generar PDF cronograma portal cliente");
                        return DbProblem(ex, env);
                    }
                })
            .WithName("PortalClientePlanPagosPdf")
            .WithTags("portal-cliente")
            .RequireAuthorization(PortalClienteTokenIssuer.Policy);

        app.MapGet(
                "/api/v1/portal-cliente/mis-creditos/{creditoId:int}/estado-credito-pdf",
                async Task<Results<FileContentHttpResult, ProblemHttpResult>> (
                    HttpContext httpContext,
                    int creditoId,
                    IPortalClienteAuthService auth,
                    IPortalClienteReadService read,
                    ILoggerFactory loggerFactory,
                    IHostEnvironment env,
                    CancellationToken ct) =>
                {
                    if (!TryPersonaId(httpContext, out var personaId, out var err)) return err!;
                    if (creditoId < 1) return BadRequest("Crédito inválido.");

                    var bloqueadoClave = await VerificarCambioClaveObligatorioAsync(auth, personaId, ct)
                        .ConfigureAwait(false);
                    if (bloqueadoClave is not null) return bloqueadoClave;

                    var log = loggerFactory.CreateLogger("PortalClientePdf");
                    try
                    {
                        var detalle = await read.ObtenerDetalleCreditoAsync(personaId, creditoId, ct)
                            .ConfigureAwait(false);
                        if (detalle is null) return NotFound("Crédito no encontrado para tu cuenta.");

                        var perfil = await auth.ObtenerPerfilAsync(personaId, ct).ConfigureAwait(false);
                        var bytes = PortalClienteEstadoCuentaPdfDocument.Build(
                            detalle,
                            perfil?.NombreCompleto ?? "Cliente",
                            perfil?.Dni ?? "");
                        return TypedResults.File(bytes, "application/pdf", $"estado-cuenta-{creditoId}.pdf");
                    }
                    catch (Exception ex) when (ex is SqlException or DbException)
                    {
                        log.LogError(ex, "Error DB al generar PDF estado cuenta portal cliente");
                        return DbProblem(ex, env);
                    }
                })
            .WithName("PortalClienteEstadoCreditoPdf")
            .WithTags("portal-cliente")
            .RequireAuthorization(PortalClienteTokenIssuer.Policy);

        // ==================== GESTIÓN INTERNA (BACK-OFFICE) ====================

        app.MapGet(
                "/api/v1/clientes/{personaId:int}/portal-acceso",
                async Task<Results<Ok<PortalAccesoEstadoDto>, ProblemHttpResult>> (
                    int personaId,
                    IPortalClienteAuthService auth,
                    CancellationToken ct) =>
                {
                    if (personaId < 1) return BadRequest("PersonaId inválido.");
                    var estado = await auth.ObtenerEstadoAccesoAdminAsync(personaId, ct).ConfigureAwait(false);
                    return estado is null
                        ? NotFound("Cliente no encontrado.")
                        : TypedResults.Ok(estado);
                })
            .WithName("ClientePortalAccesoGet")
            .WithTags("clientes", "portal-cliente")
            .RequireAuthorization(CreditoAuthorizationPolicies.CreditoRolOperador)
            .Produces<PortalAccesoEstadoDto>()
            .ProducesProblem(StatusCodes.Status404NotFound);

        app.MapPost(
                "/api/v1/clientes/{personaId:int}/portal-acceso/provisionar",
                async Task<Results<Ok<PortalAccesoProvisionResponse>, ProblemHttpResult>> (
                    HttpContext httpContext,
                    int personaId,
                    IPortalClienteAuthService auth,
                    ILoggerFactory loggerFactory,
                    IHostEnvironment env,
                    CancellationToken ct) =>
                {
                    if (!TryStaffUsuarioId(httpContext, out var usuarioId, out var uErr)) return uErr!;
                    if (personaId < 1) return BadRequest("PersonaId inválido.");

                    var log = loggerFactory.CreateLogger("PortalClienteAdmin");
                    try
                    {
                        var res = await auth.HabilitarOResetearAccesoAsync(personaId, usuarioId, ct)
                            .ConfigureAwait(false);
                        return TypedResults.Ok(res);
                    }
                    catch (KeyNotFoundException ex) { return NotFound(ex.Message); }
                    catch (ArgumentException ex) { return BadRequest(ex.Message); }
                    catch (Exception ex) when (ex is SqlException or DbException)
                    {
                        log.LogError(ex, "Error DB al provisionar portal cliente");
                        return DbProblem(ex, env);
                    }
                })
            .WithName("ClientePortalAccesoProvisionar")
            .WithTags("clientes", "portal-cliente")
            .RequireAuthorization(CreditoAuthorizationPolicies.CreditoRolOperador)
            .Produces<PortalAccesoProvisionResponse>()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status404NotFound);

        app.MapPatch(
                "/api/v1/clientes/{personaId:int}/portal-acceso/estado",
                async Task<Results<Ok<PortalAccesoEstadoDto>, ProblemHttpResult>> (
                    HttpContext httpContext,
                    int personaId,
                    PortalAccesoEstadoUpdateRequest body,
                    IPortalClienteAuthService auth,
                    ILoggerFactory loggerFactory,
                    IHostEnvironment env,
                    CancellationToken ct) =>
                {
                    if (!TryStaffUsuarioId(httpContext, out var usuarioId, out var uErr)) return uErr!;
                    if (personaId < 1) return BadRequest("PersonaId inválido.");

                    var log = loggerFactory.CreateLogger("PortalClienteAdmin");
                    try
                    {
                        var res = await auth.CambiarActivoAsync(personaId, body.Activo, usuarioId, ct)
                            .ConfigureAwait(false);
                        return TypedResults.Ok(res);
                    }
                    catch (KeyNotFoundException ex) { return NotFound(ex.Message); }
                    catch (Exception ex) when (ex is SqlException or DbException)
                    {
                        log.LogError(ex, "Error DB al cambiar estado portal cliente");
                        return DbProblem(ex, env);
                    }
                })
            .WithName("ClientePortalAccesoEstado")
            .WithTags("clientes", "portal-cliente")
            .RequireAuthorization(CreditoAuthorizationPolicies.CreditoRolOperador)
            .Produces<PortalAccesoEstadoDto>()
            .ProducesProblem(StatusCodes.Status404NotFound);
    }

    private static async Task<ProblemHttpResult?> VerificarCambioClaveObligatorioAsync(
        IPortalClienteAuthService auth,
        int personaId,
        CancellationToken ct)
    {
        var perfil = await auth.ObtenerPerfilAsync(personaId, ct).ConfigureAwait(false);
        if (perfil is null) return Unauthorized("Sesión no disponible.");
        if (perfil.DebeCambiarClave)
        {
            return TypedResults.Problem(
                statusCode: StatusCodes.Status403Forbidden,
                title: "Cambio de contraseña requerido",
                detail: "Debes crear tu PIN personal antes de consultar tus créditos.");
        }

        return null;
    }

    private static bool TryPersonaId(HttpContext ctx, out int personaId, out ProblemHttpResult? err)
    {
        personaId = 0;
        err = null;
        var typ = ctx.User.FindFirstValue(PortalClienteTokenIssuer.ClaimTipo);
        var raw = ctx.User.FindFirstValue(ClaimTypes.NameIdentifier) ?? ctx.User.FindFirstValue("sub");
        if (!string.Equals(typ, "cliente", StringComparison.Ordinal)
            || !int.TryParse(raw, NumberStyles.Integer, CultureInfo.InvariantCulture, out personaId)
            || personaId < 1)
        {
            err = Unauthorized("Token de cliente inválido.");
            return false;
        }

        return true;
    }

    private static bool TryStaffUsuarioId(HttpContext ctx, out int usuarioId, out ProblemHttpResult? err)
    {
        err = null;
        if (!MenuIdentity.TryGetUsuarioIdFromJwt(ctx.User, out usuarioId))
        {
            err = Unauthorized("Sesión de usuario inválida.");
            return false;
        }

        return true;
    }

    private static ProblemHttpResult BadRequest(string detail) =>
        TypedResults.Problem(statusCode: StatusCodes.Status400BadRequest, title: "Solicitud inválida", detail: detail);

    private static ProblemHttpResult Unauthorized(string detail) =>
        TypedResults.Problem(statusCode: StatusCodes.Status401Unauthorized, title: "No autorizado", detail: detail);

    private static ProblemHttpResult NotFound(string detail) =>
        TypedResults.Problem(statusCode: StatusCodes.Status404NotFound, title: "No encontrado", detail: detail);

    private static ProblemHttpResult DbProblem(Exception ex, IHostEnvironment env) =>
        TypedResults.Problem(
            statusCode: StatusCodes.Status503ServiceUnavailable,
            title: "Error de base de datos",
            detail: env.IsDevelopment() ? ex.Message : "No se pudo completar la consulta en este momento.");
}
