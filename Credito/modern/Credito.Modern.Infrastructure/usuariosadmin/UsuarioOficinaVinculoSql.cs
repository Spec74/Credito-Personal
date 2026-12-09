using System.Data;
using Dapper;

namespace Credito.Modern.Infrastructure.UsuariosAdmin;

/// <summary>
/// Fuente de verdad de membresía sede: <c>MAESTRO.UsuarioOficina</c>.
/// Bootstrap idempotente solo para usuarios huérfanos (sin ninguna sede).
/// No recrea sedes quitadas a propósito por el admin (p. ej. vía Caja.CajeroId).
/// </summary>
internal static class UsuarioOficinaVinculoSql
{
    /// <summary>
    /// Completa vínculos ausentes solo si el usuario no tiene ninguna fila en UsuarioOficina.
    /// <paramref name="oficinaId"/> ≥ 1 limita a una sede; <c>null</c> procesa todas.
    /// </summary>
    internal static Task EnsureFromEvidenceAsync(
        IDbConnection connection,
        IDbTransaction? transaction,
        int? oficinaId,
        CancellationToken cancellationToken) =>
        connection.ExecuteAsync(
            new CommandDefinition(
                SqlEnsureFromEvidence,
                new { OficinaId = oficinaId is >= 1 ? oficinaId : null },
                transaction: transaction,
                cancellationToken: cancellationToken));

    /// <summary>Inserta o actualiza el vínculo usuario–sede (estado activo/inactivo).</summary>
    internal static async Task UpsertAsync(
        IDbConnection connection,
        IDbTransaction? transaction,
        int usuarioId,
        int oficinaId,
        bool activo,
        CancellationToken cancellationToken)
    {
        if (usuarioId < 1 || oficinaId < 1)
        {
            return;
        }

        var updated = await connection
            .ExecuteAsync(
                new CommandDefinition(
                    """
                    UPDATE MAESTRO.UsuarioOficina
                    SET Estado = @Estado
                    WHERE UsuarioId = @UsuarioId AND OficinaId = @OficinaId;
                    """,
                    new { UsuarioId = usuarioId, OficinaId = oficinaId, Estado = activo },
                    transaction: transaction,
                    cancellationToken: cancellationToken))
            .ConfigureAwait(false);

        if (updated > 0)
        {
            return;
        }

        await connection
            .ExecuteAsync(
                new CommandDefinition(
                    """
                    INSERT INTO MAESTRO.UsuarioOficina (UsuarioId, OficinaId, Estado)
                    VALUES (@UsuarioId, @OficinaId, @Estado);
                    """,
                    new { UsuarioId = usuarioId, OficinaId = oficinaId, Estado = activo },
                    transaction: transaction,
                    cancellationToken: cancellationToken))
            .ConfigureAwait(false);
    }

    private const string SqlEnsureFromEvidence = """
        /* Solo usuarios sin ninguna sede (migración unisucursal / huérfanos). */
        INSERT INTO MAESTRO.UsuarioOficina (UsuarioId, OficinaId, Estado)
        SELECT DISTINCT ur.UsuarioId, ur.OficinaId, CAST(1 AS bit)
        FROM MAESTRO.UsuarioRol AS ur
        INNER JOIN MAESTRO.Usuario AS u ON u.UsuarioId = ur.UsuarioId
        WHERE ur.OficinaId >= 1
          AND (@OficinaId IS NULL OR ur.OficinaId = @OficinaId)
          AND NOT EXISTS (
              SELECT 1 FROM MAESTRO.UsuarioOficina AS uo0 WHERE uo0.UsuarioId = ur.UsuarioId)
          AND NOT EXISTS (
              SELECT 1
              FROM MAESTRO.UsuarioOficina AS uo
              WHERE uo.UsuarioId = ur.UsuarioId
                AND uo.OficinaId = ur.OficinaId);

        INSERT INTO MAESTRO.UsuarioOficina (UsuarioId, OficinaId, Estado)
        SELECT DISTINCT c.CajeroId, c.OficinaId, CAST(1 AS bit)
        FROM CREDITO.Caja AS c
        INNER JOIN MAESTRO.Usuario AS u ON u.UsuarioId = c.CajeroId
        WHERE c.CajeroId >= 1
          AND c.OficinaId >= 1
          AND (@OficinaId IS NULL OR c.OficinaId = @OficinaId)
          AND NOT EXISTS (
              SELECT 1 FROM MAESTRO.UsuarioOficina AS uo0 WHERE uo0.UsuarioId = c.CajeroId)
          AND NOT EXISTS (
              SELECT 1
              FROM MAESTRO.UsuarioOficina AS uo
              WHERE uo.UsuarioId = c.CajeroId
                AND uo.OficinaId = c.OficinaId);

        INSERT INTO MAESTRO.UsuarioOficina (UsuarioId, OficinaId, Estado)
        SELECT DISTINCT o.UsuarioAsignadoId, o.OficinaId, CAST(1 AS bit)
        FROM MAESTRO.Oficina AS o
        INNER JOIN MAESTRO.Usuario AS u ON u.UsuarioId = o.UsuarioAsignadoId
        WHERE o.UsuarioAsignadoId IS NOT NULL
          AND o.UsuarioAsignadoId >= 1
          AND o.OficinaId >= 1
          AND (@OficinaId IS NULL OR o.OficinaId = @OficinaId)
          AND NOT EXISTS (
              SELECT 1 FROM MAESTRO.UsuarioOficina AS uo0 WHERE uo0.UsuarioId = o.UsuarioAsignadoId)
          AND NOT EXISTS (
              SELECT 1
              FROM MAESTRO.UsuarioOficina AS uo
              WHERE uo.UsuarioId = o.UsuarioAsignadoId
                AND uo.OficinaId = o.OficinaId);
        """;
}
