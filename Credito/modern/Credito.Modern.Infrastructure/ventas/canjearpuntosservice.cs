using Credito.Modern.Application.Ventas;
using Dapper;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Options;

namespace Credito.Modern.Infrastructure.Ventas;

/// <summary>
/// Canje de puntos con SQL transaccional seguro (PersonaId + stock de la oficina de sesión).
/// No usa el SP legacy <c>usp_CanjearPuntos</c> (tenía UPDATE sin filtro de cliente).
/// </summary>
public sealed class CanjearPuntosService(IOptions<SqlDatabaseOptions> options) : ICanjearPuntosService
{
    private readonly string _connectionString = options.Value.ConnectionString;

    public async Task<TarjetaPuntoDto?> ObtenerTarjetaAsync(
        int personaId,
        CancellationToken cancellationToken = default)
    {
        if (personaId < 1)
        {
            return null;
        }

        EnsureConnection();

        const string sql = """
            SELECT TOP (1)
                TarjetaPuntoId,
                PersonaId,
                TotalPuntos,
                Estado
            FROM VENTAS.TarjetaPunto
            WHERE PersonaId = @PersonaId
              AND Estado = CAST(1 AS bit);
            """;

        await using var connection = new SqlConnection(_connectionString);
        await connection.OpenAsync(cancellationToken).ConfigureAwait(false);
        return await connection
            .QuerySingleOrDefaultAsync<TarjetaPuntoDto>(
                new CommandDefinition(sql, new { PersonaId = personaId }, cancellationToken: cancellationToken))
            .ConfigureAwait(false);
    }

    public async Task<IReadOnlyList<ArticuloCanjeListItemDto>> ListarArticulosCanjeablesAsync(
        int personaId,
        CancellationToken cancellationToken = default)
    {
        if (personaId < 1)
        {
            return Array.Empty<ArticuloCanjeListItemDto>();
        }

        var tarjeta = await ObtenerTarjetaAsync(personaId, cancellationToken).ConfigureAwait(false);
        if (tarjeta is null)
        {
            return Array.Empty<ArticuloCanjeListItemDto>();
        }

        EnsureConnection();

        // Catálogo de precios canjeables (paridad MVC). El stock se valida al canjear la serie.
        const string sql = """
            SELECT lp.ListaPrecioId,
                   lp.ArticuloId,
                   ta.Denominacion AS TipoArticulo,
                   a.Denominacion AS ArticuloDesc,
                   lp.PuntosCanje,
                   lp.Estado
            FROM VENTAS.ListaPrecio AS lp
            INNER JOIN ALMACEN.Articulo AS a ON a.ArticuloId = lp.ArticuloId
            INNER JOIN ALMACEN.TipoArticulo AS ta ON ta.TipoArticuloId = a.TipoArticuloId
            WHERE a.Estado = CAST(1 AS bit)
              AND lp.Estado = CAST(1 AS bit)
              AND a.IndCanjeable = CAST(1 AS bit)
              AND lp.PuntosCanje IS NOT NULL
              AND lp.PuntosCanje <= @TotalPuntos
            ORDER BY lp.PuntosCanje, a.Denominacion;
            """;

        await using var connection = new SqlConnection(_connectionString);
        await connection.OpenAsync(cancellationToken).ConfigureAwait(false);
        var rows = await connection
            .QueryAsync<ArticuloCanjeListItemDto>(
                new CommandDefinition(
                    sql,
                    new { TotalPuntos = tarjeta.TotalPuntos },
                    cancellationToken: cancellationToken))
            .ConfigureAwait(false);
        return rows.ToList();
    }

