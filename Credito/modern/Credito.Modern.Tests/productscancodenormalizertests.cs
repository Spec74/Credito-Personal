using Credito.Modern.Application.Ventas;

namespace Credito.Modern.Tests;

public class ProductScanCodeNormalizerTests
{
    [Theory]
    [InlineData(null, null)]
    [InlineData("", null)]
    [InlineData("   ", null)]
    [InlineData("CREDIX1|", null)]
    [InlineData("CREDIX1|S|", null)]
    public void Normalize_vacios_devuelve_null(string? raw, string? expected)
    {
        Assert.Equal(expected, ProductScanCodeNormalizer.Normalize(raw));
    }

    [Theory]
    [InlineData("PRM1842", "PRM1842")]
    [InlineData("  PRM1842  ", "PRM1842")]
    [InlineData("CREDIX1|PRM1842", "PRM1842")]
    [InlineData("credix1|prm99", "prm99")]
    [InlineData("CREDIX1|S|SN-99", "SN-99")]
    [InlineData("CREDIX1|S|ABC|DEF", "ABC|DEF")]
    public void Normalize_payloads_validos(string raw, string expected)
    {
        Assert.Equal(expected, ProductScanCodeNormalizer.Normalize(raw));
    }
}
