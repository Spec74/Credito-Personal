using Credito.Modern.Application.Auth;
using Dapper;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Options;

namespace Credito.Modern.Infrastructure.Auth;

public sealed class HuellaCredentialStore(IOptions<SqlDatabaseOptions> sqlOptions) : IHuellaCredentialStore
{
    private const string SqlEnsure = """
        IF OBJECT_ID(N'MAESTRO.UsuarioHuella', N'U') IS NULL
        BEGIN
            CREATE TABLE MAESTRO.UsuarioHuella (
                UsuarioHuellaId INT IDENTITY(1, 1) NOT NULL CONSTRAINT PK_UsuarioHuella PRIMARY KEY,
                UsuarioId INT NOT NULL,
                OficinaId INT NOT NULL,
                UsuarioOficinaId INT NOT NULL,
                CredentialId VARBINARY(1024) NOT NULL,
                PublicKey VARBINARY(1024) NOT NULL,
                SignCount INT NOT NULL,
                UserHandle VARBINARY(64) NOT NULL,
                FechaRegistro DATETIME2 NOT NULL CONSTRAINT DF_UsuarioHuella_FechaRegistro DEFAULT (SYSUTCDATETIME()),
                FechaUltimoUso DATETIME2 NULL,
                Activo BIT NOT NULL CONSTRAINT DF_UsuarioHuella_Activo DEFAULT (1)
            );
        END;

        IF OBJECT_ID(N'MAESTRO.UsuarioHuella', N'U') IS NOT NULL
        AND NOT EXISTS (
            SELECT 1 FROM sys.indexes
            WHERE name = N'UX_UsuarioHuella_CredentialId'
              AND object_id = OBJECT_ID(N'MAESTRO.UsuarioHuella')
        )
            CREATE UNIQUE INDEX UX_UsuarioHuella_CredentialId
                ON MAESTRO.UsuarioHuella (CredentialId);

        IF OBJECT_ID(N'MAESTRO.UsuarioHuella', N'U') IS NOT NULL
        AND NOT EXISTS (
            SELECT 1 FROM sys.indexes
            WHERE name = N'IX_UsuarioHuella_UsuarioOficina'
              AND object_id = OBJECT_ID(N'MAESTRO.UsuarioHuella')
        )
            CREATE INDEX IX_UsuarioHuella_UsuarioOficina
                ON MAESTRO.UsuarioHuella (UsuarioId, OficinaId, Activo, FechaRegistro DESC)
                INCLUDE (UsuarioHuellaId);

        IF OBJECT_ID(N'MAESTRO.UsuarioHuellaReto', N'U') IS NULL
        BEGIN
            CREATE TABLE MAESTRO.UsuarioHuellaReto (
                CeremonyId VARCHAR(32) NOT NULL CONSTRAINT PK_UsuarioHuellaReto PRIMARY KEY,
                Tipo VARCHAR(16) NOT NULL,
                OptionsJson NVARCHAR(MAX) NOT NULL,
                CredentialId VARBINARY(1024) NULL,
                UsuarioId INT NOT NULL,
                OficinaId INT NOT NULL,
                Expira DATETIME2 NOT NULL
            );
        END;

        IF OBJECT_ID(N'MAESTRO.UsuarioHuellaReto', N'U') IS NOT NULL
        AND NOT EXISTS (
            SELECT 1 FROM sys.indexes
            WHERE name = N'IX_UsuarioHuellaReto_Expira'
              AND object_id = OBJECT_ID(N'MAESTRO.UsuarioHuellaReto')
        )
            CREATE INDEX IX_UsuarioHuellaReto_Expira
                ON MAESTRO.UsuarioHuellaReto (Expira);
        """;

    private const string SqlInsert = """
        INSERT INTO MAESTRO.UsuarioHuella
            (UsuarioId, OficinaId, UsuarioOficinaId, CredentialId, PublicKey, SignCount, UserHandle)
        VALUES
            (@UsuarioId, @OficinaId, @UsuarioOficinaId, @CredentialId, @PublicKey, @SignCount, @UserHandle);
        """;

