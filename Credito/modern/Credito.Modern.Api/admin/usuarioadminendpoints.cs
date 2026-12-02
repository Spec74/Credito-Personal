using System.Data.Common;
using Credito.Modern.Api.Auth;
using Credito.Modern.Api.Credito;
using Credito.Modern.Api.Validation;
using Credito.Modern.Application.Maestros;
using Credito.Modern.Application.Oficinas;
using Credito.Modern.Application.UsuariosAdmin;
using Credito.Modern.Application.Validation;
using Microsoft.AspNetCore.Http.HttpResults;

namespace Credito.Modern.Api.Admin;

internal static class UsuarioAdminEndpoints
{
    public static void MapUsuarioAdminEndpoints(this WebApplication app)
    {
        app.MapGet(
                "/api/v1/usuarios/gestion",
                async Task<Results<Ok<UsuarioGestionPageDto>, ProblemHttpResult>> (
                    HttpContext http,
                    string? buscar,
                    int? page,
                    int? pageSize,
                    bool? incluirInactivos,
                    bool? verRed,
                    int? sedeId,
                    IUsuarioAdminReadService usuarios,
                    ILoggerFactory loggerFactory,
                    IHostEnvironment env,
                    CancellationToken ct) =>
                {
                    var log = loggerFactory.CreateLogger("UsuariosGestion");
                    var (scope, scopeError) = await RequireScopeAsync(http, usuarios, ct).ConfigureAwait(false);
                    if (scopeError is not null)
                    {
                        return scopeError;
                    }

                    try
                    {
                        var result = await usuarios
                            .ListGestionAsync(
                                scope!,
                                buscar,
                                page ?? 1,
                                pageSize ?? 25,
                                incluirInactivos == true,
                                scope!.AlcanceRed && verRed != false,
                                sedeId,
                                ct)
                            .ConfigureAwait(false);
                        return TypedResults.Ok(result);
                    }
                    catch (Exception ex) when (ex is InvalidOperationException or DbException)
                    {
                        return ReadError(log, env, ex);
                    }
                })
            .WithName("UsuariosGestion")
            .WithTags("usuarios-admin")
            .RequireAuthorization(CreditoAuthorizationPolicies.CreditoRolEncargadoOAdministrador)
            .Produces<UsuarioGestionPageDto>();

        app.MapGet(
                "/api/v1/usuarios/reporte-gestores",
                async Task<Results<Ok<IReadOnlyList<UsuarioReporteGestorDto>>, ProblemHttpResult>> (
                    HttpContext http,
                    int? oficinaId,
                    IUsuarioAdminReadService usuarios,
                    IOficinaReadService oficinas,
                    ILoggerFactory loggerFactory,
                    IHostEnvironment env,
                    CancellationToken ct) =>
                {
                    var log = loggerFactory.CreateLogger("UsuariosReporteGestores");
                    var (scope, scopeError) = await RequireScopeAsync(http, usuarios, ct).ConfigureAwait(false);
                    if (scopeError is not null)
                    {
                        return scopeError;
                    }

                    int? oficinaFiltro = null;
                    if (oficinaId is not null)
                    {
                        var (oid, oficinaError) = await GestorInformeReportAccess
                            .EnsureOficinaConsultaAsync(http, oficinas, oficinaId, ct)
                            .ConfigureAwait(false);
                        if (oficinaError is not null)
                        {
                            return oficinaError;
                        }

                        oficinaFiltro = oid;
                    }

                    try
                    {
                        var rows = await usuarios
                            .ListReporteGestoresAsync(scope!, oficinaFiltro, ct)
                            .ConfigureAwait(false);
                        return TypedResults.Ok(rows);
                    }
                    catch (Exception ex) when (ex is InvalidOperationException or DbException)
                    {
                        return ReadError(log, env, ex);
                    }
                })
            .WithName("UsuariosReporteGestores")
            .WithTags("usuarios-admin", "reportes")
            .RequireAuthorization(CreditoAuthorizationPolicies.CreditoUser)
            .Produces<IReadOnlyList<UsuarioReporteGestorDto>>();

        app.MapGet(
                "/api/v1/usuarios/{usuarioId:int}/detalle",
                async Task<Results<Ok<UsuarioPersonaDetalleDto>, ProblemHttpResult>> (
                    HttpContext http,
                    int usuarioId,
                    IUsuarioAdminReadService usuarios,
                    ILoggerFactory loggerFactory,
                    IHostEnvironment env,
                    CancellationToken ct) =>
                {
                    if (usuarioId < 1)
                    {
                        return TypedResults.Problem(
                            statusCode: StatusCodes.Status400BadRequest,
                            title: "Solicitud inválida",
                            detail: "usuarioId debe ser >= 1.");
                    }

                    var log = loggerFactory.CreateLogger("UsuarioDetalle");
                    var (scope, scopeError) = await RequireScopeAsync(http, usuarios, ct).ConfigureAwait(false);
                    if (scopeError is not null)
                    {
                        return scopeError;
                    }

                    try
                    {
                        var detalle = await usuarios.GetDetalleAsync(scope!, usuarioId, ct).ConfigureAwait(false);
                        if (detalle is null)
                        {
                            return TypedResults.Problem(
                                statusCode: StatusCodes.Status404NotFound,
                                title: "No encontrado",
                                detail: "Usuario no encontrado.");
                        }

                        return TypedResults.Ok(detalle);
                    }
                    catch (Exception ex) when (ex is InvalidOperationException or DbException)
                    {
                        return ReadError(log, env, ex);
                    }
                })
            .WithName("UsuarioDetalle")
            .WithTags("usuarios-admin")
            .RequireAuthorization(CreditoAuthorizationPolicies.CreditoRolEncargadoOAdministrador)
            .Produces<UsuarioPersonaDetalleDto>();

        app.MapGet(
                "/api/v1/usuarios/persona-por-dni",
                async Task<Results<Ok<PersonaPorDniDto>, ProblemHttpResult>> (
                    string dni,
                    IUsuarioAdminReadService usuarios,
                    ILoggerFactory loggerFactory,
                    IHostEnvironment env,
                    CancellationToken ct) =>
                {
                    if (string.IsNullOrWhiteSpace(dni))
                    {
                        return TypedResults.Problem(
                            statusCode: StatusCodes.Status400BadRequest,
                            title: "Solicitud inválida",
                            detail: "dni es obligatorio.");
                    }

                    var log = loggerFactory.CreateLogger("PersonaPorDni");
                    try
                    {
                        var persona = await usuarios.GetPersonaPorDniAsync(dni, ct).ConfigureAwait(false);
                        if (persona is null)
                        {
                            return TypedResults.Problem(
                                statusCode: StatusCodes.Status404NotFound,
                                title: "No encontrado",
                                detail: "No hay persona con ese DNI.");
                        }

                        return TypedResults.Ok(persona);
                    }
                    catch (Exception ex) when (ex is InvalidOperationException or DbException)
                    {
                        return ReadError(log, env, ex);
                    }
                })
            .WithName("PersonaPorDni")
            .WithTags("usuarios-admin")
            .RequireAuthorization(CreditoAuthorizationPolicies.CreditoRolEncargadoOAdministrador)
            .Produces<PersonaPorDniDto>();

        app.MapGet(
                "/api/v1/usuarios/validar-dni",
                async Task<Results<Ok<ValidarDniResponse>, ProblemHttpResult>> (
                    string dni,
                    int? usuarioId,
                    IUsuarioAdminReadService usuarios,
                    ILoggerFactory loggerFactory,
                    IHostEnvironment env,
                    CancellationToken ct) =>
                {
                    if (string.IsNullOrWhiteSpace(dni))
                    {
                        return TypedResults.Problem(
                            statusCode: StatusCodes.Status400BadRequest,
                            title: "Solicitud inválida",
                            detail: "dni es obligatorio.");
                    }

                    var log = loggerFactory.CreateLogger("ValidarDni");
                    try
                    {
                        var result = await usuarios.ValidarDniAsync(dni, usuarioId, ct).ConfigureAwait(false);
                        return TypedResults.Ok(result);
                    }
                    catch (Exception ex) when (ex is InvalidOperationException or DbException)
                    {
                        return ReadError(log, env, ex);
                    }
                })
            .WithName("ValidarUsuarioDni")
            .WithSummary("Paridad ValidarUsuarioDNI: existe=true si ya hay usuario con ese DNI.")
            .WithTags("usuarios-admin")
            .RequireAuthorization(CreditoAuthorizationPolicies.CreditoRolEncargadoOAdministrador)
            .Produces<ValidarDniResponse>();

        // Catálogo para alta (sin usuario aún). Debe ir antes de rutas con {usuarioId}.
        app.MapGet(
                "/api/v1/usuarios/roles-disponibles",
                async Task<Results<Ok<List<RolAsignacionDto>>, ProblemHttpResult>> (
                    HttpContext http,
                    int oficinaId,
                    IUsuarioAdminReadService usuarios,
                    ILoggerFactory loggerFactory,
                    IHostEnvironment env,
                    CancellationToken ct) =>
                {
                    if (oficinaId < 1)
                    {
                        return TypedResults.Problem(
                            statusCode: StatusCodes.Status400BadRequest,
                            title: "Solicitud inválida",
                            detail: "oficinaId debe ser >= 1.");
                    }

                    var log = loggerFactory.CreateLogger("UsuarioRolesDisponibles");
                    var (scope, scopeError) = await RequireScopeAsync(http, usuarios, ct).ConfigureAwait(false);
                    if (scopeError is not null)
                    {
                        return scopeError;
                    }

                    try
                    {
                        var roles = await usuarios
                            .GetRolesAsignacionAsync(scope!, usuarioId: 0, oficinaId, ct)
                            .ConfigureAwait(false);
                        return TypedResults.Ok(roles);
                    }
                    catch (Exception ex) when (ex is InvalidOperationException or DbException)
                    {
                        return ReadError(log, env, ex);
                    }
                })
            .WithName("UsuarioRolesDisponibles")
            .WithSummary("Catálogo de roles activos para alta de usuario (sin usuarioId).")
            .WithTags("usuarios-admin")
            .RequireAuthorization(CreditoAuthorizationPolicies.CreditoRolEncargadoOAdministrador)
            .Produces<List<RolAsignacionDto>>();

        app.MapGet(
                "/api/v1/usuarios/{usuarioId:int}/roles-asignacion",
                async Task<Results<Ok<List<RolAsignacionDto>>, ProblemHttpResult>> (
                    HttpContext http,
                    int usuarioId,
                    int oficinaId,
                    IUsuarioAdminReadService usuarios,
                    ILoggerFactory loggerFactory,
                    IHostEnvironment env,
                    CancellationToken ct) =>
                {
                    // Alta sin usuario: usar GET /usuarios/roles-disponibles.
                    if (usuarioId < 1 || oficinaId < 1)
                    {
                        return TypedResults.Problem(
                            statusCode: StatusCodes.Status400BadRequest,
                            title: "Solicitud inválida",
                            detail: "usuarioId y oficinaId deben ser >= 1. Para alta use /usuarios/roles-disponibles.");
                    }

                    var log = loggerFactory.CreateLogger("UsuarioRolesAsignacion");
                    var (scope, scopeError) = await RequireScopeAsync(http, usuarios, ct).ConfigureAwait(false);
                    if (scopeError is not null)
                    {
                        return scopeError;
                    }

                    try
                    {
                        var roles = await usuarios
                            .GetRolesAsignacionAsync(scope!, usuarioId, oficinaId, ct)
                            .ConfigureAwait(false);
                        return TypedResults.Ok(roles);
                    }
                    catch (Exception ex) when (ex is InvalidOperationException or DbException)
                    {
                        return ReadError(log, env, ex);
                    }
                })
            .WithName("UsuarioRolesAsignacion")
            .WithSummary("Roles activos y flag asignado para un usuario existente (usuarioId >= 1).")
            .WithTags("usuarios-admin")
            .RequireAuthorization(CreditoAuthorizationPolicies.CreditoRolEncargadoOAdministrador)
            .Produces<List<RolAsignacionDto>>();

        app.MapPost(
                "/api/v1/usuarios/guardar",
                async Task<Results<Ok<MaestroOperacionResponse>, ProblemHttpResult>> (
                    HttpContext http,
                    GuardarUsuarioRequest body,
                    IUsuarioAdminReadService usuarios,
                    IUsuarioAdminWriteService write,
                    ILoggerFactory loggerFactory,
                    IHostEnvironment env,
                    CancellationToken ct) =>
                {
                    var edgeError = ProblemResults.IfInvalid(UsuarioValidacion.ValidarGuardar(body));
                    if (edgeError is not null)
                        return edgeError;

                    var (scope, scopeError) = await RequireScopeAsync(http, usuarios, ct).ConfigureAwait(false);
                    if (scopeError is not null)
                    {
                        return scopeError;
                    }

                    return await WriteAsync(
                        loggerFactory,
                        env,
                        "GuardarUsuario",
                        ct,
                        token => write.GuardarAsync(scope!, body, token)).ConfigureAwait(false);
                })
            .WithName("GuardarUsuario")
            .WithTags("usuarios-admin")
            .RequireAuthorization(CreditoAuthorizationPolicies.CreditoRolEncargadoOAdministrador)
            .Produces<MaestroOperacionResponse>()
            .ProducesProblem(StatusCodes.Status400BadRequest);

        app.MapPost(
                "/api/v1/usuarios/{usuarioId:int}/activar",
                async Task<Results<Ok<MaestroOperacionResponse>, ProblemHttpResult>> (
                    HttpContext http,
                    int usuarioId,
                    IUsuarioAdminReadService usuarios,
                    IUsuarioAdminWriteService write,
                    ILoggerFactory loggerFactory,
                    IHostEnvironment env,
                    CancellationToken ct) =>
                {
                    if (usuarioId < 1)
                    {
                        return TypedResults.Problem(
                            statusCode: StatusCodes.Status400BadRequest,
                            title: "Solicitud inválida",
                            detail: "usuarioId debe ser >= 1.");
                    }

                    var (scope, scopeError) = await RequireScopeAsync(http, usuarios, ct).ConfigureAwait(false);
                    if (scopeError is not null)
                    {
                        return scopeError;
                    }

                    return await WriteAsync(
                        loggerFactory,
                        env,
                        "ActivarUsuario",
                        ct,
                        token => write.ActivarAsync(scope!, usuarioId, token)).ConfigureAwait(false);
                })
            .WithName("ActivarUsuario")
            .WithTags("usuarios-admin")
            .RequireAuthorization(CreditoAuthorizationPolicies.CreditoRolEncargadoOAdministrador)
            .Produces<MaestroOperacionResponse>();

        app.MapPost(
                "/api/v1/usuarios/{usuarioId:int}/resetear-clave",
                async Task<Results<Ok<ResetearClaveResponse>, ProblemHttpResult>> (
                    HttpContext http,
                    int usuarioId,
                    IUsuarioAdminReadService usuarios,
                    IUsuarioAdminWriteService write,
                    ILoggerFactory loggerFactory,
                    IHostEnvironment env,
                    CancellationToken ct) =>
                {
                    if (usuarioId < 1)
                    {
                        return TypedResults.Problem(
                            statusCode: StatusCodes.Status400BadRequest,
                            title: "Solicitud inválida",
                            detail: "usuarioId debe ser >= 1.");
                    }

                    var (scope, scopeError) = await RequireScopeAsync(http, usuarios, ct).ConfigureAwait(false);
                    if (scopeError is not null)
                    {
                        return scopeError;
                    }

                    var log = loggerFactory.CreateLogger("ResetearClaveUsuario");
                    try
                    {
                        var response = await write.ResetearClaveAsync(scope!, usuarioId, ct).ConfigureAwait(false);
                        return TypedResults.Ok(response);
                    }
                    catch (InvalidOperationException ex) when (IsMissingConnectionString(ex))
                    {
                        log.LogWarning(ex, "Cadena de conexión no configurada");
                        return TypedResults.Problem(
                            detail: "No se pudo completar la operación por configuración incompleta del servidor.",
                            statusCode: StatusCodes.Status503ServiceUnavailable,
                            title: "Configuración incompleta");
                    }
                    catch (InvalidOperationException ex)
                    {
                        log.LogWarning(ex, "ResetearClaveUsuario rechazado");
                        return TypedResults.Problem(
                            detail: ex.Message,
                            statusCode: StatusCodes.Status400BadRequest,
                            title: "Operación no válida");
                    }
                    catch (DbException ex)
                    {
                        log.LogError(ex, "Error en ResetearClaveUsuario");
                        var detail = "No se pudo completar la operación en base de datos.";
                        if (env.IsDevelopment() || env.IsEnvironment("Staging"))
                            detail += $" Detalle: {ex.Message}";
                        return TypedResults.Problem(
                            detail: detail,
                            statusCode: StatusCodes.Status503ServiceUnavailable,
                            title: "Error de base de datos");
                    }
                })
            .WithName("ResetearClaveUsuario")
            .WithSummary("Genera clave temporal aleatoria; el usuario debe cambiarla al iniciar sesión.")
            .WithTags("usuarios-admin")
            .RequireAuthorization(CreditoAuthorizationPolicies.CreditoRolEncargadoOAdministrador)
            .Produces<ResetearClaveResponse>();

        app.MapPost(
                "/api/v1/usuarios/{usuarioId:int}/asignar-oficinas",
                async Task<Results<Ok<MaestroOperacionResponse>, ProblemHttpResult>> (
                    HttpContext http,
                    int usuarioId,
                    AsignarOficinasRequest body,
                    IUsuarioAdminReadService usuarios,
                    IUsuarioAdminWriteService write,
                    ILoggerFactory loggerFactory,
                    IHostEnvironment env,
                    CancellationToken ct) =>
                {
                    if (usuarioId < 1)
                    {
                        return TypedResults.Problem(
                            statusCode: StatusCodes.Status400BadRequest,
                            title: "Solicitud inválida",
                            detail: "usuarioId debe ser >= 1.");
                    }

                    var (scope, scopeError) = await RequireScopeAsync(http, usuarios, ct).ConfigureAwait(false);
                    if (scopeError is not null)
                    {
                        return scopeError;
                    }

                    return await WriteAsync(
                        loggerFactory,
                        env,
                        "AsignarOficinasUsuario",
                        ct,
                        token => write.AsignarOficinasAsync(scope!, usuarioId, body.OficinaIds, token)).ConfigureAwait(false);
                })
            .WithName("AsignarOficinasUsuario")
            .WithTags("usuarios-admin")
            .RequireAuthorization(CreditoAuthorizationPolicies.CreditoRolEncargadoOAdministrador)
            .Produces<MaestroOperacionResponse>();

        app.MapPost(
                "/api/v1/usuarios/{usuarioId:int}/asignar-roles",
                async Task<Results<Ok<MaestroOperacionResponse>, ProblemHttpResult>> (
                    HttpContext http,
                    int usuarioId,
                    AsignarRolesRequest body,
                    IUsuarioAdminReadService usuarios,
                    IUsuarioAdminWriteService write,
                    ILoggerFactory loggerFactory,
                    IHostEnvironment env,
                    CancellationToken ct) =>
                {
                    if (usuarioId < 1)
                    {
                        return TypedResults.Problem(
                            statusCode: StatusCodes.Status400BadRequest,
                            title: "Solicitud inválida",
                            detail: "usuarioId debe ser >= 1.");
                    }

                    var rolesError = ProblemResults.IfInvalid(
                        UsuarioValidacion.ValidarAsignarRoles(body.OficinaId, body.RolIds));
                    if (rolesError is not null)
                    {
                        return rolesError;
                    }

                    var (scope, scopeError) = await RequireScopeAsync(http, usuarios, ct).ConfigureAwait(false);
                    if (scopeError is not null)
                    {
                        return scopeError;
                    }

                    return await WriteAsync(
                        loggerFactory,
                        env,
                        "AsignarRolesUsuario",
                        ct,
                        token => write.AsignarRolesAsync(scope!, usuarioId, body.OficinaId, body.RolIds, token)).ConfigureAwait(false);
                })
            .WithName("AsignarRolesUsuario")
            .WithTags("usuarios-admin")
            .RequireAuthorization(CreditoAuthorizationPolicies.CreditoRolEncargadoOAdministrador)
            .Produces<MaestroOperacionResponse>();
    }

