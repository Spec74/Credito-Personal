using Credito.Modern.Application.Reportes;
using Xunit;

namespace Credito.Modern.Tests;

public sealed class CredixReportInsightsTests
{
    private static IReadOnlyList<IReadOnlyList<string>> Rows(params string[][] r) =>
        r.Select(x => (IReadOnlyList<string>)x).ToList();

    [Fact]
    public void Indicadores_calculan_mora_concentracion_y_promedio_con_datos_reales()
    {
        var specs = new[]
        {
            new CredixLegacyColumnSpec("Agente", "Agente"),
            new CredixLegacyColumnSpec("Saldo", "Saldo", CredixColumnAlign.Right),
            new CredixLegacyColumnSpec("Mora", "Mora", CredixColumnAlign.Right),
        };
        var rows = Rows(["JUAN", "300.00", "30.00"], ["ANA", "100.00", "10.00"]);

        var ins = CredixReportInsights.Compute(specs, rows, ["Saldo", "Mora"]);

        Assert.Contains(ins, i => i.Label == "Registros" && i.Value == "2");
        Assert.Contains(ins, i => i.Label == "Mora sobre saldo" && i.Value.StartsWith("10.0"));
        Assert.Contains(ins, i => i.Label.StartsWith("Mayor concentración") && i.Value.StartsWith("JUAN") && i.Value.Contains("75.0"));
    }

    [Fact]
    public void Pdf_con_indicadores_se_genera()
    {
        var specs = new[]
        {
            new CredixLegacyColumnSpec("Agente", "Agente"),
            new CredixLegacyColumnSpec("Saldo", "Saldo", CredixColumnAlign.Right),
            new CredixLegacyColumnSpec("Mora", "Mora", CredixColumnAlign.Right),
        };
        var pdf = CredixLegacyPdfDocument.FromTable(new CredixLegacyPdfDocument.ReportTable(
            "PRUEBA", [], ["Agente", "Saldo", "Mora"],
            Rows(["JUAN", "300.00", "30.00"], ["ANA", "100.00", "0"]),
            ColumnSpecs: specs, TotalColumns: ["Saldo", "Mora"]));

        Assert.True(pdf.Length > 1000);
    }
}
