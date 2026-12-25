using Credito.Modern.Application.CreditoPlanes;
using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;

namespace Credito.Modern.Application.Reportes;

public static class CredixMorosidadPdfDocument
{
    private static readonly string[] TramoLabels = ["1–30 días", "31–60 días", "61–90 días", "91 días o más"];
    private static readonly Color[] TramoColors =
    [
        Color.FromHex("#2F6FAD"),
        Color.FromHex("#C47B17"),
        Color.FromHex("#C05621"),
        Color.FromHex("#9B2C2C"),
    ];

    static CredixMorosidadPdfDocument()
    {
        QuestPDF.Settings.License = LicenseType.Community;
    }

    public sealed record Header(
        string Oficina,
        string HastaFecha,
        int DiasAtrazoIni,
        int DiasAtrazoFin);

    public static byte[] Build(IReadOnlyList<RptCreditoMorosidadRowDto> rows, Header header)
    {
        var logo = CredixReportAssets.LoadLogo();
        var printedAt = CredixReportTokens.NowPrinted();
        var inv = CredixReportTokens.Inv;
        var metadata = new CredixLegacyPdfDocument.MetadataLine[]
        {
            new("Oficina: ", header.Oficina),
            new("Fecha corte: ", header.HastaFecha),
            new("Días de atraso: ", $"{header.DiasAtrazoIni} al {header.DiasAtrazoFin}"),
        };
        var tramos = BuildTramos(rows);

        return Document.Create(document =>
        {
            document.Page(page =>
            {
                page.Size(PageSizes.A4.Landscape());
                page.Margin(CredixReportTokens.PageMarginLandscapePt);
                page.DefaultTextStyle(s => s.FontSize(CredixLegacyPdfDocument.FontSizeBody));

                page.Header().Column(col =>
                {
                    col.Item().Element(c =>
                        CredixLegacyPdfDocument.ComposeTitleBand(
                            c, logo, "MOROSIDAD POR DÍAS DE ATRASO", printedAt));
                    col.Item().PaddingTop(4).Element(c =>
                        CredixLegacyPdfDocument.ComposeMetadataBlock(c, metadata));
                });

                page.Content().PaddingTop(6).Column(col =>
                {
                    col.Item().Element(c => ComposeResumen(c, rows, tramos));
                    col.Item().PaddingTop(8).Table(table =>
                    {
                        table.ColumnsDefinition(DefineColumns);
                        table.Header(h =>
                        {
                            void H(string label) =>
                                h.Cell().Element(CredixLegacyPdfDocument.HeaderCell)
                                    .Text(label).Bold().FontSize(CredixLegacyPdfDocument.FontSizeBody);

                            H("N° créd.");
                            H("Cliente");
                            H("Celular");
                            H("Dirección");
                            H("Artículo");
                            H("Saldo");
                            H("Cap. atraso");
                            H("Int. atraso");
                            H("Mora");
                            H("Deuda");
                            H("Días");
                            H("Cuotas");
                        });

                        foreach (var r in rows)
                            ComposeRow(table, r, inv);

                        ComposeTotals(table, rows);
                    });
                });

                page.Footer().Element(c => CredixReportTokens.ComposeStandardFooter(c, rows.Count));
            });
        }).GeneratePdf();
    }