    private static async Task<(UsuarioAdminScope? Scope, ProblemHttpResult? Error)> RequireScopeAsync(
        HttpContext http,
        IUsuarioAdminReadService usuarios,
        CancellationToken ct)
    {
        if (!MenuIdentity.TryGetOficinaIdFromJwt(http.User, out var oficinaId))
        {
            return (null, TypedResults.Problem(
                statusCode: StatusCodes.Status400BadRequest,
                title: "Solicitud inválida",
                detail: "El token no contiene una oficina válida (vendix:oficina_id)."));
        }

        try
        {
            var scope = await usuarios.ResolveScopeAsync(oficinaId, ct).ConfigureAwait(false);
            if (scope is null)
            {
                return (null, TypedResults.Problem(
                    statusCode: StatusCodes.Status400BadRequest,
                    title: "Solicitud inválida",
                    detail: "La oficina de la sesión no existe."));
            }

            var roles = http.User.FindAll(System.Security.Claims.ClaimTypes.Role).Select(static c => c.Value);
            scope = scope with
            {
                ActorEsAdministrador = CreditoAuthorizationPolicies.HasAdministrador(roles),
            };
            return (scope, null);
        }
        catch (Exception ex) when (ex is InvalidOperationException or DbException)
        {
            return (null, ReadError(
                http.RequestServices.GetRequiredService<ILoggerFactory>().CreateLogger("UsuariosAdminScope"),
                http.RequestServices.GetRequiredService<IHostEnvironment>(),
                ex));
        }
    }

