using System.Globalization;
using Credito.Modern.Application.Reportes;
using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;

namespace Credito.Modern.Application.CreditoPlanes;

public static class RptSaldoCarteraCajaDiarioPdfDocument
{
    private static readonly Color HeaderBg = CredixReportTokens.TableHeaderStrong;
    private static readonly Color BorderColor = CredixReportTokens.BorderSoft;
    private static readonly Color Zebra = CredixReportTokens.Zebra;

    static RptSaldoCarteraCajaDiarioPdfDocument()
    {
        QuestPDF.Settings.License = LicenseType.Community;
    }

    public sealed record Header(string Oficina, string PeriodoIni, string PeriodoFin);

    public static byte[] Build(IReadOnlyList<RptSaldoCarteraCajaDiarioRowDto> rows, Header header)
    {
        var logo = CredixReportAssets.LoadLogo();
        var printedAt = CredixReportTokens.NowPrinted();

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
                        CredixLegacyPdfDocument.ComposeTitleBand(c, logo, "SALDO DE CARTERA", printedAt));
                    col.Item().PaddingTop(4).Element(c =>
                        CredixLegacyPdfDocument.ComposeMetadataBlock(
                            c,
                            [
                                new CredixLegacyPdfDocument.MetadataLine("Oficina: ", header.Oficina),
                                new CredixLegacyPdfDocument.MetadataLine(
                                    "Periodo: ",
                                    $"{header.PeriodoIni} → {header.PeriodoFin}"),
                            ]));
                });

                page.Content().PaddingTop(6).Column(col =>
                {
                    col.Item().Element(c => ComposeMora(c, rows));
                    col.Item().PaddingTop(8).Element(c => ComposeTable(c, rows, CredixReportTokens.Pe));
                });

                page.Footer().Element(c => CredixReportTokens.ComposeStandardFooter(c, rows.Count));
            });
        }).GeneratePdf();
    }

    private static void ComposeMora(IContainer container, IReadOnlyList<RptSaldoCarteraCajaDiarioRowDto> rows)
    {
        var top = rows
            .OrderByDescending(r => r.SaldoMoraCarteraFin)
            .Take(8)
            .ToList();
        var max = top.Count == 0 ? 0m : top.Max(r => r.SaldoMoraCarteraFin);
        container.Column(col =>
        {
            var cobrado = rows.Sum(r => r.MontoCobradoFin);
            var mora = rows.Sum(r => r.SaldoMoraCarteraFin);
            var cartera = rows.Sum(r => r.SaldoCarteraSinMoraFin);
            col.Item().PaddingBottom(4).Text(text =>
            {
                text.Span("Cartera al cierre: ").FontColor(CredixReportTokens.MutedText);
                text.Span($"S/ {CredixReportTokens.FormatMoney(cartera)}").SemiBold();
                text.Span("    Mora: ").FontColor(CredixReportTokens.MutedText);
                text.Span($"S/ {CredixReportTokens.FormatMoney(mora)}").SemiBold();
                text.Span("    Cobrado: ").FontColor(CredixReportTokens.MutedText);
                text.Span($"S/ {CredixReportTokens.FormatMoney(cobrado)}").SemiBold();
            });
            foreach (var r in top)
            {
                col.Item().PaddingBottom(2).Row(row =>
                {
                    row.ConstantItem(140).AlignMiddle()
                        .Text(string.IsNullOrWhiteSpace(r.Agente) ? "—" : r.Agente).FontSize(CredixReportTokens.FontSizeBody);
                    row.ConstantItem(64).AlignMiddle().AlignRight()
                        .Text(CredixReportTokens.FormatMoney(r.SaldoMoraCarteraFin)).FontSize(CredixReportTokens.FontSizeBody);
                    row.RelativeItem().PaddingLeft(8).Height(8).AlignMiddle().Row(bar =>
                    {
                        var share = max <= 0 || r.SaldoMoraCarteraFin <= 0
                            ? 0f
                            : (float)(r.SaldoMoraCarteraFin / max);
                        if (share > 0 && share < 0.03f)
                            share = 0.03f;
                        if (share >= 0.999f)
                        {
                            bar.RelativeItem().Height(8).Background(Color.FromHex("#9B2C2C"));
                            return;
                        }

                        if (share > 0)
                            bar.RelativeItem(share).Height(8).Background(Color.FromHex("#9B2C2C"));
                        bar.RelativeItem(Math.Max(0.001f, 1f - share)).Height(8)
                            .Background(CredixReportTokens.SoftBg);
                    });
                });
            }
        });
    }

    private static void ComposeTable(
        IContainer container,
        IReadOnlyList<RptSaldoCarteraCajaDiarioRowDto> rows,
        CultureInfo culture)
    {
        container.Table(table =>
        {
            table.ColumnsDefinition(columns =>
            {
                columns.RelativeColumn(1.3f);
                columns.RelativeColumn(1.5f);
                columns.ConstantColumn(58);
                columns.RelativeColumn(1);
                columns.RelativeColumn(1);
                columns.RelativeColumn(0.9f);
                columns.RelativeColumn(1);
                columns.RelativeColumn(0.9f);
                columns.RelativeColumn(1);
                columns.RelativeColumn(0.9f);
                columns.RelativeColumn(1);
                columns.RelativeColumn(1);
            });

            table.Header(h =>
            {
                foreach (var label in Headers)
                {
                    h.Cell().Background(HeaderBg)
                        .Border(CredixLegacyPdfDocument.HeaderBorderPt)
                        .BorderColor(HeaderBg)
                        .PaddingVertical(3)
                        .PaddingHorizontal(2)
                        .AlignMiddle()
                        .AlignCenter()
                        .Text(label).Bold().FontSize(CredixReportTokens.FontSizeDense).FontColor(Colors.White);
                }
            });

            for (var i = 0; i < rows.Count; i++)
            {
                var r = rows[i];
                var bg = i % 2 == 0 ? Colors.White : Zebra;
                Text(table, r.Caja, bg);
                Text(table, r.Agente, bg);
                Text(table, Date(r.FechaCierreFin, culture), bg, center: true);
                Money(table, r.SalidasFin, bg, culture);
                Money(table, r.MontoCobradoFin, bg, culture);
                Money(table, r.MontoCobradoFin - (r.MontoCobradoIni ?? 0m), bg, culture);
                Money(table, r.SaldoCarteraSinMoraFin, bg, culture);
                Money(table, r.SaldoCarteraSinMoraFin - r.SaldoCarteraSinMoraIni, bg, culture);
                Money(table, r.SaldoMoraCarteraFin, bg, culture);
                Money(table, r.SaldoMoraCarteraFin - r.SaldoMoraCarteraIni, bg, culture);
                Money(table, r.SaldoVencidoFin, bg, culture);
                Money(table, r.SaldoMorosidadFin, bg, culture);
            }
        });
    }

    private static readonly string[] Headers =
    [
        "Caja",
        "Asesor",
        "Cierre",
        "Desemb.",
        "Cobrado",
        "Δ cobrado",
        "Cartera",
        "Δ cartera",
        "Mora",
        "Δ mora",
        "Vencido",
        "Morosidad",
    ];

    private static void Text(TableDescriptor table, string? value, Color bg, bool center = false)
    {
        var cell = table.Cell()
            .Background(bg)
            .Border(CredixLegacyPdfDocument.BodyBorderPt)
            .BorderColor(BorderColor)
            .PaddingVertical(2)
            .PaddingHorizontal(2)
            .AlignMiddle();
        if (center)
            cell = cell.AlignCenter();
        cell.Text(value ?? string.Empty).FontSize(CredixReportTokens.FontSizeDense);
    }

    private static void Money(TableDescriptor table, decimal value, Color bg, CultureInfo culture)
    {
        table.Cell()
            .Background(bg)
            .Border(CredixLegacyPdfDocument.BodyBorderPt)
            .BorderColor(BorderColor)
            .PaddingVertical(2)
            .PaddingHorizontal(2)
            .AlignMiddle()
            .AlignRight()
            .Text(value.ToString("N2", culture))
            .FontSize(CredixReportTokens.FontSizeDense);
    }

    private static string Date(DateTime? value, CultureInfo culture) =>
        value is null ? string.Empty : value.Value.ToString("dd/MM/yyyy", culture);
}
