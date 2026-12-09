using System.Globalization;
using Credito.Modern.Application.CreditoPlanes;
using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;

namespace Credito.Modern.Application.PortalClientes;

/// <summary>
/// Estado de cuenta estándar orientado al cliente (Portal de Clientes).
/// Muestra resumen del crédito, cuotas con mora/pagos y abonos registrados,
/// sin campos confidenciales de agencia ni bloques de firma.
/// </summary>
public static class PortalClienteEstadoCuentaPdfDocument
{
    public static byte[] Build(PortalCreditoDetalleDto detalle, string nombreCliente, string dniCliente)
    {
        var r = detalle.Resumen;
        var cuotas = detalle.Cuotas;
        var pagos = detalle.Pagos;

        var metaFields = new (string Label, string Value)[]
        {
            ("Titular", CreditoPdfBranding.OrDash(nombreCliente)),
            ("DNI / Documento", CreditoPdfBranding.OrDash(dniCliente)),
            ("Crédito N.°", r.CreditoId.ToString(CultureInfo.InvariantCulture)),
            ("Agencia", CreditoPdfBranding.OrDash(r.Oficina)),
            ("Situación actual", FormatearSituacion(r.Situacion)),
            ("Fecha de desembolso", CreditoPdfBranding.OrDash(r.FechaDesembolso)),
            ("Monto financiado", CreditoPdfBranding.Money(r.MontoCredito)),
            ("Total pagado", CreditoPdfBranding.Money(r.TotalPagado)),
            ("Saldo pendiente", CreditoPdfBranding.Money(r.SaldoPendiente)),
        };

        var totalCuota = cuotas.Sum(x => x.MontoCuota);
        var totalMora = cuotas.Sum(x => x.ImporteMora);
        var totalPagado = cuotas.Sum(x => x.ImportePagado);
        var totalSaldo = cuotas.Sum(x => x.SaldoPorPagar);

        return Document.Create(doc =>
        {
            doc.Page(page =>
            {
                page.Size(PageSizes.A4);
                page.Margin(CreditoPdfBranding.PageMarginPt);
                page.DefaultTextStyle(s => s.FontSize(8.2f).FontFamily(Fonts.Arial));

                page.Header().Column(col =>
                {
                    CreditoPdfBranding.ComposeTitleBlock(
                        col,
                        "ESTADO DE CUENTA",
                        "Portal de Clientes · Documento informativo");
                    col.Item().PaddingTop(6).Element(c => CreditoPdfBranding.ComposeMetaGrid(c, metaFields, 3));
                });

                page.Content().PaddingTop(10).Column(col =>
                {
                    col.Item().Element(c => CreditoPdfBranding.ComposeSectionTitle(c, "Estado de cuotas"));
                    col.Item().PaddingTop(4).Table(table =>
                    {
                        table.ColumnsDefinition(cols =>
                        {
                            cols.ConstantColumn(36);
                            cols.RelativeColumn(1.2f);
                            cols.RelativeColumn(1.1f);
                            cols.RelativeColumn(0.95f);
                            cols.RelativeColumn(1.1f);
                            cols.RelativeColumn(1.1f);
                            cols.RelativeColumn(1.1f);
                            cols.RelativeColumn(1.0f);
                        });

                        table.Header(h =>
                        {
                            void H(string t, bool right = false)
                            {
                                var cell = h.Cell()
                                    .Background(CreditoPdfBranding.HeaderBg)
                                    .Border(0.5f)
                                    .BorderColor(CreditoPdfBranding.HeaderBg)
                                    .PaddingVertical(4)
                                    .PaddingHorizontal(4);
                                var txt = right ? cell.AlignRight().Text(t) : cell.Text(t);
                                txt.Bold().FontSize(7.8f).FontColor(Colors.White);
                            }

                            H("N.°");
                            H("Vencimiento");
                            H("Cuota", true);
                            H("Mora", true);
                            H("Pagado", true);
                            H("Saldo", true);
                            H("F. pago");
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
                                .PaddingVertical(3.5f)
                                .PaddingHorizontal(4);

                            table.Cell().Element(B).Text(cu.Numero.ToString(CultureInfo.InvariantCulture));
                            table.Cell().Element(B).Text(CreditoPdfBranding.OrDash(cu.FechaVencimiento));
                            table.Cell().Element(B).AlignRight().Text(CreditoPdfBranding.Money(cu.MontoCuota));
                            table.Cell().Element(B).AlignRight().Text(CreditoPdfBranding.Money(cu.ImporteMora));
                            table.Cell().Element(B).AlignRight().Text(CreditoPdfBranding.Money(cu.ImportePagado));
                            table.Cell().Element(B).AlignRight().Text(CreditoPdfBranding.Money(cu.SaldoPorPagar));
                            table.Cell().Element(B).Text(CreditoPdfBranding.OrDash(cu.FechaPago));
                            table.Cell().Element(B).Text(FormatearEstadoCuota(cu.Estado));
                        }

                        void T(string t, bool right = false)
                        {
                            var cell = table.Cell()
                                .Background(CreditoPdfBranding.TotalsBg)
                                .BorderTop(1)
                                .BorderColor(CreditoPdfBranding.HeaderBg)
                                .PaddingVertical(4.5f)
                                .PaddingHorizontal(4);
                            var txt = right ? cell.AlignRight().Text(t) : cell.Text(t);
                            txt.Bold().FontSize(8);
                        }

                        T("TOT.");
                        T($"{cuotas.Count} cuotas");
                        T(CreditoPdfBranding.Money(totalCuota), true);
                        T(CreditoPdfBranding.Money(totalMora), true);
                        T(CreditoPdfBranding.Money(totalPagado), true);
                        T(CreditoPdfBranding.Money(totalSaldo), true);
                        T("");
                        T("");
                    });

                    if (pagos.Count > 0)
                    {
                        col.Item().PaddingTop(12)
                            .Element(c => CreditoPdfBranding.ComposeSectionTitle(c, "Historial de pagos registrados"));
                        col.Item().PaddingTop(4).Table(table =>
                        {
                            table.ColumnsDefinition(cols =>
                            {
                                cols.RelativeColumn(1.2f);
                                cols.RelativeColumn(1.3f);
                                cols.RelativeColumn(2.1f);
                                cols.RelativeColumn(1.1f);
                            });

                            table.Header(h =>
                            {
                                void H(string t, bool right = false)
                                {
                                    var cell = h.Cell()
                                        .Background(CreditoPdfBranding.HeaderBg)
                                        .Border(0.5f)
                                        .BorderColor(CreditoPdfBranding.HeaderBg)
                                        .PaddingVertical(4)
                                        .PaddingHorizontal(5);
                                    var txt = right ? cell.AlignRight().Text(t) : cell.Text(t);
                                    txt.Bold().FontSize(7.8f).FontColor(Colors.White);
                                }

                                H("Fecha");
                                H("Operación");
                                H("Detalle");
                                H("Importe", true);
                            });

                            for (var i = 0; i < pagos.Count; i++)
                            {
                                var p = pagos[i];
                                var bg = i % 2 == 1 ? CreditoPdfBranding.Zebra : Colors.White;

                                IContainer B(IContainer c) => c
                                    .Background(bg)
                                    .BorderBottom(0.5f)
                                    .BorderColor(CreditoPdfBranding.Border)
                                    .PaddingVertical(3.5f)
                                    .PaddingHorizontal(5);

                                table.Cell().Element(B).Text(CreditoPdfBranding.OrDash(p.Fecha));
                                table.Cell().Element(B).Text(CreditoPdfBranding.OrDash(p.Operacion));
                                table.Cell().Element(B).Text(CreditoPdfBranding.OrDash(p.Glosa));
                                table.Cell().Element(B).AlignRight().Text(CreditoPdfBranding.Money(p.ImportePago));
                            }
                        });
                    }

                    col.Item().PaddingTop(12)
                        .Background(CreditoPdfBranding.MetaBg)
                        .Border(0.5f)
                        .BorderColor(CreditoPdfBranding.Border)
                        .Padding(8)
                        .Text(
                            "Documento informativo generado desde el Portal de Clientes de Inversiones CrediConfiable. " +
                            "No requiere firma ni sello. Para constancias oficiales o cancelación anticipada, acérquese a su agencia.")
                        .FontSize(7.5f)
                        .FontColor(Colors.Grey.Darken2);
                });

                page.Footer().AlignRight().Text(t =>
                {
                    t.Span("Página ").FontSize(7.5f).FontColor(Colors.Grey.Darken1);
                    t.CurrentPageNumber().FontSize(7.5f).FontColor(Colors.Grey.Darken1);
                    t.Span(" de ").FontSize(7.5f).FontColor(Colors.Grey.Darken1);
                    t.TotalPages().FontSize(7.5f).FontColor(Colors.Grey.Darken1);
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

    private static string FormatearSituacion(string situacion) => situacion switch
    {
        PortalClienteSituacion.AlDia => "Al día",
        PortalClienteSituacion.PorVencer => "Por vencer",
        PortalClienteSituacion.Vencido => "Con atraso",
        PortalClienteSituacion.Cancelado => "Cancelado",
        PortalClienteSituacion.PorDesembolsar => "Por desembolsar",
        _ => situacion,
    };
}
