using System.Globalization;
using Credito.Modern.Application.CreditoPlanes;
using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;

namespace Credito.Modern.Application.Reportes;

/// <summary>
/// Reporte ejecutivo PDF de Captación de Clientes Nuevos (Control Comercial).
/// Tipografía uniforme en todas las celdas (sin encogimiento dinámico por longitud),
/// resumen agrupado por agente con ranking + semáforo y detalle verificado por agente.
/// </summary>
public static class RptClientesNuevosMesPdfDocument
{
    private static readonly CultureInfo EsPe = CultureInfo.GetCultureInfo("es-PE");

    private static readonly Color BrandDark = Color.FromHex("#1B365D");
    private static readonly Color BrandAccent = Color.FromHex("#2B6CB0");
    private static readonly Color GreenBg = Color.FromHex("#E6F4EA");
    private static readonly Color GreenFg = Color.FromHex("#137333");
    private static readonly Color RedBg = Color.FromHex("#FCE8E6");
    private static readonly Color RedFg = Color.FromHex("#C5221F");
    private static readonly Color AmberBg = Color.FromHex("#FEF7E0");
    private static readonly Color AmberFg = Color.FromHex("#B06000");
    private static readonly Color SoftBg = Color.FromHex("#F5F7FA");
    private static readonly Color BorderColor = Color.FromHex("#D8DEE6");
    private static readonly Color MutedText = Color.FromHex("#5B6573");

    // Tipografía uniforme (consistente en toda la tabla)
    private const float FontTitle = 14f;
    private const float FontSection = 9.5f;
    private const float FontHeader = 8.5f;
    private const float FontBody = 8.5f;
    private const float FontSmall = 7.5f;

    static RptClientesNuevosMesPdfDocument()
    {
        QuestPDF.Settings.License = LicenseType.Community;
    }

    public sealed record AgenteResumenRow(
        int AgenteId,
        string Agente,
        int Clientes,
        decimal Monto);

