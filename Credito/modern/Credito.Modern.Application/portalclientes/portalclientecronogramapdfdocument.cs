using System.Globalization;
using Credito.Modern.Application.CreditoPlanes;
using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;

namespace Credito.Modern.Application.PortalClientes;

/// <summary>
/// Cronograma de pagos estándar orientado al cliente (Portal de Clientes).
/// Independiente de los reportes internos del ERP: no expone usuarios internos,
/// gastos operativos ni bloques de firma.
/// </summary>
public static class PortalClienteCronogramaPdfDocument
{
    public static byte[] Build(PortalCreditoDetalleDto detalle, string nombreCliente, string dniCliente)
    {
        var r = detalle.Resumen;
        var cuotas = detalle.Cuotas;

        var metaFields = new (string Label, string Value)[]
        {
            ("Titular", CreditoPdfBranding.OrDash(nombreCliente)),
            ("DNI / Documento", CreditoPdfBranding.OrDash(dniCliente)),
            ("Crédito N.°", r.CreditoId.ToString(CultureInfo.InvariantCulture)),
            ("Agencia", CreditoPdfBranding.OrDash(r.Oficina)),
            ("Fecha de desembolso", CreditoPdfBranding.OrDash(r.FechaDesembolso)),
            ("Monto financiado", CreditoPdfBranding.Money(r.MontoCredito)),
            ("Plazo", $"{r.NumeroCuotas} cuota(s)"),
            ("Total pagado", CreditoPdfBranding.Money(r.TotalPagado)),
            ("Saldo pendiente", CreditoPdfBranding.Money(r.SaldoPendiente)),
        };

        var totalCuota = cuotas.Sum(x => x.MontoCuota);
        var totalPagado = cuotas.Sum(x => x.ImportePagado);
        var totalSaldo = cuotas.Sum(x => x.SaldoPorPagar);

        return Document.Create(doc =>
        {
            doc.Page(page =>
            {
                page.Size(PageSizes.A4);
                page.Margin(CreditoPdfBranding.PageMarginPt);
                page.DefaultTextStyle(s => s.FontSize(8.5f).FontFamily(Fonts.Arial));

                page.Header().Column(col =>
                {
                    CreditoPdfBranding.ComposeTitleBlock(
                        col,
                        "CRONOGRAMA DE PAGOS",
                        "Portal de Clientes · Documento informativo");
                    col.Item().PaddingTop(6).Element(c => CreditoPdfBranding.ComposeMetaGrid(c, metaFields, 3));
                });

                page.Content().PaddingTop(10).Column(col =>
                {
                    col.Item().Element(c => CreditoPdfBranding.ComposeSectionTitle(c, "Detalle de cuotas"));
                    col.Item().PaddingTop(4).Table(table =>
                    {
                        table.ColumnsDefinition(cols =>
                        {
                            cols.ConstantColumn(42);
                            cols.RelativeColumn(1.4f);
                            cols.RelativeColumn(1.3f);
                            cols.RelativeColumn(1.3f);
                            cols.RelativeColumn(1.3f);
                            cols.RelativeColumn(1.2f);
                        });

                        table.Header(h =>
                        {
                            void H(string t, bool right = false)
                            {
                                var cell = h.Cell()
                                    .Background(CreditoPdfBranding.HeaderBg)
                                    .Border(0.5f)
                                    .BorderColor(CreditoPdfBranding.HeaderBg)
                                    .PaddingVertical(5)
                                    .PaddingHorizontal(5);
                                var txt = right ? cell.AlignRight().Text(t) : cell.Text(t);
                                txt.Bold().FontSize(8).FontColor(Colors.White);
                            }

                            H("Cuota");
                            H("Vencimiento");
                            H("Monto cuota", true);
                            H("Pagado", true);
                            H("Saldo", true);
                            H("Estado");
                        });

                        for (var i = 0; i < cuotas.Count; i++)
                        {
                            var cu = cuotas[i];
                            var bg = i % 2 == 1 ? CreditoPdfBranding.Zebra : Colors.White;

                            IContainer B(IContainer c) => c
                                .Background(bg)
                                .BorderBottom(0.5f)
                                .BorderColor(CreditoPdfBranding.Border)
                                .PaddingVertical(4)
                                .PaddingHorizontal(5);

                            table.Cell().Element(B).Text(cu.Numero.ToString(CultureInfo.InvariantCulture));
                            table.Cell().Element(B).Text(CreditoPdfBranding.OrDash(cu.FechaVencimiento));
                            table.Cell().Element(B).AlignRight().Text(CreditoPdfBranding.Money(cu.MontoCuota));
                            table.Cell().Element(B).AlignRight().Text(CreditoPdfBranding.Money(cu.ImportePagado));
                            table.Cell().Element(B).AlignRight().Text(CreditoPdfBranding.Money(cu.SaldoPorPagar));
                            table.Cell().Element(B).Text(FormatearEstadoCuota(cu.Estado));
                        }

                        void T(string t, bool right = false)
                        {
                            var cell = table.Cell()
                                .Background(CreditoPdfBranding.TotalsBg)
                                .BorderTop(1)
                                .BorderColor(CreditoPdfBranding.HeaderBg)
                                .PaddingVertical(5)
                                .PaddingHorizontal(5);
                            var txt = right ? cell.AlignRight().Text(t) : cell.Text(t);
                            txt.Bold().FontSize(8.5f);
                        }

                        T("TOTAL");
                        T($"{cuotas.Count} cuotas");
                        T(CreditoPdfBranding.Money(totalCuota), true);
                        T(CreditoPdfBranding.Money(totalPagado), true);
                        T(CreditoPdfBranding.Money(totalSaldo), true);
                        T("");
                    });

                    col.Item().PaddingTop(12)
                        .Background(CreditoPdfBranding.MetaBg)
                        .Border(0.5f)
                        .BorderColor(CreditoPdfBranding.Border)
                        .Padding(8)
                        .Text(
                            "Documento informativo generado desde el Portal de Clientes de Inversiones CrediConfiable. " +
                            "No requiere firma ni sello. Para constancias oficiales o cancelación anticipada, acérquese a su agencia.")
                        .FontSize(Credito.Modern.Application.Reportes.CredixReportTokens.FontSizeDense)
                        .FontColor(Colors.Grey.Darken2);
                });

                page.Footer().AlignRight().Text(t =>
                {
                    t.Span("Página ").FontSize(Credito.Modern.Application.Reportes.CredixReportTokens.FontSizeDense).FontColor(Colors.Grey.Darken1);
                    t.CurrentPageNumber().FontSize(Credito.Modern.Application.Reportes.CredixReportTokens.FontSizeDense).FontColor(Colors.Grey.Darken1);
                    t.Span(" de ").FontSize(Credito.Modern.Application.Reportes.CredixReportTokens.FontSizeDense).FontColor(Colors.Grey.Darken1);
                    t.TotalPages().FontSize(Credito.Modern.Application.Reportes.CredixReportTokens.FontSizeDense).FontColor(Colors.Grey.Darken1);
                });
            });
        }).GeneratePdf();
    }

    private static string FormatearEstadoCuota(string estado) => estado switch
    {
        "PAGADA" => "Pagada",
        "VENCIDA" => "Vencida",
        _ => "Pendiente",
    };
}