    public async Task<string> CanjearAsync(
        int personaId,
        string numeroSerie,
        int oficinaId,
        CancellationToken cancellationToken = default)
    {
        if (personaId < 1)
        {
            throw new ArgumentOutOfRangeException(nameof(personaId));
        }

        if (oficinaId < 1)
        {
            throw new ArgumentOutOfRangeException(nameof(oficinaId));
        }

        if (string.IsNullOrWhiteSpace(numeroSerie))
        {
            throw new ArgumentException("numeroSerie es obligatorio.", nameof(numeroSerie));
        }

        EnsureConnection();

        const string sql = """
            SET XACT_ABORT ON;
            BEGIN TRAN;

            DECLARE @Mensaje nvarchar(200) = N'';
            DECLARE @Puntos int = NULL;
            DECLARE @Total int = NULL;
            DECLARE @ArticuloId int = NULL;
            DECLARE @SerieOk bit = 0;
            DECLARE @SerieOficinaOk bit = 0;

            SELECT @ArticuloId = sa.ArticuloId, @SerieOk = CAST(1 AS bit)
            FROM ALMACEN.SerieArticulo AS sa
            WHERE sa.NumeroSerie = @NumeroSerie AND sa.EstadoId = 2;

            IF @SerieOk = 0
            BEGIN
                IF NOT EXISTS (SELECT 1 FROM ALMACEN.SerieArticulo WHERE NumeroSerie = @NumeroSerie)
                    SET @Mensaje = N'No existe Artículo !!!';
                ELSE
                    SELECT @Mensaje = N'El articulo ' + a.Denominacion + N' se encuentra en estado ' + e.Denominacion
                    FROM ALMACEN.SerieArticulo AS sa
                    INNER JOIN ALMACEN.Articulo AS a ON a.ArticuloId = sa.ArticuloId
                    INNER JOIN MAESTRO.ValorTabla AS e ON e.TablaId = 6 AND e.ItemId = sa.EstadoId
                    WHERE sa.NumeroSerie = @NumeroSerie;
                SELECT @Mensaje AS Mensaje;
                ROLLBACK TRAN;
                RETURN;
            END

            SELECT @SerieOficinaOk = CAST(1 AS bit)
            FROM ALMACEN.SerieArticulo AS sa
            INNER JOIN ALMACEN.Almacen AS al ON al.AlmacenId = sa.AlmacenId
            WHERE sa.NumeroSerie = @NumeroSerie
              AND sa.EstadoId = 2
              AND al.OficinaId = @OficinaId
              AND al.Estado = CAST(1 AS bit);

            IF @SerieOficinaOk = 0
            BEGIN
                SELECT N'La serie no está disponible en un almacén activo de su oficina.' AS Mensaje;
                ROLLBACK TRAN;
                RETURN;
            END

            SELECT @Puntos = lp.PuntosCanje
            FROM VENTAS.ListaPrecio AS lp
            INNER JOIN ALMACEN.Articulo AS a ON a.ArticuloId = lp.ArticuloId AND a.Estado = 1
            WHERE lp.ArticuloId = @ArticuloId
              AND lp.Estado = CAST(1 AS bit)
              AND a.IndCanjeable = CAST(1 AS bit);

            IF @Puntos IS NULL OR @Puntos < 1
            BEGIN
                SELECT @Mensaje = N'No existe Lista de Precio para el artículo ' + a.Denominacion
                FROM ALMACEN.Articulo AS a WHERE a.ArticuloId = @ArticuloId;
                SELECT ISNULL(@Mensaje, N'Sin lista de precio / puntos de canje') AS Mensaje;
                ROLLBACK TRAN;
                RETURN;
            END

            SELECT @Total = tp.TotalPuntos
            FROM VENTAS.TarjetaPunto AS tp WITH (UPDLOCK, ROWLOCK)
            WHERE tp.PersonaId = @PersonaId AND tp.Estado = CAST(1 AS bit);

            IF @Total IS NULL
            BEGIN
                SELECT N'Sin tarjeta de puntos activa' AS Mensaje;
                ROLLBACK TRAN;
                RETURN;
            END

            IF @Total < @Puntos
            BEGIN
                SELECT N'No tiene Puntos Suficientes' AS Mensaje;
                ROLLBACK TRAN;
                RETURN;
            END

            UPDATE VENTAS.TarjetaPunto
            SET TotalPuntos = TotalPuntos - @Puntos
            WHERE PersonaId = @PersonaId AND Estado = CAST(1 AS bit);

            UPDATE ALMACEN.SerieArticulo
            SET EstadoId = 3
            WHERE NumeroSerie = @NumeroSerie AND EstadoId = 2;

            COMMIT TRAN;
            SELECT N'' AS Mensaje;
            """;

        await using var connection = new SqlConnection(_connectionString);
        await connection.OpenAsync(cancellationToken).ConfigureAwait(false);

        var rows = await connection.QueryAsync<string>(
            new CommandDefinition(
                sql,
                new
                {
                    PersonaId = personaId,
                    NumeroSerie = numeroSerie.Trim(),
                    OficinaId = oficinaId,
                },
                cancellationToken: cancellationToken)).ConfigureAwait(false);

        return rows.FirstOrDefault()?.Trim() ?? string.Empty;
    }

    private void EnsureConnection()
    {
        if (string.IsNullOrWhiteSpace(_connectionString))
        {
            throw new InvalidOperationException("CreditoDatabase:ConnectionString no configurada.");
        }
    }
}
