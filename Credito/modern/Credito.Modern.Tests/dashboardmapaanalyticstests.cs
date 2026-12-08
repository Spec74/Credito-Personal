using Credito.Modern.Application.Dashboard;

namespace Credito.Modern.Tests;

public sealed class DashboardMapaAnalyticsTests
{
    [Theory]
    [InlineData(10, 10, "bajo")]
    [InlineData(15, 10, "medio")]
    [InlineData(20, 22, "medio")]
    [InlineData(30, 5, "alto")]
    [InlineData(16, 26, "alto")]
    public void NivelRiesgo_umbrales(decimal pctMora, decimal pctShare, string expected)
    {
        Assert.Equal(expected, DashboardMapaAnalytics.NivelRiesgo(pctMora, pctShare));
    }

    [Fact]
    public void Pct_evita_division_por_cero_y_redondea()
    {
        Assert.Equal(0m, DashboardMapaAnalytics.Pct(10, 0));
        Assert.Equal(33.3m, DashboardMapaAnalytics.Pct(1, 3));
        Assert.Equal(25.0m, DashboardMapaAnalytics.Pct(1, 4));
    }

    [Fact]
    public void BuildInsight_prioriza_alerta_mora()
    {
        var text = DashboardMapaAnalytics.BuildInsight(
            alcanceRed: true,
            pctMora: 28m,
            pctGps: 90m,
            pctTop: 40m,
            distritoTop: "Huamanga",
            clientesMora: 12,
            puntosGpsTotal: 100,
            puntosMostrados: 50);
        Assert.Contains("Alerta red", text, StringComparison.Ordinal);
        Assert.Contains("28", text, StringComparison.Ordinal);
    }

    [Fact]
    public void BuildInsight_menciona_capa_gps_cuando_hay_tope()
    {
        var text = DashboardMapaAnalytics.BuildInsight(
            alcanceRed: false,
            pctMora: 5m,
            pctGps: 80m,
            pctTop: 10m,
            distritoTop: "Ayacucho",
            clientesMora: 3,
            puntosGpsTotal: 800,
            puntosMostrados: 500);
        Assert.Contains("500", text, StringComparison.Ordinal);
        Assert.Contains("800", text, StringComparison.Ordinal);
    }
}
