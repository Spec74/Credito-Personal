using Credito.Modern.Application.Reportes;
using Xunit;

namespace Credito.Modern.Tests;

public sealed class CredixReportColumnPrunerTests
{
    private static IReadOnlyList<IReadOnlyList<string>> Rows(params string[][] r) =>
        r.Select(x => (IReadOnlyList<string>)x).ToList();

    [Fact]
    public void Columnas_sin_datos_se_omiten_y_las_con_datos_se_mantienen()
    {
        var specs = new[]
        {
            new CredixLegacyColumnSpec("Cliente", "Cliente"),
            new CredixLegacyColumnSpec("Nota", "Nota"),
            new CredixLegacyColumnSpec("Monto", "Monto", CredixColumnAlign.Right),
        };
        var table = new CredixLegacyPdfDocument.ReportTable(
            "T", [], ["Cliente", "Nota", "Monto"],
            Rows(["A", "", "10.00"], ["B", "—", "5.00"]),
            ColumnSpecs: specs);

        var r = CredixReportColumnPruner.DropEmpty(table);

        Assert.Equal(["Cliente", "Monto"], r.Headers);
        Assert.Equal(2, r.ColumnSpecs!.Count);
        Assert.All(r.Rows, row => Assert.Equal(2, row.Count));
    }
}
