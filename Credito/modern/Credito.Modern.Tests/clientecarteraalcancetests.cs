using Credito.Modern.Application.Clientes;
using Credito.Modern.Infrastructure.Clientes;

namespace Credito.Modern.Tests;

public sealed class ClienteCarteraAlcanceTests
{
    [Fact]
    public void Analista_lista_solo_su_cartera_de_la_oficina()
    {
        var filtro = ClienteCarteraAlcance.ParaListado(15, 4, false, "HUANTA", false, false, true);
        Assert.Equal(ClienteCarteraModo.CarteraPropia, filtro.Modo);
        Assert.Equal("PROPIA", filtro.Codigo);
        Assert.Contains("HUANTA", filtro.Etiqueta, StringComparison.Ordinal);
        Assert.Contains("UsuarioRegId = @UsuarioId", ClienteCarteraSql.FromPersonaCliente(filtro), StringComparison.Ordinal);
        Assert.Contains("cr.OficinaId = @OficinaId", ClienteCarteraSql.FromPersonaCliente(filtro), StringComparison.Ordinal);
    }

    [Fact]
    public void Encargado_lista_la_sede_aunque_tambien_sea_analista()
    {
        var filtro = ClienteCarteraAlcance.ParaListado(7, 4, false, "HUANTA", false, true, true);
        Assert.Equal(ClienteCarteraModo.Oficina, filtro.Modo);
        Assert.Equal("SEDE", filtro.Codigo);
        var sql = ClienteCarteraSql.FromPersonaCliente(filtro);
        Assert.Contains("UsuarioOficina", sql, StringComparison.Ordinal);
        Assert.DoesNotContain("cr.UsuarioRegId = @UsuarioId", sql, StringComparison.Ordinal);
    }

    [Fact]
    public void Admin_en_central_lista_la_red()
    {
        var filtro = ClienteCarteraAlcance.ParaListado(3, 1, true, "OFICINA PRINCIPAL", true, false, true);
        Assert.Equal(ClienteCarteraModo.Red, filtro.Modo);
        Assert.Equal("RED", filtro.Codigo);
        var sql = ClienteCarteraSql.FromPersonaCliente(filtro);
        Assert.DoesNotContain("@OficinaId", sql, StringComparison.Ordinal);
        Assert.DoesNotContain("UNION", sql, StringComparison.Ordinal);
    }

    [Fact]
    public void Admin_en_sucursal_lista_solo_esa_sede()
    {
        var filtro = ClienteCarteraAlcance.ParaListado(3, 5, false, "PICHARI", true, false, false);
        Assert.Equal(ClienteCarteraModo.Oficina, filtro.Modo);
        Assert.Equal("SEDE", filtro.Codigo);
    }

    [Fact]
    public void Encargado_en_central_no_abre_la_red()
    {
        var filtro = ClienteCarteraAlcance.ParaListado(7, 1, true, "OFICINA PRINCIPAL", false, true, true);
        Assert.Equal(ClienteCarteraModo.Oficina, filtro.Modo);
    }

    [Fact]
    public void Caja_lista_la_sede()
    {
        var filtro = ClienteCarteraAlcance.ParaListado(8, 1, true, "OFICINA PRINCIPAL", false, false, false);
        Assert.Equal(ClienteCarteraModo.Oficina, filtro.Modo);
    }

    [Fact]
    public void Busqueda_operativa_del_analista_es_sede_no_cartera_propia()
    {
        var filtro = ClienteCarteraAlcance.ParaBusquedaOperativa(15, 4, false, "HUANTA", false);
        Assert.Equal(ClienteCarteraModo.Oficina, filtro.Modo);
        Assert.False(filtro.EsPropia);
    }

    [Fact]
    public void Busqueda_operativa_admin_central_es_red()
    {
        var filtro = ClienteCarteraAlcance.ParaBusquedaOperativa(3, 1, true, "OFICINA PRINCIPAL", true);
        Assert.True(filtro.EsRed);
    }

    [Fact]
    public void Busqueda_en_listado_no_cambia_el_from_de_alcance()
    {
        var propia = ClienteCarteraAlcance.ParaListado(15, 4, false, "HUANTA", false, false, true);
        var fromSin = ClienteCarteraSql.FromPersonaCliente(propia);
        var where = ClienteCarteraSql.BusquedaWhere(true);
        Assert.Contains("NombreCompleto LIKE @Clave", where, StringComparison.Ordinal);
        Assert.DoesNotContain("MAESTRO.Persona", where, StringComparison.Ordinal);
        Assert.Equal(fromSin, ClienteCarteraSql.FromPersonaCliente(propia));
    }

    [Fact]
    public void Rechaza_ids_invalidos()
    {
        Assert.Throws<ArgumentOutOfRangeException>(
            () => ClienteCarteraAlcance.ParaListado(0, 1, true, "X", true, false, false));
        Assert.Throws<ArgumentOutOfRangeException>(
            () => ClienteCarteraAlcance.ParaBusquedaOperativa(1, 0, true, "X", true));
    }
}
