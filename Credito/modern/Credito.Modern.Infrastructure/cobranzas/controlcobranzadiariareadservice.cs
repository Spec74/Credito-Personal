using Credito.Modern.Application.Cobranzas;
using Dapper;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Options;

namespace Credito.Modern.Infrastructure.Cobranzas;

public sealed class ControlCobranzaDiariaReadService(IOptions<SqlDatabaseOptions> options)
    : IControlCobranzaDiariaReadService
{
    private readonly string _connectionString = options.Value.ConnectionString;

    public async Task<IReadOnlyList<ControlCobranzaPlanPagoRow>> ObtenerPlanPagoRangoAsync(
        DateOnly fechaIni,
        DateOnly fechaFin,
        int? oficinaId,
        int? gestorId,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(_connectionString))
        {
            throw new InvalidOperationException(
                "Configure CreditoDatabase:ConnectionString (appsettings, variables de entorno o dotnet user-secrets).");
        }

        const string sql = """
            SELECT
                c.CreditoId,
                c.PersonaId,
                ISNULL(per.NombreCompleto, N'') AS Cliente,
                per.NumeroDocumento AS Documento,
                c.OficinaId,
                o.Denominacion AS Oficina,
                ISNULL(c.UsuarioRegId, 0) AS GestorId,
                ISNULL(ug.NombreUsuario, N'') AS Gestor,
                pp.PlanPagoId,
                pp.Numero,
                pp.FechaVencimiento,
                pp.Cuota,
                pp.Estado,
                pp.PagoCuota,
                pp.FechaPagoCuota
            FROM CREDITO.Credito AS c
            INNER JOIN CREDITO.PlanPago AS pp
                ON pp.CreditoId = c.CreditoId
            INNER JOIN MAESTRO.Persona AS per
                ON per.PersonaId = c.PersonaId
            INNER JOIN MAESTRO.Oficina AS o
                ON o.OficinaId = c.OficinaId
            LEFT JOIN MAESTRO.Usuario AS ug
                ON ug.UsuarioId = c.UsuarioRegId
            WHERE c.FormaPago = N'D'
              AND c.Estado = N'DES'
              AND pp.FechaVencimiento >= @FechaIni
              AND pp.FechaVencimiento <= @FechaFin
              AND (@OficinaId IS NULL OR c.OficinaId = @OficinaId)
              AND (@GestorId IS NULL OR c.UsuarioRegId = @GestorId)
            ORDER BY per.NombreCompleto, c.CreditoId, pp.FechaVencimiento, pp.Numero;
            """;

        await using var connection = new SqlConnection(_connectionString);
        await connection.OpenAsync(cancellationToken).ConfigureAwait(false);

        var rows = await connection.QueryAsync<ControlCobranzaPlanPagoRow>(
            new CommandDefinition(
                sql,
                new
                {
                    FechaIni = fechaIni.ToDateTime(TimeOnly.MinValue),
                    FechaFin = fechaFin.ToDateTime(TimeOnly.MinValue),
                    OficinaId = oficinaId is >= 1 ? oficinaId : null,
                    GestorId = gestorId is >= 1 ? gestorId : null,
                },
                cancellationToken: cancellationToken)).ConfigureAwait(false);

        return rows.AsList();
    }
}
