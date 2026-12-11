using System.Text;
using Credito.Modern.Application.CreditoPlanes;
using Credito.Modern.Application.Reportes;

namespace Credito.Modern.Tests;

public sealed class RptClientesNuevosMesReportTests
{
    [Fact]
    public void Csv_excluye_columnas_inservibles_y_totaliza_solo_en_corte()
    {
        var rows = new List<RptCreditoObservadoRowDto>
        {
            new()
            {
                OficinaId = 1, Oficina = "OFICINA PRINCIPAL", CreditoId = 90532,
                Cliente = "CONDORI GONZALES, VILMA",
                FechaPrimerPago = new DateTime(2026, 12, 4),
                FechaVencimiento = new DateTime(2027, 1, 4),
                MontoCredito = 1000m, Interes = 150m,
                AgenteId = 1026, Agente = "VILCAMICHE ATAUCUSI, NANCY KARINA",
                Observacion = "OBS", TramiteAdm = 20m, CentralRiesgo = 5m,
            },
            new()
            {
                OficinaId = 1, Oficina = "OFICINA PRINCIPAL", CreditoId = 90630,
                Cliente = "PAITA JARAMILLO, ANA MARIA",
                FechaPrimerPago = new DateTime(2027, 1, 5), // posterior al corte de diciembre
                FechaVencimiento = new DateTime(2027, 2, 5),
                MontoCredito = 3000m, Interes = 450m,
                AgenteId = 1025, Agente = "VILLALOBOS MARTINEZ, JUDITH YENIFER",
                Observacion = "OBS", TramiteAdm = 50m, CentralRiesgo = 10m,
            },
        };

        var bytes = RptClientesNuevosMesCsvFormatter.ToUtf8BomCsv(rows, new DateTime(2026, 12, 10));
        var csv = Encoding.UTF8.GetString(bytes);

        Assert.DoesNotContain("Observacion", csv);
        Assert.DoesNotContain("TramiteAdm", csv);
        Assert.DoesNotContain("CentralRiesgo", csv);
        Assert.Contains("En corte", csv);
        Assert.Contains("Excluido (inicio posterior)", csv);
        Assert.Contains("TOTAL EN CORTE,1,,,,1000.00,150.00,", csv);
    }

    [Fact]
    public void Pdf_ejecutivo_genera_documento_valido_con_ranking_y_excluidos()
    {
        var rows = new List<RptCreditoObservadoRowDto>
        {
            new()
            {
                OficinaId = 1, Oficina = "AGENCIA AYACUCHO", CreditoId = 90532,
                Cliente = "CONDORI GONZALES, VILMA",
                FechaPrimerPago = new DateTime(2026, 12, 4),
                FechaVencimiento = new DateTime(2027, 1, 4),
                MontoCredito = 1000m, Interes = 150m,
                AgenteId = 1026, Agente = "VILCAMICHE ATAUCUSI, NANCY KARINA",
            },
            new()
            {
                OficinaId = 1, Oficina = "AGENCIA AYACUCHO", CreditoId = 90630,
                Cliente = "PAITA JARAMILLO, ANA MARIA",
                FechaPrimerPago = new DateTime(2027, 1, 5),
                FechaVencimiento = new DateTime(2027, 2, 5),
                MontoCredito = 3000m, Interes = 450m,
                AgenteId = 1025, Agente = "VILLALOBOS  MARTINEZ, JUDITH  YENIFER",
            },
        };
        var agentes = new List<AgenteOficinaActivoDto>
        {
            new() { UsuarioId = 1026, NombreCompleto = "VILCAMICHE ATAUCUSI, NANCY KARINA" },
            new() { UsuarioId = 1025, NombreCompleto = "VILLALOBOS  MARTINEZ, JUDITH  YENIFER" },
        };

        var pdf = RptClientesNuevosMesPdfDocument.Build(
            rows,
            agentes,
            "AGENCIA AYACUCHO",
            new DateTime(2026, 12, 1),
            new DateTime(2026, 12, 10));

        Assert.NotNull(pdf);
        Assert.True(pdf.Length > 2000);
        Assert.Equal("%PDF-", Encoding.ASCII.GetString(pdf, 0, 5));
    }
}
