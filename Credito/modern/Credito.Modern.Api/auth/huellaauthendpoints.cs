using System.Data.Common;
using System.Globalization;
using System.Security.Claims;
using System.Text;
using System.Text.Json;
using Credito.Modern.Api.Hosting;
using Credito.Modern.Application.Auth;
using Fido2NetLib;
using Fido2NetLib.Objects;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Options;

namespace Credito.Modern.Api.Auth;

internal static class HuellaAuthEndpoints
{
    public static void MapHuellaAuthEndpoints(this WebApplication app)
    {
        var auth = app.MapGroup("/api/v1/auth/huella").WithTags("auth");

        auth.MapPost("/registro/opciones", RegistroOpciones)
            .RequireAuthorization()
            .RequireRateLimiting("auth-login");

        auth.MapPost("/registro/verificar", RegistroVerificar)
            .RequireAuthorization()
            .RequireRateLimiting("auth-login");

        auth.MapPost("/acceso/opciones", AccesoOpciones)
            .AllowAnonymous()
            .RequireRateLimiting("auth-login");

        auth.MapPost("/acceso/verificar", AccesoVerificar)
            .AllowAnonymous()
            .RequireRateLimiting("auth-login");
    }

    private static async Task<IResult> RegistroOpciones(
        HttpContext http,
        IHuellaCredentialStore store,
        ILegacyLoginService login,
        IOptions<WebAuthnOptions> webAuthn,
        IOptions<BrowserCorsOptions> cors,
        ILoggerFactory loggerFactory,
        CancellationToken ct)
    {
        if (!TrySesion(http.User, out var usuarioId, out var oficinaId, out var usuarioOficinaId))
        {
            return SesionInvalida();
        }

        if (!TryOrigin(http, webAuthn.Value, cors.Value, out var origin))
        {
            return OrigenInvalido();
        }

        try
        {
            var perfil = await login.GetSessionProfileAsync(usuarioId, oficinaId, ct).ConfigureAwait(false);
            var nombre = string.IsNullOrWhiteSpace(perfil?.NombreUsuario)
                ? usuarioId.ToString(CultureInfo.InvariantCulture)
                : perfil.NombreUsuario.Trim();
            var fido2 = CrearFido2(webAuthn.Value, origin);
            var options = fido2.RequestNewCredential(new RequestNewCredentialParams
            {
                User = new Fido2User
                {
                    Id = UserHandle(usuarioId, oficinaId),
                    Name = nombre,
                    DisplayName = nombre,
                },
                ExcludeCredentials = [],
                AuthenticatorSelection = new AuthenticatorSelection
                {
                    AuthenticatorAttachment = AuthenticatorAttachment.Platform,
                    ResidentKey = ResidentKeyRequirement.Discouraged,
                    UserVerification = UserVerificationRequirement.Required,
                },
                AttestationPreference = AttestationConveyancePreference.None,
            });
            return await GuardarReto(store, "registro", options.ToJson(), null, usuarioId, oficinaId, ct)
                .ConfigureAwait(false);
        }
        catch (InvalidOperationException ex)
        {
            return Configuracion(loggerFactory, ex);
        }
        catch (DbException ex)
        {
            return Sql(loggerFactory, ex);
        }
    }

