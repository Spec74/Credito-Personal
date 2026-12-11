using System.Globalization;
using System.Text;
using Credito.Modern.Application;
using Credito.Modern.Application.Reportes;

namespace Credito.Modern.Application.CreditoPlanes;

/// <summary>
/// CSV UTF-8 con BOM limpio para el reporte de captación de clientes nuevos.
/// Excluye columnas operativas irrelevantes (Observación, Trámite adm., Central de riesgo)
/// y clasifica cada crédito según si su primer pago cae dentro del corte del periodo.
/// </summary>
public static class RptClientesNuevosMesCsvFormatter
{
    public static byte[] ToUtf8BomCsv(
        IReadOnlyList<RptCreditoObservadoRowDto> rows,
        DateTime fechaFinCorte)
    {
        var finMesCorte = new DateTime(fechaFinCorte.Year, fechaFinCorte.Month, DateTime.DaysInMonth(fechaFinCorte.Year, fechaFinCorte.Month));
        var sb = new StringBuilder(capacity: Math.Max(512, rows.Count * 84));
        sb.AppendLine("Agente,CreditoId,Cliente,FechaPrimerPago,FechaVencimiento,MontoCredito,Interes,EstadoCorte");
        var inv = CultureInfo.InvariantCulture;

        decimal totalMontoCorte = 0m;
        decimal totalInteresCorte = 0m;
        int totalClientesCorte = 0;

        foreach (var r in rows)
        {
            var enCorte = r.FechaPrimerPago.Date <= finMesCorte;
            if (enCorte)
            {
                totalClientesCorte++;
                totalMontoCorte += r.MontoCredito;
                totalInteresCorte += r.Interes;
            }

            sb.Append(CsvUtf8BomEncoding.EscapeField(r.Agente)).Append(',')
                .Append(r.CreditoId.ToString(inv)).Append(',')
                .Append(CsvUtf8BomEncoding.EscapeField(r.Cliente)).Append(',')
                .Append(ReportCsvFormats.FormatDateOrDateTime(r.FechaPrimerPago, inv)).Append(',')
                .Append(ReportCsvFormats.FormatDateOrDateTime(r.FechaVencimiento, inv)).Append(',')
                .Append(r.MontoCredito.ToString("0.00", inv)).Append(',')
                .Append(r.Interes.ToString("0.00", inv)).Append(',')
                .Append(CsvUtf8BomEncoding.EscapeField(enCorte ? "En corte" : "Excluido (inicio posterior)"))
                .AppendLine();
        }

        sb.Append("TOTAL EN CORTE,")
            .Append(totalClientesCorte.ToString(inv)).Append(",,,,")
            .Append(totalMontoCorte.ToString("0.00", inv)).Append(',')
            .Append(totalInteresCorte.ToString("0.00", inv)).Append(',')
            .AppendLine();

        return CsvUtf8BomEncoding.GetBytes(sb.ToString());
    }
}
