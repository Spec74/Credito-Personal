using Credito.Modern.Application.Cobranzas;

namespace Credito.Modern.Tests;

public class CobranzaAlertaRulesTests
{
    [Theory]
    [InlineData(0, null)]
    [InlineData(1, CobranzaAlertaRules.PrioridadPreventivo)]
    [InlineData(2, CobranzaAlertaRules.PrioridadModerado)]
    [InlineData(3, CobranzaAlertaRules.PrioridadAlto)]
    [InlineData(4, CobranzaAlertaRules.PrioridadAlto)]
    [InlineData(5, CobranzaAlertaRules.PrioridadCritico)]
    [InlineData(9, CobranzaAlertaRules.PrioridadCritico)]
    public void Prioridad_por_racha_incumplimiento(int racha, string? expected)
    {
        Assert.Equal(expected, CobranzaAlertaRules.PrioridadPorRachaIncumplimiento(racha));
    }

    [Fact]
    public void Escala_prioridad_solo_hacia_arriba()
    {
        Assert.True(CobranzaAlertaRules.DebeEscalarPrioridad(
            CobranzaAlertaRules.PrioridadPreventivo,
            CobranzaAlertaRules.PrioridadAlto));
        Assert.False(CobranzaAlertaRules.DebeEscalarPrioridad(
            CobranzaAlertaRules.PrioridadCritico,
            CobranzaAlertaRules.PrioridadModerado));
    }

    [Fact]
    public void Transiciones_de_estado_validas()
    {
        Assert.True(CobranzaAlertaRules.PuedeTransicionar(
            CobranzaAlertaRules.EstadoAbierta,
            CobranzaAlertaRules.EstadoEnGestion));
        Assert.True(CobranzaAlertaRules.PuedeTransicionar(
            CobranzaAlertaRules.EstadoEnGestion,
            CobranzaAlertaRules.EstadoResuelta));
        Assert.False(CobranzaAlertaRules.PuedeTransicionar(
            CobranzaAlertaRules.EstadoResuelta,
            CobranzaAlertaRules.EstadoAbierta));
    }

    [Fact]
    public void Derivar_candidatas_incumplimiento_y_sin_pago()
    {
        var filas = new List<ControlCobranzaFilaDto>
        {
            new(
                1, 10, "A", "1", 1, "OP", 2, "G", 40m, 80m, 3, 3,
                Array.Empty<ControlCobranzaCeldaDto>()),
            new(
                2, 11, "B", "2", 1, "OP", 2, "G", 40m, 0m, 0, 0,
                Array.Empty<ControlCobranzaCeldaDto>()),
            new(
                3, 12, "C", "3", 1, "OP", 2, "G", 40m, 10m, 0, 1,
                Array.Empty<ControlCobranzaCeldaDto>()),
        };

        var candidatas = CobranzaAlertaRules.DerivarCandidatas(filas);
        Assert.Contains(candidatas, c =>
            c.CreditoId == 1
            && c.Tipo == CobranzaAlertaRules.TipoIncumplimiento
            && c.Prioridad == CobranzaAlertaRules.PrioridadAlto);
        Assert.Contains(candidatas, c =>
            c.CreditoId == 1 && c.Tipo == CobranzaAlertaRules.TipoSinPago3);
        Assert.Contains(candidatas, c =>
            c.CreditoId == 3
            && c.Tipo == CobranzaAlertaRules.TipoIncumplimiento
            && c.Prioridad == CobranzaAlertaRules.PrioridadPreventivo);
        Assert.DoesNotContain(candidatas, c => c.CreditoId == 2);
    }

    [Fact]
    public void Auto_resolver_solo_corte_hoy_y_creditos_evaluados()
    {
        var hoy = new DateOnly(2026, 12, 5);
        Assert.True(CobranzaAlertaRules.PermiteAutoResolver(hoy, hoy));
        Assert.False(CobranzaAlertaRules.PermiteAutoResolver(hoy.AddDays(-1), hoy));

        var evaluados = new HashSet<int> { 10, 20 };
        var claves = new HashSet<string>(StringComparer.OrdinalIgnoreCase) { "10|INCUMPLIMIENTO" };

        Assert.False(CobranzaAlertaRules.DebeAutoResolver(
            10, CobranzaAlertaRules.TipoIncumplimiento, evaluados, claves));
        Assert.True(CobranzaAlertaRules.DebeAutoResolver(
            10, CobranzaAlertaRules.TipoSinPago3, evaluados, claves));
        Assert.False(CobranzaAlertaRules.DebeAutoResolver(
            99, CobranzaAlertaRules.TipoIncumplimiento, evaluados, claves));
    }
}
