using Credito.Modern.Application.Reportes;
using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;

namespace Credito.Modern.Application.Prendario;

/// <summary>
/// Layout Anexo A / B / acta. El azul brand solo en cabeceras de sección/columna
/// (texto blanco); etiquetas de fila usan fondo suave para lectura formal.
/// </summary>
internal static class PrendarioPdfLayout
{
    private static readonly Color Line = CredixReportTokens.BorderSoft;
    private static readonly Color HeaderBg = CredixReportTokens.TableHeader;
    private static readonly Color LabelBg = CredixReportTokens.SoftBg;
    private static readonly Color Brand = CredixReportTokens.Brand;

    /// <summary>Misma marca corporativa que el resto de reportes (cabeceras acta).</summary>
    public static readonly Color ActaAzul = CredixReportTokens.Brand;

    public static void Encabezado(
        ColumnDescriptor col,
        string titulo,
        string numeroContrato,
        string? subtitulo = null)
    {
        var logo = CredixReportAssets.LoadLogo();
        col.Item().Row(row =>
        {
            row.ConstantItem(88).Height(38).Image(logo).FitArea();
            row.RelativeItem().AlignMiddle().AlignCenter().Column(t =>
            {
                t.Item().AlignCenter().Text(titulo).Bold().FontSize(12).FontColor(Brand);
                if (!string.IsNullOrWhiteSpace(subtitulo))
                {
                    t.Item().AlignCenter().Text(subtitulo).Bold().FontSize(12).FontColor(Brand);
                }
            });
            row.ConstantItem(148).AlignMiddle()
                .Border(0.75f).BorderColor(Brand)
                .Background(CredixReportTokens.SoftBg)
                .PaddingVertical(5).PaddingHorizontal(6)
                .AlignCenter()
                .Text("Contrato No. " + numeroContrato).SemiBold().FontSize(10).FontColor(Brand);
        });
    }

    public static void EncabezadoFecha(ColumnDescriptor col, string emision, string plazo, string vencimiento)
    {
        col.Item().PaddingTop(8).AlignCenter().Width(340).Table(table =>
        {
            table.ColumnsDefinition(c =>
            {
                c.RelativeColumn();
                c.RelativeColumn();
                c.RelativeColumn();
            });
            table.Cell().Element(c => HeaderCell(c, "Fecha de emisión"));
            table.Cell().Element(c => HeaderCell(c, "Plazo"));
            table.Cell().Element(c => HeaderCell(c, "Vencimiento"));
            table.Cell().Element(c => WhiteCenter(c, emision));
            table.Cell().Element(c => WhiteCenter(c, plazo));
            table.Cell().Element(c => WhiteCenter(c, vencimiento));
        });
    }

    public static void EncabezadoActa(ColumnDescriptor col, string numeroContrato)
    {
        Encabezado(col, "ACTA DE ENTREGA VOLUNTARIA", numeroContrato);
        col.Item().PaddingTop(4).AlignCenter().Width(168).Background(ActaAzul)
            .PaddingVertical(3).AlignCenter()
            .Text("CRÉDITOS PRENDARIOS").FontColor(Colors.White).SemiBold().FontSize(8);
    }

    public static void EncabezadoDevolucion(ColumnDescriptor col, string numeroContrato)
    {
        Encabezado(col, "COMPROBANTE DE DEVOLUCIÓN", numeroContrato);
        col.Item().PaddingTop(4).AlignCenter().Width(168).Background(ActaAzul)
            .PaddingVertical(3).AlignCenter()
            .Text("CRÉDITOS PRENDARIOS").FontColor(Colors.White).SemiBold().FontSize(8);
    }

    public static void Par(ColumnDescriptor col, string labelIzq, string valorIzq, string labelDer, string valorDer)
    {
        col.Item().Table(table =>
        {
            table.ColumnsDefinition(c =>
            {
                c.RelativeColumn(1.55f);
                c.RelativeColumn(1);
            });
            table.Cell().Element(c => LabelValue(c, labelIzq, valorIzq));
            table.Cell().Element(c => LabelValue(c, labelDer, valorDer));
        });
    }

    public static void Entero(ColumnDescriptor col, string label, string valor) =>
        col.Item().Element(c => LabelValue(c, label, valor));

    /// <summary>Cabecera de sección/columna: azul brand + texto blanco.</summary>
    public static void Banda(IContainer c, string titulo) =>
        c.Border(0.6f).BorderColor(HeaderBg).Background(HeaderBg).Padding(3).AlignCenter()
            .Text(titulo).SemiBold().FontSize(9).FontColor(Colors.White);

