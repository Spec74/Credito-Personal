using System.Globalization;
using Credito.Modern.Application.CreditoPlanes;
using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;

namespace Credito.Modern.Application.Reportes;

/// <summary>
/// Reporte ejecutivo PDF de Captación de Clientes Nuevos (Control Comercial).
/// Usa el shell estándar <see cref="CredixReportPage"/> (logo, meta, pie) y los tokens de
/// <see cref="CredixReportTokens"/>; solo conserva colores semánticos de semáforo (verde/ámbar/rojo).
/// Tipografía uniforme en todas las celdas, resumen agrupado por agente con ranking y
/// detalle verificado por agente.
/// </summary>
public static class RptClientesNuevosMesPdfDocument
{
    private static readonly CultureInfo EsPe = CredixReportTokens.Pe;

    // Semáforo (no existe equivalente en CredixReportTokens).
    private static readonly Color GreenBg = Color.FromHex("#E6F4EA");
    private static readonly Color GreenFg = Color.FromHex("#137333");
    private static readonly Color RedBg = Color.FromHex("#FCE8E6");
    private static readonly Color RedFg = Color.FromHex("#C5221F");
    private static readonly Color AmberBg = Color.FromHex("#FEF7E0");
    private static readonly Color AmberFg = Color.FromHex("#B06000");

    private const float FontBody = CredixReportTokens.FontSizeBody;
    private const float FontSection = 9.5f;
    private const float FontSmall = 8f;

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
        var finMesCorte = new DateTime(fechaFin.Year, fechaFin.Month, DateTime.DaysInMonth(fechaFin.Year, fechaFin.Month));

        var enCorte = rows.Where(r => r.FechaPrimerPago.Date <= finMesCorte).ToList();
        var excluidos = rows.Where(r => r.FechaPrimerPago.Date > finMesCorte).ToList();

        var totalClientes = enCorte.Count;
        var totalCapital = enCorte.Sum(r => r.MontoCredito);
        var totalInteres = enCorte.Sum(r => r.Interes);
        var excluidosCount = excluidos.Count;
        var excluidosCapital = excluidos.Sum(r => r.MontoCredito);

        // Ranking de agentes (incluye agentes activos de la oficina con 0 colocaciones).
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

        var corteTexto = fechaIni.Month != fechaFin.Month || fechaIni.Year != fechaFin.Year
            ? $"{fechaIni.ToString(CredixReportTokens.DateFormat, EsPe)} al {fechaFin.ToString(CredixReportTokens.DateFormat, EsPe)}"
            : $"{fechaIni.ToString("dd", EsPe)} al {fechaFin.ToString("dd 'de' MMMM 'de' yyyy", EsPe)}";

        var meta = new List<(string Label, string Value)>
        {
            ("Agencia", string.IsNullOrWhiteSpace(oficinaNombre) ? "—" : oficinaNombre.Trim().ToUpper(EsPe)),
            ("Corte", corteTexto),
        };
        if (!string.IsNullOrWhiteSpace(agenteFiltroNombre))
        {
            meta.Add(("Agente", agenteFiltroNombre.Trim().ToUpper(EsPe)));
        }

        // Detalle en corte agrupado por agente (mismo orden que el ranking).
        var gruposDetalle = enCorte
            .GroupBy(r => new { r.AgenteId, Nombre = NormalizarNombre(r.Agente) })
            .OrderByDescending(g => g.Count())
            .ThenByDescending(g => g.Sum(x => x.MontoCredito))
            .ThenBy(g => g.Key.Nombre, StringComparer.OrdinalIgnoreCase)
            .ToList();

