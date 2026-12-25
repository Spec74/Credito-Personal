using System.Data;
using Credito.Modern.Application.CreditoPlanes;
using Dapper;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Options;

namespace Credito.Modern.Infrastructure.CreditoPlanes;

public sealed class RptMovimientoCajaAnuladoReadService(IOptions<SqlDatabaseOptions> options)
    : IRptMovimientoCajaAnuladoReadService
{
    private readonly string _connectionString = options.Value.ConnectionString;

    public async Task<IReadOnlyList<RptMovimientoCajaAnuladoRowDto>> ListarAsync(
        int oficinaId,
        DateTime fechaIni,
        DateTime fechaFin,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(_connectionString))
        {
            throw new InvalidOperationException(
                "Configure CreditoDatabase:ConnectionString (appsettings, variables de entorno o dotnet user-secrets).");
        }

        if (oficinaId < 1)
        {
            throw new ArgumentOutOfRangeException(nameof(oficinaId), "oficinaId debe ser >= 1.");
        }

        var yi = fechaIni.Year;
        var yf = fechaFin.Year;
        if (yi < 1900 || yi > 2100 || yf < 1900 || yf > 2100)
        {
            throw new ArgumentOutOfRangeException(nameof(fechaIni), "Las fechas deben tener año entre 1900 y 2100.");
        }

        if (fechaIni.Date > fechaFin.Date)
        {
            throw new ArgumentOutOfRangeException(nameof(fechaIni), "fechaIni no puede ser posterior a fechaFin.");
        }

        await using var connection = new SqlConnection(_connectionString);
        await connection.OpenAsync(cancellationToken).ConfigureAwait(false);
        // Una sola consulta set-based: la oficina se filtra en SQL (antes: SP + IN con N ids, que
        // fallaba por encima de 2100 parámetros) y el rango es inclusivo del último día, sargable.
        const string sql = """
            SELECT mc.MovimientoCajaId, mc.Operacion, mc.ImportePago,
                   p.NombreCompleto AS Persona, mc.Descripcion, mc.FechaReg,
                   u.NombreUsuario AS UsuarioRegistro,
                   mca.Observacion AS MotivoAnulacion, mca.FechaReg AS FechaAnulacion,
                   ua.NombreUsuario AS UsuarioAnulacion
            FROM CREDITO.MovimientoCaja AS mc
            INNER JOIN CREDITO.MovimientoCajaAnu AS mca ON mca.MovimientoCajaId = mc.MovimientoCajaId
            INNER JOIN CREDITO.CajaDiario AS cd ON cd.CajaDiarioId = mc.CajaDiarioId
            INNER JOIN CREDITO.Caja AS c ON c.CajaId = cd.CajaId
            INNER JOIN MAESTRO.Persona AS p ON p.PersonaId = mc.PersonaId
            INNER JOIN MAESTRO.Usuario AS u ON u.UsuarioId = mc.UsuarioRegId
            INNER JOIN MAESTRO.Usuario AS ua ON ua.UsuarioId = mca.UsuarioRegId
            WHERE mc.Estado = 0
              AND c.OficinaId = @OficinaId
              AND mc.FechaReg >= @FechaIni
              AND mc.FechaReg < DATEADD(DAY, 1, @FechaFin)
            ORDER BY mc.FechaReg, mc.MovimientoCajaId;
            """;
        var rows = await connection.QueryAsync<RptMovimientoCajaAnuladoRowDto>(
            new CommandDefinition(
                sql,
                new { OficinaId = oficinaId, FechaIni = fechaIni.Date, FechaFin = fechaFin.Date },
                cancellationToken: cancellationToken)).ConfigureAwait(false);
        return rows.AsList();
    }
}
