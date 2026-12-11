using Credito.Modern.Domain.Contabilidad;

namespace Credito.Modern.Tests;

public sealed class ContabilidadCalculatorTests
{
    [Fact]
    public void DevengoLineal_CasoPdf01_Prestamo10DicA10Ene_DebeDar54_19EnDicY25_81EnEne()
    {
        var input = new CreditoDevengoInput(
            CreditoId: 1001,
            OficinaId: 1,
            ProductoId: 3,
            FechaDesembolso: new DateOnly(2026, 12, 10),
            FechaVencimiento: new DateOnly(2027, 1, 10),
            CapitalInicial: 1000m,
            InteresContractualTotal: 80m);

        var lineas = DevengoCalculator.CalcularLineal(input);
        var resumen = DevengoCalculator.ResumirPorPeriodo(lineas, 80m);

        Assert.Equal(31, lineas.Count);
        Assert.Equal(new DateOnly(2026, 12, 11), lineas[0].Fecha);
        Assert.Equal(new DateOnly(2027, 1, 10), lineas[^1].Fecha);

        Assert.Equal(54.19m, resumen["202612"].InteresMes);
        Assert.Equal(54.19m, resumen["202612"].DevengadoAcumulado);
        Assert.Equal(25.81m, resumen["202612"].InteresFuturoCierre);

        Assert.Equal(25.81m, resumen["202701"].InteresMes);
        Assert.Equal(80.00m, resumen["202701"].DevengadoAcumulado);
        Assert.Equal(0.00m, resumen["202701"].InteresFuturoCierre);
    }

    [Fact]
    public void DevengoLineal_CasoPdf02_Prestamo26CuotasLS_10DicA09Ene_DebeDar56EnDicY24EnEne()
    {
        // Inicio de devengo 11/12/2026 (desembolso 10/12/2026), vencimiento 09/01/2027 = 30 días calendario
        var input = new CreditoDevengoInput(
            CreditoId: 1002,
            OficinaId: 4,
            ProductoId: 1,
            FechaDesembolso: new DateOnly(2026, 12, 10),
            FechaVencimiento: new DateOnly(2027, 1, 9),
            CapitalInicial: 1000m,
            InteresContractualTotal: 80m);

        var lineas = DevengoCalculator.CalcularLineal(input);
        var resumen = DevengoCalculator.ResumirPorPeriodo(lineas, 80m);

        Assert.Equal(30, lineas.Count);
        Assert.Equal(56.00m, resumen["202612"].InteresMes);
        Assert.Equal(24.00m, resumen["202701"].InteresMes);
        Assert.Equal(80.00m, lineas.Sum(l => l.ImporteDiario));
    }

    [Fact]
    public void DevengoLineal_ReejecucionDeterminista_ProduceClavesEImportesIdenticos()
    {
        var input = new CreditoDevengoInput(
            CreditoId: 1003,
            OficinaId: 5,
            ProductoId: 2,
            FechaDesembolso: new DateOnly(2026, 12, 10),
            FechaVencimiento: new DateOnly(2027, 1, 10),
            CapitalInicial: 1000m,
            InteresContractualTotal: 100m);

        var primera = DevengoCalculator.CalcularLineal(input);
        var segunda = DevengoCalculator.CalcularLineal(input);

        Assert.Equal(primera, segunda);
        // El último día absorbe diferencias de redondeo para 100 / 31
        Assert.Equal(100.00m, primera.Sum(x => x.ImporteDiario));
    }

    [Fact]
    public void PagoDesglose_CasoPdf03_CobroTotalEnEnero1080_NoDuplicaIngresoDevengado()
    {
        // Al 10/01 se devengaron 54.19 (dic) + 25.81 (ene) = 80.00 por cobrar + 1000.00 capital
        var desglose = PagoDesgloseCalculator.Descomponer(new PagoDesgloseInput(
            TotalRecibido: 1080.00m,
            MoraPendiente: 0m,
            GastoAdmPendiente: 0m,
            InteresDevengadoPorCobrar: 80.00m,
            InteresNoDevengadoPendiente: 0m,
            CapitalPendiente: 1000.00m));

        Assert.Equal(80.00m, desglose.InteresDevengado);
        Assert.Equal(0.00m, desglose.InteresNoDevengado);
        Assert.Equal(1000.00m, desglose.Capital);
        Assert.Equal(0.00m, desglose.SaldoAFavor);
        Assert.Equal(1080.00m, desglose.TotalRecibido);
    }

    [Fact]
    public void PagoDesglose_ConMoraIgvYExceso_IdentificaSaldoAFavorYCuadraAlCentimo()
    {
        var desglose = PagoDesgloseCalculator.Descomponer(new PagoDesgloseInput(
            TotalRecibido: 1200.00m,
            MoraPendiente: 20.00m,
            GastoAdmPendiente: 10.00m,
            InteresDevengadoPorCobrar: 54.19m,
            InteresNoDevengadoPendiente: 25.81m,
            CapitalPendiente: 1000.00m,
            TasaIgv: 0.18m,
            AplicaIgvGastoAdm: true));

        Assert.Equal(20.00m, desglose.Mora);
        Assert.Equal(10.00m, desglose.GastoAdm);
        Assert.Equal(1.80m, desglose.Igv);
        Assert.Equal(54.19m, desglose.InteresDevengado);
        Assert.Equal(25.81m, desglose.InteresNoDevengado);
        Assert.Equal(1000.00m, desglose.Capital);
        Assert.Equal(88.20m, desglose.SaldoAFavor);
    }
}