        return CredixReportPage.Build(
            "Captación de clientes nuevos",
            meta,
            col => ComposeBody(
                col,
                ranking,
                gruposDetalle.Select(g => (g.Key.Nombre, (IReadOnlyList<RptCreditoObservadoRowDto>)g.ToList())).ToList(),
                totalClientes,
                totalCapital,
                totalInteres,
                totalAgentes,
                agentesConColocacion,
                excluidosCount,
                excluidosCapital),
            new CredixReportPage.Options
            {
                Signatures = false,
                FooterRowCount = totalClientes,
                MetaColumns = 2,
            });
    }

    private static void ComposeBody(
        ColumnDescriptor col,
        IReadOnlyList<AgenteResumenRow> ranking,
        IReadOnlyList<(string Nombre, IReadOnlyList<RptCreditoObservadoRowDto> Filas)> gruposDetalle,
        int totalClientes,
        decimal totalCapital,
        decimal totalInteres,
        int totalAgentes,
        int agentesConColocacion,
        int excluidosCount,
        decimal excluidosCapital)
    {
        // --- KPI ---
        col.Item().Row(row =>
        {
            ComposeKpiCard(row.RelativeItem(), "CLIENTES NUEVOS", totalClientes.ToString("N0", EsPe), CredixReportTokens.BrandDark);
            row.ConstantItem(10);
            ComposeKpiCard(row.RelativeItem(), "CAPITAL COLOCADO", $"S/ {CredixReportTokens.FormatMoney(totalCapital)}", GreenFg);
            row.ConstantItem(10);
            ComposeKpiCard(
                row.RelativeItem(),
                "CON COLOCACIÓN",
                totalAgentes > 0 ? $"{agentesConColocacion} de {totalAgentes}" : agentesConColocacion.ToString("N0", EsPe),
                CredixReportTokens.Brand);
        });

        // --- 1. Resumen por agente ---
        col.Item().PaddingTop(12).Text("1. Resumen por agente (ranking de captación)")
            .FontSize(FontSection).Bold().FontColor(CredixReportTokens.BrandDark);

        col.Item().PaddingTop(4).Table(table =>
        {
            table.ColumnsDefinition(c =>
            {
                c.ConstantColumn(28);
                c.RelativeColumn(4.2f);
                c.ConstantColumn(64);
                c.ConstantColumn(96);
                c.ConstantColumn(86);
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
                var bg = i % 2 == 0 ? Colors.White : CredixReportTokens.Zebra;
                var tiene = item.Clientes > 0;

                BodyCell(table.Cell(), (i + 1).ToString(EsPe), bg, alignCenter: true);
                BodyCell(table.Cell(), item.Agente, bg, bold: tiene);
                BodyCell(table.Cell(), item.Clientes.ToString("N0", EsPe), bg, alignRight: true, bold: tiene);
                BodyCell(table.Cell(), CredixReportTokens.FormatMoney(item.Monto), bg, alignRight: true, bold: tiene);

                table.Cell()
                    .Background(tiene ? GreenBg : RedBg)
                    .BorderBottom(0.4f).BorderColor(CredixReportTokens.BorderSoft)
                    .PaddingVertical(4).PaddingHorizontal(5)
                    .AlignCenter().AlignMiddle()
                    .Text(tiene ? "Con colocación" : "Sin registro")
                    .FontSize(FontSmall).Bold()
                    .FontColor(tiene ? GreenFg : RedFg);
            }

            TotalCell(table.Cell().ColumnSpan(2), "TOTAL AGENCIA");
            TotalCell(table.Cell(), totalClientes.ToString("N0", EsPe), alignRight: true);
            TotalCell(table.Cell(), CredixReportTokens.FormatMoney(totalCapital), alignRight: true);
            TotalCell(table.Cell(), totalAgentes > 0 ? $"{agentesConColocacion}/{totalAgentes}" : "—", alignCenter: true);
        });

        col.Item().PaddingTop(5)
            .Text("Verde: con colocación  |  Rojo: sin registro")
            .FontSize(FontSmall).FontColor(CredixReportTokens.MutedText);

        if (excluidosCount > 0)
        {
            col.Item().PaddingTop(4).Background(AmberBg).Border(0.5f).BorderColor(AmberFg).Padding(6)
                .Text($"Excluidos del corte: {excluidosCount} crédito(s) por S/ {CredixReportTokens.FormatMoney(excluidosCapital)} con inicio de primer pago posterior al mes de corte.")
                .FontSize(FontSmall).Bold().FontColor(AmberFg);
        }

        // --- 2. Detalle por agente ---
        if (gruposDetalle.Count > 0)
        {
            col.Item().PaddingTop(14).Text("2. Detalle verificado de clientes nuevos en corte (agrupado por agente)")
                .FontSize(FontSection).Bold().FontColor(CredixReportTokens.BrandDark);

            col.Item().PaddingTop(4).Table(table =>
            {
                table.ColumnsDefinition(c =>
                {
                    c.ConstantColumn(52);
                    c.RelativeColumn(3.6f);
                    c.ConstantColumn(66);
                    c.ConstantColumn(66);
                    c.ConstantColumn(74);
                    c.ConstantColumn(66);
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

                foreach (var (nombre, filas) in gruposDetalle)
                {
                    var subCount = filas.Count;
                    var subMonto = filas.Sum(x => x.MontoCredito);
                    var subInteres = filas.Sum(x => x.Interes);

                    GroupCell(table.Cell().ColumnSpan(4), $"{nombre}  ({subCount} {(subCount == 1 ? "cliente" : "clientes")})");
                    GroupCell(table.Cell(), CredixReportTokens.FormatMoney(subMonto), alignRight: true);
                    GroupCell(table.Cell(), CredixReportTokens.FormatMoney(subInteres), alignRight: true);

                    var idx = 0;
                    foreach (var item in filas.OrderBy(x => x.FechaPrimerPago).ThenBy(x => x.Cliente, StringComparer.OrdinalIgnoreCase))
                    {
                        var bg = idx++ % 2 == 0 ? Colors.White : CredixReportTokens.Zebra;
                        BodyCell(table.Cell(), item.CreditoId.ToString(EsPe), bg, alignCenter: true);
                        BodyCell(table.Cell(), NormalizarNombre(item.Cliente), bg);
                        BodyCell(table.Cell(), item.FechaPrimerPago.ToString(CredixReportTokens.DateFormat, EsPe), bg, alignCenter: true);
                        BodyCell(table.Cell(), item.FechaVencimiento.ToString(CredixReportTokens.DateFormat, EsPe), bg, alignCenter: true);
                        BodyCell(table.Cell(), CredixReportTokens.FormatMoney(item.MontoCredito), bg, alignRight: true);
                        BodyCell(table.Cell(), CredixReportTokens.FormatMoney(item.Interes), bg, alignRight: true);
                    }
                }

                TotalCell(table.Cell().ColumnSpan(4), $"TOTAL EN CORTE ({totalClientes} clientes)");
                TotalCell(table.Cell(), CredixReportTokens.FormatMoney(totalCapital), alignRight: true);
                TotalCell(table.Cell(), CredixReportTokens.FormatMoney(totalInteres), alignRight: true);
            });
        }

        // Nota gerencial
        col.Item().PaddingTop(10).Background(CredixReportTokens.SoftBg).BorderLeft(3).BorderColor(CredixReportTokens.BrandDark).Padding(7).Column(note =>
        {
            note.Item().Text("GERENCIA GENERAL").FontSize(FontSmall).Bold().FontColor(CredixReportTokens.BrandDark);
            note.Item().PaddingTop(1).Text(
                "La captación debe ser diaria. Cada supervisor debe impulsar la prospección y revisar el avance individual, considerando las funciones de cada trabajador.")
                .FontSize(FontSmall).FontColor(CredixReportTokens.MutedText);
        });
    }

    private static void ComposeKpiCard(IContainer container, string label, string value, Color accent)
    {
        container
            .Background(CredixReportTokens.MetaBg)
            .Border(0.6f).BorderColor(CredixReportTokens.BorderSoft)
            .BorderTop(2.2f).BorderColor(accent)
            .PaddingVertical(8).PaddingHorizontal(10)
            .Column(c =>
            {
                c.Item().Text(label).FontSize(FontSmall).Bold().FontColor(CredixReportTokens.MutedText);
                c.Item().PaddingTop(2).Text(value).FontSize(CredixReportTokens.FontSizeTitle).Bold().FontColor(accent);
            });
    }

    private static void HeaderCell(IContainer cell, string text, bool alignCenter = false, bool alignRight = false)
    {
        var c = cell.Background(CredixReportTokens.TableHeader).PaddingVertical(5).PaddingHorizontal(6).AlignMiddle();
        if (alignRight) c = c.AlignRight();
        else if (alignCenter) c = c.AlignCenter();
        c.Text(text).FontSize(FontBody).Bold().FontColor(Colors.White);
    }

    private static void BodyCell(IContainer cell, string text, Color bg, bool alignCenter = false, bool alignRight = false, bool bold = false)
    {
        var c = cell.Background(bg).BorderBottom(0.4f).BorderColor(CredixReportTokens.BorderSoft).PaddingVertical(4).PaddingHorizontal(6).AlignMiddle();
        if (alignRight) c = c.AlignRight();
        else if (alignCenter) c = c.AlignCenter();
        var span = c.Text(text).FontSize(FontBody);
        if (bold) span.Bold();
    }

    private static void GroupCell(IContainer cell, string text, bool alignRight = false)
    {
        var c = cell.Background(CredixReportTokens.SoftBg)
            .BorderBottom(0.5f).BorderColor(CredixReportTokens.BorderSoft)
            .PaddingVertical(4).PaddingHorizontal(6);
        if (alignRight) c = c.AlignRight();
        c.Text(text).FontSize(FontBody).Bold().FontColor(CredixReportTokens.BrandDark);
    }

    private static void TotalCell(IContainer cell, string text, bool alignCenter = false, bool alignRight = false)
    {
        var c = cell.Background(CredixReportTokens.TotalsBg)
            .BorderTop(0.8f).BorderColor(CredixReportTokens.Brand)
            .PaddingVertical(5).PaddingHorizontal(6);
        if (alignRight) c = c.AlignRight();
        else if (alignCenter) c = c.AlignCenter();
        c.Text(text).FontSize(FontBody).Bold().FontColor(CredixReportTokens.BrandDark);
    }

    private static string NormalizarNombre(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw)) return string.Empty;
        // Colapsa dobles espacios comunes en MAESTRO.Persona ("CERVANTES  QUISPE")
        return string.Join(' ', raw.Trim().Split(' ', StringSplitOptions.RemoveEmptyEntries));
    }
}
