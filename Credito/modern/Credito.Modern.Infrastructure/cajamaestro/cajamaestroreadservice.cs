using Credito.Modern.Application.CajaMaestro;
using Dapper;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Options;

namespace Credito.Modern.Infrastructure.CajaMaestro;

public sealed class CajaMaestroReadService(IOptions<SqlDatabaseOptions> options) : ICajaMaestroReadService
{
    private readonly string _cs = options.Value.ConnectionString;

    public async Task<CajaGestionPageDto> ListGestionAsync(
        string? buscar,
        int page,
        int pageSize,
        bool incluirInactivos,
        int? oficinaId = null,
        CancellationToken ct = default)
    {
        Ensure();
        var p = page < 1 ? 1 : page;
        var ps = pageSize < 1 ? 25 : Math.Min(pageSize, 200);
        var skip = (p - 1) * ps;
        var term = string.IsNullOrWhiteSpace(buscar) ? null : buscar.Trim();

        var estadoFilter = incluirInactivos ? "" : "AND c.Estado = CAST(1 AS bit)";
        var sedeFilter = oficinaId is >= 1 ? "AND c.OficinaId = @OficinaId" : "";
        var buscarFilter = term is null
            ? ""
            : """
              AND (
                c.Denominacion LIKE '%' + @Buscar + '%'
                OR o.Denominacion LIKE '%' + @Buscar + '%'
                OR ISNULL(p.NombreCompleto, N'') LIKE '%' + @Buscar + '%'
                OR ISNULL(p.ApePaterno, N'') LIKE '%' + @Buscar + '%'
                OR ISNULL(p.ApeMaterno, N'') LIKE '%' + @Buscar + '%'
                OR ISNULL(p.Nombre, N'') LIKE '%' + @Buscar + '%'
                OR ISNULL(u.NombreUsuario, N'') LIKE '%' + @Buscar + '%'
                OR CAST(c.CajaId AS nvarchar(20)) = @Buscar
                OR CAST(c.OficinaId AS nvarchar(20)) = @Buscar
                OR (
                    LOWER(@Buscar) IN (N'abierta', N'abierto', N'si', N'sí')
                    AND c.IndAbierto = CAST(1 AS bit)
                )
                OR (
                    LOWER(@Buscar) IN (N'cerrada', N'cerrado', N'no')
                    AND c.IndAbierto = CAST(0 AS bit)
                )
                OR (
                    LOWER(@Buscar) IN (N'activo', N'activa')
                    AND c.Estado = CAST(1 AS bit)
                )
                OR (
                    LOWER(@Buscar) IN (N'inactivo', N'inactiva')
                    AND c.Estado = CAST(0 AS bit)
                )
              )
              """;

        var countSql = $"""
            SELECT COUNT(1)
            FROM CREDITO.Caja AS c
            INNER JOIN MAESTRO.Oficina AS o ON o.OficinaId = c.OficinaId
            LEFT JOIN MAESTRO.Usuario AS u ON u.UsuarioId = c.CajeroId
            LEFT JOIN MAESTRO.Persona AS p ON p.PersonaId = u.PersonaId
            WHERE 1 = 1
              {estadoFilter}
              {sedeFilter}
              {buscarFilter};
            """;

        var sql = $"""
            SELECT c.CajaId,
                   c.Denominacion,
                   c.OficinaId,
                   o.Denominacion AS OficinaDenominacion,
                   c.CajeroId,
                   p.NombreCompleto AS CajeroNombre,
                   c.Estado,
                   c.IndAbierto,
                   CAST(CASE
                       WHEN c.IndAbierto = CAST(1 AS bit) THEN 0
                       WHEN EXISTS (
                           SELECT 1 FROM CREDITO.CajaDiario AS d
                           WHERE d.CajaId = c.CajaId) THEN 0
                       ELSE 1
                   END AS bit) AS PuedeEliminar
            FROM CREDITO.Caja AS c
            INNER JOIN MAESTRO.Oficina AS o ON o.OficinaId = c.OficinaId
            LEFT JOIN MAESTRO.Usuario AS u ON u.UsuarioId = c.CajeroId
            LEFT JOIN MAESTRO.Persona AS p ON p.PersonaId = u.PersonaId
            WHERE 1 = 1
              {estadoFilter}
              {sedeFilter}
              {buscarFilter}
            ORDER BY c.Denominacion
            OFFSET @Skip ROWS FETCH NEXT @Take ROWS ONLY;
            """;

        await using var c = new SqlConnection(_cs);
        await c.OpenAsync(ct).ConfigureAwait(false);
        var total = await c.ExecuteScalarAsync<int>(
            new CommandDefinition(countSql, new { Buscar = term, OficinaId = oficinaId }, cancellationToken: ct)).ConfigureAwait(false);
        var rows = (await c.QueryAsync<CajaGestionListItemDto>(
            new CommandDefinition(sql, new { Buscar = term, OficinaId = oficinaId, Skip = skip, Take = ps }, cancellationToken: ct))
            .ConfigureAwait(false)).ToList();

        var totalPages = total == 0 ? 0 : (int)Math.Ceiling(total / (double)ps);
        return new CajaGestionPageDto(p, ps, total, totalPages, rows);
    }

