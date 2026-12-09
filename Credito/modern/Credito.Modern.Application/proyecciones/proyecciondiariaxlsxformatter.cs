using ClosedXML.Excel;

namespace Credito.Modern.Application.Proyecciones;

public static class ProyeccionDiariaXlsxFormatter
{
    public static byte[] Format(ProyeccionDiariaResponse data)
    {
        using var wb = new XLWorkbook();

        if (data.OficinaFiltroId is null && data.PorOficina.Count > 1)
        {
            var wsRes = wb.Worksheets.Add("Resumen sedes");
            wsRes.Cell(1, 1).Value = $"PROYECCIONES DIARIAS — RESUMEN POR SEDE ({data.Fecha})";
            wsRes.Cell(1, 1).Style.Font.Bold = true;
            wsRes.Cell(1, 1).Style.Font.FontSize = 13;

            string[] headRes =
            [
                "Oficina", "Estado", "Meta S/", "Aprob. S/", "% monto",
                "Meta op.", "Aprob. op.", "% op.", "Cumple", "Parcial", "No cumple", "Sin meta",
            ];
            for (var i = 0; i < headRes.Length; i++)
            {
                var cell = wsRes.Cell(3, i + 1);
                cell.Value = headRes[i];
                cell.Style.Font.Bold = true;
                cell.Style.Font.FontColor = XLColor.White;
                cell.Style.Fill.BackgroundColor = XLColor.FromHtml("#114885");
            }

            var row = 4;
            foreach (var o in data.PorOficina)
            {
                wsRes.Cell(row, 1).Value = o.Oficina;
                wsRes.Cell(row, 2).Value = o.Estado;
                wsRes.Cell(row, 3).Value = o.MetaMonto;
                wsRes.Cell(row, 4).Value = o.AprobadoMonto;
                wsRes.Cell(row, 5).Value = o.PorcentajeMonto is { } pm ? $"{pm:0.0}%" : "Sin meta";
                wsRes.Cell(row, 6).Value = o.MetaOperaciones;
                wsRes.Cell(row, 7).Value = o.AprobadoOperaciones;
                wsRes.Cell(row, 8).Value = o.PorcentajeOperaciones is { } po ? $"{po:0.0}%" : "Sin meta";
                wsRes.Cell(row, 9).Value = o.Cumplen;
                wsRes.Cell(row, 10).Value = o.Parciales;
                wsRes.Cell(row, 11).Value = o.NoCumplen;
                wsRes.Cell(row, 12).Value = o.SinMeta;
                wsRes.Cell(row, 3).Style.NumberFormat.Format = "#,##0.00";
                wsRes.Cell(row, 4).Style.NumberFormat.Format = "#,##0.00";
                row++;
            }

            wsRes.Columns().AdjustToContents();
        }

        var ws = wb.Worksheets.Add("Detalle analistas");
        ws.Cell(1, 1).Value = $"DETALLE POR ANALISTA | {data.OficinaTitulo} ({data.Fecha})";
        ws.Cell(1, 1).Style.Font.Bold = true;
        ws.Cell(1, 1).Style.Font.FontSize = 13;

        string[] headers =
        [
            "Oficina", "Analista", "Meta S/", "Aprob. S/", "% monto",
            "Meta op.", "Aprob. op.", "% op.", "Resultado",
            "Vencidos Recup. S/", "Vencidos # cli.", "Retomantes # cli.", "Retomantes Solic. S/",
            "Nuevos # cli.", "Nuevos Solic. S/", "Observación",
        ];

        for (var i = 0; i < headers.Length; i++)
        {
            var cell = ws.Cell(3, i + 1);
            cell.Value = headers[i];
            cell.Style.Font.Bold = true;
            cell.Style.Font.FontColor = XLColor.White;
            cell.Style.Fill.BackgroundColor = XLColor.FromHtml("#114885");
        }

        var r = 4;
        foreach (var item in data.Filas)
        {
            ws.Cell(r, 1).Value = item.Oficina;
            ws.Cell(r, 2).Value = item.Analista;
            ws.Cell(r, 3).Value = item.MetaMonto;
            ws.Cell(r, 4).Value = item.AprobadoMonto;
            ws.Cell(r, 5).Value = item.PorcentajeMonto is { } pm ? $"{pm:0.0}%" : "Sin meta";
            ws.Cell(r, 6).Value = item.MetaOperaciones;
            ws.Cell(r, 7).Value = item.AprobadoOperaciones;
            ws.Cell(r, 8).Value = item.PorcentajeOperaciones is { } po ? $"{po:0.0}%" : "Sin meta";
            ws.Cell(r, 9).Value = item.Resultado.Replace("_", " ");
            if (item.VencidosMonto.HasValue) ws.Cell(r, 10).Value = item.VencidosMonto.Value;
            if (item.VencidosClientes.HasValue) ws.Cell(r, 11).Value = item.VencidosClientes.Value;
            if (item.RetomantesCantidad.HasValue) ws.Cell(r, 12).Value = item.RetomantesCantidad.Value;
            if (item.RetomantesMonto.HasValue) ws.Cell(r, 13).Value = item.RetomantesMonto.Value;
            if (item.NuevosCantidad.HasValue) ws.Cell(r, 14).Value = item.NuevosCantidad.Value;
            if (item.NuevosMonto.HasValue) ws.Cell(r, 15).Value = item.NuevosMonto.Value;
            ws.Cell(r, 16).Value = item.Observacion ?? "";

            foreach (var col in new[] { 3, 4, 10, 13, 15 })
            {
                ws.Cell(r, col).Style.NumberFormat.Format = "#,##0.00";
            }

            r++;
        }

        ws.Cell(r, 2).Value = "TOTAL";
        ws.Cell(r, 3).Value = data.Kpis.MetaMonto;
        ws.Cell(r, 4).Value = data.Kpis.AprobadoMonto;
        ws.Cell(r, 5).Value = data.Kpis.PorcentajeMonto is { } tpm ? $"{tpm:0.0}%" : "Sin meta";
        ws.Cell(r, 6).Value = data.Kpis.MetaOperaciones;
        ws.Cell(r, 7).Value = data.Kpis.AprobadoOperaciones;
        ws.Cell(r, 8).Value = data.Kpis.PorcentajeOperaciones is { } tpo ? $"{tpo:0.0}%" : "Sin meta";
        ws.Range(r, 1, r, 16).Style.Font.Bold = true;
        ws.Range(r, 1, r, 16).Style.Fill.BackgroundColor = XLColor.FromHtml("#E8EEF5");
        ws.Cell(r, 3).Style.NumberFormat.Format = "#,##0.00";
        ws.Cell(r, 4).Style.NumberFormat.Format = "#,##0.00";

        if (!string.IsNullOrWhiteSpace(data.ObservacionBrechas))
        {
            ws.Cell(r + 2, 1).Value = "Observaciones / brechas:";
            ws.Cell(r + 2, 1).Style.Font.Bold = true;
            ws.Cell(r + 2, 2).Value = data.ObservacionBrechas;
        }

        ws.Columns().AdjustToContents();

        using var ms = new MemoryStream();
        wb.SaveAs(ms);
        return ms.ToArray();
    }
}
