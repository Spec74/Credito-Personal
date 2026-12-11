using Credito.Modern.Application.CreditoPlanes;

namespace Credito.Modern.Tests;

public sealed class TipoPagoRulesTests
{
    private const int Bcp = 4;

    [Theory]
    [InlineData(TipoPagoRules.YapeGerente, true, true)]
    [InlineData(TipoPagoRules.YapeRene, true, true)]
    [InlineData(TipoPagoRules.InterbankGerente, true, true)]
    [InlineData(TipoPagoRules.InterbankRene, true, true)]
    [InlineData(TipoPagoRules.Yape, true, false)]
    [InlineData(TipoPagoRules.Interbank, true, false)]
    [InlineData(TipoPagoRules.Plin, true, true)]
    [InlineData(TipoPagoRules.Yape, false, true)]
    [InlineData(TipoPagoRules.Interbank, false, true)]
    [InlineData(TipoPagoRules.YapeGerente, false, false)]
    [InlineData(TipoPagoRules.InterbankRene, false, false)]
    [InlineData(6, true, false)]
    [InlineData(7, false, false)]
    public void RequireCobroPermitido_MatrizSede(int tipoPagoId, bool esCentral, bool permitido)
    {
        var err = TipoPagoRules.RequireCobroPermitido(tipoPagoId, esCentral);
        if (permitido)
            Assert.Null(err);
        else
            Assert.NotNull(err);
    }

    [Fact]
    public void RequireParCobroPermitido_FallaEnPrimerInvalido()
    {
        var err = TipoPagoRules.RequireParCobroPermitido(
            TipoPagoRules.Yape,
            Bcp,
            esCentral: true);
        Assert.NotNull(err);
        Assert.Contains("tipoPagoOrigenId", err, StringComparison.Ordinal);
    }

    [Fact]
    public void RequireParCobroPermitido_OkCuandoAmbosValidos()
    {
        Assert.Null(
            TipoPagoRules.RequireParCobroPermitido(
                TipoPagoRules.YapeGerente,
                Bcp,
                esCentral: true));
    }

    [Fact]
    public void MapFamilia_FondeoYRemesa()
    {
        Assert.Equal(TipoPagoRules.Yape, TipoPagoRules.MapFondeoDestino((short)TipoPagoRules.YapeGerente));
        Assert.Equal(TipoPagoRules.Yape, TipoPagoRules.MapRemesaOrigen((short)TipoPagoRules.YapeRene));
        Assert.Equal(TipoPagoRules.Interbank, TipoPagoRules.MapFondeoDestino((short)TipoPagoRules.InterbankGerente));
        Assert.Equal(TipoPagoRules.Interbank, TipoPagoRules.MapRemesaOrigen((short)TipoPagoRules.InterbankRene));
        Assert.Equal((short)Bcp, TipoPagoRules.MapFamiliaGenerica((short)Bcp));
        Assert.Equal((short)TipoPagoRules.Plin, TipoPagoRules.MapFamiliaGenerica((short)TipoPagoRules.Plin));
        Assert.Equal((short)5, TipoPagoRules.MapFamiliaGenerica(5)); // Nación 1:1
        // Simetría: billetera → familia → (no vuelve a billetera; genérico es el peer de sucursal)
        Assert.Equal(
            TipoPagoRules.MapFondeoDestino((short)TipoPagoRules.YapeRene),
            TipoPagoRules.MapRemesaOrigen((short)TipoPagoRules.YapeGerente));
    }

    [Fact]
    public void RequireParInteroficina_CualquierMedioValidoPorSede()
    {
        Assert.Null(
            TipoPagoRules.RequireParInteroficina(
                TipoPagoRules.Efectivo,
                TipoPagoRules.Efectivo,
                origenEsCentral: true,
                destinoEsCentral: false));
        Assert.Null(
            TipoPagoRules.RequireParInteroficina(
                TipoPagoRules.Efectivo,
                TipoPagoRules.Yape,
                origenEsCentral: true,
                destinoEsCentral: false));
        Assert.Null(
            TipoPagoRules.RequireParInteroficina(
                TipoPagoRules.Yape,
                TipoPagoRules.Efectivo,
                origenEsCentral: false,
                destinoEsCentral: true));
        Assert.Null(
            TipoPagoRules.RequireParInteroficina(
                TipoPagoRules.YapeGerente,
                TipoPagoRules.Yape,
                origenEsCentral: true,
                destinoEsCentral: false));
        Assert.Null(
            TipoPagoRules.RequireParInteroficina(
                TipoPagoRules.Yape,
                TipoPagoRules.YapeRene,
                origenEsCentral: false,
                destinoEsCentral: true));
        Assert.Null(
            TipoPagoRules.RequireParInteroficina(
                TipoPagoRules.YapeGerente,
                Bcp,
                origenEsCentral: true,
                destinoEsCentral: false));
        Assert.NotNull(
            TipoPagoRules.RequireParInteroficina(
                TipoPagoRules.Yape,
                TipoPagoRules.YapeGerente,
                origenEsCentral: true,
                destinoEsCentral: false));
        Assert.Null(
            TipoPagoRules.RequireParInteroficina(
                TipoPagoRules.Plin,
                TipoPagoRules.Plin,
                origenEsCentral: true,
                destinoEsCentral: false));
    }

    [Theory]
    [InlineData(TipoPagoRules.Efectivo, true)]
    [InlineData(TipoPagoRules.Efectivo, false)]
    [InlineData(Bcp, true)]
    [InlineData(Bcp, false)]
    [InlineData(5, true)]
    [InlineData(5, false)]
    [InlineData(TipoPagoRules.Plin, false)]
    public void RequireCobroPermitido_EfectivoBancosPlin_OkEnAmbasSedes(int tipoPagoId, bool esCentral)
    {
        Assert.Null(TipoPagoRules.RequireCobroPermitido(tipoPagoId, esCentral));
    }

    [Fact]
    public void RequirePar_EntreBilleterasCentral_Ok()
    {
        Assert.Null(
            TipoPagoRules.RequireParCobroPermitido(
                TipoPagoRules.YapeGerente,
                TipoPagoRules.YapeRene,
                esCentral: true));
    }

    [Fact]
    public void FamiliasYFlags()
    {
        Assert.True(TipoPagoRules.IsYapeFamily(TipoPagoRules.YapeRene));
        Assert.True(TipoPagoRules.IsInterbankFamily(TipoPagoRules.InterbankGerente));
        Assert.True(TipoPagoRules.IsCentralWallet(TipoPagoRules.YapeGerente));
        Assert.True(TipoPagoRules.IsCentralReplacedGeneric(TipoPagoRules.Yape));
        Assert.False(TipoPagoRules.IsDigital(TipoPagoRules.Efectivo));
        Assert.True(TipoPagoRules.IsDigital(TipoPagoRules.Plin));
    }
}
