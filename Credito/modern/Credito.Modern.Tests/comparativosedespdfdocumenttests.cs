using Credito.Modern.Application.Dashboard;

namespace Credito.Modern.Tests;

public sealed class ComparativoSedesPdfDocumentTests
{
    [Fact]
    public void Build_con_sede_devuelve_pdf()
    {
        var red = new DashboardAdminRedDto(
            DateTime.Today,
            1,
            100m,
            80m,
            25m,
            40m,
            30m,
            10m,
            0m,
            12.5m,
            3,
            1,
            2,
            20,
            0,
            0,
            1,
            [
                new DashboardAdminRedSedeRowDto(
                    1, "Pichari", 100m, 80m, 25m, 40m, 10m, 12.5m, 3, 1, 2, 20, "ambar", "Mora"),
            ]);
        var bytes = ComparativoSedesPdfDocument.Build(red);
        Assert.Equal((byte)'%', bytes[0]);
        Assert.True(bytes.Length > 400);
    }
}
