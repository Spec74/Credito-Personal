using Credito.Modern.Application.Reportes;
using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;

namespace Credito.Modern.Application.CreditoPlanes;

/// <summary>
/// PDF de movimiento de bóveda: paridad <c>rptMovimientoBoveda.rdlc</c> (cabecera de saldos
/// y estado, detalle de movimientos, resumen de cuenta al final).
/// </summary>
public static class RptMovimientoBovedaPdfDocument
{
    static RptMovimientoBovedaPdfDocument()
    {
        QuestPDF.Settings.License = LicenseType.Community;
    }

    public static byte[] Build(
        IReadOnlyList<RptMovimientoBovedaRowDto> rows,
        CredixLegacyReportContext context,
        BovedaAbiertaDto? cab,
        string? resumenCuenta = null)
    {
        var logo = CredixReportAssets.LoadLogo();
        var printedAt = CredixReportTokens.NowPrinted();
        var composicion = ResumenCuentaCajaParser.Compose(resumenCuenta);

        return Document.Create(document =>
        {
            document.Page(page =>
            {
                page.Size(PageSizes.A4);
                page.Margin(CredixReportTokens.PageMarginPortraitPt);
                page.DefaultTextStyle(s => s.FontSize(CredixReportTokens.FontSizeBody));

                page.Header().Column(col =>
                {
                    col.Item().Element(c =>
                        CajaSaldosPdfStyle.TitleBand(c, logo, "MOVIMIENTO BÓVEDA", printedAt));
                    col.Item().PaddingTop(6).Element(c => ComposeCab(c, context, cab));
                });

                page.Content().Column(col =>
                {
                    col.Item().PaddingTop(8).Element(c => ComposeTable(c, rows));
                    if (composicion.Items.Count > 0)
                        col.Item().PaddingTop(14).Element(c => ComposeResumenCuenta(c, composicion));
                });

                CajaSaldosPdfStyle.Footer(page, rows.Count);
            });
        }).GeneratePdf();
    }

    private static void ComposeCab(
        IContainer container,
        CredixLegacyReportContext context,
        BovedaAbiertaDto? cab)
    {
        container.Background(CajaSaldosPdfStyle.BandBg)
            .Border(0.6f)
            .BorderColor(CajaSaldosPdfStyle.Border)
            .Padding(8)
            .Column(col =>
            {
                col.Item().Row(row =>
                {
                    row.RelativeItem().Text(t =>
                    {
                        t.Span("Oficina: ").Bold();
                        t.Span(context.Oficina ?? "—");
                    });
                    row.RelativeItem().AlignCenter().Text(t =>
                    {
                        t.Span("Bóveda: ").Bold();
                        t.Span(context.Referencia ?? (cab is null ? "—" : $"N° {cab.BovedaId}"));
                    });
                    row.RelativeItem().AlignRight().Text(t =>
                    {
                        t.Span("Estado: ").Bold();
                        t.Span(cab is null ? "—" : cab.IndCierre ? "CERRADO" : "ABIERTO");
                    });
                });

                if (cab is not null)
                {
                    col.Item().PaddingTop(6).Row(row =>
                    {
                        Kpi(row, "Saldo inicial", cab.SaldoInicial);
                        Kpi(row, "Entradas", cab.Entradas);
                        Kpi(row, "Salidas", cab.Salidas);
                        Kpi(row, "Saldo final", cab.SaldoFinal, bold: true);
                    });
                }
            });
    }

    /// <summary>
    /// Bloque final (paridad pie del RDLC): composición por medio con etiquetas Central/Huanta.
    /// </summary>
    private static void ComposeResumenCuenta(
        IContainer container,
        ResumenCuentaCajaParser.Composicion composicion)
    {
        container.Column(col =>
        {
            col.Item().Text("RESUMEN DE CUENTA")
                .Bold()
                .FontSize(CredixReportTokens.FontSizeSection)
                .FontColor(CajaSaldosPdfStyle.Brand);

            col.Item().PaddingTop(4).Row(row =>
            {
                Kpi(row, "Total efectivo", composicion.Efectivo, bold: true);
                Kpi(row, "Total medios digitales", composicion.MediosDigitales, bold: true);
            });

            const int cols = 4;
            var items = composicion.Items;
            for (var i = 0; i < items.Count; i += cols)
            {
                var slice = items.Skip(i).Take(cols).ToList();
                col.Item().PaddingTop(6).Row(row =>
                {
                    foreach (var item in slice)
                    {
                        row.RelativeItem().PaddingRight(4).Element(c => ResumenCard(c, item));
                    }

                    for (var pad = slice.Count; pad < cols; pad++)
                        row.RelativeItem();
                });
            }
        });
    }

    private static void ResumenCard(IContainer container, ResumenCuentaCajaParser.Item item)
    {
        var etiqueta = ResumenCuentaCajaParser.DisplayLabel(item.Cuenta);
        var (mark, markColor) = BrandGlyph(etiqueta);
        var neg = item.Importe < 0;
        container
            .Background(CajaSaldosPdfStyle.BandBg)
            .Border(0.6f)
            .BorderColor(CajaSaldosPdfStyle.Border)
            .Padding(6)
            .Row(row =>
            {
                row.ConstantItem(18)
                    .Height(18)
                    .Background(Color.FromHex(markColor))
                    .AlignMiddle()
                    .AlignCenter()
                    .Text(mark)
                    .FontSize(CredixReportTokens.FontSizeDense)
                    .Bold()
                    .FontColor(Colors.White);
                row.RelativeItem().PaddingLeft(6).Column(col =>
                {
                    col.Item().Text(etiqueta)
                        .FontSize(CredixReportTokens.FontSizeDense)
                        .FontColor(Colors.Grey.Darken2);
                    col.Item().PaddingTop(2).Text(CajaSaldosPdfStyle.Money(item.Importe))
                        .FontSize(CredixReportTokens.FontSizeSection)
                        .Bold()
                        .FontColor(neg ? Colors.Red.Darken2 : CajaSaldosPdfStyle.Brand);
                });
            });
    }

