using System.Globalization;
using Credito.Modern.Application.CreditoPlanes;

namespace Credito.Modern.Application.PortalClientes;

/// <summary>
/// Motor puro de resumen y estado de cuotas para el Portal de Clientes.
/// Reutiliza <see cref="EstadoPlanPagoMontos"/> para paridad 100% con el sistema interno.
/// </summary>
public static class PortalClienteResumenBuilder
{
    public static PortalCreditoResumenDto BuildResumen(
        PortalCreditoBaseRow credito,
        IReadOnlyList<EstadoPlanPagoCuotaDto> cuotas,
        DateTime hoyLocal)
    {
        var ordenadas = cuotas.OrderBy(c => c.Numero).ToList();
        var estadoCred = (credito.Estado ?? string.Empty).Trim().ToUpperInvariant();

        var pagadas = 0;
        var pendientes = 0;
        var vencidas = 0;
        var moraPendiente = 0m;
        EstadoPlanPagoCuotaDto? primeraPendiente = null;

        foreach (var c in ordenadas)
        {
            var est = (c.Estado ?? string.Empty).Trim().ToUpperInvariant();
            if (est == "PAG")
            {
                pagadas++;
                continue;
            }

            pendientes++;
            primeraPendiente ??= c;

            var diasAtraso = CalcularDiasAtraso(c, hoyLocal);
            if (diasAtraso > 0)
            {
                vencidas++;
            }

            if (c.ImporteMora is > 0m)
            {
                moraPendiente += c.ImporteMora.Value;
            }
        }

        var totalPagado = Math.Round(EstadoPlanPagoMontos.TotalPagado(ordenadas), 2, MidpointRounding.AwayFromZero);
        var saldoPendiente = estadoCred == "PAG"
            ? 0m
            : Math.Round(EstadoPlanPagoMontos.TotalSaldoPorPagar(ordenadas), 2, MidpointRounding.AwayFromZero);
        moraPendiente = Math.Round(moraPendiente, 2, MidpointRounding.AwayFromZero);

        PortalProximaCuotaDto? proxima = null;
        if (estadoCred != "PAG" && primeraPendiente is not null)
        {
            var diasAtraso = CalcularDiasAtraso(primeraPendiente, hoyLocal);
            var diasRestantes = (primeraPendiente.FechaVencimiento.Date - hoyLocal.Date).Days;
            proxima = new PortalProximaCuotaDto(
                primeraPendiente.Numero,
                primeraPendiente.FechaVencimiento.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
                Math.Round(primeraPendiente.Cuota, 2, MidpointRounding.AwayFromZero),
                EstadoPlanPagoMontos.SaldoPorPagar(primeraPendiente),
                Math.Max(0, diasRestantes),
                diasAtraso);
        }

        var situacion = ClasificarSituacion(estadoCred, vencidas, proxima);

        return new PortalCreditoResumenDto(
            credito.CreditoId,
            credito.Producto,
            credito.Modalidad,
            credito.Oficina,
            credito.Analista,
            estadoCred,
            situacion,
            Math.Round(credito.MontoCredito, 2, MidpointRounding.AwayFromZero),
            credito.NumeroCuotas > 0 ? credito.NumeroCuotas : ordenadas.Count,
            pagadas,
            pendientes,
            vencidas,
            totalPagado,
            saldoPendiente,
            moraPendiente,
            FormatDate(credito.FechaDesembolso),
            FormatDate(credito.FechaPrimerPago),
            FormatDate(credito.FechaVencimiento),
            proxima);
    }

    public static IReadOnlyList<PortalCuotaDto> MapCuotas(
        IReadOnlyList<EstadoPlanPagoCuotaDto> cuotas,
        DateTime hoyLocal)
    {
        return cuotas
            .OrderBy(c => c.Numero)
            .Select(c =>
            {
                var estRaw = (c.Estado ?? string.Empty).Trim().ToUpperInvariant();
                var pagado = EstadoPlanPagoMontos.ImportePagado(c);
                var saldo = EstadoPlanPagoMontos.SaldoPorPagar(c);
                var diasAtraso = estRaw == "PAG" ? 0 : CalcularDiasAtraso(c, hoyLocal);
                var estadoUi = estRaw == "PAG"
                    ? "PAGADA"
                    : diasAtraso > 0
                        ? "VENCIDA"
                        : pagado > 0m
                            ? "PARCIAL"
                            : "PENDIENTE";

                return new PortalCuotaDto(
                    c.Numero,
                    c.FechaVencimiento.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
                    Math.Round(c.Cuota, 2, MidpointRounding.AwayFromZero),
                    pagado,
                    Math.Round(c.ImporteMora ?? 0m, 2, MidpointRounding.AwayFromZero),
                    saldo,
                    diasAtraso,
                    estadoUi,
                    FormatDate(c.FechaPagoCuota));
            })
            .ToList();
    }

    public static IReadOnlyList<PortalPagoItemDto> MapPagos(
        IReadOnlyList<RptMovimientoCreditoRowDto> movimientos)
    {
        return movimientos
            .Where(m => (m.ImportePago ?? 0m) > 0m)
            .OrderByDescending(m => m.Fecha ?? DateTime.MinValue)
            .ThenByDescending(m => m.MovimientoCajaId ?? 0)
            .Select(m => new PortalPagoItemDto(
                m.MovimientoCajaId,
                m.Fecha?.ToString("yyyy-MM-dd HH:mm", CultureInfo.InvariantCulture) ?? "—",
                (m.Operacion ?? "PAGO").Trim(),
                (m.Glosa ?? string.Empty).Trim(),
                Math.Round(m.ImportePago ?? 0m, 2, MidpointRounding.AwayFromZero),
                m.Saldo.HasValue ? Math.Round(m.Saldo.Value, 2, MidpointRounding.AwayFromZero) : null))
            .ToList();
    }

    public static string ClasificarSituacion(
        string estadoCredito,
        int cuotasVencidas,
        PortalProximaCuotaDto? proxima)
    {
        if (estadoCredito == "PAG") return PortalClienteSituacion.Cancelado;
        if (estadoCredito == "APR") return PortalClienteSituacion.PorDesembolsar;
        if (cuotasVencidas > 0 || (proxima?.DiasAtraso ?? 0) > 0) return PortalClienteSituacion.Vencido;
        if (proxima is not null && proxima.DiasRestantes <= 3) return PortalClienteSituacion.PorVencer;
        return PortalClienteSituacion.AlDia;
    }

    private static int CalcularDiasAtraso(EstadoPlanPagoCuotaDto cuota, DateTime hoyLocal)
    {
        if (cuota.DiasAtrazo is > 0)
        {
            return cuota.DiasAtrazo.Value;
        }

        var diff = (hoyLocal.Date - cuota.FechaVencimiento.Date).Days;
        return diff > 0 ? diff : 0;
    }

    private static string? FormatDate(DateTime? dt) =>
        dt?.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
}
