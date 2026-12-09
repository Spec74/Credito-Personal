using Credito.Modern.Application.CreditoPlanes;
using Credito.Modern.Application.PortalClientes;
using Credito.Modern.Infrastructure.PortalClientes;
using Xunit;

namespace Credito.Modern.Tests;

public sealed class PortalClienteResumenBuilderTests
{
    private static PortalCreditoBaseRow BaseCredito(string estado = "DES") =>
        new(
            CreditoId: 5001,
            PersonaId: 42,
            OficinaId: 4,
            Oficina: "Huanta",
            OficinaDireccion: "Jr. Principal 123",
            OficinaTelefono: "999888777",
            Producto: "CRÉDITO DIARIO",
            Modalidad: "Diario",
            Analista: "WENDY GONZALES",
            Estado: estado,
            MontoCredito: 1000m,
            NumeroCuotas: 3,
            FechaDesembolso: new DateTime(2026, 12, 1),
            FechaPrimerPago: new DateTime(2026, 12, 5),
            FechaVencimiento: new DateTime(2026, 12, 20));

    [Fact]
    public void BuildResumen_detecta_credito_vencido_y_proxima_cuota_pendiente()
    {
        var hoy = new DateTime(2026, 12, 10);
        var cuotas = new List<EstadoPlanPagoCuotaDto>
        {
            new(1, 1, 1000m, new DateTime(2026, 12, 5), 300m, 50m, 0m, 350m, "PAG", 0, 0m, 0m, 0m, 0m, new DateTime(2026, 12, 5), 350m, 10),
            new(2, 2, 700m, new DateTime(2026, 12, 8), 300m, 50m, 0m, 350m, "PEN", 2, 12m, 0m, 0m, 100m, null, 262m, null),
            new(3, 3, 400m, new DateTime(2026, 12, 20), 400m, 50m, 0m, 450m, "PEN", 0, 0m, 0m, 0m, 0m, null, 450m, null),
        };

        var res = PortalClienteResumenBuilder.BuildResumen(BaseCredito("DES"), cuotas, hoy);

        Assert.Equal(PortalClienteSituacion.Vencido, res.Situacion);
        Assert.Equal(1, res.CuotasPagadas);
        Assert.Equal(2, res.CuotasPendientes);
        Assert.Equal(1, res.CuotasVencidas);
        Assert.Equal(450m, res.TotalPagado);
        Assert.Equal(712m, res.SaldoPendiente);
        Assert.Equal(12m, res.MoraPendiente);
        Assert.NotNull(res.ProximaCuota);
        Assert.Equal(2, res.ProximaCuota!.Numero);
        Assert.Equal(262m, res.ProximaCuota.SaldoPorPagar);
        Assert.Equal(2, res.ProximaCuota.DiasAtraso);
    }

    [Fact]
    public void BuildResumen_clasifica_por_vencer_y_al_dia_correctamente()
    {
        var hoy = new DateTime(2026, 12, 10);
        var porVencer = new List<EstadoPlanPagoCuotaDto>
        {
            new(1, 1, 1000m, new DateTime(2026, 12, 12), 300m, 50m, 0m, 350m, "PEN", 0, 0m, 0m, 0m, 0m, null, 350m, null),
        };
        var alDia = new List<EstadoPlanPagoCuotaDto>
        {
            new(1, 1, 1000m, new DateTime(2026, 12, 20), 300m, 50m, 0m, 350m, "PEN", 0, 0m, 0m, 0m, 0m, null, 350m, null),
        };

        Assert.Equal(PortalClienteSituacion.PorVencer, PortalClienteResumenBuilder.BuildResumen(BaseCredito(), porVencer, hoy).Situacion);
        Assert.Equal(PortalClienteSituacion.AlDia, PortalClienteResumenBuilder.BuildResumen(BaseCredito(), alDia, hoy).Situacion);
        Assert.Equal(PortalClienteSituacion.Cancelado, PortalClienteResumenBuilder.BuildResumen(BaseCredito("PAG"), [], hoy).Situacion);
        Assert.Equal(PortalClienteSituacion.PorDesembolsar, PortalClienteResumenBuilder.BuildResumen(BaseCredito("APR"), [], hoy).Situacion);
    }

    [Fact]
    public void GenerarClaveTemporal6Digitos_siempre_genera_6_digitos_numericos()
    {
        for (var i = 0; i < 20; i++)
        {
            var clave = PortalClienteAuthService.GenerarClaveTemporal6Digitos();
            Assert.Equal(6, clave.Length);
            Assert.All(clave, c => Assert.True(char.IsAsciiDigit(c)));
        }
    }
}
