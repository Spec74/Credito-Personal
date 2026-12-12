using Credito.Modern.Application.Clientes;
using Dapper;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Options;

namespace Credito.Modern.Infrastructure.Clientes;

public sealed class ClienteListadoReadService(IOptions<SqlDatabaseOptions> options)
    : IClienteListadoReadService
{
    private readonly string _connectionString = options.Value.ConnectionString;

    private static readonly IReadOnlyDictionary<string, string> SortColumns =
        new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
        {
            ["Codigo"] = "Codigo",
            ["Cliente"] = "Cliente",
            ["Documento"] = "Documento",
            ["Celular"] = "Celular",
            ["Email"] = "Email",
            ["Direccion"] = "Direccion",
            ["PersonaId"] = "PersonaId",
        };

    public async Task<ClienteListadoResultDto> ListarAsync(
        ClienteCarteraFiltro filtro,
        string? buscar,
        int page,
        int pageSize,
        string sortField,
        string sortDirection,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(filtro);

        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 5, 100);
        var offset = (page - 1) * pageSize;
        var buscarTrim = buscar?.Trim() ?? string.Empty;
        var conBuscar = buscarTrim.Length >= 2;
        var clave = $"%{buscarTrim}%";
        var sortCol = SortColumns.TryGetValue(sortField ?? "Codigo", out var col) ? col : "Codigo";
        var sortDir = string.Equals(sortDirection, "desc", StringComparison.OrdinalIgnoreCase)
            ? "DESC"
            : "ASC";

        EnsureConnection();
        await using var connection = new SqlConnection(_connectionString);
        await connection.OpenAsync(cancellationToken).ConfigureAwait(false);

        var fromSql = ClienteCarteraSql.FromPersonaCliente(filtro);
        var whereSql = ClienteCarteraSql.BusquedaWhere(conBuscar);
        var parameters = new
        {
            Clave = clave,
            UsuarioId = filtro.UsuarioId,
            OficinaId = filtro.OficinaId,
            Offset = offset,
            PageSize = pageSize,
        };

        var countSql = $"SELECT COUNT(DISTINCT p.PersonaId) {fromSql} {whereSql};";
        var total = await connection.ExecuteScalarAsync<int>(
            new CommandDefinition(countSql, parameters, cancellationToken: cancellationToken))
            .ConfigureAwait(false);

        var dataSql = $"""
            SELECT DISTINCT
                p.PersonaId,
                ISNULL(p.Codigo, '') AS Codigo,
                p.NombreCompleto AS Cliente,
                RTRIM(ISNULL(p.TipoDocumento, '') + ' ' + ISNULL(p.NumeroDocumento, '')) AS Documento,
                p.Celular1 AS Celular,
                p.EmailPersonal AS Email,
                p.Direccion
            {fromSql}
            {whereSql}
            ORDER BY {sortCol} {sortDir}, p.PersonaId ASC
            OFFSET @Offset ROWS FETCH NEXT @PageSize ROWS ONLY;
            """;

        var rows = await connection.QueryAsync<ClienteListadoRowDto>(
            new CommandDefinition(dataSql, parameters, cancellationToken: cancellationToken))
            .ConfigureAwait(false);

        return new ClienteListadoResultDto(
            rows.ToList(),
            total,
            page,
            pageSize,
            filtro.Codigo,
            filtro.Etiqueta);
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