    private static void ComposeResumen(
        IContainer container,
        IReadOnlyList<RptCreditoMorosidadRowDto> rows,
        IReadOnlyList<Tramo> tramos)
    {
        var saldo = rows.Sum(r => r.SaldoCredito ?? 0m);
        var deuda = rows.Sum(r => r.DeudaAtrazo ?? 0m);
        var max = tramos.Count == 0 ? 0m : tramos.Max(t => t.Deuda);

        container.Column(col =>
        {
            col.Item().PaddingBottom(4).Text(text =>
            {
                text.Span("Créditos: ").FontColor(CredixReportTokens.MutedText);
                text.Span(rows.Count.ToString(CredixReportTokens.Inv)).SemiBold();
                text.Span("    Saldo: ").FontColor(CredixReportTokens.MutedText);
                text.Span($"S/ {FormatDecimal(saldo)}").SemiBold();
                text.Span("    Deuda en atraso: ").FontColor(CredixReportTokens.MutedText);
                text.Span($"S/ {FormatDecimal(deuda)}").SemiBold();
            });

            for (var i = 0; i < tramos.Count; i++)
            {
                var t = tramos[i];
                var color = TramoColors[i];
                col.Item().PaddingBottom(2).Row(row =>
                {
                    row.ConstantItem(78).AlignMiddle().Text(t.Label).FontSize(CredixReportTokens.FontSizeBody);
                    row.ConstantItem(28).AlignMiddle().AlignRight()
                        .Text(t.Creditos.ToString(CredixReportTokens.Inv)).FontSize(CredixReportTokens.FontSizeBody);
                    row.ConstantItem(72).AlignMiddle().AlignRight()
                        .Text(FormatDecimal(t.Deuda)).FontSize(CredixReportTokens.FontSizeBody);
                    row.RelativeItem().PaddingLeft(8).Height(8).AlignMiddle().Row(bar =>
                    {
                        var share = max <= 0 || t.Deuda <= 0 ? 0f : (float)(t.Deuda / max);
                        if (t.Creditos > 0 && share < 0.03f)
                            share = 0.03f;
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
        });
    }

    private static void DefineColumns(TableColumnsDefinitionDescriptor cols)
    {
        cols.ConstantColumn(36);
        cols.RelativeColumn(1.6f);
        cols.ConstantColumn(58);
        cols.RelativeColumn(1.8f);
        cols.RelativeColumn(1.2f);
        cols.ConstantColumn(52);
        cols.ConstantColumn(52);
        cols.ConstantColumn(48);
        cols.ConstantColumn(44);
        cols.ConstantColumn(52);
        cols.ConstantColumn(32);
        cols.ConstantColumn(36);
    }

    private static void ComposeRow(TableDescriptor table, RptCreditoMorosidadRowDto r, IFormatProvider inv)
    {
        TextCell(table, r.CreditoId.ToString(inv), center: true);
        TextCell(table, Blank(r.Cliente));
        TextCell(table, Blank(r.Celular), center: true);
        TextCell(table, Blank(r.Direccion));
        TextCell(table, Blank(r.Articulo));
        TextCell(table, FormatDecimal(r.SaldoCredito), numeric: true);
        TextCell(table, FormatDecimal(r.CapitalAtrazo), numeric: true);
        TextCell(table, FormatDecimal(r.InteresAtrazo), numeric: true);
        TextCell(table, FormatDecimal(r.Mora), numeric: true);
        TextCell(table, FormatDecimal(r.DeudaAtrazo), numeric: true);
        TextCell(table, r.DiasAtrazo?.ToString(inv) ?? "—", center: true);
        TextCell(table, r.CuotasAtrazo?.ToString(inv) ?? "—", center: true);
    }

    private static void ComposeTotals(TableDescriptor table, IReadOnlyList<RptCreditoMorosidadRowDto> rows)
    {
        void Label(string value, bool numeric = false)
        {
            IContainer Style(IContainer c) =>
                numeric
                    ? CredixLegacyPdfDocument.BodyCellNumeric(c.Background(CredixReportTokens.TotalsBg))
                    : CredixLegacyPdfDocument.BodyCell(c.Background(CredixReportTokens.TotalsBg));
            table.Cell().Element(Style).Text(value).Bold().FontSize(CredixLegacyPdfDocument.FontSizeBody);
        }

        Label("Total");
        Label(string.Empty);
        Label(string.Empty);
        Label(string.Empty);
        Label(string.Empty);
        Label(FormatDecimal(rows.Sum(r => r.SaldoCredito ?? 0m)), numeric: true);
        Label(FormatDecimal(rows.Sum(r => r.CapitalAtrazo ?? 0m)), numeric: true);
        Label(FormatDecimal(rows.Sum(r => r.InteresAtrazo ?? 0m)), numeric: true);
        Label(FormatDecimal(rows.Sum(r => r.Mora ?? 0m)), numeric: true);
        Label(FormatDecimal(rows.Sum(r => r.DeudaAtrazo ?? 0m)), numeric: true);
        Label(string.Empty);
        Label(string.Empty);
    }

    private static void TextCell(TableDescriptor table, string? value, bool center = false, bool numeric = false)
    {
        IContainer Style(IContainer c) =>
            numeric
                ? CredixLegacyPdfDocument.BodyCellNumeric(c)
                : center
                    ? CredixLegacyPdfDocument.BodyCellCenter(c)
                    : CredixLegacyPdfDocument.BodyCell(c);

        table.Cell().Element(Style).Text(value ?? string.Empty)
            .FontSize(CredixLegacyPdfDocument.FontSizeBody);
    }

    private static IReadOnlyList<Tramo> BuildTramos(IReadOnlyList<RptCreditoMorosidadRowDto> rows)
    {
        var creditos = new int[4];
        var deuda = new decimal[4];
        foreach (var r in rows)
        {
            var i = TramoIndex(r.DiasAtrazo);
            creditos[i]++;
            deuda[i] += r.DeudaAtrazo ?? 0m;
        }

        var list = new Tramo[4];
        for (var i = 0; i < 4; i++)
            list[i] = new Tramo(TramoLabels[i], creditos[i], deuda[i]);
        return list;
    }

    private static int TramoIndex(int? dias)
    {
        var d = dias ?? 0;
        if (d <= 30) return 0;
        if (d <= 60) return 1;
        if (d <= 90) return 2;
        return 3;
    }

    private static string Blank(string? value) =>
        string.IsNullOrWhiteSpace(value) ? "—" : value;

    private static string FormatDecimal(decimal? v) =>
        v is null ? string.Empty : CredixReportTokens.FormatMoney(v.Value);

    private static string FormatDecimal(decimal v) => CredixReportTokens.FormatMoney(v);

    private readonly record struct Tramo(string Label, int Creditos, decimal Deuda);
}
