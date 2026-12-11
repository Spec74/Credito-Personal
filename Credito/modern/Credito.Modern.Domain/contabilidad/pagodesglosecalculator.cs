namespace Credito.Modern.Domain.Contabilidad;

public sealed record PagoDesgloseInput(
    decimal TotalRecibido,
    decimal MoraPendiente,
    decimal GastoAdmPendiente,
    decimal InteresDevengadoPorCobrar,
    decimal InteresNoDevengadoPendiente,
    decimal CapitalPendiente,
    decimal TasaIgv = 0.18m,
    bool AplicaIgvInteres = false,
    bool AplicaIgvMora = false,
    bool AplicaIgvGastoAdm = false);

public sealed record PagoDesgloseResultado(
    decimal Mora,
    decimal GastoAdm,
    decimal InteresDevengado,
    decimal InteresNoDevengado,
    decimal Capital,
    decimal Igv,
    decimal Otros,
    decimal SaldoAFavor,
    decimal TotalRecibido);

/// <summary>
/// Descompone un pago recibido en orden contractual (Mora → Gastos Adm → Interés devengado
/// → Interés no devengado → Capital → Saldo a favor) garantizando suma exacta al céntimo
/// y evitando doble reconocimiento de intereses ya devengados (PDF §03).
/// </summary>
public static class PagoDesgloseCalculator
{
    public static PagoDesgloseResultado Descomponer(PagoDesgloseInput input)
    {
        if (input.TotalRecibido < 0m)
        {
            throw new ArgumentOutOfRangeException(nameof(input), "El importe recibido no puede ser negativo.");
        }

        var restante = decimal.Round(input.TotalRecibido, 2, MidpointRounding.AwayFromZero);

        var (mora, igvMora) = AplicarConcepto(ref restante, input.MoraPendiente, input.AplicaIgvMora ? input.TasaIgv : 0m);
        var (gastoAdm, igvGadm) = AplicarConcepto(ref restante, input.GastoAdmPendiente, input.AplicaIgvGastoAdm ? input.TasaIgv : 0m);
        var (intDev, igvIntDev) = AplicarConcepto(ref restante, input.InteresDevengadoPorCobrar, input.AplicaIgvInteres ? input.TasaIgv : 0m);
        var (intNoDev, igvIntNoDev) = AplicarConcepto(ref restante, input.InteresNoDevengadoPendiente, input.AplicaIgvInteres ? input.TasaIgv : 0m);

        var capital = Math.Min(restante, Math.Max(0m, decimal.Round(input.CapitalPendiente, 2, MidpointRounding.AwayFromZero)));
        restante -= capital;

        var igvTotal = igvMora + igvGadm + igvIntDev + igvIntNoDev;
        var saldoAFavor = restante > 0m ? restante : 0m;

        var resultado = new PagoDesgloseResultado(
            Mora: mora,
            GastoAdm: gastoAdm,
            InteresDevengado: intDev,
            InteresNoDevengado: intNoDev,
            Capital: capital,
            Igv: igvTotal,
            Otros: 0m,
            SaldoAFavor: saldoAFavor,
            TotalRecibido: decimal.Round(input.TotalRecibido, 2, MidpointRounding.AwayFromZero));

        var suma = resultado.Mora + resultado.GastoAdm + resultado.InteresDevengado +
                   resultado.InteresNoDevengado + resultado.Capital + resultado.Igv +
                   resultado.Otros + resultado.SaldoAFavor;

        if (suma != resultado.TotalRecibido)
        {
            throw new InvalidOperationException($"Descuadre de descomposición de pago: suma {suma} != recibido {resultado.TotalRecibido}.");
        }

        return resultado;
    }

    private static (decimal Base, decimal Igv) AplicarConcepto(ref decimal restante, decimal pendiente, decimal tasaIgv)
    {
        if (restante <= 0m || pendiente <= 0m)
        {
            return (0m, 0m);
        }

        var pendienteRedondeado = decimal.Round(pendiente, 2, MidpointRounding.AwayFromZero);
        if (tasaIgv <= 0m)
        {
            var aplicado = Math.Min(restante, pendienteRedondeado);
            restante -= aplicado;
            return (aplicado, 0m);
        }

        var brutoPendiente = decimal.Round(pendienteRedondeado * (1m + tasaIgv), 2, MidpointRounding.AwayFromZero);
        var aplicadoBruto = Math.Min(restante, brutoPendiente);
        restante -= aplicadoBruto;

        var baseImporte = decimal.Round(aplicadoBruto / (1m + tasaIgv), 2, MidpointRounding.AwayFromZero);
        var igv = aplicadoBruto - baseImporte;
        return (baseImporte, igv);
    }
}
