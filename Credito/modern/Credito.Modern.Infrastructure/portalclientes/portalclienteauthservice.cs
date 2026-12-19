using System.Globalization;
using Credito.Modern.Application.PortalClientes;
using Credito.Modern.Infrastructure.Auth;
using Dapper;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Options;

namespace Credito.Modern.Infrastructure.PortalClientes;

/// <summary>
/// Autenticación del Portal de Clientes.
/// Modelo: el personal habilita → código de activación de un solo uso (72 h) → el cliente crea su PIN de 6 dígitos
/// → ingresos posteriores con DNI + PIN. Reglas de credenciales en <see cref="PortalCredencialPolicy"/>.
/// </summary>
public sealed class PortalClienteAuthService(IOptions<SqlDatabaseOptions> options)
    : IPortalClienteAuthService
{
    private const string MensajeCredencialesGenerico =
        "DNI o PIN incorrectos, o tu acceso aún no está activado.";

    private const string MensajeCodigoGenerico =
        "El código no es válido o ya venció. Pide uno nuevo en tu agencia.";

    /// <summary>
    /// Hash de relleno para igualar el tiempo de respuesta cuando el DNI no existe o el acceso aún no tiene PIN
    /// (evita enumerar clientes midiendo latencia).
    /// </summary>
    private static readonly string HashRelleno = UsuarioPasswordHasher.CreateHash("relleno-portal-cliente");

    private readonly string _cs = options.Value.ConnectionString;

    public async Task<PortalClienteAuthResult> AutenticarAsync(
        string dni,
        string clave,
        CancellationToken cancellationToken = default)
    {
        Ensure();
        var dniClean = PortalCredencialPolicy.NormalizarDocumento(dni);
        if (string.IsNullOrEmpty(dniClean) || string.IsNullOrEmpty(clave))
        {
            return new PortalClienteAuthResult(false, "Ingresa tu DNI y tu PIN.", 400, null);
        }

        await using var conn = new SqlConnection(_cs);
        await conn.OpenAsync(cancellationToken).ConfigureAwait(false);

        var row = await ObtenerFilaAsync(conn, dniClean, cancellationToken).ConfigureAwait(false);

        if (row is null || string.IsNullOrEmpty(row.ClaveHash))
        {
            // Sin cuenta o sin PIN todavía: mismo costo y mismo mensaje que una clave incorrecta.
            UsuarioPasswordHasher.Verify(HashRelleno, clave, out _);
            return new PortalClienteAuthResult(false, MensajeCredencialesGenerico, 401, null);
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
                $"Acceso bloqueado temporalmente por intentos fallidos. Intenta en {minutos} minuto(s) o pide restablecer tu acceso en la agencia.",
                429,
                null);
        }

        if (!UsuarioPasswordHasher.Verify(row.ClaveHash, clave, out _))
        {
            var baseIntentos = row.BloqueadoHasta.HasValue && row.BloqueadoHasta.Value <= row.Ahora
                ? 0
                : row.IntentosFallidos;
            var nuevosIntentos = baseIntentos + 1;
            var bloquear = nuevosIntentos >= PortalCredencialPolicy.MaxIntentosPin;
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
                        MinBloq = PortalCredencialPolicy.MinutosBloqueoPin,
                        row.PersonaId,
                    },
                    cancellationToken: cancellationToken)).ConfigureAwait(false);

            if (bloquear)
            {
                await RegistrarEventoAsync(conn, null, row.PersonaId, "BLOQUEADO", null,
                    "Intentos de PIN agotados", cancellationToken).ConfigureAwait(false);
            }

            var msg = bloquear
                ? $"Se superó el límite de intentos. Acceso bloqueado por {PortalCredencialPolicy.MinutosBloqueoPin} minutos."
                : MensajeCredencialesGenerico;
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

        return new PortalClienteAuthResult(true, null, 200, row.ToPerfil());
    }

    public async Task<PortalClienteAuthResult> ActivarAsync(
        string dni,
        string codigo,
        string pin,
        CancellationToken cancellationToken = default)
    {
        Ensure();
        var dniClean = PortalCredencialPolicy.NormalizarDocumento(dni);
        if (string.IsNullOrEmpty(dniClean))
        {
            return new PortalClienteAuthResult(false, "Ingresa tu DNI.", 400, null);
        }

        var formaCodigo = PortalCredencialPolicy.ValidarFormaCodigo(codigo);
        if (formaCodigo is not null)
        {
            return new PortalClienteAuthResult(false, formaCodigo, 400, null);
        }

        var errorPin = PortalCredencialPolicy.ValidarPin(pin, dniClean);
        if (errorPin is not null)
        {
            return new PortalClienteAuthResult(false, errorPin, 400, null);
        }

        await using var conn = new SqlConnection(_cs);
        await conn.OpenAsync(cancellationToken).ConfigureAwait(false);

        var row = await ObtenerFilaAsync(conn, dniClean, cancellationToken).ConfigureAwait(false);

        if (row is null || string.IsNullOrEmpty(row.CodigoActivacionHash))
        {
            UsuarioPasswordHasher.Verify(HashRelleno, codigo, out _);
            return new PortalClienteAuthResult(false, MensajeCodigoGenerico, 401, null);
        }

        if (!row.Activo)
        {
            return new PortalClienteAuthResult(
                false,
                "Tu acceso al portal está desactivado. Comunícate con tu oficina.",
                403,
                null);
        }

        if (row.CodigoActivacionExpira is null || row.CodigoActivacionExpira.Value <= row.Ahora)
        {
            UsuarioPasswordHasher.Verify(HashRelleno, codigo, out _);
            return new PortalClienteAuthResult(false, MensajeCodigoGenerico, 401, null);
        }

        if (!UsuarioPasswordHasher.Verify(row.CodigoActivacionHash, codigo, out _))
        {
            var intentos = row.CodigoActivacionIntentos + 1;
            var invalidar = intentos >= PortalCredencialPolicy.MaxIntentosCodigo;
            await conn.ExecuteAsync(
                new CommandDefinition(
                    """
                    UPDATE CREDITO.ClientePortalAcceso
                    SET CodigoActivacionIntentos = @Intentos,
                        CodigoActivacionHash = CASE WHEN @Invalidar = 1 THEN NULL ELSE CodigoActivacionHash END,
                        CodigoActivacionExpira = CASE WHEN @Invalidar = 1 THEN NULL ELSE CodigoActivacionExpira END
                    WHERE PersonaId = @PersonaId;
                    """,
                    new { Intentos = intentos, Invalidar = invalidar ? 1 : 0, row.PersonaId },
                    cancellationToken: cancellationToken)).ConfigureAwait(false);

            if (invalidar)
            {
                await RegistrarEventoAsync(conn, null, row.PersonaId, "CODIGO_INVALIDADO", null,
                    "Intentos de código agotados", cancellationToken).ConfigureAwait(false);
                return new PortalClienteAuthResult(
                    false,
                    "Se superó el límite de intentos con este código. Pide uno nuevo en tu agencia.",
                    429,
                    null);
            }

            return new PortalClienteAuthResult(false, MensajeCodigoGenerico, 401, null);
        }

        // Un solo uso: la condición sobre el hash garantiza que dos activaciones simultáneas no pasen ambas.
        var afectadas = await conn.ExecuteAsync(
            new CommandDefinition(
                """
                UPDATE CREDITO.ClientePortalAcceso
                SET ClaveHash = @Hash,
                    DebeCambiarClave = CAST(0 AS bit),
                    CodigoActivacionHash = NULL,
                    CodigoActivacionExpira = NULL,
                    CodigoActivacionIntentos = 0,
                    IntentosFallidos = 0,
                    BloqueadoHasta = NULL,
                    ActivadoEn = dbo.ufnFecha(),
                    FechaCambioClave = dbo.ufnFecha(),
                    UltimoAcceso = dbo.ufnFecha(),
                    FechaMod = dbo.ufnFecha()
                WHERE PersonaId = @PersonaId
                  AND CodigoActivacionHash = @CodigoHash;
                """,
                new
                {
                    Hash = UsuarioPasswordHasher.CreateHash(pin),
                    row.PersonaId,
                    CodigoHash = row.CodigoActivacionHash,
                },
                cancellationToken: cancellationToken)).ConfigureAwait(false);

        if (afectadas != 1)
        {
            return new PortalClienteAuthResult(false, MensajeCodigoGenerico, 401, null);
        }

        await RegistrarEventoAsync(conn, null, row.PersonaId, "ACTIVADO", null, null, cancellationToken)
            .ConfigureAwait(false);

        return new PortalClienteAuthResult(true, null, 200, row.ToPerfil() with { DebeCambiarClave = false });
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
                  AND a.Activo = CAST(1 AS bit)
                  AND a.ClaveHash IS NOT NULL;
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
            throw new ArgumentException("Ingresa tu PIN actual.");

        await using var conn = new SqlConnection(_cs);
        await conn.OpenAsync(cancellationToken).ConfigureAwait(false);

        var row = await conn.QueryFirstOrDefaultAsync<(string Dni, string? ClaveHash, bool Activo)>(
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

        var errorPin = PortalCredencialPolicy.ValidarPin(nuevaClave, row.Dni);
        if (errorPin is not null)
        {
            throw new ArgumentException(errorPin);
        }

        if (!UsuarioPasswordHasher.Verify(row.ClaveHash, claveActual, out _))
        {
            throw new ArgumentException("El PIN actual es incorrecto.");
        }

        if (string.Equals(claveActual, nuevaClave, StringComparison.Ordinal))
        {
            throw new ArgumentException("El PIN nuevo debe ser distinto al actual.");
        }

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
                new { Hash = UsuarioPasswordHasher.CreateHash(nuevaClave), PersonaId = personaId },
                cancellationToken: cancellationToken)).ConfigureAwait(false);

        await RegistrarEventoAsync(conn, null, personaId, "PIN_CAMBIADO", null, null, cancellationToken)
            .ConfigureAwait(false);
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
                    a.FechaCambioClave,
                    CASE WHEN a.PersonaId IS NOT NULL AND a.ClaveHash IS NULL
                         THEN CAST(1 AS bit) ELSE CAST(0 AS bit) END AS PendienteActivacion,
                    a.CodigoActivacionExpira,
                    dbo.ufnFecha() AS Ahora
                FROM MAESTRO.Persona AS p
                LEFT JOIN CREDITO.ClientePortalAcceso AS a ON a.PersonaId = p.PersonaId
                WHERE p.PersonaId = @PersonaId;
                """,
                new { PersonaId = personaId },
                cancellationToken: cancellationToken)).ConfigureAwait(false);

        if (row is null) return null;

        var codigoVencido = row.PendienteActivacion
            && (row.CodigoActivacionExpira is null || row.CodigoActivacionExpira.Value <= row.Ahora);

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
            FormatDt(row.FechaCambioClave),
            row.PendienteActivacion,
            row.PendienteActivacion ? FormatDt(row.CodigoActivacionExpira) : null,
            codigoVencido);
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

        var dniClean = PortalCredencialPolicy.NormalizarDocumento(persona.Dni);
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

        var codigo = PortalCredencialPolicy.GenerarCodigoActivacion();
        var codigoHash = UsuarioPasswordHasher.CreateHash(codigo);

        var ahora = await conn.ExecuteScalarAsync<DateTime>(
            new CommandDefinition("SELECT dbo.ufnFecha();", transaction: tx, cancellationToken: cancellationToken))
            .ConfigureAwait(false);
        var expira = ahora.AddHours(PortalCredencialPolicy.HorasVigenciaCodigo);

        var yaExiste = await conn.ExecuteScalarAsync<int>(
            new CommandDefinition(
                "SELECT COUNT(1) FROM CREDITO.ClientePortalAcceso WHERE PersonaId = @PersonaId;",
                new { PersonaId = personaId },
                tx,
                cancellationToken: cancellationToken)).ConfigureAwait(false) > 0;

        if (yaExiste)
        {
            // Restablecer: el PIN anterior deja de servir; el cliente vuelve a activar con el código nuevo.
            await conn.ExecuteAsync(
                new CommandDefinition(
                    """
                    UPDATE CREDITO.ClientePortalAcceso
                    SET Dni = @Dni,
                        ClaveHash = NULL,
                        DebeCambiarClave = CAST(1 AS bit),
                        Activo = CAST(1 AS bit),
                        IntentosFallidos = 0,
                        BloqueadoHasta = NULL,
                        CodigoActivacionHash = @CodigoHash,
                        CodigoActivacionExpira = @Expira,
                        CodigoActivacionIntentos = 0,
                        UsuarioModId = @UsuarioId,
                        FechaMod = dbo.ufnFecha()
                    WHERE PersonaId = @PersonaId;
                    """,
                    new
                    {
                        Dni = dniClean,
                        CodigoHash = codigoHash,
                        Expira = expira,
                        UsuarioId = usuarioActorId,
                        PersonaId = personaId,
                    },
                    tx,
                    cancellationToken: cancellationToken)).ConfigureAwait(false);
        }
        else
        {
            await conn.ExecuteAsync(
                new CommandDefinition(
                    """
                    INSERT INTO CREDITO.ClientePortalAcceso
                        (PersonaId, Dni, ClaveHash, DebeCambiarClave, Activo, IntentosFallidos,
                         CodigoActivacionHash, CodigoActivacionExpira, CodigoActivacionIntentos,
                         UsuarioRegId, FechaReg)
                    VALUES
                        (@PersonaId, @Dni, NULL, CAST(1 AS bit), CAST(1 AS bit), 0,
                         @CodigoHash, @Expira, 0,
                         @UsuarioId, dbo.ufnFecha());
                    """,
                    new
                    {
                        PersonaId = personaId,
                        Dni = dniClean,
                        CodigoHash = codigoHash,
                        Expira = expira,
                        UsuarioId = usuarioActorId,
                    },
                    tx,
                    cancellationToken: cancellationToken)).ConfigureAwait(false);
        }

        await RegistrarEventoAsync(
            conn,
            tx,
            personaId,
            yaExiste ? "RESTABLECIDO" : "HABILITADO",
            usuarioActorId,
            null,
            cancellationToken).ConfigureAwait(false);

        await tx.CommitAsync(cancellationToken).ConfigureAwait(false);

        return new PortalAccesoProvisionResponse(
            personaId,
            dniClean,
            persona.NombreCompleto,
            persona.Celular,
            codigo,
            FormatDt(expira)!,
            yaExiste
                ? "Acceso restablecido. El PIN anterior ya no sirve: el cliente debe activar con el código nuevo."
                : "Acceso habilitado. El cliente activa su acceso con el código y crea su PIN.");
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

        await RegistrarEventoAsync(
            conn, null, personaId, activo ? "REACTIVADO" : "DESACTIVADO", usuarioActorId, null, cancellationToken)
            .ConfigureAwait(false);

        return (await ObtenerEstadoAccesoAdminAsync(personaId, cancellationToken).ConfigureAwait(false))!;
    }

    private static async Task<AccesoLoginRow?> ObtenerFilaAsync(
        SqlConnection conn,
        string dniClean,
        CancellationToken cancellationToken) =>
        await conn.QueryFirstOrDefaultAsync<AccesoLoginRow>(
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
                    a.CodigoActivacionHash,
                    a.CodigoActivacionExpira,
                    a.CodigoActivacionIntentos,
                    dbo.ufnFecha() AS Ahora,
                    ISNULL(NULLIF(LTRIM(RTRIM(p.NombreCompleto)), N''), a.Dni) AS NombreCompleto,
                    NULLIF(LTRIM(RTRIM(p.Celular1)), N'') AS Celular
                FROM CREDITO.ClientePortalAcceso AS a
                INNER JOIN MAESTRO.Persona AS p ON p.PersonaId = a.PersonaId
                WHERE a.Dni = @Dni;
                """,
                new { Dni = dniClean },
                cancellationToken: cancellationToken)).ConfigureAwait(false);

    private static Task RegistrarEventoAsync(
        SqlConnection conn,
        SqlTransaction? tx,
        int personaId,
        string evento,
        int? usuarioId,
        string? detalle,
        CancellationToken cancellationToken) =>
        conn.ExecuteAsync(
            new CommandDefinition(
                """
                INSERT INTO CREDITO.ClientePortalAccesoLog (PersonaId, Evento, UsuarioId, Detalle)
                VALUES (@PersonaId, @Evento, @UsuarioId, @Detalle);
                """,
                new { PersonaId = personaId, Evento = evento, UsuarioId = usuarioId, Detalle = detalle },
                tx,
                cancellationToken: cancellationToken));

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
        public string? ClaveHash { get; init; }
        public bool DebeCambiarClave { get; init; }
        public bool Activo { get; init; }
        public int IntentosFallidos { get; init; }
        public DateTime? BloqueadoHasta { get; init; }
        public string? CodigoActivacionHash { get; init; }
        public DateTime? CodigoActivacionExpira { get; init; }
        public int CodigoActivacionIntentos { get; init; }
        public DateTime Ahora { get; init; }
        public string NombreCompleto { get; init; } = string.Empty;
        public string? Celular { get; init; }

        public PortalClientePerfilDto ToPerfil() =>
            new(PersonaId, Dni, NombreCompleto, Celular, DebeCambiarClave);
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
        public bool PendienteActivacion { get; init; }
        public DateTime? CodigoActivacionExpira { get; init; }
        public DateTime Ahora { get; init; }
    }
}
