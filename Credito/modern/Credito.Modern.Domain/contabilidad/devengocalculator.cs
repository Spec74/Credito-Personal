namespace Credito.Modern.Domain.Contabilidad;

public enum MetodoDevengo
{
    Lineal = 1,
    SaldoInsoluto = 2,
    TasaEfectiva = 3
}

public sealed record CreditoDevengoInput(
    int CreditoId,
    int OficinaId,
    int ProductoId,
    DateOnly FechaDesembolso,
    DateOnly FechaVencimiento,
    decimal CapitalInicial,
    decimal InteresContractualTotal,
    MetodoDevengo Metodo = MetodoDevengo.Lineal,
    decimal TasaAplicada = 0m);

public sealed record DevengoDiarioLinea(
    int CreditoId,
    int OficinaId,
    int ProductoId,
    DateOnly Fecha,
    string Periodo,
    decimal SaldoBase,
    decimal TasaAplicada,
    decimal AcumuladoInterno,
    decimal AcumuladoRedondeado,
    decimal ImporteDiario,
    MetodoDevengo Metodo);

/// <summary>
/// Motor determinista de devengamiento diario de intereses (Requerimiento Contable v1.0 §02).
/// Usa exclusivamente decimal con precisión interna de 8 decimales y contabilización a 2 decimales.
/// El último día del plazo absorbe cualquier diferencia de redondeo.
/// </summary>
public static class DevengoCalculator
{
    public const int PrecisionInterna = 8;
    public const int PrecisionContable = 2;

    /// <summary>
    /// Genera las líneas diarias de devengo lineal desde el día siguiente al desembolso
    /// hasta la fecha de vencimiento (inclusive).
    /// </summary>
    public static IReadOnlyList<DevengoDiarioLinea> CalcularLineal(CreditoDevengoInput input)
    {
        if (input.InteresContractualTotal < 0m)
        {
            throw new ArgumentOutOfRangeException(nameof(input), "El interés contractual no puede ser negativo.");
        }

        var diasTotales = input.FechaVencimiento.DayNumber - input.FechaDesembolso.DayNumber;
        if (diasTotales <= 0)
        {
            throw new ArgumentException("La fecha de vencimiento debe ser posterior a la fecha de desembolso.", nameof(input));
        }

        var resultado = new List<DevengoDiarioLinea>(diasTotales);
        var acumuladoAyerRedondeado = 0m;

        for (var dia = 1; dia <= diasTotales; dia++)
        {
            var fecha = input.FechaDesembolso.AddDays(dia);
            var periodo = $"{fecha.Year:0000}{fecha.Month:00}";

            // Precisión interna de al menos 8 decimales; el último día absorbe cualquier diferencia de redondeo
            decimal acumuladoInterno;
            decimal acumuladoHoyRedondeado;

            if (dia == diasTotales)
            {
                acumuladoInterno = decimal.Round(input.InteresContractualTotal, PrecisionInterna, MidpointRounding.AwayFromZero);
                acumuladoHoyRedondeado = decimal.Round(input.InteresContractualTotal, PrecisionContable, MidpointRounding.AwayFromZero);
            }
            else
            {
                acumuladoInterno = decimal.Round(
                    input.InteresContractualTotal * dia / diasTotales,
                    PrecisionInterna,
                    MidpointRounding.AwayFromZero);
                acumuladoHoyRedondeado = decimal.Round(
                    acumuladoInterno,
                    PrecisionContable,
                    MidpointRounding.AwayFromZero);
            }

            var importeDiario = acumuladoHoyRedondeado - acumuladoAyerRedondeado;

            resultado.Add(new DevengoDiarioLinea(
                input.CreditoId,
                input.OficinaId,
                input.ProductoId,
                fecha,
                periodo,
                input.CapitalInicial,
                input.TasaAplicada,
                acumuladoInterno,
                acumuladoHoyRedondeado,
                importeDiario,
                input.Metodo));

            acumuladoAyerRedondeado = acumuladoHoyRedondeado;
        }

        return resultado;
    }

    /// <summary>
    /// Resume el devengo acumulado por periodo YYYYMM y el interés futuro remanente al cierre de cada mes.
    /// </summary>
    public static IReadOnlyDictionary<string, (decimal InteresMes, decimal DevengadoAcumulado, decimal InteresFuturoCierre)>
        ResumirPorPeriodo(IReadOnlyList<DevengoDiarioLinea> lineas, decimal interesContractualTotal)
    {
        var resumen = new Dictionary<string, (decimal, decimal, decimal)>(StringComparer.Ordinal);
        var acumulado = 0m;

        foreach (var grupo in lineas.GroupBy(l => l.Periodo).OrderBy(g => g.Key, StringComparer.Ordinal))
        {
            var delMes = grupo.Sum(x => x.ImporteDiario);
            acumulado += delMes;
            var futuro = decimal.Round(interesContractualTotal - acumulado, PrecisionContable, MidpointRounding.AwayFromZero);
            resumen[grupo.Key] = (delMes, acumulado, futuro < 0m ? 0m : futuro);
        }

        return resumen;
    }
}
