using System.Globalization;

namespace Credito.Modern.Application.Reportes;

/// <summary>
/// Quita de una tabla de informe las columnas sin información (vacías, «—» o cero en todas las filas):
/// ocupan ancho y restan legibilidad. Con menos de dos columnas restantes no se toca el informe.
/// </summary>
public static class CredixReportColumnPruner
{
    private const int MinColumnsToPrune = 3;

    public static CredixLegacyPdfDocument.ReportTable DropEmpty(CredixLegacyPdfDocument.ReportTable report)
    {
        if (report.Rows.Count == 0 || report.Headers.Count < MinColumnsToPrune)
            return report;

        var keep = Enumerable.Range(0, report.Headers.Count)
            .Where(c => report.Rows.Any(r => c < r.Count && HasData(r[c])))
            .ToList();

        if (keep.Count == report.Headers.Count || keep.Count < 2)
            return report;

        return report with
        {
            Headers = keep.Select(i => report.Headers[i]).ToList(),
            Rows = report.Rows
                .Select(r => (IReadOnlyList<string>)keep.Select(i => i < r.Count ? r[i] : string.Empty).ToList())
                .ToList(),
            ColumnSpecs = report.ColumnSpecs is { } specs && specs.Count == report.Headers.Count
                ? keep.Select(i => specs[i]).ToList()
                : report.ColumnSpecs,
        };
    }

    private static bool HasData(string? value)
    {
        if (string.IsNullOrWhiteSpace(value))
            return false;

        var t = value.Trim();
        if (t is "—" or "-" or "--" or "N/A")
            return false;

        return !(decimal.TryParse(t, NumberStyles.Any, CultureInfo.InvariantCulture, out var n) && n == 0m);
    }
}