    private static bool IsMissingConnectionString(InvalidOperationException ex) =>
        ex.Message.Contains("ConnectionString", StringComparison.OrdinalIgnoreCase)
        || ex.Message.Contains("CreditoDatabase", StringComparison.OrdinalIgnoreCase);

    private static ProblemHttpResult ReadError(ILogger log, IHostEnvironment env, Exception ex)
    {
        if (ex is InvalidOperationException ioe && IsMissingConnectionString(ioe))
        {
            log.LogWarning(ioe, "Cadena de conexión no configurada");
            return TypedResults.Problem(
                detail: "No se pudo completar la operación por configuración incompleta del servidor.",
                statusCode: StatusCodes.Status503ServiceUnavailable,
                title: "Configuración incompleta");
        }

        if (ex is InvalidOperationException ioeBiz)
        {
            log.LogWarning(ioeBiz, "Operación de usuarios admin rechazada");
            return TypedResults.Problem(
                detail: ioeBiz.Message,
                statusCode: StatusCodes.Status400BadRequest,
                title: "Operación no válida");
        }

        log.LogError(ex, "Error en usuarios admin");
        var detail = "No se pudo completar la operación.";
        if (env.IsDevelopment() || env.IsEnvironment("Staging"))
            detail += $" Detalle: {ex.Message}";
        return TypedResults.Problem(
            detail: detail,
            statusCode: StatusCodes.Status503ServiceUnavailable,
            title: "Error de base de datos");
    }

