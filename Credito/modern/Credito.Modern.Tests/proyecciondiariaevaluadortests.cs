using Credito.Modern.Application.Proyecciones;
using Xunit;

namespace Credito.Modern.Tests;

public sealed class ProyeccionDiariaEvaluadorTests
{
    [Theory]
    [InlineData(1500, 2300, 3, 4, ProyeccionResultado.Cumple)]
    [InlineData(1500, 588, 3, 3, ProyeccionResultado.Parcial)]
    [InlineData(1500, 1600, 3, 1, ProyeccionResultado.Parcial)]
    [InlineData(1500, 300, 2, 1, ProyeccionResultado.NoCumple)]
    [InlineData(0, 820, 0, 3, ProyeccionResultado.SinMeta)]
    [InlineData(0, 0, 0, 0, ProyeccionResultado.SinMeta)]
    [InlineData(1000, 1000, 0, 0, ProyeccionResultado.Cumple)]
    [InlineData(0, 0, 2, 2, ProyeccionResultado.Cumple)]
    public void ClasificarResultado_sigue_reglas_gerenciales(
        decimal metaM, decimal aprobM, int metaO, int aprobO, string esperado)
    {
        var real = ProyeccionDiariaEvaluador.ClasificarResultado(metaM, aprobM, metaO, aprobO);
        Assert.Equal(esperado, real);
    }

    [Fact]
    public void CalcularPorcentaje_retorna_null_si_meta_es_cero()
    {
        Assert.Null(ProyeccionDiariaEvaluador.CalcularPorcentaje(820m, 0m));
        Assert.Equal(153.3m, ProyeccionDiariaEvaluador.CalcularPorcentaje(2300m, 1500m));
    }

    [Fact]
    public void Build_calcula_totales_consolidado_y_estado_cerrado()
    {
        var fecha = new DateTime(2026, 12, 7);
        var seed = new List<ProyeccionAnalistaSeedRow>
        {
            new(5, "Pichari", 101, "LHEREDIA", "Leydi"),
            new(5, "Pichari", 102, "JMARGARIN", "Jhosselin"),
            new(5, "Pichari", 103, "BGARCIA", "Betsayda"),
        };
        var cab = new List<ProyeccionCabeceraRow>
        {
            new(1, 5, "Pichari", fecha, ProyeccionEstado.Cerrada, "Meta cerrada", 10, "ENC", fecha, null, null, null, 10, "ENC", fecha),
        };
        var det = new List<ProyeccionDetalleRow>
        {
            new(1, 5, 101, 9000m, 6, 330m, 1, null, 500m, 1, null, null),
            new(1, 5, 102, 4200m, 5, null, null, null, 1000m, 1, null, null),
            new(1, 5, 103, 1000m, 2, null, null, null, null, null, null, null),
        };
        var creds = new List<CreditoAprobadoDiaRow>
        {
            new(1, 1, 5, "Pichari", 101, "LHEREDIA", "Leydi", "Cliente 1", "111", 5000m, 5000m, "DES", fecha.AddHours(10)),
            new(2, 2, 5, "Pichari", 101, "LHEREDIA", "Leydi", "Cliente 2", "112", 5700m, 5700m, "DES", fecha.AddHours(11)),
            new(3, 3, 5, "Pichari", 101, "LHEREDIA", "Leydi", "Cliente 3", "113", 0m, 0m, "APR", fecha.AddHours(12)),
            new(4, 4, 5, "Pichari", 101, "LHEREDIA", "Leydi", "Cliente 4", "114", 0m, 0m, "APR", fecha.AddHours(12)),
            new(5, 5, 5, "Pichari", 101, "LHEREDIA", "Leydi", "Cliente 5", "115", 0m, 0m, "APR", fecha.AddHours(13)),
            new(6, 6, 5, "Pichari", 101, "LHEREDIA", "Leydi", "Cliente 6", "116", 0m, 0m, "APR", fecha.AddHours(14)),
            new(7, 7, 5, "Pichari", 102, "JMARGARIN", "Jhosselin", "Cliente 7", "117", 700m, 700m, "DES", fecha.AddHours(14)),
            new(8, 8, 5, "Pichari", 103, "BGARCIA", "Betsayda", "Cliente 8", "118", 200m, 200m, "DES", fecha.AddHours(15)),
        };

        var resEnc = ProyeccionDiariaEvaluador.Build(
            fecha, alcanceRed: false, esAdministrador: false, oficinaSesionId: 5, oficinaFiltroId: 5,
            seed, cab, det, creds, [], DateTimeOffset.UtcNow);

        Assert.False(resEnc.PuedeEditarEstaVista);
        Assert.Equal(14200m, resEnc.Kpis.MetaMonto);
        Assert.Equal(11600m, resEnc.Kpis.AprobadoMonto);
        Assert.Equal(81.7m, resEnc.Kpis.PorcentajeMonto);
        Assert.Equal(13, resEnc.Kpis.MetaOperaciones);
        Assert.Equal(8, resEnc.Kpis.AprobadoOperaciones);
        Assert.Equal(61.5m, resEnc.Kpis.PorcentajeOperaciones);
        Assert.Equal(1, resEnc.Kpis.Cumplen);
        Assert.Equal(2, resEnc.Kpis.NoCumplen);

        var resAdmin = ProyeccionDiariaEvaluador.Build(
            fecha, alcanceRed: true, esAdministrador: true, oficinaSesionId: 1, oficinaFiltroId: 5,
            seed, cab, det, creds, [], DateTimeOffset.UtcNow);
        Assert.True(resAdmin.PuedeEditarEstaVista);

        var pdf = ProyeccionDiariaPdfDocument.Build(resEnc);
        Assert.True(pdf.Length > 500);
        Assert.Equal((byte)'%', pdf[0]);
        Assert.Equal((byte)'P', pdf[1]);

        var xlsx = ProyeccionDiariaXlsxFormatter.Format(resEnc);
        Assert.True(xlsx.Length > 500);
        Assert.Equal((byte)'P', xlsx[0]);
        Assert.Equal((byte)'K', xlsx[1]);
    }

    [Fact]
    public void Build_preserva_nombre_real_de_analista_historico_fuera_del_catalogo_activo()
    {
        var fecha = new DateTime(2026, 10, 15);
        var det = new List<ProyeccionDetalleRow>
        {
            new(99, 4, 777, 1500m, 3, null, null, null, null, null, null, null, "EXANALISTA", "PEREZ LOPEZ, CARLOS"),
        };

        var res = ProyeccionDiariaEvaluador.Build(
            fecha, alcanceRed: false, esAdministrador: false, oficinaSesionId: 4, oficinaFiltroId: 4,
            [], [new(99, 4, "Huanta", fecha, ProyeccionEstado.Cerrada, null, 1, "ENC", fecha, null, null, null, 1, "ENC", fecha)],
            det, [], [], DateTimeOffset.UtcNow);

        var fila = Assert.Single(res.Filas);
        Assert.Equal("EXANALISTA", fila.NombreUsuario);
        Assert.Equal("PEREZ LOPEZ, CARLOS", fila.Analista);
        Assert.Equal(ProyeccionResultado.NoCumple, fila.Resultado);
    }
}
