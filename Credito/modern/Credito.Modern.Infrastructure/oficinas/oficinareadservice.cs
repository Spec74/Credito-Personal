using Credito.Modern.Application.Maestros;
using Credito.Modern.Application.Oficinas;
using Dapper;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Options;

namespace Credito.Modern.Infrastructure.Oficinas;

public sealed class OficinaReadService(IOptions<SqlDatabaseOptions> options) : IOficinaReadService
{
    private const string SqlActivas = """
        SELECT o.OficinaId,
               o.Denominacion,
               o.IndPrincipal,
               o.Estado
        FROM MAESTRO.Oficina AS o
        WHERE o.Estado = CAST(1 AS bit)
        ORDER BY o.Denominacion;
        """;

    private readonly string _connectionString = options.Value.ConnectionString;

    public async Task<List<OficinaListItemDto>> GetActivasAsync(CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(_connectionString))
        {
            throw new InvalidOperationException(
                "Configure CreditoDatabase:ConnectionString (appsettings, variables de entorno o dotnet user-secrets).");
        }

        await using var connection = new SqlConnection(_connectionString);
        await connection.OpenAsync(cancellationToken).ConfigureAwait(false);

        var command = new CommandDefinition(
            SqlActivas,
            parameters: null,
            transaction: null,
            commandTimeout: 30,
            commandType: System.Data.CommandType.Text,
            cancellationToken: cancellationToken);

        var rows = await connection.QueryAsync<OficinaListItemDto>(command).ConfigureAwait(false);
        return rows.ToList();
    }

    public async Task<List<OficinaAdminListItemDto>> ListGestionAsync(
        bool incluirInactivos,
        string? buscar = null,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(_connectionString))
        {
            throw new InvalidOperationException(
                "Configure CreditoDatabase:ConnectionString (appsettings, variables de entorno o dotnet user-secrets).");
        }

        var term = string.IsNullOrWhiteSpace(buscar) ? null : $"%{buscar.Trim()}%";
        var sql = """
            SELECT o.OficinaId,
                   o.Denominacion,
                   o.Descripcion,
                   o.Telefono,
                   o.UsuarioAsignadoId,
                   o.IndPrincipal,
                   o.Estado,
                   o.Latitud,
                   o.Longitud,
                   CAST(CASE
                       WHEN o.IndPrincipal = CAST(1 AS bit) THEN 0
                       WHEN EXISTS (
                           SELECT 1 FROM MAESTRO.UsuarioOficina AS uo
                           WHERE uo.OficinaId = o.OficinaId) THEN 0
                       WHEN EXISTS (
                           SELECT 1 FROM CREDITO.Caja AS c
                           WHERE c.OficinaId = o.OficinaId) THEN 0
                       WHEN EXISTS (
                           SELECT 1 FROM CREDITO.Credito AS cr
                           WHERE cr.OficinaId = o.OficinaId) THEN 0
                       WHEN EXISTS (
                           SELECT 1 FROM ALMACEN.Almacen AS a
                           WHERE a.OficinaId = o.OficinaId) THEN 0
                       WHEN EXISTS (
                           SELECT 1 FROM VENTAS.OrdenVenta AS ov
                           WHERE ov.OficinaId = o.OficinaId) THEN 0
                       WHEN EXISTS (
                           SELECT 1
                           FROM CREDITO.Boveda AS b
                           WHERE b.OficinaId = o.OficinaId
                             AND (
                                 ISNULL(b.Entradas, 0) <> 0
                                 OR ISNULL(b.Salidas, 0) <> 0
                                 OR ISNULL(b.SaldoFinal, 0) <> 0
                                 OR EXISTS (
                                     SELECT 1 FROM CREDITO.BovedaMov AS m
                                     WHERE m.BovedaId = b.BovedaId)
                                 OR EXISTS (
                                     SELECT 1 FROM CREDITO.BovedaMovTemp AS t
                                     WHERE t.BovedaInicioId = b.BovedaId
                                        OR t.BovedaDestinoId = b.BovedaId)
                             )) THEN 0
                       ELSE 1
                   END AS bit) AS PuedeEliminar
            FROM MAESTRO.Oficina AS o
            WHERE (@IncluirInactivos = 1 OR o.Estado = CAST(1 AS bit))
              AND (
                  @Buscar IS NULL
                  OR o.Denominacion LIKE @Buscar
                  OR ISNULL(o.Descripcion, N'') LIKE @Buscar
                  OR ISNULL(o.Telefono, N'') LIKE @Buscar
                  OR CAST(o.OficinaId AS nvarchar(20)) LIKE @Buscar
              )
            ORDER BY o.Denominacion;
            """;

        await using var connection = new SqlConnection(_connectionString);
        await connection.OpenAsync(cancellationToken).ConfigureAwait(false);
        var rows = await connection.QueryAsync<OficinaAdminListItemDto>(
            new CommandDefinition(
                sql,
                new { IncluirInactivos = incluirInactivos ? 1 : 0, Buscar = term },
                cancellationToken: cancellationToken)).ConfigureAwait(false);
        return rows.ToList();
    }
}
