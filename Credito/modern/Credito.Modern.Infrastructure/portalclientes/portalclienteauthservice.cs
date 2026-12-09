using System.Globalization;
using System.Security.Cryptography;
using Credito.Modern.Application.PortalClientes;
using Credito.Modern.Infrastructure.Auth;
using Dapper;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Options;

namespace Credito.Modern.Infrastructure.PortalClientes;

public sealed class PortalClienteAuthService(IOptions<SqlDatabaseOptions> options)
    : IPortalClienteAuthService
{
    private const int MaxIntentosFallidos = 5;
    private const int MinutosBloqueo = 15;
    private readonly string _cs = options.Value.ConnectionString;

    public async Task<PortalClienteAuthResult> AutenticarAsync(
        string dni,
        string clave,
        CancellationToken cancellationToken = default)
    {
        Ensure();
        var dniClean = NormalizarDni(dni);
        if (string.IsNullOrEmpty(dniClean) || string.IsNullOrEmpty(clave))
        {
            return new PortalClienteAuthResult(false, "Ingresa tu DNI y contraseña.", 400, null);
        }

        await using var conn = new SqlConnection(_cs);
        await conn.OpenAsync(cancellationToken).ConfigureAwait(false);

        var row = await conn.QueryFirstOrDefaultAsync<AccesoLoginRow>(
            new CommandDefinition(
                """
                SELECT
                    a.PersonaId,
                    a.Dni,
                    a.ClaveHash,
                    a.DebeCambiarClave,
                    a.Activo,
                    a.IntentosFallidos,
                    a.BloqueadoHasta,
                    dbo.ufnFecha() AS Ahora,
                    ISNULL(NULLIF(LTRIM(RTRIM(p.NombreCompleto)), N''), a.Dni) AS NombreCompleto,
                    NULLIF(LTRIM(RTRIM(p.Celular1)), N'') AS Celular
                FROM CREDITO.ClientePortalAcceso AS a
                INNER JOIN MAESTRO.Persona AS p ON p.PersonaId = a.PersonaId
                WHERE a.Dni = @Dni;
                """,
                new { Dni = dniClean },
                cancellationToken: cancellationToken)).ConfigureAwait(false);

        if (row is null)
        {
            return new PortalClienteAuthResult(
                false,
                "DNI o contraseña incorrectos, o acceso aún no habilitado en agencia.",
                401,
                null);
        }

        if (!row.Activo)
        {
            return new PortalClienteAuthResult(
                false,
                "Tu acceso al portal está desactivado. Comunícate con tu oficina.",
                403,
                null);
        }

        if (row.BloqueadoHasta.HasValue && row.BloqueadoHasta.Value > row.Ahora)
        {
            var minutos = Math.Max(1, (int)Math.Ceiling((row.BloqueadoHasta.Value - row.Ahora).TotalMinutes));
            return new PortalClienteAuthResult(
                false,
                $"Acceso bloqueado temporalmente por intentos fallidos. Intenta en {minutos} minuto(s) o solicita un reinicio de clave en agencia.",
                429,
                null);
        }

        var ok = UsuarioPasswordHasher.Verify(row.ClaveHash, clave, out _);
        if (!ok)
        {
            var baseIntentos = row.BloqueadoHasta.HasValue && row.BloqueadoHasta.Value <= row.Ahora
                ? 0
                : row.IntentosFallidos;
            var nuevosIntentos = baseIntentos + 1;
            var bloquear = nuevosIntentos >= MaxIntentosFallidos;
            await conn.ExecuteAsync(
                new CommandDefinition(
                    """
                    UPDATE CREDITO.ClientePortalAcceso
                    SET IntentosFallidos = @Intentos,
                        BloqueadoHasta = CASE WHEN @Bloquear = 1 THEN DATEADD(MINUTE, @MinBloq, dbo.ufnFecha()) ELSE NULL END
                    WHERE PersonaId = @PersonaId;
                    """,
                    new
                    {
                        Intentos = nuevosIntentos,
                        Bloquear = bloquear ? 1 : 0,
                        MinBloq = MinutosBloqueo,
                        row.PersonaId,
                    },
                    cancellationToken: cancellationToken)).ConfigureAwait(false);

            var msg = bloquear
                ? $"Se superó el límite de intentos. Acceso bloqueado por {MinutosBloqueo} minutos."
                : "DNI o contraseña incorrectos.";
            return new PortalClienteAuthResult(false, msg, bloquear ? 429 : 401, null);
        }

        await conn.ExecuteAsync(
            new CommandDefinition(
                """
                UPDATE CREDITO.ClientePortalAcceso
                SET IntentosFallidos = 0,
                    BloqueadoHasta = NULL,
                    UltimoAcceso = dbo.ufnFecha()
                WHERE PersonaId = @PersonaId;
                """,
                new { row.PersonaId },
                cancellationToken: cancellationToken)).ConfigureAwait(false);

        var perfil = new PortalClientePerfilDto(
            row.PersonaId,
            row.Dni,
            row.NombreCompleto,
            row.Celular,
            row.DebeCambiarClave);

        return new PortalClienteAuthResult(true, null, 200, perfil);
    }

    public async Task<PortalClientePerfilDto?> ObtenerPerfilAsync(
        int personaId,
        CancellationToken cancellationToken = default)
    {
        Ensure();
        if (personaId < 1) return null;

        await using var conn = new SqlConnection(_cs);
        await conn.OpenAsync(cancellationToken).ConfigureAwait(false);
        return await conn.QueryFirstOrDefaultAsync<PortalClientePerfilDto>(
            new CommandDefinition(
                """
                SELECT
                    a.PersonaId,
                    a.Dni,
                    ISNULL(NULLIF(LTRIM(RTRIM(p.NombreCompleto)), N''), a.Dni) AS NombreCompleto,
                    NULLIF(LTRIM(RTRIM(p.Celular1)), N'') AS Celular,
                    a.DebeCambiarClave
                FROM CREDITO.ClientePortalAcceso AS a
                INNER JOIN MAESTRO.Persona AS p ON p.PersonaId = a.PersonaId
                WHERE a.PersonaId = @PersonaId
                  AND a.Activo = CAST(1 AS bit);
                """,
                new { PersonaId = personaId },
                cancellationToken: cancellationToken)).ConfigureAwait(false);
    }

    public async Task CambiarClaveAsync(
        int personaId,
        string claveActual,
        string nuevaClave,
        CancellationToken cancellationToken = default)
    {
        Ensure();
        if (personaId < 1) throw new ArgumentOutOfRangeException(nameof(personaId));
        if (string.IsNullOrWhiteSpace(claveActual))
            throw new ArgumentException("Ingresa tu contraseña actual.");
        if (string.IsNullOrWhiteSpace(nuevaClave) || nuevaClave.Trim().Length < 6)
            throw new ArgumentException("La nueva contraseña debe tener al menos 6 caracteres.");
        if (nuevaClave.Length > 64)
            throw new ArgumentException("La nueva contraseña no puede superar los 64 caracteres.");
        if (string.Equals(claveActual, nuevaClave, StringComparison.Ordinal))
            throw new ArgumentException("La nueva contraseña debe ser diferente a la actual.");

        await using var conn = new SqlConnection(_cs);
        await conn.OpenAsync(cancellationToken).ConfigureAwait(false);

        var row = await conn.QueryFirstOrDefaultAsync<(string Dni, string ClaveHash, bool Activo)>(
            new CommandDefinition(
                """
                SELECT Dni, ClaveHash, Activo
                FROM CREDITO.ClientePortalAcceso
                WHERE PersonaId = @PersonaId;
                """,
                new { PersonaId = personaId },
                cancellationToken: cancellationToken)).ConfigureAwait(false);

        if (string.IsNullOrEmpty(row.ClaveHash) || !row.Activo)
        {
            throw new UnauthorizedAccessException("Acceso no disponible.");
        }

        if (string.Equals(nuevaClave.Trim(), row.Dni.Trim(), StringComparison.OrdinalIgnoreCase))
        {
            throw new ArgumentException("Por seguridad, tu contraseña no puede ser igual a tu DNI.");
        }

        if (!UsuarioPasswordHasher.Verify(row.ClaveHash, claveActual, out _))
        {
            throw new ArgumentException("La contraseña actual es incorrecta.");
        }

        var nuevoHash = UsuarioPasswordHasher.CreateHash(nuevaClave);
        await conn.ExecuteAsync(
            new CommandDefinition(
                """
                UPDATE CREDITO.ClientePortalAcceso
                SET ClaveHash = @Hash,
                    DebeCambiarClave = CAST(0 AS bit),
                    IntentosFallidos = 0,
                    BloqueadoHasta = NULL,
                    FechaCambioClave = dbo.ufnFecha(),
                    FechaMod = dbo.ufnFecha()
                WHERE PersonaId = @PersonaId;
                """,
                new { Hash = nuevoHash, PersonaId = personaId },
                cancellationToken: cancellationToken)).ConfigureAwait(false);
    }

    public async Task<PortalAccesoEstadoDto?> ObtenerEstadoAccesoAdminAsync(
        int personaId,
        CancellationToken cancellationToken = default)
    {
        Ensure();
        if (personaId < 1) return null;

        await using var conn = new SqlConnection(_cs);
        await conn.OpenAsync(cancellationToken).ConfigureAwait(false);

        var row = await conn.QueryFirstOrDefaultAsync<EstadoAdminRow>(
            new CommandDefinition(
                """
                SELECT
                    p.PersonaId,
                    LTRIM(RTRIM(ISNULL(p.NumeroDocumento, ''))) AS Dni,
                    ISNULL(NULLIF(LTRIM(RTRIM(p.NombreCompleto)), N''), p.NumeroDocumento) AS NombreCompleto,
                    NULLIF(LTRIM(RTRIM(p.Celular1)), N'') AS Celular,
                    CASE WHEN a.PersonaId IS NOT NULL THEN CAST(1 AS bit) ELSE CAST(0 AS bit) END AS TieneAcceso,
                    ISNULL(a.Activo, CAST(0 AS bit)) AS Activo,
                    ISNULL(a.DebeCambiarClave, CAST(0 AS bit)) AS DebeCambiarClave,
                    CASE WHEN a.BloqueadoHasta IS NOT NULL AND a.BloqueadoHasta > dbo.ufnFecha()
                         THEN CAST(1 AS bit) ELSE CAST(0 AS bit) END AS Bloqueado,
                    a.BloqueadoHasta,
                    a.UltimoAcceso,
                    a.FechaCambioClave
                FROM MAESTRO.Persona AS p
                LEFT JOIN CREDITO.ClientePortalAcceso AS a ON a.PersonaId = p.PersonaId
                WHERE p.PersonaId = @PersonaId;
                """,
                new { PersonaId = personaId },
                cancellationToken: cancellationToken)).ConfigureAwait(false);

        if (row is null) return null;

        return new PortalAccesoEstadoDto(
            row.PersonaId,
            row.Dni,
            row.NombreCompleto,
            row.Celular,
            row.TieneAcceso,
            row.Activo,
            row.DebeCambiarClave,
            row.Bloqueado,
            FormatDt(row.BloqueadoHasta),
            FormatDt(row.UltimoAcceso),
            FormatDt(row.FechaCambioClave));
    }

    public async Task<PortalAccesoProvisionResponse> HabilitarOResetearAccesoAsync(
        int personaId,
        int usuarioActorId,
        CancellationToken cancellationToken = default)
    {
        Ensure();
        if (personaId < 1 || usuarioActorId < 1)
            throw new ArgumentOutOfRangeException(nameof(personaId));

        await using var conn = new SqlConnection(_cs);
        await conn.OpenAsync(cancellationToken).ConfigureAwait(false);
        await using var tx = (SqlTransaction)await conn.BeginTransactionAsync(cancellationToken).ConfigureAwait(false);

        var persona = await conn.QueryFirstOrDefaultAsync<(int PersonaId, string Dni, string NombreCompleto, string? Celular)>(
            new CommandDefinition(
                """
                SELECT
                    PersonaId,
                    LTRIM(RTRIM(ISNULL(NumeroDocumento, ''))) AS Dni,
                    ISNULL(NULLIF(LTRIM(RTRIM(NombreCompleto)), N''), NumeroDocumento) AS NombreCompleto,
                    NULLIF(LTRIM(RTRIM(Celular1)), N'') AS Celular
                FROM MAESTRO.Persona
                WHERE PersonaId = @PersonaId;
                """,
                new { PersonaId = personaId },
                tx,
                cancellationToken: cancellationToken)).ConfigureAwait(false);

        if (persona.PersonaId < 1)
        {
            throw new KeyNotFoundException("Cliente no encontrado.");
        }

        var dniClean = NormalizarDni(persona.Dni);
        if (dniClean.Length < 6)
        {
            throw new ArgumentException("El cliente no tiene un número de documento válido registrado.");
        }

        var dniEnOtraFicha = await conn.ExecuteScalarAsync<int>(
            new CommandDefinition(
                "SELECT COUNT(1) FROM CREDITO.ClientePortalAcceso WHERE Dni = @Dni AND PersonaId <> @PersonaId;",
                new { Dni = dniClean, PersonaId = personaId },
                tx,
                cancellationToken: cancellationToken)).ConfigureAwait(false);
        if (dniEnOtraFicha > 0)
        {
            throw new ArgumentException($"El documento {dniClean} ya tiene un acceso activo en otra ficha de cliente.");
        }

        var claveTemporal = GenerarClaveTemporal6Digitos();
        var hash = UsuarioPasswordHasher.CreateTemporaryHash(claveTemporal);

        var yaExiste = await conn.ExecuteScalarAsync<int>(
            new CommandDefinition(
                "SELECT COUNT(1) FROM CREDITO.ClientePortalAcceso WHERE PersonaId = @PersonaId;",
                new { PersonaId = personaId },
                tx,
                cancellationToken: cancellationToken)).ConfigureAwait(false) > 0;

        if (yaExiste)
        {
            await conn.ExecuteAsync(
                new CommandDefinition(
                    """
                    UPDATE CREDITO.ClientePortalAcceso
                    SET Dni = @Dni,
                        ClaveHash = @Hash,
                        DebeCambiarClave = CAST(1 AS bit),
                        Activo = CAST(1 AS bit),
                        IntentosFallidos = 0,
                        BloqueadoHasta = NULL,
                        UsuarioModId = @UsuarioId,
                        FechaMod = dbo.ufnFecha()
                    WHERE PersonaId = @PersonaId;
                    """,
                    new { Dni = dniClean, Hash = hash, UsuarioId = usuarioActorId, PersonaId = personaId },
                    tx,
                    cancellationToken: cancellationToken)).ConfigureAwait(false);
        }
        else
        {
            await conn.ExecuteAsync(
                new CommandDefinition(
                    """
                    INSERT INTO CREDITO.ClientePortalAcceso
                        (PersonaId, Dni, ClaveHash, DebeCambiarClave, Activo, IntentosFallidos, UsuarioRegId, FechaReg)
                    VALUES
                        (@PersonaId, @Dni, @Hash, CAST(1 AS bit), CAST(1 AS bit), 0, @UsuarioId, dbo.ufnFecha());
                    """,
                    new { PersonaId = personaId, Dni = dniClean, Hash = hash, UsuarioId = usuarioActorId },
                    tx,
                    cancellationToken: cancellationToken)).ConfigureAwait(false);
        }

        await tx.CommitAsync(cancellationToken).ConfigureAwait(false);

        return new PortalAccesoProvisionResponse(
            personaId,
            dniClean,
            persona.NombreCompleto,
            persona.Celular,
            claveTemporal,
            yaExiste
                ? "Clave temporal generada. El cliente deberá cambiarla al iniciar sesión."
                : "Acceso al Portal de Clientes habilitado. El cliente deberá cambiar su clave al iniciar sesión.");
    }

    public async Task<PortalAccesoEstadoDto> CambiarActivoAsync(
        int personaId,
        bool activo,
        int usuarioActorId,
        CancellationToken cancellationToken = default)
    {
        Ensure();
        await using var conn = new SqlConnection(_cs);
        await conn.OpenAsync(cancellationToken).ConfigureAwait(false);

        var affected = await conn.ExecuteAsync(
            new CommandDefinition(
                """
                UPDATE CREDITO.ClientePortalAcceso
                SET Activo = @Activo,
                    IntentosFallidos = CASE WHEN @Activo = 1 THEN 0 ELSE IntentosFallidos END,
                    BloqueadoHasta = CASE WHEN @Activo = 1 THEN NULL ELSE BloqueadoHasta END,
                    UsuarioModId = @UsuarioId,
                    FechaMod = dbo.ufnFecha()
                WHERE PersonaId = @PersonaId;
                """,
                new { Activo = activo, UsuarioId = usuarioActorId, PersonaId = personaId },
                cancellationToken: cancellationToken)).ConfigureAwait(false);

        if (affected == 0)
        {
            throw new KeyNotFoundException("El cliente aún no tiene acceso creado en el portal.");
        }

        return (await ObtenerEstadoAccesoAdminAsync(personaId, cancellationToken).ConfigureAwait(false))!;
    }

    public static string GenerarClaveTemporal6Digitos() =>
        RandomNumberGenerator.GetInt32(100_000, 1_000_000).ToString(CultureInfo.InvariantCulture);

    private static string NormalizarDni(string? raw) =>
        string.IsNullOrWhiteSpace(raw) ? string.Empty : raw.Trim().ToUpperInvariant();

    private static string? FormatDt(DateTime? dt) =>
        dt?.ToString("yyyy-MM-dd HH:mm", CultureInfo.InvariantCulture);

    private void Ensure()
    {
        if (string.IsNullOrWhiteSpace(_cs))
            throw new InvalidOperationException("Configure CreditoDatabase:ConnectionString.");
    }

    private sealed class AccesoLoginRow
    {
        public int PersonaId { get; init; }
        public string Dni { get; init; } = string.Empty;
        public string ClaveHash { get; init; } = string.Empty;
        public bool DebeCambiarClave { get; init; }
        public bool Activo { get; init; }
        public int IntentosFallidos { get; init; }
        public DateTime? BloqueadoHasta { get; init; }
        public DateTime Ahora { get; init; }
        public string NombreCompleto { get; init; } = string.Empty;
        public string? Celular { get; init; }
    }

    private sealed class EstadoAdminRow
    {
        public int PersonaId { get; init; }
        public string Dni { get; init; } = string.Empty;
        public string NombreCompleto { get; init; } = string.Empty;
        public string? Celular { get; init; }
        public bool TieneAcceso { get; init; }
        public bool Activo { get; init; }
        public bool DebeCambiarClave { get; init; }
        public bool Bloqueado { get; init; }
        public DateTime? BloqueadoHasta { get; init; }
        public DateTime? UltimoAcceso { get; init; }
        public DateTime? FechaCambioClave { get; init; }
    }
}