    public async Task<List<CajaGestorItemDto>> ListGestoresActivosAsync(
        int? oficinaId = null,
        CancellationToken ct = default)
    {
        Ensure();
        var sedeFilter = oficinaId is >= 1
            ? """
              AND EXISTS (
                  SELECT 1
                  FROM MAESTRO.UsuarioOficina AS uo
                  WHERE uo.UsuarioId = u.UsuarioId
                    AND uo.OficinaId = @OficinaId
                    AND uo.Estado = CAST(1 AS bit))
              """
            : "";
        var sql = $"""
            SELECT u.UsuarioId,
                   p.NombreCompleto
            FROM MAESTRO.Usuario AS u
            INNER JOIN MAESTRO.Persona AS p ON p.PersonaId = u.PersonaId
            WHERE u.Estado = CAST(1 AS bit)
              {sedeFilter}
            ORDER BY p.NombreCompleto;
            """;

        await using var c = new SqlConnection(_cs);
        await c.OpenAsync(ct).ConfigureAwait(false);
        var rows = await c.QueryAsync<CajaGestorItemDto>(
            new CommandDefinition(sql, new { OficinaId = oficinaId }, cancellationToken: ct)).ConfigureAwait(false);
        return rows.ToList();
    }

    public async Task<List<CajaComboItemDto>> ListCajasActivasAsync(
        int? oficinaId = null,
        CancellationToken ct = default)
    {
        Ensure();
        var sedeFilter = oficinaId is >= 1 ? "AND c.OficinaId = @OficinaId" : "";
        var sql = $"""
            SELECT c.CajaId,
                   c.Denominacion
            FROM CREDITO.Caja AS c
            WHERE c.Estado = CAST(1 AS bit)
              {sedeFilter}
            ORDER BY c.Denominacion;
            """;

        await using var c = new SqlConnection(_cs);
        await c.OpenAsync(ct).ConfigureAwait(false);
        var rows = await c.QueryAsync<CajaComboItemDto>(
            new CommandDefinition(sql, new { OficinaId = oficinaId }, cancellationToken: ct)).ConfigureAwait(false);
        return rows.ToList();
    }

    public async Task<string?> GetDenominacionPorCajeroAsync(int cajeroId, CancellationToken ct = default)
    {
        if (cajeroId < 1)
        {
            return null;
        }

        Ensure();
        const string sql = """
            SELECT TOP (1) c.Denominacion
            FROM CREDITO.Caja AS c
            WHERE c.CajeroId = @CajeroId
            ORDER BY c.CajaId;
            """;

        await using var connection = new SqlConnection(_cs);
        await connection.OpenAsync(ct).ConfigureAwait(false);
        return await connection
            .ExecuteScalarAsync<string?>(
                new CommandDefinition(sql, new { CajeroId = cajeroId }, cancellationToken: ct))
            .ConfigureAwait(false);
    }

    private void Ensure()
    {
        if (string.IsNullOrWhiteSpace(_cs))
        {
            throw new InvalidOperationException(
                "Configure CreditoDatabase:ConnectionString (appsettings, variables de entorno o dotnet user-secrets).");
        }
    }
}
