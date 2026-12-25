using System.Globalization;

namespace Credito.Modern.Application.Reportes;

/// <summary>
/// Indicadores clave derivados solo de las filas del propio informe (sin datos externos ni
/// estimaciones): permiten leer la decisión antes de recorrer la tabla.
/// </summary>
public static class CredixReportInsights
{
    private static readonly string[] AgentColumns = ["Agente", "AgenteNombre", "Gestor", "Cajero"];
    private static readonly string[] PrincipalAmountColumns =
        ["Saldo", "SaldoCartera", "MontoCredito", "Importe", "MontoDesembolso", "SumPago"];

    public static IReadOnlyList<(string Label, string Value)> Compute(
        IReadOnlyList<CredixLegacyColumnSpec>? specs,
        IReadOnlyList<IReadOnlyList<string>> rows,
        IReadOnlyList<string>? totalColumns)
    {
        var result = new List<(string, string)>();
        if (specs is null || rows.Count == 0)
            return result;

        result.Add(("Registros", rows.Count.ToString("N0", CredixReportTokens.Pe)));

        var totals = CredixReportTotals.Compute(specs, rows, totalColumns);
        if (totals.Count == 0)
            return result;

        var byName = totals.ToDictionary(t => specs[t.Key].CsvName, t => t.Value, StringComparer.OrdinalIgnoreCase);

        if (byName.TryGetValue("Saldo", out var saldo) && byName.TryGetValue("Mora", out var mora) && saldo > 0m)
            result.Add(("Mora sobre saldo", $"{(mora / saldo * 100m).ToString("N1", CredixReportTokens.Pe)} %"));

        var principal = PrincipalAmountColumns.FirstOrDefault(byName.ContainsKey)
            ?? specs[totals.Keys.Min()].CsvName;
        var principalIdx = Array.FindIndex(specs.ToArray(), s => s.CsvName.Equals(principal, StringComparison.OrdinalIgnoreCase));
        var principalTotal = byName.GetValueOrDefault(principal);
        if (principalIdx < 0 || principalTotal <= 0m)
            return result;

        var principalLabel = specs[principalIdx].DisplayLabel;
        result.Add(($"Promedio · {principalLabel}", CredixReportTotals.Format(principalTotal / rows.Count)));

        var agentIdx = Array.FindIndex(specs.ToArray(), s => AgentColumns.Contains(s.CsvName, StringComparer.OrdinalIgnoreCase));
        if (agentIdx >= 0)
        {
            var groups = rows
                .Where(r => agentIdx < r.Count && principalIdx < r.Count && !string.IsNullOrWhiteSpace(r[agentIdx]))
                .GroupBy(r => r[agentIdx].Trim(), StringComparer.OrdinalIgnoreCase)
                .Select(g => (Agente: g.Key, Total: g.Sum(r =>
                    decimal.TryParse(r[principalIdx], NumberStyles.Any, CultureInfo.InvariantCulture, out var v) ? v : 0m)))
                .OrderByDescending(g => g.Total)
                .ToList();
            if (groups.Count > 1 && groups[0].Total > 0m)
            {
                var pct = groups[0].Total / principalTotal * 100m;
                result.Add(($"Mayor concentración ({principalLabel})",
                    $"{groups[0].Agente} · {pct.ToString("N1", CredixReportTokens.Pe)} %"));
            }
        }

        return result;
    }
}