    private const string SqlCap = """
        ;WITH ranked AS (
            SELECT UsuarioHuellaId,
                   ROW_NUMBER() OVER (ORDER BY FechaRegistro DESC, UsuarioHuellaId DESC) AS n
            FROM MAESTRO.UsuarioHuella
            WHERE UsuarioId = @UsuarioId
              AND OficinaId = @OficinaId
              AND Activo = CAST(1 AS bit)
        )
        UPDATE h
        SET Activo = CAST(0 AS bit)
        FROM MAESTRO.UsuarioHuella AS h
        INNER JOIN ranked AS r ON r.UsuarioHuellaId = h.UsuarioHuellaId
        WHERE r.n > 8;
        """;

    private const string SqlFind = """
        SELECT h.UsuarioId,
               h.OficinaId,
               h.UsuarioOficinaId,
               h.CredentialId,
               h.PublicKey,
               h.SignCount,
               h.UserHandle
        FROM MAESTRO.UsuarioHuella AS h
        INNER JOIN MAESTRO.Usuario AS u
            ON u.UsuarioId = h.UsuarioId
           AND u.Estado = CAST(1 AS bit)
        INNER JOIN MAESTRO.UsuarioOficina AS uo
            ON uo.UsuarioOficinaId = h.UsuarioOficinaId
           AND uo.UsuarioId = h.UsuarioId
           AND uo.OficinaId = h.OficinaId
           AND uo.Estado = CAST(1 AS bit)
        WHERE h.CredentialId = @CredentialId
          AND h.Activo = CAST(1 AS bit);
        """;

    private const string SqlTouch = """
        UPDATE MAESTRO.UsuarioHuella
        SET SignCount = @SignCount,
            FechaUltimoUso = SYSUTCDATETIME()
        OUTPUT inserted.UsuarioHuellaId
        WHERE CredentialId = @CredentialId
          AND Activo = CAST(1 AS bit)
          AND (@SignCount = 0 OR SignCount = 0 OR @SignCount >= SignCount);
        """;

    private const string SqlDeactivate = """
        UPDATE MAESTRO.UsuarioHuella
        SET Activo = CAST(0 AS bit)
        WHERE CredentialId = @CredentialId
          AND Activo = CAST(1 AS bit);
        """;

    private const string SqlSaveChallenge = """
        DELETE FROM MAESTRO.UsuarioHuellaReto WHERE Expira <= SYSUTCDATETIME();
        INSERT INTO MAESTRO.UsuarioHuellaReto
            (CeremonyId, Tipo, OptionsJson, CredentialId, UsuarioId, OficinaId, Expira)
        VALUES
            (@CeremonyId, @Tipo, @OptionsJson, @CredentialId, @UsuarioId, @OficinaId, DATEADD(SECOND, 120, SYSUTCDATETIME()));
        """;

    private const string SqlTakeChallenge = """
        DELETE FROM MAESTRO.UsuarioHuellaReto
        OUTPUT deleted.Tipo, deleted.OptionsJson, deleted.CredentialId, deleted.UsuarioId, deleted.OficinaId
        WHERE CeremonyId = @CeremonyId
          AND Tipo = @Tipo
          AND Expira > SYSUTCDATETIME();
        """;

    private static int _schemaReady;

    public async Task EnsureSchemaAsync(CancellationToken cancellationToken = default)
    {
        if (Volatile.Read(ref _schemaReady) == 1)
        {
            return;
        }

        await using var connection = await OpenAsync(cancellationToken).ConfigureAwait(false);
        await connection.ExecuteAsync(new CommandDefinition(SqlEnsure, cancellationToken: cancellationToken))
            .ConfigureAwait(false);
        Volatile.Write(ref _schemaReady, 1);
    }