    public static byte[] Build(
        IReadOnlyList<RptCreditoObservadoRowDto> rows,
        IReadOnlyList<AgenteOficinaActivoDto> agentesOficina,
        string oficinaNombre,
        DateTime fechaIni,
        DateTime fechaFin,
        string? agenteFiltroNombre = null)
    {
        var logo = CredixReportAssets.LoadLogo();
        var printedAt = CredixReportTokens.NowPrinted();
        var finMesCorte = new DateTime(fechaFin.Year, fechaFin.Month, DateTime.DaysInMonth(fechaFin.Year, fechaFin.Month));

        var enCorte = rows.Where(r => r.FechaPrimerPago.Date <= finMesCorte).ToList();
        var excluidos = rows.Where(r => r.FechaPrimerPago.Date > finMesCorte).ToList();

        var totalClientes = enCorte.Count;
        var totalCapital = enCorte.Sum(r => r.MontoCredito);
        var excluidosCount = excluidos.Count;
        var excluidosCapital = excluidos.Sum(r => r.MontoCredito);

        // Construye ranking de agentes (incluyendo agentes activos de la oficina con 0 colocaciones)
        var porAgente = new Dictionary<int, (string Nombre, int Clientes, decimal Monto)>();
        foreach (var ag in agentesOficina)
        {
            var nombre = NormalizarNombre(ag.NombreCompleto);
            if (!string.IsNullOrWhiteSpace(nombre))
                porAgente[ag.UsuarioId] = (nombre, 0, 0m);
        }

        foreach (var r in enCorte)
        {
            var nombre = NormalizarNombre(r.Agente);
            if (porAgente.TryGetValue(r.AgenteId, out var cur))
            {
                porAgente[r.AgenteId] = (cur.Nombre, cur.Clientes + 1, cur.Monto + r.MontoCredito);
            }
            else
            {
                porAgente[r.AgenteId] = (string.IsNullOrWhiteSpace(nombre) ? $"Usuario #{r.AgenteId}" : nombre, 1, r.MontoCredito);
            }
        }

        var ranking = porAgente
            .Select(kv => new AgenteResumenRow(kv.Key, kv.Value.Nombre, kv.Value.Clientes, kv.Value.Monto))
            .OrderByDescending(a => a.Clientes)
            .ThenByDescending(a => a.Monto)
            .ThenBy(a => a.Agente, StringComparer.OrdinalIgnoreCase)
            .ToList();

        var agentesConColocacion = ranking.Count(a => a.Clientes > 0);
        var totalAgentes = ranking.Count;

        var corteTexto = $"Corte: {fechaIni.ToString("dd", EsPe)} al {fechaFin.ToString("dd 'de' MMMM 'de' yyyy", EsPe)}";
        if (fechaIni.Month != fechaFin.Month || fechaIni.Year != fechaFin.Year)
        {
            corteTexto = $"Corte: {fechaIni:dd/MM/yyyy} al {fechaFin:dd/MM/yyyy}";
        }

        var agenciaHeader = string.IsNullOrWhiteSpace(oficinaNombre) ? "AGENCIA" : oficinaNombre.Trim().ToUpper(EsPe);
        if (!string.IsNullOrWhiteSpace(agenteFiltroNombre))
        {
            agenciaHeader += $" · AGENTE: {agenteFiltroNombre.Trim().ToUpper(EsPe)}";
        }

        // Agrupación de detalle en corte por agente (ordenado igual que el ranking)
        var gruposDetalle = enCorte
            .GroupBy(r => new { r.AgenteId, Nombre = NormalizarNombre(r.Agente) })
            .OrderByDescending(g => g.Count())
            .ThenByDescending(g => g.Sum(x => x.MontoCredito))
            .ThenBy(g => g.Key.Nombre, StringComparer.OrdinalIgnoreCase)
            .ToList();

        return Document.Create(document =>
        {
            document.Page(page =>
            {
                page.Size(PageSizes.A4);
                page.Margin(24);
                page.DefaultTextStyle(s => s.FontSize(FontBody).FontColor(Colors.Black));

                page.Header().Column(col =>
                {
                    col.Item().BorderBottom(1.2f).BorderColor(BrandDark).PaddingBottom(6).Row(row =>
                    {
                        row.ConstantItem(CredixReportTokens.LogoWidthPt)
                            .Height(CredixReportTokens.LogoHeightPt)
                            .Image(logo)
                            .FitArea();

                        row.RelativeItem().PaddingHorizontal(10).AlignMiddle().Column(mid =>
                        {
                            mid.Item().Text("GERENCIA GENERAL · CONTROL COMERCIAL")
                                .FontSize(7.5f).Bold().FontColor(BrandAccent);
                            mid.Item().PaddingTop(1).Text("Captación de clientes nuevos")
                                .FontSize(FontTitle).Bold().FontColor(BrandDark);
                            mid.Item().PaddingTop(1).Text($"{agenciaHeader}  |  {corteTexto}")
                                .FontSize(8.5f).FontColor(MutedText);
                        });

                        row.ConstantItem(96).AlignRight().AlignMiddle().Column(right =>
                        {
                            right.Item().AlignRight().Text("USO INTERNO").FontSize(7f).Bold().FontColor(MutedText);
                            right.Item().AlignRight().Text(printedAt).FontSize(7.5f).FontColor(MutedText);
                        });
                    });
                });

                page.Content().PaddingTop(10).Column(col =>
                {
                    // --- 1. KPI Cards ---
                    col.Item().Row(row =>
                    {
                        ComposeKpiCard(row.RelativeItem(), "CLIENTES NUEVOS", totalClientes.ToString("N0", EsPe), BrandDark);
                        row.ConstantItem(10);
                        ComposeKpiCard(row.RelativeItem(), "CAPITAL COLOCADO", $"S/ {totalCapital.ToString("N2", EsPe)}", GreenFg);
                        row.ConstantItem(10);
                        ComposeKpiCard(
                            row.RelativeItem(),
                            "CON COLOCACIÓN",
                            totalAgentes > 0 ? $"{agentesConColocacion} de {totalAgentes}" : agentesConColocacion.ToString("N0", EsPe),
                            BrandAccent);
                    });

                    // --- 2. Resumen agrupado por agente ---
                    col.Item().PaddingTop(12).Text("1. Resumen por agente (ranking de captación)")
                        .FontSize(FontSection).Bold().FontColor(BrandDark);

                    col.Item().PaddingTop(4).Table(table =>
                    {
                        table.ColumnsDefinition(c =>
                        {
                            c.ConstantColumn(28);    // N°
                            c.RelativeColumn(4.2f);  // Agente
                            c.ConstantColumn(64);    // Clientes
                            c.ConstantColumn(96);    // Monto (S/)
                            c.ConstantColumn(86);    // Estado
                        });

                        table.Header(h =>
                        {
                            HeaderCell(h.Cell(), "N°", alignCenter: true);
                            HeaderCell(h.Cell(), "AGENTE");
                            HeaderCell(h.Cell(), "CLIENTES", alignRight: true);
                            HeaderCell(h.Cell(), "MONTO (S/)", alignRight: true);
                            HeaderCell(h.Cell(), "ESTADO", alignCenter: true);
                        });

                        for (var i = 0; i < ranking.Count; i++)
                        {
                            var item = ranking[i];
                            var bg = i % 2 == 0 ? Colors.White : SoftBg;
                            var tiene = item.Clientes > 0;

                            BodyCell(table.Cell(), (i + 1).ToString(EsPe), bg, alignCenter: true);
                            BodyCell(table.Cell(), item.Agente, bg, bold: tiene);
                            BodyCell(table.Cell(), item.Clientes.ToString("N0", EsPe), bg, alignRight: true, bold: tiene);
                            BodyCell(table.Cell(), item.Monto.ToString("N2", EsPe), bg, alignRight: true, bold: tiene);

                            table.Cell()
                                .Background(tiene ? GreenBg : RedBg)
                                .BorderBottom(0.4f).BorderColor(BorderColor)
                                .PaddingVertical(4).PaddingHorizontal(5)
                                .AlignCenter().AlignMiddle()
                                .Text(tiene ? "Con colocación" : "Sin registro")
                                .FontSize(7.5f).Bold()
                                .FontColor(tiene ? GreenFg : RedFg);
                        }

                        // Fila TOTAL AGENCIA
                        table.Cell().ColumnSpan(2).Background(BrandDark).PaddingVertical(5).PaddingHorizontal(6)
                            .Text("TOTAL AGENCIA").FontSize(FontHeader).Bold().FontColor(Colors.White);
                        table.Cell().Background(BrandDark).PaddingVertical(5).PaddingHorizontal(6).AlignRight()
                            .Text(totalClientes.ToString("N0", EsPe)).FontSize(FontHeader).Bold().FontColor(Colors.White);
                        table.Cell().Background(BrandDark).PaddingVertical(5).PaddingHorizontal(6).AlignRight()
                            .Text(totalCapital.ToString("N2", EsPe)).FontSize(FontHeader).Bold().FontColor(Colors.White);
                        table.Cell().Background(BrandDark).PaddingVertical(5).PaddingHorizontal(6).AlignCenter()
                            .Text(totalAgentes > 0 ? $"{agentesConColocacion}/{totalAgentes}" : "—")
                            .FontSize(FontHeader).Bold().FontColor(Colors.White);
                    });

                    // Leyenda y nota de excluidos
                    col.Item().PaddingTop(5).Row(r =>
                    {
                        r.RelativeItem().Text("Verde: con colocación  |  Ámbar: inicio posterior al corte  |  Rojo: sin registro")
                            .FontSize(FontSmall).FontColor(MutedText);
                    });

                    if (excluidosCount > 0)
                    {
                        col.Item().PaddingTop(4).Background(AmberBg).Border(0.5f).BorderColor(AmberFg).Padding(6)
                            .Text($"Excluidos del corte: {excluidosCount} crédito(s) por S/ {excluidosCapital.ToString("N2", EsPe)} con inicio de primer pago posterior al mes de corte.")
                            .FontSize(FontSmall).Bold().FontColor(AmberFg);
                    }

                    // --- 3. Detalle verificado agrupado por agente ---
                    if (gruposDetalle.Count > 0)
                    {
                        col.Item().PaddingTop(14).Text("2. Detalle verificado de clientes nuevos en corte (agrupado por agente)")
                            .FontSize(FontSection).Bold().FontColor(BrandDark);

                        col.Item().PaddingTop(4).Table(table =>
                        {
                            table.ColumnsDefinition(c =>
                            {
                                c.ConstantColumn(52);    // N° créd.
                                c.RelativeColumn(3.6f);  // Cliente
                                c.ConstantColumn(66);    // F. 1er pago
                                c.ConstantColumn(66);    // F. vcto
                                c.ConstantColumn(74);    // Monto (S/)
                                c.ConstantColumn(66);    // Interés (S/)
                            });

                            table.Header(h =>
                            {
                                HeaderCell(h.Cell(), "N° CRÉD.", alignCenter: true);
                                HeaderCell(h.Cell(), "CLIENTE");
                                HeaderCell(h.Cell(), "F. 1ER PAGO", alignCenter: true);
                                HeaderCell(h.Cell(), "F. VCTO", alignCenter: true);
                                HeaderCell(h.Cell(), "MONTO (S/)", alignRight: true);
                                HeaderCell(h.Cell(), "INTERÉS (S/)", alignRight: true);
                            });

                            foreach (var grupo in gruposDetalle)
                            {
                                var subCount = grupo.Count();
                                var subMonto = grupo.Sum(x => x.MontoCredito);
                                var subInteres = grupo.Sum(x => x.Interes);

                                // Encabezado del grupo (Agente)
                                table.Cell().ColumnSpan(4)
                                    .Background(Color.FromHex("#EBF1F8"))
                                    .BorderBottom(0.5f).BorderColor(BorderColor)
                                    .PaddingVertical(4).PaddingHorizontal(6)
                                    .Text($"{grupo.Key.Nombre}  ({subCount} {(subCount == 1 ? "cliente" : "clientes")})")
                                    .FontSize(FontBody).Bold().FontColor(BrandDark);

                                table.Cell()
                                    .Background(Color.FromHex("#EBF1F8"))
                                    .BorderBottom(0.5f).BorderColor(BorderColor)
                                    .PaddingVertical(4).PaddingHorizontal(6).AlignRight()
                                    .Text(subMonto.ToString("N2", EsPe))
                                    .FontSize(FontBody).Bold().FontColor(BrandDark);

                                table.Cell()
                                    .Background(Color.FromHex("#EBF1F8"))
                                    .BorderBottom(0.5f).BorderColor(BorderColor)
                                    .PaddingVertical(4).PaddingHorizontal(6).AlignRight()
                                    .Text(subInteres.ToString("N2", EsPe))
                                    .FontSize(FontBody).Bold().FontColor(BrandDark);

                                var idx = 0;
                                foreach (var item in grupo.OrderBy(x => x.FechaPrimerPago).ThenBy(x => x.Cliente, StringComparer.OrdinalIgnoreCase))
                                {
                                    var bg = idx++ % 2 == 0 ? Colors.White : SoftBg;
                                    BodyCell(table.Cell(), item.CreditoId.ToString(EsPe), bg, alignCenter: true);
                                    BodyCell(table.Cell(), NormalizarNombre(item.Cliente), bg);
                                    BodyCell(table.Cell(), item.FechaPrimerPago.ToString("dd/MM/yyyy", EsPe), bg, alignCenter: true);
                                    BodyCell(table.Cell(), item.FechaVencimiento.ToString("dd/MM/yyyy", EsPe), bg, alignCenter: true);
                                    BodyCell(table.Cell(), item.MontoCredito.ToString("N2", EsPe), bg, alignRight: true);
                                    BodyCell(table.Cell(), item.Interes.ToString("N2", EsPe), bg, alignRight: true);
                                }
                            }

                            // Total general del detalle
                            table.Cell().ColumnSpan(4).Background(BrandDark).PaddingVertical(5).PaddingHorizontal(6)
                                .Text($"TOTAL EN CORTE ({totalClientes} clientes)").FontSize(FontHeader).Bold().FontColor(Colors.White);
                            table.Cell().Background(BrandDark).PaddingVertical(5).PaddingHorizontal(6).AlignRight()
                                .Text(totalCapital.ToString("N2", EsPe)).FontSize(FontHeader).Bold().FontColor(Colors.White);
                            table.Cell().Background(BrandDark).PaddingVertical(5).PaddingHorizontal(6).AlignRight()
                                .Text(enCorte.Sum(x => x.Interes).ToString("N2", EsPe)).FontSize(FontHeader).Bold().FontColor(Colors.White);
                        });
                    }

                    // Nota gerencial
                    col.Item().PaddingTop(10).Background(SoftBg).BorderLeft(3).BorderColor(BrandDark).Padding(7).Column(note =>
                    {
                        note.Item().Text("GERENCIA GENERAL").FontSize(7.5f).Bold().FontColor(BrandDark);
                        note.Item().PaddingTop(1).Text(
                            "La captación debe ser diaria. Cada supervisor debe impulsar la prospección y revisar el avance individual, considerando las funciones de cada trabajador.")
                            .FontSize(FontSmall).FontColor(MutedText);
                    });
                });

                page.Footer().BorderTop(0.5f).BorderColor(BorderColor).PaddingTop(4).Row(r =>
                {
                    r.RelativeItem().Text($"{CredixReportTokens.CompanyLegalName}  |  USO INTERNO  |  {fechaFin:dd/MM/yyyy}")
                        .FontSize(7.5f).FontColor(MutedText);
                    r.ConstantItem(80).AlignRight().Text(t =>
                    {
                        t.DefaultTextStyle(s => s.FontSize(7.5f).FontColor(MutedText));
                        t.Span("Página ");
                        t.CurrentPageNumber();
                        t.Span(" de ");
                        t.TotalPages();
                    });
                });
            });
        }).GeneratePdf();
    }