    private static async Task<IResult> RegistroVerificar(
        HuellaCeremonialRequest body,
        HttpContext http,
        IHuellaCredentialStore store,
        IOptions<WebAuthnOptions> webAuthn,
        IOptions<BrowserCorsOptions> cors,
        ILoggerFactory loggerFactory,
        CancellationToken ct)
    {
        if (!TrySesion(http.User, out var usuarioId, out var oficinaId, out var usuarioOficinaId))
        {
            return SesionInvalida();
        }

        if (!TryOrigin(http, webAuthn.Value, cors.Value, out var origin))
        {
            return OrigenInvalido();
        }

        if (!TryCeremonyId(body.CeremonyId, out var ceremonyId))
        {
            return RetoInvalido();
        }

        var reto = await store.TakeChallengeAsync(ceremonyId, "registro", ct).ConfigureAwait(false);
        if (reto is null || reto.UsuarioId != usuarioId || reto.OficinaId != oficinaId)
        {
            return RetoInvalido();
        }

        if (body.Credential.ValueKind is JsonValueKind.Undefined or JsonValueKind.Null)
        {
            return RetoInvalido();
        }

        try
        {
            var attestation = JsonSerializer.Deserialize<AuthenticatorAttestationRawResponse>(body.Credential.GetRawText());
            if (attestation is null)
            {
                return RetoInvalido();
            }

            var fido2 = CrearFido2(webAuthn.Value, origin);
            var created = await fido2.MakeNewCredentialAsync(
                new MakeNewCredentialParams
                {
                    AttestationResponse = attestation,
                    OriginalOptions = CredentialCreateOptions.FromJson(reto.OptionsJson),
                    IsCredentialIdUniqueToUserCallback = async (args, token) =>
                    {
                        var ya = await store.FindActiveByCredentialIdAsync(args.CredentialId, token).ConfigureAwait(false);
                        return ya is null;
                    },
                },
                ct).ConfigureAwait(false);

            if (created.Id is not { Length: >= 16 and <= 1024 }
                || created.PublicKey is not { Length: > 0 and <= 1024 })
            {
                return RetoInvalido();
            }

            await store.SaveAsync(
                new HuellaCredentialNuevo(
                    usuarioId,
                    oficinaId,
                    usuarioOficinaId,
                    created.Id,
                    created.PublicKey,
                    unchecked((int)created.SignCount),
                    UserHandle(usuarioId, oficinaId)),
                ct).ConfigureAwait(false);

            return TypedResults.Ok(new HuellaRegistroResponse(ToBase64Url(created.Id)));
        }
        catch (SqlException ex) when (ex.Number is 2601 or 2627)
        {
            return TypedResults.Problem(
                statusCode: StatusCodes.Status409Conflict,
                title: "Huella ya registrada",
                detail: "Esta huella ya está registrada. Ingrese con ella o active otra en este equipo.");
        }
        catch (Exception ex) when (ex is not InvalidOperationException and not DbException)
        {
            loggerFactory.CreateLogger("AuthHuella").LogWarning(ex, "Registro de huella rechazado.");
            return TypedResults.Problem(
                statusCode: StatusCodes.Status400BadRequest,
                title: "Huella no registrada",
                detail: "El equipo no confirmó la huella. Vuelva a intentarlo.");
        }
        catch (InvalidOperationException ex)
        {
            return Configuracion(loggerFactory, ex);
        }
        catch (DbException ex)
        {
            return Sql(loggerFactory, ex);
        }
    }

    private static async Task<IResult> AccesoOpciones(
        HuellaAccesoOpcionesRequest body,
        HttpContext http,
        IHuellaCredentialStore store,
        IOptions<WebAuthnOptions> webAuthn,
        IOptions<BrowserCorsOptions> cors,
        ILoggerFactory loggerFactory,
        CancellationToken ct)
    {
        if (!TryOrigin(http, webAuthn.Value, cors.Value, out var origin))
        {
            return OrigenInvalido();
        }

        if (!TryDecode(body.CredentialId, out var credentialId))
        {
            return HuellaNoValida();
        }

        try
        {
            var guardada = await store.FindActiveByCredentialIdAsync(credentialId, ct).ConfigureAwait(false);
            if (guardada is null)
            {
                return HuellaNoValida();
            }

            var fido2 = CrearFido2(webAuthn.Value, origin);
            var options = fido2.GetAssertionOptions(new GetAssertionOptionsParams
            {
                AllowedCredentials = [new PublicKeyCredentialDescriptor(guardada.CredentialId)],
                UserVerification = UserVerificationRequirement.Required,
            });
            return await GuardarReto(
                store,
                "acceso",
                options.ToJson(),
                guardada.CredentialId,
                guardada.UsuarioId,
                guardada.OficinaId,
                ct).ConfigureAwait(false);
        }
        catch (InvalidOperationException ex)
        {
            return Configuracion(loggerFactory, ex);
        }
        catch (DbException ex)
        {
            return Sql(loggerFactory, ex);
        }
    }

