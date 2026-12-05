using System.Data;
using Credito.Modern.Application.Cobranzas;
using Dapper;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Options;

namespace Credito.Modern.Infrastructure.Cobranzas;

public sealed class CobranzaAlertaService(
    IOptions<SqlDatabaseOptions> options,
    IControlCobranzaDiariaReadService planPagoRead) : ICobranzaAlertaService
{
    private readonly string _connectionString = options.Value.ConnectionString;

    public async Task<CobranzaAlertaSyncResult> SincronizarAsync(
        DateOnly fechaCorte,
        DateOnly fechaIni,
        int? oficinaId,
        int? gestorId,
        int usuarioId,
        CancellationToken cancellationToken = default)
    {
        EnsureConnection();
        if (usuarioId < 1)
        {
            throw new ArgumentOutOfRangeException(nameof(usuarioId));
        }

        var rows = await planPagoRead
            .ObtenerPlanPagoRangoAsync(fechaIni, fechaCorte, oficinaId, gestorId, cancellationToken)
            .ConfigureAwait(false);

        var matriz = ControlCobranzaDiariaBuilder.Build(
            rows,
            fechaIni,
            fechaCorte,
            fechaCorte,
            esCentral: true,
            oficinaSesionId: oficinaId ?? 0,
            oficinaFiltro: oficinaId,
            gestorFiltro: gestorId,
            generadoEn: DateTimeOffset.UtcNow);

        var candidatas = CobranzaAlertaRules.DerivarCandidatas(matriz.Filas);
        var clavesActivas = new HashSet<string>(
            candidatas.Select(c => Key(c.CreditoId, c.Tipo)),
            StringComparer.OrdinalIgnoreCase);
        var creditosEvaluados = new HashSet<int>(matriz.Filas.Select(f => f.CreditoId));
        var hoy = DateOnly.FromDateTime(DateTime.Now);
        var puedeAutoResolver = CobranzaAlertaRules.PermiteAutoResolver(fechaCorte, hoy);

        await using var connection = new SqlConnection(_connectionString);
        await connection.OpenAsync(cancellationToken).ConfigureAwait(false);
        await using var tx = (SqlTransaction)await connection
            .BeginTransactionAsync(cancellationToken)
            .ConfigureAwait(false);

        try
        {
            // Cargar activas por CreditoId evaluado (sin filtro sede/gestor) para respetar
            // UX_CobranzaAlerta_Activa global y no insertar duplicados ni auto-resolver fuera de alcance.
            List<AlertaActivaRow> activas;
            if (creditosEvaluados.Count < 1)
            {
                activas = [];
            }
            else
            {
                activas = (await connection.QueryAsync<AlertaActivaRow>(
                    new CommandDefinition(
                        """
                        SELECT CobranzaAlertaId, CreditoId, Tipo, Prioridad, Estado,
                               RachaIncumplimiento, RachaSinPago, AtrasoAcumulado
                        FROM CREDITO.CobranzaAlerta WITH (UPDLOCK, HOLDLOCK)
                        WHERE Estado IN (N'ABIERTA', N'EN_GESTION')
                          AND CreditoId IN @CreditoIds;
                        """,
                        new { CreditoIds = creditosEvaluados.ToArray() },
                        transaction: tx,
                        cancellationToken: cancellationToken)).ConfigureAwait(false)).AsList();
            }

            var porClave = activas.ToDictionary(
                a => Key(a.CreditoId, a.Tipo),
                StringComparer.OrdinalIgnoreCase);

            var creadas = 0;
            var actualizadas = 0;
            var autoResueltas = 0;

            foreach (var c in candidatas)
            {
                var k = Key(c.CreditoId, c.Tipo);
                if (porClave.TryGetValue(k, out var existente))
                {
                    var cambiaPrio = CobranzaAlertaRules.DebeEscalarPrioridad(
                        existente.Prioridad, c.Prioridad);
                    var cambiaMetricas =
                        existente.RachaIncumplimiento != c.RachaIncumplimiento
                        || existente.RachaSinPago != c.RachaSinPago
                        || existente.AtrasoAcumulado != c.AtrasoAcumulado
                        || !string.Equals(existente.Prioridad, c.Prioridad, StringComparison.OrdinalIgnoreCase);

                    if (cambiaMetricas || cambiaPrio)
                    {
                        await connection.ExecuteAsync(
                            new CommandDefinition(
                                """
                                UPDATE CREDITO.CobranzaAlerta
                                SET Prioridad = @Prioridad,
                                    FechaCorte = @FechaCorte,
                                    RachaIncumplimiento = @RachaIncumplimiento,
                                    RachaSinPago = @RachaSinPago,
                                    AtrasoAcumulado = @AtrasoAcumulado,
                                    GestorId = @GestorId,
                                    OficinaId = @OficinaId,
                                    FechaMod = SYSUTCDATETIME(),
                                    UsuarioModId = @UsuarioId
                                WHERE CobranzaAlertaId = @Id;
                                """,
                                new
                                {
                                    Id = existente.CobranzaAlertaId,
                                    Prioridad = cambiaPrio || OrdenPrio(c.Prioridad) >= OrdenPrio(existente.Prioridad)
                                        ? c.Prioridad
                                        : existente.Prioridad,
                                    FechaCorte = fechaCorte.ToDateTime(TimeOnly.MinValue),
                                    c.RachaIncumplimiento,
                                    c.RachaSinPago,
                                    c.AtrasoAcumulado,
                                    c.GestorId,
                                    c.OficinaId,
                                    UsuarioId = usuarioId,
                                },
                                transaction: tx,
                                cancellationToken: cancellationToken)).ConfigureAwait(false);
                        actualizadas++;
                    }
                }
                else
                {
                    await connection.ExecuteAsync(
                        new CommandDefinition(
                            """
                            INSERT INTO CREDITO.CobranzaAlerta (
                                CreditoId, OficinaId, GestorId, Tipo, Prioridad, Estado,
                                FechaCorte, RachaIncumplimiento, RachaSinPago, AtrasoAcumulado,
                                ResponsableUsuarioId, UsuarioAltaId
                            )
                            VALUES (
                                @CreditoId, @OficinaId, @GestorId, @Tipo, @Prioridad, N'ABIERTA',
                                @FechaCorte, @RachaIncumplimiento, @RachaSinPago, @AtrasoAcumulado,
                                @GestorId, @UsuarioId
                            );
                            """,
                            new
                            {
                                c.CreditoId,
                                c.OficinaId,
                                c.GestorId,
                                c.Tipo,
                                c.Prioridad,
                                FechaCorte = fechaCorte.ToDateTime(TimeOnly.MinValue),
                                c.RachaIncumplimiento,
                                c.RachaSinPago,
                                c.AtrasoAcumulado,
                                UsuarioId = usuarioId,
                            },
                            transaction: tx,
                            cancellationToken: cancellationToken)).ConfigureAwait(false);
                    creadas++;
                }
            }

            foreach (var a in activas)
            {
                if (!puedeAutoResolver
                    || !CobranzaAlertaRules.DebeAutoResolver(
                        a.CreditoId, a.Tipo, creditosEvaluados, clavesActivas))
                {
                    continue;
                }

                await connection.ExecuteAsync(
                    new CommandDefinition(
                        """
                        UPDATE CREDITO.CobranzaAlerta
                        SET Estado = N'RESUELTA',
                            FechaResolucion = SYSUTCDATETIME(),
                            UsuarioResolucionId = @UsuarioId,
                            MotivoResolucion = N'AUTO_CONDICION',
                            FechaMod = SYSUTCDATETIME(),
                            UsuarioModId = @UsuarioId
                        WHERE CobranzaAlertaId = @Id
                          AND Estado IN (N'ABIERTA', N'EN_GESTION');

                        INSERT INTO CREDITO.CobranzaAlertaGestion (
                            CobranzaAlertaId, EstadoAnterior, EstadoNuevo, Comentario, UsuarioRegId
                        )
                        VALUES (
                            @Id, @EstadoAnterior, N'RESUELTA',
                            N'Resuelta automáticamente: la condición financiera ya no aplica al corte.',
                            @UsuarioId
                        );
                        """,
                        new
                        {
                            Id = a.CobranzaAlertaId,
                            EstadoAnterior = a.Estado,
                            UsuarioId = usuarioId,
                        },
                        transaction: tx,
                        cancellationToken: cancellationToken)).ConfigureAwait(false);
                autoResueltas++;
            }

            await tx.CommitAsync(cancellationToken).ConfigureAwait(false);

            var activasFinal = await ContarActivasAsync(connection, oficinaId, gestorId, cancellationToken)
                .ConfigureAwait(false);

            return new CobranzaAlertaSyncResult(
                true,
                creadas,
                actualizadas,
                autoResueltas,
                activasFinal,
                fechaCorte.ToString("yyyy-MM-dd"),
                null);
        }
        catch
        {
            await tx.RollbackAsync(cancellationToken).ConfigureAwait(false);
            throw;
        }
    }

    public async Task<IReadOnlyList<CobranzaAlertaRow>> ListarActivasAsync(
        DateOnly? fechaCorte,
        int? oficinaId,
        int? gestorId,
        string? prioridad,
        string? estado,
        CancellationToken cancellationToken = default)
    {
        EnsureConnection();

        const string sql = """
            SELECT
                a.CobranzaAlertaId,
                a.CreditoId,
                c.PersonaId,
                ISNULL(per.NombreCompleto, N'') AS Cliente,
                per.NumeroDocumento AS Documento,
                a.OficinaId,
                o.Denominacion AS Oficina,
                a.GestorId,
                ug.NombreUsuario AS Gestor,
                a.Tipo,
                a.Prioridad,
                a.Estado,
                a.FechaCorte,
                a.RachaIncumplimiento,
                a.RachaSinPago,
                a.AtrasoAcumulado,
                a.ResponsableUsuarioId,
                ur.NombreUsuario AS Responsable,
                a.FechaCompromiso,
                a.Comentario,
                a.FechaAlta,
                (
                    SELECT COUNT(1)
                    FROM CREDITO.CobranzaAlertaGestion g
                    WHERE g.CobranzaAlertaId = a.CobranzaAlertaId
                ) AS GestionesCount
            FROM CREDITO.CobranzaAlerta AS a
            INNER JOIN CREDITO.Credito AS c ON c.CreditoId = a.CreditoId
            INNER JOIN MAESTRO.Persona AS per ON per.PersonaId = c.PersonaId
            INNER JOIN MAESTRO.Oficina AS o ON o.OficinaId = a.OficinaId
            LEFT JOIN MAESTRO.Usuario AS ug ON ug.UsuarioId = a.GestorId
            LEFT JOIN MAESTRO.Usuario AS ur ON ur.UsuarioId = a.ResponsableUsuarioId
            WHERE (@Estado IS NULL AND a.Estado IN (N'ABIERTA', N'EN_GESTION')
                   OR (@Estado IS NOT NULL AND a.Estado = @Estado))
              AND (@OficinaId IS NULL OR a.OficinaId = @OficinaId)
              AND (@GestorId IS NULL OR a.GestorId = @GestorId)
              AND (@Prioridad IS NULL OR a.Prioridad = @Prioridad)
              AND (@FechaCorte IS NULL OR a.FechaCorte = @FechaCorte)
            ORDER BY
                CASE a.Prioridad
                    WHEN N'CRITICO' THEN 4
                    WHEN N'ALTO' THEN 3
                    WHEN N'MODERADO' THEN 2
                    WHEN N'PREVENTIVO' THEN 1
                    ELSE 0
                END DESC,
                a.RachaIncumplimiento DESC,
                a.AtrasoAcumulado DESC,
                per.NombreCompleto;
            """;

        await using var connection = new SqlConnection(_connectionString);
        var list = await connection.QueryAsync<CobranzaAlertaRow>(
            new CommandDefinition(
                sql,
                new
                {
                    OficinaId = oficinaId is >= 1 ? oficinaId : null,
                    GestorId = gestorId is >= 1 ? gestorId : null,
                    Prioridad = string.IsNullOrWhiteSpace(prioridad) ? null : prioridad.Trim().ToUpperInvariant(),
                    Estado = string.IsNullOrWhiteSpace(estado) ? null : estado.Trim().ToUpperInvariant(),
                    FechaCorte = fechaCorte?.ToDateTime(TimeOnly.MinValue),
                },
                cancellationToken: cancellationToken)).ConfigureAwait(false);

        return list.AsList();
    }

    public async Task<CobranzaAlertaRow?> ObtenerAsync(
        int cobranzaAlertaId,
        CancellationToken cancellationToken = default)
    {
        var rows = await ListarPorIdAsync(cobranzaAlertaId, cancellationToken).ConfigureAwait(false);
        return rows.FirstOrDefault();
    }

    public async Task<IReadOnlyList<CobranzaAlertaGestionRow>> ListarGestionesAsync(
        int cobranzaAlertaId,
        CancellationToken cancellationToken = default)
    {
        EnsureConnection();
        await using var connection = new SqlConnection(_connectionString);
        var rows = await connection.QueryAsync<CobranzaAlertaGestionRow>(
            new CommandDefinition(
                """
                SELECT
                    g.CobranzaAlertaGestionId,
                    g.CobranzaAlertaId,
                    g.EstadoAnterior,
                    g.EstadoNuevo,
                    g.Comentario,
                    g.FechaCompromiso,
                    g.EvidenciaUrl,
                    g.FechaReg,
                    g.UsuarioRegId,
                    u.NombreUsuario AS UsuarioReg
                FROM CREDITO.CobranzaAlertaGestion AS g
                LEFT JOIN MAESTRO.Usuario AS u ON u.UsuarioId = g.UsuarioRegId
                WHERE g.CobranzaAlertaId = @Id
                ORDER BY g.FechaReg DESC, g.CobranzaAlertaGestionId DESC;
                """,
                new { Id = cobranzaAlertaId },
                cancellationToken: cancellationToken)).ConfigureAwait(false);
        return rows.AsList();
    }

    public async Task<(CobranzaAlertaRow? Alerta, string? Error)> RegistrarGestionAsync(
        int cobranzaAlertaId,
        int usuarioId,
        string estadoNuevo,
        string comentario,
        DateOnly? fechaCompromiso,
        string? evidenciaUrl,
        CancellationToken cancellationToken = default)
    {
        EnsureConnection();
        if (usuarioId < 1)
        {
            return (null, "Usuario inválido.");
        }

        var comentarioNorm = (comentario ?? string.Empty).Trim();
        if (comentarioNorm.Length < 3)
        {
            return (null, "El comentario de gestión es obligatorio (mín. 3 caracteres).");
        }

        if (comentarioNorm.Length > 500)
        {
            return (null, "El comentario no puede superar 500 caracteres.");
        }

        var estadoNorm = (estadoNuevo ?? string.Empty).Trim().ToUpperInvariant();
        if (estadoNorm is not (
            CobranzaAlertaRules.EstadoAbierta
            or CobranzaAlertaRules.EstadoEnGestion
            or CobranzaAlertaRules.EstadoResuelta))
        {
            return (null, "Estado inválido. Use ABIERTA, EN_GESTION o RESUELTA.");
        }

        var evidencia = string.IsNullOrWhiteSpace(evidenciaUrl)
            ? null
            : evidenciaUrl.Trim();
        if (evidencia is { Length: > 500 })
        {
            return (null, "La URL de evidencia no puede superar 500 caracteres.");
        }

        await using var connection = new SqlConnection(_connectionString);
        await connection.OpenAsync(cancellationToken).ConfigureAwait(false);
        await using var tx = (SqlTransaction)await connection
            .BeginTransactionAsync(cancellationToken)
            .ConfigureAwait(false);

        try
        {
            var actual = await connection.QuerySingleOrDefaultAsync<AlertaActivaRow>(
                new CommandDefinition(
                    """
                    SELECT CobranzaAlertaId, CreditoId, Tipo, Prioridad, Estado,
                           RachaIncumplimiento, RachaSinPago, AtrasoAcumulado
                    FROM CREDITO.CobranzaAlerta WITH (UPDLOCK, HOLDLOCK)
                    WHERE CobranzaAlertaId = @Id;
                    """,
                    new { Id = cobranzaAlertaId },
                    transaction: tx,
                    cancellationToken: cancellationToken)).ConfigureAwait(false);

            if (actual is null)
            {
                await tx.RollbackAsync(cancellationToken).ConfigureAwait(false);
                return (null, "No existe la alerta indicada.");
            }

            if (!CobranzaAlertaRules.PuedeTransicionar(actual.Estado, estadoNorm))
            {
                await tx.RollbackAsync(cancellationToken).ConfigureAwait(false);
                return (null, $"No se puede pasar de {actual.Estado} a {estadoNorm}.");
            }

            var resuelta = estadoNorm == CobranzaAlertaRules.EstadoResuelta;

            await connection.ExecuteAsync(
                new CommandDefinition(
                    """
                    UPDATE CREDITO.CobranzaAlerta
                    SET Estado = @EstadoNuevo,
                        Comentario = @Comentario,
                        FechaCompromiso = @FechaCompromiso,
                        ResponsableUsuarioId = COALESCE(ResponsableUsuarioId, @UsuarioId),
                        FechaResolucion = CASE WHEN @Resuelta = 1 THEN SYSUTCDATETIME() ELSE FechaResolucion END,
                        UsuarioResolucionId = CASE WHEN @Resuelta = 1 THEN @UsuarioId ELSE UsuarioResolucionId END,
                        MotivoResolucion = CASE WHEN @Resuelta = 1 THEN N'MANUAL' ELSE MotivoResolucion END,
                        FechaMod = SYSUTCDATETIME(),
                        UsuarioModId = @UsuarioId
                    WHERE CobranzaAlertaId = @Id;

                    INSERT INTO CREDITO.CobranzaAlertaGestion (
                        CobranzaAlertaId, EstadoAnterior, EstadoNuevo, Comentario,
                        FechaCompromiso, EvidenciaUrl, UsuarioRegId
                    )
                    VALUES (
                        @Id, @EstadoAnterior, @EstadoNuevo, @Comentario,
                        @FechaCompromiso, @EvidenciaUrl, @UsuarioId
                    );
                    """,
                    new
                    {
                        Id = cobranzaAlertaId,
                        EstadoAnterior = actual.Estado,
                        EstadoNuevo = estadoNorm,
                        Comentario = comentarioNorm,
                        FechaCompromiso = fechaCompromiso?.ToDateTime(TimeOnly.MinValue),
                        EvidenciaUrl = evidencia,
                        UsuarioId = usuarioId,
                        Resuelta = resuelta ? 1 : 0,
                    },
                    transaction: tx,
                    cancellationToken: cancellationToken)).ConfigureAwait(false);

            await tx.CommitAsync(cancellationToken).ConfigureAwait(false);
        }
        catch
        {
            await tx.RollbackAsync(cancellationToken).ConfigureAwait(false);
            throw;
        }

        var refreshed = await ObtenerAsync(cobranzaAlertaId, cancellationToken).ConfigureAwait(false);
        return (refreshed, null);
    }

    private async Task<IReadOnlyList<CobranzaAlertaRow>> ListarPorIdAsync(
        int id,
        CancellationToken cancellationToken)
    {
        EnsureConnection();
        await using var connection = new SqlConnection(_connectionString);
        var rows = await connection.QueryAsync<CobranzaAlertaRow>(
            new CommandDefinition(
                """
                SELECT
                    a.CobranzaAlertaId,
                    a.CreditoId,
                    c.PersonaId,
                    ISNULL(per.NombreCompleto, N'') AS Cliente,
                    per.NumeroDocumento AS Documento,
                    a.OficinaId,
                    o.Denominacion AS Oficina,
                    a.GestorId,
                    ug.NombreUsuario AS Gestor,
                    a.Tipo,
                    a.Prioridad,
                    a.Estado,
                    a.FechaCorte,
                    a.RachaIncumplimiento,
                    a.RachaSinPago,
                    a.AtrasoAcumulado,
                    a.ResponsableUsuarioId,
                    ur.NombreUsuario AS Responsable,
                    a.FechaCompromiso,
                    a.Comentario,
                    a.FechaAlta,
                    (
                        SELECT COUNT(1)
                        FROM CREDITO.CobranzaAlertaGestion g
                        WHERE g.CobranzaAlertaId = a.CobranzaAlertaId
                    ) AS GestionesCount
                FROM CREDITO.CobranzaAlerta AS a
                INNER JOIN CREDITO.Credito AS c ON c.CreditoId = a.CreditoId
                INNER JOIN MAESTRO.Persona AS per ON per.PersonaId = c.PersonaId
                INNER JOIN MAESTRO.Oficina AS o ON o.OficinaId = a.OficinaId
                LEFT JOIN MAESTRO.Usuario AS ug ON ug.UsuarioId = a.GestorId
                LEFT JOIN MAESTRO.Usuario AS ur ON ur.UsuarioId = a.ResponsableUsuarioId
                WHERE a.CobranzaAlertaId = @Id;
                """,
                new { Id = id },
                cancellationToken: cancellationToken)).ConfigureAwait(false);
        return rows.AsList();
    }

    private static async Task<int> ContarActivasAsync(
        SqlConnection connection,
        int? oficinaId,
        int? gestorId,
        CancellationToken cancellationToken)
    {
        return await connection.ExecuteScalarAsync<int>(
            new CommandDefinition(
                """
                SELECT COUNT(1)
                FROM CREDITO.CobranzaAlerta
                WHERE Estado IN (N'ABIERTA', N'EN_GESTION')
                  AND (@OficinaId IS NULL OR OficinaId = @OficinaId)
                  AND (@GestorId IS NULL OR GestorId = @GestorId);
                """,
                new
                {
                    OficinaId = oficinaId is >= 1 ? oficinaId : null,
                    GestorId = gestorId is >= 1 ? gestorId : null,
                },
                cancellationToken: cancellationToken)).ConfigureAwait(false);
    }

    private void EnsureConnection()
    {
        if (string.IsNullOrWhiteSpace(_connectionString))
        {
            throw new InvalidOperationException(
                "Configure CreditoDatabase:ConnectionString (appsettings, variables de entorno o dotnet user-secrets).");
        }
    }

    private static string Key(int creditoId, string tipo) =>
        $"{creditoId}|{(tipo ?? string.Empty).Trim().ToUpperInvariant()}";

    private static int OrdenPrio(string? p) => CobranzaAlertaRules.OrdenPrioridad(p);

    private sealed class AlertaActivaRow
    {
        public int CobranzaAlertaId { get; init; }
        public int CreditoId { get; init; }
        public string Tipo { get; init; } = string.Empty;
        public string Prioridad { get; init; } = string.Empty;
        public string Estado { get; init; } = string.Empty;
        public int RachaIncumplimiento { get; init; }
        public int RachaSinPago { get; init; }
        public decimal AtrasoAcumulado { get; init; }
    }
}