    public static void BandaActa(IContainer c, string titulo) =>
        c.Border(0.6f).BorderColor(ActaAzul).Background(ActaAzul).Padding(4).AlignCenter()
            .Text(titulo).FontColor(Colors.White).SemiBold().FontSize(8);

    public static void FilaMonto(TableDescriptor table, string label, string importe, string letras)
    {
        table.Cell().Element(c => LabelValue(c, label, importe));
        table.Cell().Element(c => WhitePad(c).AlignCenter().Text(letras).FontSize(8));
    }

    public static void FilaFecha(TableDescriptor table, string label, string fecha)
    {
        table.Cell().Element(c => LabelValue(c, label, string.Empty));
        table.Cell().Element(c => WhitePad(c).AlignRight().Text(fecha).FontSize(9));
    }

    public static void ColumnasMonto(TableDescriptor table) =>
        table.ColumnsDefinition(c =>
        {
            c.RelativeColumn(1.35f);
            c.RelativeColumn(1.65f);
        });

    /// <summary>
    /// Etiqueta de fila (PRENDA, MARCA…): fondo suave + tipografía brand,
    /// no relleno sólido de cabecera (evita aspecto pesado / ilegible).
    /// </summary>
    public static void FilaPrenda(TableDescriptor table, string label, string valor, int minHeight = 16)
    {
        table.Cell().Element(c =>
            c.Border(0.6f).BorderColor(Line).Background(LabelBg).Padding(3).MinHeight(minHeight)
                .AlignMiddle()
                .Text(label + ":").SemiBold().FontSize(8).FontColor(Brand));
        table.Cell().Element(c =>
            c.Border(0.6f).BorderColor(Line).Padding(3).MinHeight(minHeight)
                .AlignMiddle().Text(valor).FontSize(9));
    }

    public static void MontoPrenda(IContainer c, decimal monto) =>
        c.Border(0.6f).BorderColor(Line).AlignMiddle().AlignCenter()
            .Text(text =>
            {
                text.Span("S/  ").FontSize(9);
                text.Span(monto.ToString("N2", PrendarioPdfTexto.Cultura)).FontSize(10);
            });

    public static void MontoTotal(IContainer c, decimal monto) =>
        c.Border(0.6f).BorderColor(Line).Padding(3).AlignCenter()
            .Text(monto.ToString("N2", PrendarioPdfTexto.Cultura)).SemiBold().FontSize(9);

    public static void LineaFirma(ColumnDescriptor col, float ancho = 160)
    {
        col.Item().AlignCenter().Width(ancho).Height(0.9f).Background(Brand);
    }

    public static void Firmas(ColumnDescriptor col, string? nombreCliente = null, string? nombreEjecutivo = null)
    {
        col.Item().PaddingTop(28).Row(row =>
        {
            Firma(row, PrendarioPdfTexto.Texto(nombreCliente), "CLIENTE");
            Firma(row, string.Empty, "CAJA");
            Firma(
                row,
                string.IsNullOrWhiteSpace(nombreEjecutivo)
                    ? string.Empty
                    : nombreEjecutivo.Trim(),
                PrendarioPdfTexto.EjecutivoCargo);
        });
    }

    private static void Firma(RowDescriptor row, string nombre, string rol)
    {
        row.RelativeItem().AlignCenter().Column(c =>
        {
            c.Item().Height(36);
            c.Item().AlignCenter().Width(175).Height(0.9f).Background(Brand);
            if (!string.IsNullOrWhiteSpace(nombre) && nombre != "—")
            {
                c.Item().PaddingTop(4).AlignCenter().Text(nombre).FontSize(8).FontColor(Brand);
            }

            c.Item().PaddingTop(3).AlignCenter().Text(rol).FontSize(8).FontColor(Brand);
        });
    }

    private static void LabelValue(IContainer c, string label, string valor)
    {
        c.Border(0.6f).BorderColor(Line).Padding(3).Text(text =>
        {
            text.Span(label + (label.EndsWith(':') ? " " : ": ")).SemiBold().FontSize(8).FontColor(Brand);
            text.Span(valor).FontSize(9);
        });
    }

    private static void HeaderCell(IContainer c, string text) =>
        c.Border(0.6f).BorderColor(HeaderBg).Background(HeaderBg).Padding(3).AlignCenter()
            .Text(text).SemiBold().FontSize(8).FontColor(Colors.White);

    private static void WhiteCenter(IContainer c, string text) =>
        WhitePad(c).AlignCenter().Text(text).FontSize(9);

    private static IContainer WhitePad(IContainer c) =>
        c.Border(0.6f).BorderColor(Line).Padding(3);
}
