using Credito.Modern.Application.Ventas;
using Dapper;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Options;

namespace Credito.Modern.Infrastructure.Ventas;

public sealed class VentaRapidaReadService(IOptions<SqlDatabaseOptions> options) : IVentaRapidaReadService
{
    private const int SerieEnAlmacen = 2;

    private readonly string _connectionString = options.Value.ConnectionString;

    public async Task<ArticuloVentaRapidaDto?> ObtenerPorCodigoAsync(
        string codArticulo,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(codArticulo))
        {
            throw new ArgumentOutOfRangeException(nameof(codArticulo), "codigo es obligatorio.");
        }

        if (string.IsNullOrWhiteSpace(_connectionString))
        {
            throw new InvalidOperationException(
                "Configure CreditoDatabase:ConnectionString (appsettings, variables de entorno o dotnet user-secrets).");
        }

        var codigo = NormalizarCodigoEscaneo(codArticulo);

        await using var connection = new SqlConnection(_connectionString);
        await connection.OpenAsync(cancellationToken).ConfigureAwait(false);

        // 1) Etiqueta por serie EN_ALMACEN (QR CREDIX1|S|… o número de serie).
        var porSerie = await connection.QueryFirstOrDefaultAsync<ArticuloSerieRow>(
            new CommandDefinition(
                """
                SELECT TOP (1)
                    a.ArticuloId,
                    a.CodArticulo,
                    a.Denominacion,
                    lp.Monto AS PrecioVenta,
                    sa.SerieArticuloId,
                    sa.NumeroSerie
                FROM ALMACEN.SerieArticulo AS sa
                INNER JOIN ALMACEN.Articulo AS a
                    ON a.ArticuloId = sa.ArticuloId AND a.Estado = CAST(1 AS bit)
                INNER JOIN VENTAS.ListaPrecio AS lp
                    ON lp.ArticuloId = a.ArticuloId AND lp.Estado = CAST(1 AS bit)
                WHERE sa.EstadoId = @EstadoId
                  AND sa.NumeroSerie = @Codigo
                ORDER BY lp.ListaPrecioId, sa.SerieArticuloId;
                """,
                new { Codigo = codigo, EstadoId = SerieEnAlmacen },
                cancellationToken: cancellationToken)).ConfigureAwait(false);

        if (porSerie is not null)
        {
            var stockSerie = await ContarStockAsync(connection, porSerie.ArticuloId, cancellationToken)
                .ConfigureAwait(false);
            return new ArticuloVentaRapidaDto(
                porSerie.ArticuloId,
                porSerie.CodArticulo,
                porSerie.Denominacion,
                porSerie.PrecioVenta,
                stockSerie,
                porSerie.SerieArticuloId,
                porSerie.NumeroSerie);
        }

        // 2) Código de artículo o ArticuloId (QR CREDIX1|{cod} / tipado / remate PRM…).
        var row = await connection.QueryFirstOrDefaultAsync<ArticuloRow>(
            new CommandDefinition(
                """
                SELECT TOP (1)
                    a.ArticuloId,
                    a.CodArticulo,
                    a.Denominacion,
                    lp.Monto AS PrecioVenta
                FROM ALMACEN.Articulo AS a
                INNER JOIN VENTAS.ListaPrecio AS lp
                    ON lp.ArticuloId = a.ArticuloId AND lp.Estado = CAST(1 AS bit)
                WHERE a.Estado = CAST(1 AS bit)
                  AND (
                    a.CodArticulo = @Codigo
                    OR (
                      TRY_CONVERT(int, @Codigo) IS NOT NULL
                      AND a.ArticuloId = TRY_CONVERT(int, @Codigo)
                    )
                  )
                ORDER BY lp.ListaPrecioId;
                """,
                new { Codigo = codigo },
                cancellationToken: cancellationToken)).ConfigureAwait(false);

        if (row is null)
        {
            return null;
        }

        var stock = await ContarStockAsync(connection, row.ArticuloId, cancellationToken)
            .ConfigureAwait(false);

        return new ArticuloVentaRapidaDto(
            row.ArticuloId,
            row.CodArticulo,
            row.Denominacion,
            row.PrecioVenta,
            stock);
    }

    /// <summary>
    /// Acepta payloads QR <c>CREDIX1|cod</c> / <c>CREDIX1|S|serie</c> o texto crudo.
    /// </summary>
    internal static string NormalizarCodigoEscaneo(string raw)
    {
        var codigo = raw.Trim();
        const string prefix = "CREDIX1|";
        if (codigo.StartsWith(prefix, StringComparison.OrdinalIgnoreCase))
        {
            var rest = codigo[prefix.Length..];
            if (rest.StartsWith("S|", StringComparison.OrdinalIgnoreCase))
            {
                return rest[2..].Trim();
            }

            return rest.Trim();
        }

        return codigo;
    }

    private static async Task<int> ContarStockAsync(
        SqlConnection connection,
        int articuloId,
        CancellationToken cancellationToken)
    {
        return await connection.ExecuteScalarAsync<int>(
            new CommandDefinition(
                """
                SELECT COUNT(1)
                FROM ALMACEN.SerieArticulo
                WHERE ArticuloId = @ArticuloId
                  AND EstadoId = @EstadoId;
                """,
                new { ArticuloId = articuloId, EstadoId = SerieEnAlmacen },
                cancellationToken: cancellationToken)).ConfigureAwait(false);
    }

    private sealed class ArticuloRow
    {
        public int ArticuloId { get; init; }
        public string CodArticulo { get; init; } = string.Empty;
        public string Denominacion { get; init; } = string.Empty;
        public decimal? PrecioVenta { get; init; }
    }

    private sealed class ArticuloSerieRow
    {
        public int ArticuloId { get; init; }
        public string CodArticulo { get; init; } = string.Empty;
        public string Denominacion { get; init; } = string.Empty;
        public decimal? PrecioVenta { get; init; }
        public int SerieArticuloId { get; init; }
        public string NumeroSerie { get; init; } = string.Empty;
    }
}
