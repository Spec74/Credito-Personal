using Credito.Modern.Application.Reportes;
using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;

namespace Credito.Modern.Application.Dashboard;

public static class ComparativoSedesPdfDocument
{
    static ComparativoSedesPdfDocument()
    {
        QuestPDF.Settings.License = LicenseType.Community;
    }

    public static byte[] Build(DashboardAdminRedDto red)
    {
        var logo = CredixReportAssets.LoadLogo();
        var printedAt = CredixReportTokens.NowPrinted();
        var sedes = red.Sedes.OrderByDescending(s => s.PorcentajeMora).ToList();
        var maxMora = sedes.Count == 0 ? 0m : sedes.Max(s => s.PorcentajeMora);

        return Document.Create(document =>
        {
            document.Page(page =>
            {
                page.Size(PageSizes.A4.Landscape());
                page.Margin(CredixReportTokens.PageMarginLandscapePt);
                page.DefaultTextStyle(s => s.FontSize(CredixReportTokens.FontSizeBody));

                page.Header().Column(col =>
                {
                    col.Item().Element(c =>
                        CredixLegacyPdfDocument.ComposeTitleBand(c, logo, "COMPARATIVO DE SEDES", printedAt));
                    col.Item().PaddingTop(4).Element(c =>
                        CredixLegacyPdfDocument.ComposeMetadataBlock(
                            c,
                            [
                                new CredixLegacyPdfDocument.MetadataLine("Sedes: ", red.TotalSedes.ToString(CredixReportTokens.Inv)),
                                new CredixLegacyPdfDocument.MetadataLine("Cobrado hoy: ", $"S/ {CredixReportTokens.FormatMoney(red.CobradoHoy)}"),
                                new CredixLegacyPdfDocument.MetadataLine("Mora de la red: ", $"{red.PorcentajeMoraRed.ToString("N1", CredixReportTokens.Pe)} %"),
                            ]));
                });

                page.Content().PaddingTop(6).Column(col =>
                {
                    foreach (var s in sedes)
                    {
                        col.Item().PaddingBottom(2).Row(row =>
                        {
                            row.ConstantItem(150).AlignMiddle().Text(s.NombreOficina).FontSize(CredixReportTokens.FontSizeBody);
                            row.ConstantItem(42).AlignMiddle().AlignRight()
                                .Text($"{s.PorcentajeMora.ToString("N1", CredixReportTokens.Pe)} %").FontSize(CredixReportTokens.FontSizeBody);
                            row.RelativeItem().PaddingLeft(8).Height(8).AlignMiddle().Row(bar =>
                            {
                                var share = maxMora <= 0 || s.PorcentajeMora <= 0
                                    ? 0f
                                    : (float)(s.PorcentajeMora / maxMora);
                                if (share > 0 && share < 0.03f)
                                    share = 0.03f;
                                var color = s.Semaforo.Equals("rojo", StringComparison.OrdinalIgnoreCase)
                                    ? Color.FromHex("#9B2C2C")
                                    : s.Semaforo.Equals("ambar", StringComparison.OrdinalIgnoreCase)
                                        ? Color.FromHex("#C47B17")
                                        : Color.FromHex("#2F6FAD");
                                if (share >= 0.999f)
                                {
                                    bar.RelativeItem().Height(8).Background(color);
                                    return;
                                }

                                if (share > 0)
                                    bar.RelativeItem(share).Height(8).Background(color);
                                bar.RelativeItem(Math.Max(0.001f, 1f - share)).Height(8)
                                    .Background(CredixReportTokens.SoftBg);
                            });
                        });
                    }

                    col.Item().PaddingTop(8).Table(table =>
                    {
                        table.ColumnsDefinition(c =>
                        {
                            c.RelativeColumn(1.6f);
                            c.RelativeColumn(1);
                            c.RelativeColumn(1);
                            c.ConstantColumn(52);
                            c.ConstantColumn(52);
                            c.ConstantColumn(64);
                            c.ConstantColumn(52);
                        });
                        table.Header(h =>
                        {
                            foreach (var label in new[] { "Sede", "Cobrado hoy", "Desembolso hoy", "% mora", "Cli. mora", "Clientes", "Estado" })
                            {
                                h.Cell().Element(CredixLegacyPdfDocument.HeaderCell)
                                    .Text(label).Bold().FontSize(CredixReportTokens.FontSizeBody);
                            }
                        });
                        foreach (var s in sedes)
                        {
                            Cell(table, s.NombreOficina);
                            Cell(table, CredixReportTokens.FormatMoney(s.CobradoHoy), numeric: true);
                            Cell(table, CredixReportTokens.FormatMoney(s.DesembolsoHoy), numeric: true);
                            Cell(table, s.PorcentajeMora.ToString("N1", CredixReportTokens.Pe), numeric: true);
                            Cell(table, s.ClientesMora.ToString(CredixReportTokens.Inv), center: true);
                            Cell(table, s.TotalClientes.ToString(CredixReportTokens.Inv), center: true);
                            Cell(table, s.Semaforo, center: true);
                        }
                    });
                });

                page.Footer().Element(c => CredixReportTokens.ComposeStandardFooter(c, sedes.Count));
            });
        }).GeneratePdf();
    }

    private static void Cell(TableDescriptor table, string value, bool numeric = false, bool center = false)
    {
        IContainer Style(IContainer c) =>
            numeric
                ? CredixLegacyPdfDocument.BodyCellNumeric(c)
                : center
                    ? CredixLegacyPdfDocument.BodyCellCenter(c)
                    : CredixLegacyPdfDocument.BodyCell(c);
        table.Cell().Element(Style).Text(value).FontSize(CredixReportTokens.FontSizeBody);
    }
}