    /// <summary>Glifo compacto por marca (paridad visual con logos SPA / sede propia).</summary>
    private static (string Mark, string Hex) BrandGlyph(string etiqueta)
    {
        var k = (etiqueta ?? string.Empty).Trim().ToUpperInvariant();
        if (k.Contains("EFECTIVO", StringComparison.Ordinal) || k is "CASH")
            return ("$", "#15803d");
        if (k.Contains("YAPE", StringComparison.Ordinal))
            return ("Y", "#742384");
        if (k.Contains("PLIN", StringComparison.Ordinal))
            return ("P", "#00a8e8");
        if (k.Contains("INTERBANK", StringComparison.Ordinal))
            return ("IB", "#00a651");
        if (k.Contains("BCP", StringComparison.Ordinal) || k.Contains("CREDITO", StringComparison.Ordinal))
            return ("BCP", "#002a8d");
        if (k.Contains("NACION", StringComparison.Ordinal))
            return ("BN", "#c8102e");
        if (k.Contains("BBVA", StringComparison.Ordinal))
            return ("BB", "#004481");
        if (k.Contains("SCOTIA", StringComparison.Ordinal))
            return ("SC", "#ec111a");
        var initial = k.Length > 0 ? k[..1] : "?";
        return (initial, "#114885");
    }

    private static void Kpi(RowDescriptor row, string label, decimal value, bool bold = false)
    {
        row.RelativeItem().Column(col =>
        {
            col.Item().Text(label).FontSize(CredixReportTokens.FontSizeDense).FontColor(Colors.Grey.Darken2);
            var text = col.Item().Text(CajaSaldosPdfStyle.Money(value)).FontSize(CredixReportTokens.FontSizeKpi);
            if (bold)
                text.Bold().FontColor(CajaSaldosPdfStyle.Brand);
        });
    }

    private static void ComposeTable(IContainer container, IReadOnlyList<RptMovimientoBovedaRowDto> rows)
    {
        container.Table(table =>
        {
            table.ColumnsDefinition(columns =>
            {
                columns.ConstantColumn(82);
                columns.ConstantColumn(48);
                columns.RelativeColumn(2.2f);
                columns.ConstantColumn(68);
                columns.ConstantColumn(68);
                columns.ConstantColumn(64);
                columns.RelativeColumn(1.4f);
            });

            table.Header(h =>
            {
                foreach (var label in new[]
                {
                    "Fecha", "Cód.", "Glosa", "Entrada", "Salida", "Tipo pago", "Registró",
                })
                {
                    h.Cell().Element(CajaSaldosPdfStyle.HeaderCell)
                        .AlignCenter()
                        .Text(label).Bold().FontColor(Colors.White).FontSize(CredixReportTokens.FontSizeDense);
                }
            });

            for (var i = 0; i < rows.Count; i++)
            {
                var r = rows[i];
                var bg = i % 2 == 0 ? Colors.White : CajaSaldosPdfStyle.Zebra;
                Cell(table, CajaSaldosPdfStyle.DateTime(r.FechaReg), bg, center: true);
                Cell(table, r.CodOperacion, bg, center: true);
                Cell(table, r.Glosa, bg);
                Money(table, r.Entrada, bg);
                Money(table, r.Salida, bg);
                Cell(table, r.TipoPago, bg, center: true);
                Cell(
                    table,
                    string.IsNullOrWhiteSpace(r.UsuarioReg) ? r.Agente : r.UsuarioReg,
                    bg);
            }

            table.Cell().ColumnSpan(3).Element(CajaSaldosPdfStyle.TotalsCell)
                .AlignRight().Text("TOTAL").Bold();
            Money(table, rows.Sum(r => r.Entrada ?? 0m), CajaSaldosPdfStyle.TotalsBg, totals: true);
            Money(table, rows.Sum(r => r.Salida ?? 0m), CajaSaldosPdfStyle.TotalsBg, totals: true);
            table.Cell().ColumnSpan(2).Element(CajaSaldosPdfStyle.TotalsCell);
        });
    }

    private static void Cell(TableDescriptor table, string? value, Color bg, bool center = false)
    {
        var cell = table.Cell().Element(c => CajaSaldosPdfStyle.BodyCell(c, bg));
        if (center)
            cell = cell.AlignCenter();
        cell.Text(value ?? string.Empty).FontSize(CredixReportTokens.FontSizeDense);
    }

    private static void Money(TableDescriptor table, decimal? value, Color bg, bool totals = false)
    {
        table.Cell()
            .Element(c => totals ? CajaSaldosPdfStyle.TotalsCell(c) : CajaSaldosPdfStyle.BodyCell(c, bg))
            .AlignRight()
            .Text(value is null or 0 ? string.Empty : CajaSaldosPdfStyle.Money(value.Value))
            .FontSize(CredixReportTokens.FontSizeDense)
            .Bold();
    }
}