    private static void ComposeKpiCard(IContainer container, string label, string value, Color accent)
    {
        container
            .Background(SoftBg)
            .Border(0.6f).BorderColor(BorderColor)
            .BorderTop(2.2f).BorderColor(accent)
            .PaddingVertical(8).PaddingHorizontal(10)
            .Column(c =>
            {
                c.Item().Text(label).FontSize(7.5f).Bold().FontColor(MutedText);
                c.Item().PaddingTop(2).Text(value).FontSize(13f).Bold().FontColor(accent);
            });
    }

    private static void HeaderCell(IContainer cell, string text, bool alignCenter = false, bool alignRight = false)
    {
        var c = cell.Background(BrandDark).PaddingVertical(5).PaddingHorizontal(6).AlignMiddle();
        if (alignRight) c = c.AlignRight();
        else if (alignCenter) c = c.AlignCenter();
        c.Text(text).FontSize(FontHeader).Bold().FontColor(Colors.White);
    }

    private static void BodyCell(IContainer cell, string text, Color bg, bool alignCenter = false, bool alignRight = false, bool bold = false)
    {
        var c = cell.Background(bg).BorderBottom(0.4f).BorderColor(BorderColor).PaddingVertical(4).PaddingHorizontal(6).AlignMiddle();
        if (alignRight) c = c.AlignRight();
        else if (alignCenter) c = c.AlignCenter();
        var span = c.Text(text).FontSize(FontBody);
        if (bold) span.Bold();
    }

    private static string NormalizarNombre(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw)) return string.Empty;
        // Colapsa dobles espacios comunes en MAESTRO.Persona ("CERVANTES  QUISPE")
        return string.Join(' ', raw.Trim().Split(' ', StringSplitOptions.RemoveEmptyEntries));
    }
}