    public async Task SaveAsync(HuellaCredentialNuevo credential, CancellationToken cancellationToken = default)
    {
        await EnsureSchemaAsync(cancellationToken).ConfigureAwait(false);
        await using var connection = await OpenAsync(cancellationToken).ConfigureAwait(false);
        await using var tx = (SqlTransaction)await connection.BeginTransactionAsync(cancellationToken).ConfigureAwait(false);
        await connection.ExecuteAsync(new CommandDefinition(SqlInsert, credential, tx, cancellationToken: cancellationToken))
            .ConfigureAwait(false);
        await connection.ExecuteAsync(
                new CommandDefinition(
                    SqlCap,
                    new { credential.UsuarioId, credential.OficinaId },
                    tx,
                    cancellationToken: cancellationToken))
            .ConfigureAwait(false);
        await tx.CommitAsync(cancellationToken).ConfigureAwait(false);
    }

    public async Task<HuellaCredentialGuardada?> FindActiveByCredentialIdAsync(
        byte[] credentialId,
        CancellationToken cancellationToken = default)
    {
        await EnsureSchemaAsync(cancellationToken).ConfigureAwait(false);
        await using var connection = await OpenAsync(cancellationToken).ConfigureAwait(false);
        return await connection.QuerySingleOrDefaultAsync<HuellaCredentialGuardada>(
                new CommandDefinition(SqlFind, new { CredentialId = credentialId }, cancellationToken: cancellationToken))
            .ConfigureAwait(false);
    }

    public async Task<int> UpdateSignCountAsync(
        byte[] credentialId,
        int signCount,
        CancellationToken cancellationToken = default)
    {
        await using var connection = await OpenAsync(cancellationToken).ConfigureAwait(false);
        var id = await connection.QuerySingleOrDefaultAsync<int?>(
                new CommandDefinition(
                    SqlTouch,
                    new { CredentialId = credentialId, SignCount = signCount },
                    cancellationToken: cancellationToken))
            .ConfigureAwait(false);
        return id is > 0 ? 1 : 0;
    }

    public async Task DeactivateAsync(byte[] credentialId, CancellationToken cancellationToken = default)
    {
        await using var connection = await OpenAsync(cancellationToken).ConfigureAwait(false);
        await connection.ExecuteAsync(
                new CommandDefinition(SqlDeactivate, new { CredentialId = credentialId }, cancellationToken: cancellationToken))
            .ConfigureAwait(false);
    }

    public async Task SaveChallengeAsync(HuellaRetoNuevo reto, CancellationToken cancellationToken = default)
    {
        await EnsureSchemaAsync(cancellationToken).ConfigureAwait(false);
        await using var connection = await OpenAsync(cancellationToken).ConfigureAwait(false);
        await connection.ExecuteAsync(new CommandDefinition(SqlSaveChallenge, reto, cancellationToken: cancellationToken))
            .ConfigureAwait(false);
    }

    public async Task<HuellaRetoTomado?> TakeChallengeAsync(
        string ceremonyId,
        string tipo,
        CancellationToken cancellationToken = default)
    {
        await EnsureSchemaAsync(cancellationToken).ConfigureAwait(false);
        await using var connection = await OpenAsync(cancellationToken).ConfigureAwait(false);
        return await connection.QuerySingleOrDefaultAsync<HuellaRetoTomado>(
                new CommandDefinition(
                    SqlTakeChallenge,
                    new { CeremonyId = ceremonyId, Tipo = tipo },
                    cancellationToken: cancellationToken))
            .ConfigureAwait(false);
    }

    private async Task<SqlConnection> OpenAsync(CancellationToken cancellationToken)
    {
        var connectionString = sqlOptions.Value.ConnectionString;
        if (string.IsNullOrWhiteSpace(connectionString))
        {
            throw new InvalidOperationException(
                "Configure CreditoDatabase:ConnectionString (appsettings, variables de entorno o dotnet user-secrets).");
        }

        var connection = new SqlConnection(connectionString);
        await connection.OpenAsync(cancellationToken).ConfigureAwait(false);
        return connection;
    }
}
