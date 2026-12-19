using Credito.Modern.Application.PortalClientes;

namespace Credito.Modern.Tests;

public class PortalCredencialPolicyTests
{
    [Theory]
    [InlineData("483915")]
    [InlineData("907254")]
    [InlineData("051728")]
    public void Pin_valido_es_aceptado(string pin) =>
        Assert.Null(PortalCredencialPolicy.ValidarPin(pin, "45871234"));

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("12345")]
    [InlineData("1234567")]
    [InlineData("48391a")]
    [InlineData("48 915")]
    public void Pin_con_forma_incorrecta_es_rechazado(string? pin) =>
        Assert.NotNull(PortalCredencialPolicy.ValidarPin(pin));

    [Theory]
    [InlineData("000000")]
    [InlineData("111111")]
    [InlineData("123456")]
    [InlineData("654321")]
    [InlineData("234567")]
    [InlineData("121212")]
    [InlineData("123123")]
    [InlineData("112233")]
    [InlineData("159753")]
    public void Pin_obvio_es_rechazado(string pin) =>
        Assert.NotNull(PortalCredencialPolicy.ValidarPin(pin, "45871234"));

    [Theory]
    [InlineData("458712", "45871234")]
    [InlineData("871234", "45871234")]
    public void Pin_formado_con_el_dni_es_rechazado(string pin, string dni) =>
        Assert.NotNull(PortalCredencialPolicy.ValidarPin(pin, dni));

    [Fact]
    public void Pin_no_se_compara_con_documento_alfanumerico()
    {
        Assert.Null(PortalCredencialPolicy.ValidarPin("483915", "CE0012345"));
    }

    [Theory]
    [InlineData("123456", true)]
    [InlineData("000123", true)]
    [InlineData("12345", false)]
    [InlineData("1234567", false)]
    [InlineData("12345a", false)]
    [InlineData("", false)]
    [InlineData(null, false)]
    public void Forma_del_codigo_de_activacion(string? codigo, bool esperado) =>
        Assert.Equal(esperado, PortalCredencialPolicy.ValidarFormaCodigo(codigo) is null);

    [Fact]
    public void Codigo_generado_siempre_cumple_la_forma()
    {
        for (var i = 0; i < 2_000; i++)
        {
            var codigo = PortalCredencialPolicy.GenerarCodigoActivacion();
            Assert.Null(PortalCredencialPolicy.ValidarFormaCodigo(codigo));
        }
    }

    [Fact]
    public void Codigo_generado_no_es_constante()
    {
        var distintos = Enumerable.Range(0, 200)
            .Select(_ => PortalCredencialPolicy.GenerarCodigoActivacion())
            .Distinct()
            .Count();
        Assert.True(distintos > 150, $"Se esperaba variedad de códigos, hubo {distintos} distintos de 200.");
    }

    [Theory]
    [InlineData("  45871234 ", "45871234")]
    [InlineData("ce0012345", "CE0012345")]
    [InlineData("", "")]
    [InlineData(null, "")]
    public void Normaliza_documento(string? raw, string esperado) =>
        Assert.Equal(esperado, PortalCredencialPolicy.NormalizarDocumento(raw));
}
