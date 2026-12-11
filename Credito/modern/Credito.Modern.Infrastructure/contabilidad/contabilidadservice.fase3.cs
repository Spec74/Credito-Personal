using Credito.Modern.Application.Contabilidad;
using Dapper;
using Microsoft.Data.SqlClient;

namespace Credito.Modern.Infrastructure.Contabilidad;

public sealed partial class ContabilidadService
{
    public async Task<ContabilidadEstadosFinancierosDto> ObtenerEstadosFinancierosAsync(
        string periodo,
        int? oficinaId,
        CancellationToken ct = default)
    {
        _ = ParsePeriodo(periodo);
        var resumen = await ObtenerResumenMensualAsync(periodo, oficinaId, null, ct).ConfigureAwait(false);

        await using var cn = new SqlConnection(_cs);
        await cn.OpenAsync(ct).ConfigureAwait(false);

        const string sql = """
            SELECT
                pc.CuentaCodigo,
                pc.Denominacion,
                pc.TipoCuenta,
                pc.Naturaleza,
                ISNULL(SUM(d.Debe), 0) AS DebePeriodo,
                ISNULL(SUM(d.Haber), 0) AS HaberPeriodo
            FROM CONTA.PlanCuenta pc
            LEFT JOIN CONTA.AsientoDetalle d ON d.CuentaCodigo = pc.CuentaCodigo
            LEFT JOIN CONTA.Asiento a ON a.AsientoId = d.AsientoId
                AND a.Periodo = @periodo
                AND a.Estado = 'VIGENTE'
                AND (@oficinaId IS NULL OR a.OficinaId = @oficinaId)
            WHERE pc.Estado = 1
            GROUP BY pc.CuentaCodigo, pc.Denominacion, pc.TipoCuenta, pc.Naturaleza
            HAVING ISNULL(SUM(CASE WHEN a.AsientoId IS NOT NULL THEN d.Debe ELSE 0 END), 0) > 0
                OR ISNULL(SUM(CASE WHEN a.AsientoId IS NOT NULL THEN d.Haber ELSE 0 END), 0) > 0
            ORDER BY pc.CuentaCodigo;
            """;

        // Filter properly by joining only matching period/office details
        const string sqlClean = """
            SELECT
                pc.CuentaCodigo,
                pc.Denominacion,
                pc.TipoCuenta,
                pc.Naturaleza,
                ISNULL(SUM(CASE WHEN a.AsientoId IS NOT NULL THEN d.Debe ELSE 0 END), 0) AS DebePeriodo,
                ISNULL(SUM(CASE WHEN a.AsientoId IS NOT NULL THEN d.Haber ELSE 0 END), 0) AS HaberPeriodo
            FROM CONTA.PlanCuenta pc
            LEFT JOIN CONTA.AsientoDetalle d ON d.CuentaCodigo = pc.CuentaCodigo
            LEFT JOIN CONTA.Asiento a ON a.AsientoId = d.AsientoId
                AND a.Periodo = @periodo
                AND a.Estado = 'VIGENTE'
                AND (@oficinaId IS NULL OR a.OficinaId = @oficinaId)
            WHERE pc.Estado = 1
            GROUP BY pc.CuentaCodigo, pc.Denominacion, pc.TipoCuenta, pc.Naturaleza
            HAVING ISNULL(SUM(CASE WHEN a.AsientoId IS NOT NULL THEN d.Debe ELSE 0 END), 0) > 0
                OR ISNULL(SUM(CASE WHEN a.AsientoId IS NOT NULL THEN d.Haber ELSE 0 END), 0) > 0
            ORDER BY pc.CuentaCodigo;
            """;

        _ = sql;
        var rows = (await cn.QueryAsync<BalanceRawRow>(
            new CommandDefinition(sqlClean, new { periodo, oficinaId }, cancellationToken: ct)).ConfigureAwait(false)).ToList();

        var balance = rows.Select(r =>
        {
            var neto = r.DebePeriodo - r.HaberPeriodo;
            var saldoDeudor = neto > 0m ? neto : 0m;
            var saldoAcreedor = neto < 0m ? -neto : 0m;
            return new ContabilidadBalanceCuentaDto(
                r.CuentaCodigo, r.Denominacion, r.TipoCuenta, r.Naturaleza,
                r.DebePeriodo, r.HaberPeriodo, saldoDeudor, saldoAcreedor);
        }).ToList();

        var ingFin = balance
            .Where(b => b.TipoCuenta.Equals("INGRESO", StringComparison.OrdinalIgnoreCase) && b.CuentaCodigo == "7721")
            .Sum(b => b.SaldoAcreedor - b.SaldoDeudor);
        var ingOtros = balance
            .Where(b => b.TipoCuenta.Equals("INGRESO", StringComparison.OrdinalIgnoreCase) && b.CuentaCodigo != "7721")
            .Sum(b => b.SaldoAcreedor - b.SaldoDeudor);
        var gastosOp = balance
            .Where(b => b.TipoCuenta.Equals("GASTO", StringComparison.OrdinalIgnoreCase))
            .Sum(b => b.SaldoDeudor - b.SaldoAcreedor);

        // Si aún no se generaron asientos del mes, reflejar fallback informativo del resumen devengado
        if (balance.Count == 0)
        {
            ingFin = resumen.InteresDevengadoMes;
            ingOtros = resumen.MoraCobradaMes;
            gastosOp = resumen.TotalGastosMes;
        }

        var totalIng = ingFin + ingOtros;
        var resultadoNeto = totalIng - gastosOp;
        var margen = totalIng > 0m ? decimal.Round(resultadoNeto * 100m / totalIng, 2, MidpointRounding.AwayFromZero) : 0m;

        return new ContabilidadEstadosFinancierosDto(
            Periodo: periodo,
            OficinaId: oficinaId,
            AlcanceLabel: resumen.AlcanceLabel,
            BalanceComprobacion: balance,
            TotalDebe: balance.Sum(b => b.DebePeriodo),
            TotalHaber: balance.Sum(b => b.HaberPeriodo),
            TotalSaldoDeudor: balance.Sum(b => b.SaldoDeudor),
            TotalSaldoAcreedor: balance.Sum(b => b.SaldoAcreedor),
            IngresosFinancieros: ingFin,
            IngresosMoratoriosYOtros: ingOtros,
            TotalIngresos: totalIng,
            TotalGastosOperativos: gastosOp,
            ResultadoNetoPeriodo: resultadoNeto,
            MargenNetoPorcentaje: margen);
    }

    private sealed class BalanceRawRow
    {
        public string CuentaCodigo { get; set; } = "";
        public string Denominacion { get; set; } = "";
        public string TipoCuenta { get; set; } = "";
        public string Naturaleza { get; set; } = "D";
        public decimal DebePeriodo { get; set; }
        public decimal HaberPeriodo { get; set; }
    }
}
