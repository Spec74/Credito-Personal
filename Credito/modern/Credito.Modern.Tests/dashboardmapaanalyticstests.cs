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

    [Fact]
    public void ResolveDistritoCoords_prioriza_gps_cliente()
    {
        var coords = DashboardMapaAnalytics.ResolveDistritoCoords(
            "AYACUCHO",
            latGps: -13.2,
            lngGps: -74.3,
            oficinaLat: -13.15,
            oficinaLng: -74.22,
            distritoId: 1,
            oficinaId: 1);
        Assert.NotNull(coords);
        Assert.Equal(-13.2, coords.Value.Lat, 5);
        Assert.Equal(-74.3, coords.Value.Lng, 5);
    }

    [Fact]
    public void ResolveDistritoCoords_usa_catalogo_si_no_hay_gps()
    {
        var coords = DashboardMapaAnalytics.ResolveDistritoCoords(
            "San Juan Bautista",
            latGps: null,
            lngGps: null,
            oficinaLat: -13.15,
            oficinaLng: -74.22,
            distritoId: 2,
            oficinaId: 1);
        Assert.NotNull(coords);
        Assert.InRange(coords.Value.Lat, -13.17, -13.16);
        Assert.InRange(coords.Value.Lng, -74.22, -74.21);
    }

    [Fact]
    public void ResolveDistritoCoords_offset_sede_si_sin_catalogo()
    {
        var coords = DashboardMapaAnalytics.ResolveDistritoCoords(
            "Sin distrito",
            latGps: null,
            lngGps: null,
            oficinaLat: -13.15,
            oficinaLng: -74.22,
            distritoId: 99,
            oficinaId: 1);
        Assert.NotNull(coords);
        // Offset determinista alrededor de la sede (puede ser casi alineado a un eje).
        Assert.InRange(coords.Value.Lat, -13.17, -13.13);
        Assert.InRange(coords.Value.Lng, -74.24, -74.20);
        Assert.True(
            Math.Abs(coords.Value.Lat - (-13.15)) > 0
            || Math.Abs(coords.Value.Lng - (-74.22)) > 0);
    }

    [Fact]
    public void ResolveDistritoCoords_ancla_operativa_si_oficina_sin_coordenadas()
    {
        var coords = DashboardMapaAnalytics.ResolveDistritoCoords(
            "Sin distrito",
            latGps: null,
            lngGps: null,
            oficinaLat: null,
            oficinaLng: null,
            distritoId: 99,
            oficinaId: 1);
        Assert.NotNull(coords);
        // Ancla Ayacucho ± offset
        Assert.InRange(coords.Value.Lat, -13.18, -13.13);
        Assert.InRange(coords.Value.Lng, -74.25, -74.20);
    }
}