    private static async Task<Results<Ok<LoginTokenResponse>, ProblemHttpResult>> AccesoVerificar(
        HuellaCeremonialRequest body,
        HttpContext http,
        IHuellaCredentialStore store,
        ILegacyLoginService login,
        JwtTokenIssuer jwt,
        IOptions<JwtOptions> jwtOpts,
        IOptions<WebAuthnOptions> webAuthn,
        IOptions<BrowserCorsOptions> cors,
        ILoggerFactory loggerFactory,
        CancellationToken ct)
    {
        if (!TryOrigin(http, webAuthn.Value, cors.Value, out var origin))
        {
            return OrigenInvalido();
        }

        if (!TryCeremonyId(body.CeremonyId, out var ceremonyId))
        {
            return RetoInvalido();
        }

        var reto = await store.TakeChallengeAsync(ceremonyId, "acceso", ct).ConfigureAwait(false);
        if (reto?.CredentialId is not { Length: > 0 })
        {
            return RetoInvalido();
        }

        if (body.Credential.ValueKind is JsonValueKind.Undefined or JsonValueKind.Null)
        {
            return RetoInvalido();
        }

        try
        {
            var guardada = await store.FindActiveByCredentialIdAsync(reto.CredentialId, ct).ConfigureAwait(false);
            if (guardada is null)
            {
                return HuellaNoValida();
            }

            var assertion = JsonSerializer.Deserialize<AuthenticatorAssertionRawResponse>(body.Credential.GetRawText());
            if (assertion?.RawId is null || !assertion.RawId.AsSpan().SequenceEqual(guardada.CredentialId))
            {
                return HuellaNoValida();
            }

            var fido2 = CrearFido2(webAuthn.Value, origin);
            var verificada = await fido2.MakeAssertionAsync(
                new MakeAssertionParams
                {
                    AssertionResponse = assertion,
                    OriginalOptions = AssertionOptions.FromJson(reto.OptionsJson),
                    StoredPublicKey = guardada.PublicKey,
                    StoredSignatureCounter = unchecked((uint)guardada.SignCount),
                    IsUserHandleOwnerOfCredentialIdCallback = (args, _) =>
                    {
                        if (args.UserHandle is not { Length: > 0 })
                        {
                            return Task.FromResult(true);
                        }

                        return Task.FromResult(args.UserHandle.AsSpan().SequenceEqual(guardada.UserHandle));
                    },
                },
                ct).ConfigureAwait(false);

            var updated = await store.UpdateSignCountAsync(
                guardada.CredentialId,
                unchecked((int)verificada.SignCount),
                ct).ConfigureAwait(false);
            if (updated != 1)
            {
                return HuellaNoValida();
            }

            var roles = await login.GetUsuarioRolesAsync(guardada.UsuarioId, guardada.OficinaId, ct).ConfigureAwait(false);
            var accessLifetime = TimeSpan.FromHours(jwtOpts.Value.AccessTokenLifetimeHours);
            var refreshLifetime = TimeSpan.FromDays(jwtOpts.Value.RefreshTokenLifetimeDays);
            return TypedResults.Ok(new LoginTokenResponse(
                jwt.CreateAccessToken(guardada.UsuarioId, guardada.OficinaId, accessLifetime, guardada.UsuarioOficinaId, roles),
                (int)accessLifetime.TotalSeconds,
                jwt.CreateRefreshToken(guardada.UsuarioId, guardada.OficinaId, guardada.UsuarioOficinaId),
                (int)refreshLifetime.TotalSeconds,
                guardada.UsuarioId,
                guardada.OficinaId,
                guardada.UsuarioOficinaId));
        }
        catch (Fido2VerificationException ex)
        {
            loggerFactory.CreateLogger("AuthHuella").LogWarning(ex, "Ingreso con huella rechazado.");
            if (ex.Message.Contains("counter", StringComparison.OrdinalIgnoreCase))
            {
                await store.DeactivateAsync(reto.CredentialId, ct).ConfigureAwait(false);
            }

            return HuellaNoValida();
        }
        catch (Exception ex) when (ex is not InvalidOperationException and not DbException)
        {
            loggerFactory.CreateLogger("AuthHuella").LogWarning(ex, "Ingreso con huella rechazado.");
            return HuellaNoValida();
        }
        catch (InvalidOperationException ex)
        {
            return Configuracion(loggerFactory, ex);
        }
        catch (DbException ex)
        {
            return Sql(loggerFactory, ex);
        }
    }

