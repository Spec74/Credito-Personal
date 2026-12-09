using Credito.Modern.Application.Cobranzas;

namespace Credito.Modern.Tests;

public class ControlCobranzaCeldaTests
{
    [Fact]
    public void Cuota_pagada_hoy_es_verde()
    {
        var e = ControlCobranzaCelda.Evaluar(
            new DateOnly(2026, 12, 5),
            new DateOnly(2026, 12, 5),
            "PAG",
            50m,
            50m,
            new DateTime(2026, 12, 5, 10, 0, 0),
            diaOperativoAbierto: true);
        Assert.Equal(ControlCobranzaCeldaEstado.Verde, e);
    }

    [Fact]
    public void Cuota_parcial_es_amarillo()
    {
        var e = ControlCobranzaCelda.Evaluar(
            new DateOnly(2026, 12, 5),
            new DateOnly(2026, 12, 5),
            "PEN",
            50m,
            20m,
            new DateTime(2026, 12, 5, 10, 0, 0),
            diaOperativoAbierto: true);
        Assert.Equal(ControlCobranzaCeldaEstado.Amarillo, e);
    }

    [Fact]
    public void Sin_pago_al_cierre_es_rojo()
    {
        var e = ControlCobranzaCelda.Evaluar(
            new DateOnly(2026, 12, 4),
            new DateOnly(2026, 12, 4),
            "PEN",
            50m,
            null,
            null,
            diaOperativoAbierto: false);
        Assert.Equal(ControlCobranzaCeldaEstado.Rojo, e);
    }

    [Fact]
    public void Adelanto_previo_es_azul()
    {
        var e = ControlCobranzaCelda.Evaluar(
            new DateOnly(2026, 12, 5),
            new DateOnly(2026, 12, 5),
            "PAG",
            50m,
            50m,
            new DateTime(2026, 12, 4, 18, 0, 0),
            diaOperativoAbierto: true);
        Assert.Equal(ControlCobranzaCeldaEstado.Azul, e);
    }

    [Fact]
    public void Pago_posterior_al_cierre_del_dia_no_limpia_rojo()
    {
        // Día 3 cerrado: asOf = 3; pago el 4 no cuenta → rojo.
        var e = ControlCobranzaCelda.Evaluar(
            new DateOnly(2026, 12, 3),
            new DateOnly(2026, 12, 3),
            "PAG",
            50m,
            50m,
            new DateTime(2026, 12, 4, 9, 0, 0),
            diaOperativoAbierto: false);
        Assert.Equal(ControlCobranzaCeldaEstado.Rojo, e);
    }

    [Fact]
    public void Builder_no_reconvierte_rojo_con_pago_posterior()
    {
        var rows = new List<ControlCobranzaPlanPagoRow>
        {
            new()
            {
                CreditoId = 1,
                PersonaId = 10,
                Cliente = "A",
                OficinaId = 1,
                Oficina = "OP",
                GestorId = 2,
                Gestor = "G1",
                PlanPagoId = 100,
                Numero = 1,
                FechaVencimiento = new DateTime(2026, 12, 3),
                Cuota = 50m,
                Estado = "PAG",
                PagoCuota = 50m,
                FechaPagoCuota = new DateTime(2026, 12, 4, 9, 0, 0),
            },
        };

        var res = ControlCobranzaDiariaBuilder.Build(
            rows,
            new DateOnly(2026, 12, 3),
            new DateOnly(2026, 12, 5),
            new DateOnly(2026, 12, 5),
            true,
            1,
            1,
            null,
            DateTimeOffset.Parse("2026-12-05T15:00:00-05:00"));

        Assert.Equal(ControlCobranzaCelda.CodigoRojo, res.Filas[0].Celdas[0].Estado);
        Assert.DoesNotContain("xxx", res.GeneradoEn, StringComparison.Ordinal);
        Assert.True(DateTimeOffset.TryParse(res.GeneradoEn, out _), $"GeneradoEn inválido: {res.GeneradoEn}");
    }

    [Fact]
    public void Domingo_futuro_o_sin_cuota_gris_via_builder_columnas()
    {
        var cols = ControlCobranzaDiariaBuilder.BuildColumnas(
            new DateOnly(2026, 12, 6),
            new DateOnly(2026, 12, 7));
        Assert.False(cols[0].Programable); // Dom 6
        Assert.True(cols[1].Programable); // Lun 7
    }

    [Fact]
    public void Racha_sin_pago_cuenta_rojos_consecutivos()
    {
        var celdas = new List<(DateOnly, ControlCobranzaCeldaEstado)>
        {
            (new DateOnly(2026, 12, 1), ControlCobranzaCeldaEstado.Verde),
            (new DateOnly(2026, 12, 2), ControlCobranzaCeldaEstado.Rojo),
            (new DateOnly(2026, 12, 3), ControlCobranzaCeldaEstado.Gris),
            (new DateOnly(2026, 12, 4), ControlCobranzaCeldaEstado.Rojo),
            (new DateOnly(2026, 12, 5), ControlCobranzaCeldaEstado.Rojo),
        };
        // GRIS no rompe ni suma: 2, 4 y 5 → racha 3.
        var racha = ControlCobranzaCelda.CalcularRacha(
            celdas,
            new DateOnly(2026, 12, 5),
            ControlCobranzaCelda.EsSinPago);
        Assert.Equal(3, racha);
    }

    [Fact]
    public void Builder_kpis_solo_dia_corte()
    {
        var rows = new List<ControlCobranzaPlanPagoRow>
        {
            new()
            {
                CreditoId = 1,
                PersonaId = 10,
                Cliente = "A",
                OficinaId = 1,
                Oficina = "OP",
                GestorId = 2,
                Gestor = "G1",
                PlanPagoId = 100,
                Numero = 1,
                FechaVencimiento = new DateTime(2026, 12, 4),
                Cuota = 40m,
                Estado = "PAG",
                PagoCuota = 40m,
                FechaPagoCuota = new DateTime(2026, 12, 4, 8, 0, 0),
            },
            new()
            {
                CreditoId = 1,
                PersonaId = 10,
                Cliente = "A",
                OficinaId = 1,
                Oficina = "OP",
                GestorId = 2,
                Gestor = "G1",
                PlanPagoId = 101,
                Numero = 2,
                FechaVencimiento = new DateTime(2026, 12, 5),
                Cuota = 40m,
                Estado = "PEN",
                PagoCuota = null,
                FechaPagoCuota = null,
            },
        };

        var res = ControlCobranzaDiariaBuilder.Build(
            rows,
            new DateOnly(2026, 12, 4),
            new DateOnly(2026, 12, 5),
            new DateOnly(2026, 12, 5),
            true,
            1,
            1,
            null,
            DateTimeOffset.Parse("2026-12-05T15:00:00-05:00"));

        Assert.Equal(1, res.Kpis.Programados);
        Assert.Equal(0, res.Kpis.Cubiertos);
        Assert.Equal(1, res.Kpis.SinPago);
        Assert.Equal(1, res.Filas.Count);
        Assert.Equal(2, res.Filas[0].Celdas.Count);
        Assert.Equal(ControlCobranzaCelda.CodigoVerde, res.Filas[0].Celdas[0].Estado);
        Assert.Equal(ControlCobranzaCelda.CodigoPendiente, res.Filas[0].Celdas[1].Estado);
    }
}
