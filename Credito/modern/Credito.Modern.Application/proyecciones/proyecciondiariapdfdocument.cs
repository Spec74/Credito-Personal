using System.Globalization;
using Credito.Modern.Application.Reportes;
using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;

namespace Credito.Modern.Application.Proyecciones;

/// <summary>
/// PDF corporativo CrediConfiable de Proyecciones Diarias.
/// Paridad visual con el formato gerencial: Detalle por analista | Oficina,
/// 8 columnas, colores por resultado y fila TOTAL + leyenda de reglas.
/// </summary>
public static class ProyeccionDiariaPdfDocument
{
    private static readonly Color CumpleColor = Color.FromHex("#15803D");
    private static readonly Color ParcialColor = Color.FromHex("#B45309");
    private static readonly Color NoCumpleColor = Color.FromHex("#B91C1C");
    private static readonly Color SinMetaColor = Color.FromHex("#64748B");

    static ProyeccionDiariaPdfDocument()
    {
        QuestPDF.Settings.License = LicenseType.Community;
    }

    public static byte[] Build(ProyeccionDiariaResponse data)
    {
        var logo = CredixReportAssets.LoadLogo();
        var printedAt = CredixReportTokens.NowPrinted();
        var inv = CredixReportTokens.Inv;
        var fechaDisp = DateTime.TryParseExact(
            data.Fecha,
            "yyyy-MM-dd",
            CultureInfo.InvariantCulture,
            DateTimeStyles.None,
            out var f)
            ? f.ToString("dd/MM/yyyy", CultureInfo.InvariantCulture)
            : data.Fecha;

        var mostrarOficina = data.OficinaFiltroId is null;
        var titulo = $"DETALLE POR ANALISTA | {data.OficinaTitulo.ToUpperInvariant()}";
        var metadata = new List<CredixLegacyPdfDocument.MetadataLine>
        {
            new("Evaluación: ", $"Meta diaria frente a créditos aprobados ({fechaDisp})"),
            new("Estado: ", data.Estado),
            new("Resumen: ", $"Cumple: {data.Kpis.Cumplen} · Parcial: {data.Kpis.Parciales} · No cumple: {data.Kpis.NoCumplen} · Sin meta: {data.Kpis.SinMeta}"),
        };
        if (!string.IsNullOrWhiteSpace(data.ObservacionBrechas))
        {
            metadata.Add(new("Observaciones / brechas: ", data.ObservacionBrechas));
        }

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
                        CredixLegacyPdfDocument.ComposeTitleBand(c, logo, titulo, printedAt));
                    col.Item().PaddingTop(4).Element(c =>
                        CredixLegacyPdfDocument.ComposeMetadataBlock(c, metadata));
                });

                page.Content().PaddingTop(8).Column(col =>
                {
                    if (mostrarOficina && data.PorOficina.Count > 1)
                    {
                        col.Item().Text("Resumen por oficina").Bold().FontSize(CredixReportTokens.FontSizeSection).FontColor(CredixReportTokens.BrandDark);
                        col.Item().PaddingTop(4).Table(t =>
                        {
                            t.ColumnsDefinition(c =>
                            {
                                c.RelativeColumn(2.4f);
                                c.RelativeColumn(1.2f);
                                c.RelativeColumn(1.2f);
                                c.RelativeColumn(0.9f);
                                c.RelativeColumn(0.9f);
                                c.RelativeColumn(0.9f);
                                c.RelativeColumn(0.9f);
                                c.RelativeColumn(1.6f);
                            });
                            t.Header(h =>
                            {
                                void H(string label) =>
                                    h.Cell().Element(CredixLegacyPdfDocument.HeaderCell)
                                        .Text(label).Bold().FontSize(CredixLegacyPdfDocument.FontSizeBody);

                                H("Oficina");
                                H("Meta S/");
                                H("Aprob. S/");
                                H("% monto");
                                H("Meta op.");
                                H("Aprob. op.");
                                H("% op.");
                                H("C / P / NC / SM");
                            });
                            foreach (var o in data.PorOficina)
                            {
                                t.Cell().Element(CredixLegacyPdfDocument.BodyCell).Text(o.Oficina);
                                t.Cell().Element(CredixLegacyPdfDocument.BodyCellNumeric).Text(o.MetaMonto.ToString("N2", inv));
                                t.Cell().Element(CredixLegacyPdfDocument.BodyCellNumeric).Text(o.AprobadoMonto.ToString("N2", inv));
                                t.Cell().Element(CredixLegacyPdfDocument.BodyCellCenter).Text(FmtPct(o.PorcentajeMonto, inv));
                                t.Cell().Element(CredixLegacyPdfDocument.BodyCellCenter).Text(o.MetaOperaciones.ToString(inv));
                                t.Cell().Element(CredixLegacyPdfDocument.BodyCellCenter).Text(o.AprobadoOperaciones.ToString(inv));
                                t.Cell().Element(CredixLegacyPdfDocument.BodyCellCenter).Text(FmtPct(o.PorcentajeOperaciones, inv));
                                t.Cell().Element(CredixLegacyPdfDocument.BodyCellCenter)
                                    .Text($"{o.Cumplen} / {o.Parciales} / {o.NoCumplen} / {o.SinMeta}");
                            }
                        });
                        col.Item().PaddingTop(10);
                    }

                    col.Item().Table(table =>
                    {
                        table.ColumnsDefinition(c =>
                        {
                            if (mostrarOficina) c.RelativeColumn(1.5f);
                            c.RelativeColumn(2.6f);
                            c.RelativeColumn(1.2f);
                            c.RelativeColumn(1.2f);
                            c.RelativeColumn(0.95f);
                            c.RelativeColumn(0.85f);
                            c.RelativeColumn(0.85f);
                            c.RelativeColumn(0.95f);
                            c.RelativeColumn(1.3f);
                        });

                        table.Header(h =>
                        {
                            void H(string label) =>
                                h.Cell().Element(CredixLegacyPdfDocument.HeaderCell)
                                    .Text(label).Bold().FontSize(CredixLegacyPdfDocument.FontSizeBody);

                            if (mostrarOficina) H("Oficina");
                            H("Analista");
                            H("Meta S/");
                            H("Aprob. S/");
                            H("% monto");
                            H("Meta op.");
                            H("Aprob. op.");
                            H("% op.");
                            H("Resultado");
                        });

                        var idx = 0;
                        foreach (var r in data.Filas)
                        {
                            var bg = idx++ % 2 == 1 ? CredixReportTokens.Zebra : Colors.White;
                            IContainer Cell(IContainer c) => CredixLegacyPdfDocument.BodyCell(c.Background(bg));
                            IContainer Num(IContainer c) => CredixLegacyPdfDocument.BodyCellNumeric(c.Background(bg));
                            IContainer Ctr(IContainer c) => CredixLegacyPdfDocument.BodyCellCenter(c.Background(bg));

                            if (mostrarOficina) table.Cell().Element(Cell).Text(r.Oficina);
                            table.Cell().Element(Cell).Text(r.Analista);
                            table.Cell().Element(Num).Text(r.MetaMonto.ToString("N2", inv));
                            table.Cell().Element(Num).Text(r.AprobadoMonto.ToString("N2", inv));
                            table.Cell().Element(Ctr).Text(FmtPct(r.PorcentajeMonto, inv));
                            table.Cell().Element(Ctr).Text(r.MetaOperaciones.ToString(inv));
                            table.Cell().Element(Ctr).Text(r.AprobadoOperaciones.ToString(inv));
                            table.Cell().Element(Ctr).Text(FmtPct(r.PorcentajeOperaciones, inv));
                            table.Cell().Element(Ctr).Text(LabelResultado(r.Resultado))
                                .Bold().FontColor(ColorResultado(r.Resultado));
                        }

                        // Fila TOTAL
                        IContainer TotL(IContainer c) => CredixLegacyPdfDocument.BodyCell(c.Background(CredixReportTokens.TotalsBg));
                        IContainer TotN(IContainer c) => CredixLegacyPdfDocument.BodyCellNumeric(c.Background(CredixReportTokens.TotalsBg));
                        IContainer TotC(IContainer c) => CredixLegacyPdfDocument.BodyCellCenter(c.Background(CredixReportTokens.TotalsBg));

                        if (mostrarOficina) table.Cell().Element(TotL).Text("").Bold();
                        table.Cell().Element(TotL).Text("TOTAL").Bold();
                        table.Cell().Element(TotN).Text(data.Kpis.MetaMonto.ToString("N2", inv)).Bold();
                        table.Cell().Element(TotN).Text(data.Kpis.AprobadoMonto.ToString("N2", inv)).Bold();
                        table.Cell().Element(TotC).Text(FmtPct(data.Kpis.PorcentajeMonto, inv)).Bold();
                        table.Cell().Element(TotC).Text(data.Kpis.MetaOperaciones.ToString(inv)).Bold();
                        table.Cell().Element(TotC).Text(data.Kpis.AprobadoOperaciones.ToString(inv)).Bold();
                        table.Cell().Element(TotC).Text(FmtPct(data.Kpis.PorcentajeOperaciones, inv)).Bold();
                        table.Cell().Element(TotC).Text("").Bold();
                    });

                    col.Item().PaddingTop(8).Column(notes =>
                    {
                        notes.Item().Text("CUMPLE: alcanza ambas metas. PARCIAL: alcanza una meta. NO CUMPLE: no alcanza ninguna.")
                            .FontSize(CredixReportTokens.FontSizeDense).FontColor(CredixReportTokens.MutedText);
                        notes.Item().Text("SIN META: no se calcula porcentaje. Sin registro de aprobación: se muestra 0.")
                            .FontSize(CredixReportTokens.FontSizeDense).FontColor(CredixReportTokens.MutedText);
                        notes.Item().Text($"Fuente: proyecciones diarias registradas y créditos aprobados (MontoCredito) del {fechaDisp}.")
                            .FontSize(CredixReportTokens.FontSizeDense).FontColor(CredixReportTokens.MutedText);
                    });
                });

                page.Footer().Element(c =>
                    CredixReportTokens.ComposeStandardFooter(c, data.Filas.Count));
            });
        }).GeneratePdf();
    }

    private static string FmtPct(decimal? pct, CultureInfo inv) =>
        pct is { } v ? $"{v.ToString("0.0", inv)}%" : "Sin meta";

    private static string LabelResultado(string res) => res switch
    {
        ProyeccionResultado.Cumple => "CUMPLE",
        ProyeccionResultado.Parcial => "PARCIAL",
        ProyeccionResultado.NoCumple => "NO CUMPLE",
        _ => "SIN META",
    };

    private static Color ColorResultado(string res) => res switch
    {
        ProyeccionResultado.Cumple => CumpleColor,
        ProyeccionResultado.Parcial => ParcialColor,
        ProyeccionResultado.NoCumple => NoCumpleColor,
        _ => SinMetaColor,
    };
}