    private static async Task<Results<Ok<MaestroOperacionResponse>, ProblemHttpResult>> WriteAsync(
        ILoggerFactory loggerFactory,
        IHostEnvironment env,
        string operation,
        CancellationToken ct,
        Func<CancellationToken, Task<MaestroOperacionResponse>> action)
    {
        var log = loggerFactory.CreateLogger(operation);
        try
        {
            var response = await action(ct).ConfigureAwait(false);
            return TypedResults.Ok(response);
        }
        catch (InvalidOperationException ex) when (IsMissingConnectionString(ex))
        {
            log.LogWarning(ex, "Cadena de conexión no configurada");
            return TypedResults.Problem(
                detail: "No se pudo completar la operación por configuración incompleta del servidor.",
                statusCode: StatusCodes.Status503ServiceUnavailable,
                title: "Configuración incompleta");
        }
        catch (InvalidOperationException ex)
        {
            log.LogWarning(ex, "Operación {Operation} rechazada", operation);
            return TypedResults.Problem(
                detail: ex.Message,
                statusCode: StatusCodes.Status400BadRequest,
                title: "Operación no válida");
        }
        catch (DbException ex)
        {
            log.LogError(ex, "Error en {Operation}", operation);
            var detail = "No se pudo completar la operación en base de datos.";
            // Truncación de ClaveUsuario u otros constraints: mensaje útil también fuera de Development.
            if (ex.Message.Contains("truncated", StringComparison.OrdinalIgnoreCase)
                || ex.Message.Contains("ClaveUsuario", StringComparison.OrdinalIgnoreCase)
                || env.IsDevelopment()
                || env.IsEnvironment("Staging"))
            {
                detail += $" Detalle: {ex.Message}";
            }

            return TypedResults.Problem(
                detail: detail,
                statusCode: StatusCodes.Status503ServiceUnavailable,
                title: "Error de base de datos");
        }
    }
}

