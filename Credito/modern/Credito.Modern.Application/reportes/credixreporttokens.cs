using System.Globalization;
using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;

namespace Credito.Modern.Application.Reportes;

/// <summary>
/// Estándar visual único para reportes PDF empresariales CrediConfiable.
/// Todos los layout helpers deben consumir estos tokens (no hardcodear colores/textos).
/// </summary>
public static class CredixReportTokens
{
    public const string BrandHex = "#114885";
    public const string BrandDarkHex = "#0A3A66";
    /// <summary>Cabecera de tabla: mismo azul del logo (opaco, texto blanco).</summary>
    public const string TableHeaderHex = BrandHex;
    /// <summary>Alias histórico; igual al brand para unificar todos los reportes.</summary>
    public const string TableHeaderStrongHex = BrandHex;
    public const string MetaBgHex = "#F4F7FA";
    public const string SoftBgHex = "#EAF4FB";
    public const string SuccessSoftHex = "#E8F5E9";
    public const string MutedTextHex = "#4B5563";
    public const string BorderHex = "#808080";
    public const string BorderSoftHex = "#B7C7D6";
    public const string ZebraHex = "#F8FBFD";
    public const string TotalsBgHex = "#E8EEF5";

    public const string CompanyLegalName = "Inversiones CrediConfiable";
    public const string CompanyConfidential = "Documento confidencial";
    public const string DateTimeFormat = "dd/MM/yyyy HH:mm";
    public const string DateFormat = "dd/MM/yyyy";

    /// <summary>Cuerpo legible en pantalla e impresión (evitar &lt; 8 pt en tablas densas).</summary>
    public const float FontSizeBody = 8.5f;
    /// <summary>Tablas anchas y notas: único tamaño compacto permitido (no usar literales).</summary>
    public const float FontSizeDense = 7.5f;
    /// <summary>Títulos de sección dentro del cuerpo.</summary>
    public const float FontSizeSection = 9.5f;
    /// <summary>Cifras destacadas (tarjetas de saldo/resumen).</summary>
    public const float FontSizeKpi = 10f;
    public const float FontSizeTitle = 13f;
    public const float FontSizeMeta = 8.5f;
    public const float FontSizeFooter = 8f;
    public const float FontSizeCompany = 10.5f;
    /// <summary>Logo dominante en la banda de título (estándar único).</summary>
    public const float LogoWidthPt = 128f;
    public const float LogoHeightPt = 64f;

    /// <summary>Margen A4 vertical (Saldos de Caja y fichas).</summary>
    public const float PageMarginPortraitPt = 18f;
    /// <summary>Margen A4 horizontal / tablas densas.</summary>
    public const float PageMarginLandscapePt = 16f;
    /// <summary>Margen mínimo para hojas extra-anchas (≥16 columnas).</summary>
    public const float PageMarginDensePt = 12f;

    public static readonly Color Brand = Color.FromHex(BrandHex);
    public static readonly Color BrandDark = Color.FromHex(BrandDarkHex);
    public static readonly Color TableHeader = Color.FromHex(TableHeaderHex);
    public static readonly Color TableHeaderStrong = Color.FromHex(TableHeaderStrongHex);
    public static readonly Color MetaBg = Color.FromHex(MetaBgHex);
    public static readonly Color SoftBg = Color.FromHex(SoftBgHex);
    public static readonly Color SuccessSoft = Color.FromHex(SuccessSoftHex);
    public static readonly Color MutedText = Color.FromHex(MutedTextHex);
    public static readonly Color Border = Color.FromHex(BorderHex);
    public static readonly Color BorderSoft = Color.FromHex(BorderSoftHex);
    public static readonly Color Zebra = Color.FromHex(ZebraHex);
    public static readonly Color TotalsBg = Color.FromHex(TotalsBgHex);

    public static readonly CultureInfo Pe = CultureInfo.GetCultureInfo("es-PE");
    public static readonly CultureInfo Inv = CultureInfo.InvariantCulture;

    public static string NowPrinted()
    {
        // Misma zona que caja (SA Pacific / Lima), independiente del huso del App Service.
        TimeZoneInfo tz;
        try
        {
            tz = TimeZoneInfo.FindSystemTimeZoneById(
                OperatingSystem.IsWindows() ? "SA Pacific Standard Time" : "America/Lima");
        }
        catch (TimeZoneNotFoundException)
        {
            tz = TimeZoneInfo.CreateCustomTimeZone(
                "PET",
                TimeSpan.FromHours(-5),
                "Peru",
                "Peru");
        }

        var now = TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, tz);
        return now.ToString(DateTimeFormat, Pe);
    }

    public static string FormatDate(DateTime value) => value.ToString(DateFormat, Pe);

    public static string FormatDate(DateTime? value) =>
        value is null ? "—" : value.Value.ToString(DateFormat, Pe);

    public static string FormatMoney(decimal value) => value.ToString("N2", Pe);

    public static string FormatMoney(decimal? value) => (value ?? 0m).ToString("N2", Pe);

    /// <summary>Pie estándar: empresa | Página X de Y | confidencial (o filas).</summary>
    public static void ComposeStandardFooter(IContainer container, int? filas = null)
    {
        container
            .DefaultTextStyle(x => x.FontSize(FontSizeFooter).FontColor(Colors.Grey.Darken2))
            .PaddingTop(3)
            .Row(row =>
            {
                row.RelativeItem().Text(t =>
                {
                    if (filas is int n)
                    {
                        t.Span("Filas: ").FontColor(Colors.Grey.Darken2);
                        t.Span(n.ToString(Inv)).Bold();
                        t.Span("  ·  ");
                    }

                    t.Span(CompanyLegalName);
                });
                row.RelativeItem().AlignCenter().Text(t =>
                {
                    t.Span("Página ");
                    t.CurrentPageNumber();
                    t.Span(" de ");
                    t.TotalPages();
                });
                row.RelativeItem().AlignRight().Text(CompanyConfidential);
            });
    }
}