    private static async Task<IResult> GuardarReto(
        IHuellaCredentialStore store,
        string kind,
        string optionsJson,
        byte[]? credentialId,
        int usuarioId,
        int oficinaId,
        CancellationToken ct)
    {
        var ceremonyId = Guid.NewGuid().ToString("N");
        await store.SaveChallengeAsync(
            new HuellaRetoNuevo(ceremonyId, kind, optionsJson, credentialId, usuarioId, oficinaId),
            ct).ConfigureAwait(false);
        using var options = JsonDocument.Parse(optionsJson);
        return TypedResults.Ok(new HuellaOpcionesResponse(ceremonyId, options.RootElement.Clone()));
    }

    private static bool TryCeremonyId(string? value, out string ceremonyId)
    {
        ceremonyId = value?.Trim() ?? string.Empty;
        if (ceremonyId.Length != 32)
        {
            return false;
        }

        foreach (var c in ceremonyId)
        {
            if (!Uri.IsHexDigit(c))
            {
                return false;
            }
        }

        return true;
    }

    private static Fido2 CrearFido2(WebAuthnOptions options, string origin)
    {
        var host = new Uri(origin).Host;
        return new Fido2(new Fido2Configuration
        {
            RPID = host,
            RPName = string.IsNullOrWhiteSpace(options.ServerName) ? "CrediConfiable" : options.ServerName.Trim(),
            Origins = new HashSet<string>(StringComparer.OrdinalIgnoreCase) { origin },
        });
    }

    private static bool TryOrigin(
        HttpContext http,
        WebAuthnOptions options,
        BrowserCorsOptions cors,
        out string origin)
    {
        origin = http.Request.Headers.Origin.ToString().Trim().TrimEnd('/');
        if (!Uri.TryCreate(origin, UriKind.Absolute, out var uri))
        {
            return false;
        }

        if (uri.Host.Equals("localhost", StringComparison.OrdinalIgnoreCase)
            || uri.Host.Equals("127.0.0.1", StringComparison.OrdinalIgnoreCase))
        {
            return uri.Scheme is "http" or "https";
        }

        if (!string.Equals(uri.Scheme, "https", StringComparison.OrdinalIgnoreCase))
        {
            return false;
        }

        var actual = origin;
        if (Listed(options.Origins, actual) || Listed(cors.AllowedOrigins, actual))
        {
            return true;
        }

        return uri.Host.Equals(options.ServerDomain.Trim(), StringComparison.OrdinalIgnoreCase)
            && options.Origins is not { Length: > 0 };
    }

    private static bool Listed(string[]? origins, string actual) =>
        origins is { Length: > 0 }
        && origins.Any(item => string.Equals(item.Trim().TrimEnd('/'), actual, StringComparison.OrdinalIgnoreCase));

