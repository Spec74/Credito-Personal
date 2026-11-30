using Credito.Modern.Application.CreditoPlanes;
using Dapper;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Options;

namespace Credito.Modern.Infrastructure.CreditoPlanes;

public sealed class CajaAsignacionReadService(IOptions<SqlDatabaseOptions> options) : ICajaAsignacionReadService
{
    private readonly string _connectionString = options.Value.ConnectionString;

    public async Task<List<CajaParaAsignarRowDto>> ListarCajasParaAsignarAsync(
        int oficinaId,
        CancellationToken cancellationToken = default)
    {
        EnsureConnection();
        if (oficinaId < 1)
        {
            throw new ArgumentOutOfRangeException(nameof(oficinaId), "oficinaId debe ser >= 1.");
        }

        await using var connection = new SqlConnection(_connectionString);
        await connection.OpenAsync(cancellationToken).ConfigureAwait(false);
        const string sql = """
            SELECT c.CajaId,
                   c.Denominacion,
                   c.CajeroId,
                   p.NombreCompleto AS CajeroNombre
            FROM CREDITO.Caja AS c
            LEFT JOIN MAESTRO.Usuario AS u ON u.UsuarioId = c.CajeroId
            LEFT JOIN MAESTRO.Persona AS p ON p.PersonaId = u.PersonaId
            WHERE c.Estado = CAST(1 AS bit)
              AND c.IndAbierto = CAST(0 AS bit)
              AND c.OficinaId = @OficinaId
            ORDER BY c.Denominacion;
            """;
        var rows = await connection
            .QueryAsync<CajaParaAsignarRowDto>(
                new CommandDefinition(sql, new { OficinaId = oficinaId }, cancellationToken: cancellationToken))
            .ConfigureAwait(false);
        return rows.ToList();
    }

    public async Task<MontoBovedaAsignacionResponse> ObtenerMontoBovedaAsignacionAsync(
        int oficinaId,
        int usuarioId,
        CancellationToken cancellationToken = default)
    {
        EnsureConnection();
        if (oficinaId < 1)
        {
            throw new ArgumentOutOfRangeException(nameof(oficinaId), "oficinaId debe ser >= 1.");
        }

        if (usuarioId < 1)
        {
            throw new ArgumentOutOfRangeException(nameof(usuarioId), "usuarioId debe ser >= 1.");
        }

        await using var connection = new SqlConnection(_connectionString);
        await connection.OpenAsync(cancellationToken).ConfigureAwait(false);

        // Mismo criterio que el write: temporal abierta → temporal; si no → principal.
        var usarTemporal = await connection.ExecuteScalarAsync<bool>(
            new CommandDefinition(
                BovedaOperativaSql.ExisteTemporalAbierta,
                new { OficinaId = oficinaId },
                cancellationToken: cancellationToken)).ConfigureAwait(false);

        var bovedaId = await connection.ExecuteScalarAsync<int?>(
            new CommandDefinition(
                BovedaOperativaSql.SelectIdFuenteFondeoCajasRead,
                new { OficinaId = oficinaId },
                cancellationToken: cancellationToken)).ConfigureAwait(false);

        if (bovedaId is null)
        {
            return new MontoBovedaAsignacionResponse(0m, usarTemporal, Array.Empty<BovedaMedioDisponibleItemDto>());
        }

        const string mediosSql = """
            DECLARE @HayCuentas bit = CASE
                WHEN EXISTS (SELECT 1 FROM CREDITO.BovedaCuenta WHERE BovedaId = @BovedaId)
                THEN 1 ELSE 0 END;

            ;WITH Saldos AS (
                SELECT
                    vt.ItemId AS TipoPagoId,
                    COALESCE(
                        NULLIF(LTRIM(RTRIM(omp.Nombre)), N''),
                        NULLIF(LTRIM(RTRIM(vt.Denominacion)), N''),
                        CONCAT(N'Tipo ', vt.ItemId)) AS Nombre,
                    CAST(ROUND(
                        CASE
                            WHEN @HayCuentas = 1 THEN ISNULL((
                                SELECT bc.SaldoInicial
                                FROM CREDITO.BovedaCuenta AS bc
                                WHERE bc.BovedaId = @BovedaId AND bc.TipoPagoId = vt.ItemId), 0)
                            WHEN vt.ItemId = 1 THEN ISNULL((
                                SELECT b0.SaldoInicial FROM CREDITO.Boveda AS b0 WHERE b0.BovedaId = @BovedaId), 0)
                            ELSE CAST(0 AS decimal(16, 2))
                        END
                        + ISNULL((
                            SELECT SUM(IIF(m.IndEntrada = 1, m.Importe, -m.Importe))
                            FROM CREDITO.BovedaMov AS m
                            WHERE m.BovedaId = @BovedaId
                              AND m.Estado = 1
                              AND m.TipoPagoId = vt.ItemId), 0)
                    , 2) AS decimal(16, 2)) AS Monto
                FROM MAESTRO.ValorTabla AS vt
                LEFT JOIN CREDITO.OficinaMedioPago AS omp
                    ON omp.OficinaId = @OficinaId
                   AND omp.TipoPagoId = vt.ItemId
                   AND omp.Activo = CAST(1 AS bit)
                WHERE vt.TablaId = 13
                  AND vt.ItemId > 0
                  AND vt.ItemId NOT BETWEEN 6 AND 8
                  AND ISNULL(vt.DesCorta, N'') <> N'OBSOLETO'
            )
            SELECT TipoPagoId, Nombre, Monto
            FROM Saldos
            WHERE TipoPagoId = 1 OR Monto <> 0
            ORDER BY CASE WHEN TipoPagoId = 1 THEN 0 ELSE 1 END, TipoPagoId;
            """;

        var medios = (await connection
            .QueryAsync<BovedaMedioDisponibleItemDto>(
                new CommandDefinition(
                    mediosSql,
                    new { BovedaId = bovedaId.Value, OficinaId = oficinaId },
                    cancellationToken: cancellationToken))
            .ConfigureAwait(false)).ToList();

        var efectivo = medios.FirstOrDefault(m => m.TipoPagoId == 1)?.Monto ?? 0m;
        return new MontoBovedaAsignacionResponse(efectivo, usarTemporal, medios);
    }

    private void EnsureConnection()
    {
        if (string.IsNullOrWhiteSpace(_connectionString))
        {
            throw new InvalidOperationException(
                "Configure CreditoDatabase:ConnectionString (appsettings, variables de entorno o dotnet user-secrets).");
        }
    }
}
