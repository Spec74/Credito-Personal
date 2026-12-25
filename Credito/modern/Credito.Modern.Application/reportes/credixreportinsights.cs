using System.Globalization;
using QuestPDF.Fluent;
using QuestPDF.Infrastructure;

namespace Credito.Modern.Application.Reportes;

/// <summary>
/// Indicadores clave de un informe tabular, derivados solo de sus propias filas (sin datos externos ni
/// estimaciones), y su franja de presentación: permiten leer la decisión antes de recorrer la tabla.
/// </summary>
public static class CredixReportInsights
{
    private static readonly string[] AgentColumns = ["Agente", "AgenteNombre", "Gestor", "Cajero"];

    /// <summary>Orden de preferencia de la columna de monto que representa el informe.</summary>
    private static readonly string[] PrincipalAmountColumns =
        ["Saldo", "SaldoCartera", "MontoCredito", "Importe", "MontoDesembolso", "SumPago"];

    public static IReadOnlyList<(string Label, string Value)> Compute(
        IReadOnlyList<CredixLegacyColumnSpec>? specs,
        IReadOnlyList<IReadOnlyList<string>> rows,
        IReadOnlyList<string>? totalColumns)
    {
        if (specs is null || rows.Count == 0)
            return [];

        var result = new List<(string, string)> { ("Registros", rows.Count.ToString("N0", CredixReportTokens.Pe)) };

        var totals = CredixReportTotals.Compute(specs, rows, totalColumns);
        if (totals.Count == 0)
            return result;

        var byName = totals.ToDictionary(t => specs[t.Key].CsvName, t => t.Value, StringComparer.OrdinalIgnoreCase);

        if (byName.TryGetValue("Saldo", out var saldo) && byName.TryGetValue("Mora", out var mora) && saldo > 0m)
            result.Add(("Mora sobre saldo", Percent(mora / saldo)));

        var principal = PrincipalAmountColumns.FirstOrDefault(byName.ContainsKey) ?? specs[totals.Keys.Min()].CsvName;
        var principalIdx = IndexOf(specs, principal);
        var principalTotal = byName.GetValueOrDefault(principal);
        if (principalIdx < 0 || principalTotal <= 0m)
            return result;

        var label = specs[principalIdx].DisplayLabel;
        result.Add(($"Promedio · {label}", CredixReportTotals.Format(principalTotal / rows.Count)));

        var top = TopAgent(specs, rows, principalIdx);
        if (top is { Total: > 0m } best)
            result.Add(($"Mayor concentración ({label})", $"{best.Agent} · {Percent(best.Total / principalTotal)}"));

        return result;
    }

    /// <summary>Franja «Indicadores clave».</summary>
    public static void Compose(IContainer container, IReadOnlyList<(string Label, string Value)> items) =>
        container
            .Border(0.6f)
            .BorderColor(CredixReportTokens.BorderSoft)
            .Padding(5)
            .Row(row =>
            {
                foreach (var (label, value) in items)
                {
                    row.RelativeItem().Column(c =>
                    {
                        c.Item().Text(label).FontSize(CredixReportTokens.FontSizeDense)
                            .FontColor(CredixReportTokens.MutedText);
                        c.Item().Text(value).Bold().FontSize(CredixReportTokens.FontSizeSection)
                            .FontColor(CredixReportTokens.BrandDark);
                    });
                }
            });

    private static (string Agent, decimal Total)? TopAgent(
        IReadOnlyList<CredixLegacyColumnSpec> specs,
        IReadOnlyList<IReadOnlyList<string>> rows,
        int amountIdx)
    {
        var agentIdx = specs
            .Select((s, i) => (s, i))
            .Where(x => AgentColumns.Contains(x.s.CsvName, StringComparer.OrdinalIgnoreCase))
            .Select(x => x.i)
            .DefaultIfEmpty(-1)
            .First();
        if (agentIdx < 0)
            return null;

        var groups = rows
            .Where(r => agentIdx < r.Count && amountIdx < r.Count && !string.IsNullOrWhiteSpace(r[agentIdx]))
            .GroupBy(r => r[agentIdx].Trim(), StringComparer.OrdinalIgnoreCase)
            .Select(g => (Agent: g.Key, Total: g.Sum(r => ParseAmount(r[amountIdx]))))
            .OrderByDescending(g => g.Total)
            .ToList();

        return groups.Count > 1 ? groups[0] : null;
    }

    private static int IndexOf(IReadOnlyList<CredixLegacyColumnSpec> specs, string csvName)
    {
        for (var i = 0; i < specs.Count; i++)
        {
            if (specs[i].CsvName.Equals(csvName, StringComparison.OrdinalIgnoreCase))
                return i;
        }

        return -1;
    }

    private static decimal ParseAmount(string raw) =>
        decimal.TryParse(raw, NumberStyles.Any, CultureInfo.InvariantCulture, out var v) ? v : 0m;

    private static string Percent(decimal ratio) =>
        $"{(ratio * 100m).ToString("N1", CredixReportTokens.Pe)} %";
}
