using Credito.Modern.Application.Menus;

namespace Credito.Modern.Tests;

public class MenuSpaPathResolverTests
{
    [Theory]
    [InlineData("/Tareas/Index", "Tareas", "CREDITO", "/credito/tareas")]
    [InlineData(null, "Tareas", "CREDITO", "/credito/tareas")]
    [InlineData(null, "Cliente", "CREDITO", "/clientes")]
    [InlineData(null, "Credito", "CREDITO", "/credito")]
    [InlineData("/Credito", "Creditos", "CREDITO", "/credito/consulta")]
    [InlineData("/Credito/Creditos?pPersonaId=123", "Creditos", "CREDITO", "/credito/consulta?personaId=123")]
    [InlineData("/Credito/Index", "Simulador", null, "/credito/simulador")]
    [InlineData(null, "Nueva solicitud", "CREDITO", "/credito/nuevo")]
    [InlineData("/Credito/Simulador", "Crédito", null, "/credito/simulador")]
    [InlineData(null, "Crédito prendario", null, "/credito/prendario")]
    [InlineData("Prendario/Create", "PRENDARIO - Nuevo", "PRENDARIO", "/credito/prendario/nuevo")]
    [InlineData("/Dashboard/Admin", "Dashboard", "REPORTES", "/inicio")]
    [InlineData("/Usuario/Index", "Usuarios", "SEGURIDAD", "/admin/usuarios")]
    [InlineData("/CajaDiario/Index", "Caja diario", "CAJA", "/caja/diario")]
    [InlineData("MorosidadEmpresa", "MOROSOS", "REPORTES", "/informes/morosos")]
    [InlineData(null, "Morosos", "REPORTES", "/informes/morosos")]
    [InlineData("CierreGerencial", "CIERRE GERENCIAL", "REPORTES", "/informes/cierre-gerencial")]
    [InlineData(null, "Cierre gerencial", null, "/informes/cierre-gerencial")]
    [InlineData("ControlCobranzaDiaria", "CONTROL COBRANZA", "REPORTES", "/cobranzas/control-diario")]
    [InlineData("ControlCobranza", "Control Cobranza", "REPORTES", "/cobranzas/control-diario")]
    [InlineData(null, "CONTROL COBRANZA", "REPORTES", "/cobranzas/control-diario")]
    [InlineData("ProyeccionesDiarias", "PROYECCIONES", "REPORTES", "/cobranzas/proyecciones")]
    [InlineData(null, "PROYECCIONES", "REPORTES", "/cobranzas/proyecciones")]
    [InlineData("Contabilidad", "CONTABILIDAD", "REPORTES", "/contabilidad")]
    [InlineData(null, "CONTABILIDAD", "REPORTES", "/contabilidad")]
    [InlineData(null, "Cobranza", "REPORTES", "/reportes/cobranza")]
    [InlineData("Reporte/Almacen", "ALMACEN", "REPORTES", "/reportes/almacen")]
    [InlineData("Almacen", "ALMACEN", "MANTENIMIENTO", "/maestros/almacenes")]
    [InlineData("ListaPrecio/Consulta", "CONSULTA DE PRECIO", "VENTAS", "/ventas/informe-lista-precios")]
    [InlineData("Reporte/CobranzaPagos", "COBRANZA PAGOS", "REPORTES", "/reportes/cobranza")]
    public void Resolve_casos_canonicos(string? url, string? denom, string? modulo, string expected)
    {
        Assert.Equal(expected, MenuSpaPathResolver.Resolve(url, denom, modulo));
    }

    [Fact]
    public void Enrich_marca_retirados_y_asigna_ruta()
    {
        var items = new List<MenuItemDto>
        {
            new() { MenuId = 1, Url = "/Tareas/Index", Denominacion = "Tareas", Modulo = "CREDITO" },
            new() { MenuId = 2, Url = "/CajaChica/Index", Denominacion = "Caja chica", Modulo = "CAJA" },
        };

        MenuSpaPathResolver.Enrich(items);

        Assert.Equal("/credito/tareas", items[0].Ruta);
        Assert.False(items[0].Retirado);
        Assert.Null(items[1].Ruta);
        Assert.True(items[1].Retirado);
    }

    [Fact]
    public void Enrich_padres_no_reciben_ruta_hub()
    {
        var items = new List<MenuItemDto>
        {
            new()
            {
                MenuId = 10,
                Denominacion = "CREDITO",
                Modulo = "CREDITO",
                IndPadre = true,
                Orden = 1,
            },
        };

        MenuSpaPathResolver.Enrich(items);

        Assert.Null(items[0].Ruta);
        Assert.False(items[0].Retirado);
    }
}
