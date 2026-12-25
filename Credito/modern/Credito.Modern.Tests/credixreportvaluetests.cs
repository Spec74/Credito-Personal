using Credito.Modern.Application.Reportes;
using Xunit;

namespace Credito.Modern.Tests;

public sealed class CredixReportValueTests
{
    private static IReadOnlyList<IReadOnlyList<string>> Rows(params string[][] r) =>
        r.Select(x => (IReadOnlyList<string>)x).ToList();

    [Fact]
    public void Celda_no_reduce_letra_por_texto_largo_tamano_unico_por_tabla()
    {
        var headers = new[] { "Cliente", "Monto" };
        var rows = Rows(
            ["ANA PEREZ", "10.00"],
            ["ROSARIO DEL PILAR MENDOZA QUISPE DE LA CRUZ", "20.00"]);

        var size = CredixPdfCellText.UniformTableFont(headers, rows, 8.5f);

        // Nombres con espacios se parten en líneas; no fuerzan reducir la tabla.
        Assert.Equal(8.5f, size);
    }

    [Fact]
    public void Token_extra_largo_reduce_toda_la_tabla_con_piso_legible()
    {
        var rows = Rows(["correo.muy.largo.sin.espacios@dominio.com", "1"]);
        var size = CredixPdfCellText.UniformTableFont(["Correo", "N"], rows, 8.5f);

        Assert.InRange(size, CredixPdfCellText.MinTableFontSize, 8.5f);
    }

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

        var r = CredixLegacyPdfDocument.DropEmptyColumns(table);

        Assert.Equal(["Cliente", "Monto"], r.Headers);
        Assert.Equal(2, r.ColumnSpecs!.Count);
        Assert.All(r.Rows, row => Assert.Equal(2, row.Count));
    }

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
