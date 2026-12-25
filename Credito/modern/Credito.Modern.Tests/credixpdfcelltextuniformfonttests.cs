using Credito.Modern.Application.Reportes;
using Xunit;

namespace Credito.Modern.Tests;

public sealed class CredixPdfCellTextUniformFontTests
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
}
