using System.Data;
using Credito.Modern.Application.Prendario;
using Credito.Modern.Infrastructure.Prendario;

namespace Credito.Modern.Tests;

/// <summary>
/// usp_PrendarioLiberar invoca usp_PagarCuotas, que emite un resultado de una columna antes del SELECT final.
/// La respuesta del endpoint debe ser el ULTIMO resultado con filas (antes fallaba con 503 al materializar).
/// </summary>
public class PrendarioUltimoResultadoTests
{
    private static DataTable Tabla(string nombre, params (string Col, Type Tipo)[] columnas)
    {
        var t = new DataTable(nombre);
        foreach (var (col, tipo) in columnas) t.Columns.Add(col, tipo);
        return t;
    }

    [Fact]
    public void Toma_el_ultimo_resultado_cuando_un_SP_anidado_emite_uno_previo()
    {
        var pago = Tabla("pago", ("ResultId", typeof(int)));
        pago.Rows.Add(2358362);
        var final = Tabla("final", ("CreditoId", typeof(int)), ("Estado", typeof(string)), ("BienesDevueltos", typeof(int)));
        final.Rows.Add(91799, "PAG", 1);
        var ds = new DataSet();
        ds.Tables.Add(pago);
        ds.Tables.Add(final);

        using var reader = ds.CreateDataReader();
        var resp = PrendarioWriteService.LeerUltimoResultado<PrendarioLiberarResponse>(reader, "CREDITO.usp_PrendarioLiberar");

        Assert.Equal(new PrendarioLiberarResponse(91799, "PAG", 1), resp);
    }

    [Fact]
    public void Con_un_solo_resultado_devuelve_su_primera_fila()
    {
        var final = Tabla("final", ("CreditoId", typeof(int)), ("Estado", typeof(string)), ("BienesDevueltos", typeof(int)));
        final.Rows.Add(7, "DES", 0);
        var ds = new DataSet();
        ds.Tables.Add(final);

        using var reader = ds.CreateDataReader();
        var resp = PrendarioWriteService.LeerUltimoResultado<PrendarioLiberarResponse>(reader, "x");

        Assert.Equal(7, resp.CreditoId);
    }

    [Fact]
    public void Sin_filas_en_ningun_resultado_lanza_error_explicito()
    {
        var vacio = Tabla("vacio", ("CreditoId", typeof(int)), ("Estado", typeof(string)), ("BienesDevueltos", typeof(int)));
        var ds = new DataSet();
        ds.Tables.Add(vacio);

        using var reader = ds.CreateDataReader();
        var ex = Assert.Throws<InvalidOperationException>(
            () => PrendarioWriteService.LeerUltimoResultado<PrendarioLiberarResponse>(reader, "CREDITO.usp_PrendarioLiberar"));

        Assert.Contains("usp_PrendarioLiberar", ex.Message);
    }
}