    private static bool TrySesion(ClaimsPrincipal user, out int usuarioId, out int oficinaId, out int usuarioOficinaId)
    {
        usuarioId = 0;
        oficinaId = 0;
        usuarioOficinaId = 0;
        if (!MenuIdentity.TryGetUsuarioIdFromJwt(user, out usuarioId)
            || !MenuIdentity.TryGetOficinaIdFromJwt(user, out oficinaId))
        {
            return false;
        }

        var raw = user.FindFirst(VendixClaims.UsuarioOficinaId)?.Value;
        return int.TryParse(raw, NumberStyles.Integer, CultureInfo.InvariantCulture, out usuarioOficinaId)
            && usuarioOficinaId >= 1;
    }

    private static byte[] UserHandle(int usuarioId, int oficinaId) =>
        Encoding.UTF8.GetBytes(
            string.Concat(
                "cx:",
                usuarioId.ToString(CultureInfo.InvariantCulture),
                ":",
                oficinaId.ToString(CultureInfo.InvariantCulture)));

    private static bool TryDecode(string? value, out byte[] bytes)
    {
        bytes = [];
        if (string.IsNullOrWhiteSpace(value) || value.Length > 2048)
        {
            return false;
        }

        try
        {
            var pad = value.Trim().Replace('-', '+').Replace('_', '/');
            pad += (pad.Length % 4) switch
            {
                2 => "==",
                3 => "=",
                _ => string.Empty,
            };
            bytes = Convert.FromBase64String(pad);
            return bytes.Length is >= 16 and <= 1024;
        }
        catch (FormatException)
        {
            return false;
        }
    }

    private static string ToBase64Url(byte[] value) =>
        Convert.ToBase64String(value).TrimEnd('=').Replace('+', '-').Replace('/', '_');

    private static ProblemHttpResult SesionInvalida() =>
        TypedResults.Problem(statusCode: StatusCodes.Status401Unauthorized, title: "No autorizado", detail: "La sesión no permite registrar la huella.");

    private static ProblemHttpResult OrigenInvalido() =>
        TypedResults.Problem(
            statusCode: StatusCodes.Status400BadRequest,
            title: "Origen no permitido",
            detail: "Abra CrediX desde el dominio configurado para usar la huella.");

    private static ProblemHttpResult RetoInvalido() =>
        TypedResults.Problem(statusCode: StatusCodes.Status400BadRequest, title: "Huella vencida", detail: "El intento venció. Vuelva a empezar.");

    private static ProblemHttpResult HuellaNoValida() =>
        TypedResults.Problem(statusCode: StatusCodes.Status401Unauthorized, title: "Huella no válida", detail: "No se pudo ingresar con la huella de este equipo.");

    private static ProblemHttpResult Configuracion(ILoggerFactory loggerFactory, Exception ex)
    {
        loggerFactory.CreateLogger("AuthHuella").LogWarning(ex, "Huella sin configuración de base.");
        return TypedResults.Problem(
            statusCode: StatusCodes.Status503ServiceUnavailable,
            title: "Configuración incompleta",
            detail: "No se pudo completar la huella por configuración incompleta del servidor.");
    }

    private static ProblemHttpResult Sql(ILoggerFactory loggerFactory, Exception ex)
    {
        loggerFactory.CreateLogger("AuthHuella").LogError(ex, "Error SQL en huella.");
        return TypedResults.Problem(
            statusCode: StatusCodes.Status503ServiceUnavailable,
            title: "Error de base de datos",
            detail: "No se pudo guardar la huella.");
    }

    private sealed record HuellaAccesoOpcionesRequest(string? CredentialId);

    private sealed record HuellaCeremonialRequest(string? CeremonyId, JsonElement Credential);

    private sealed record HuellaOpcionesResponse(string CeremonyId, JsonElement Options);

    private sealed record HuellaRegistroResponse(string CredentialId);
}
