using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;

namespace Credito.Modern.Tests;

/// <summary>Contrato 403 por políticas de rol en escrituras de ciclo/gestión (Fase 4).</summary>
public class CreditoRolAuthorizationEndpointTests : IClassFixture<CreditoModernWebApplicationFactory>
{
    private readonly HttpClient _client;

    public CreditoRolAuthorizationEndpointTests(CreditoModernWebApplicationFactory factory)
    {
        _client = factory.CreateClient();
    }

    [Fact]
    public async Task Reprogramar_credito_solo_lectura_devuelve_403()
    {
        if (string.Equals(Environment.GetEnvironmentVariable("CI"), "true", StringComparison.OrdinalIgnoreCase))
        {
            return;
        }

        var token = await DevTokenAsync(["LECTURA"]);
        using var req = new HttpRequestMessage(
            HttpMethod.Post,
            "/api/v1/credito/reprogramar-credito")
        {
            Content = JsonContent.Create(new { oficinaId = 1, creditoId = 1 }),
        };
        req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        var res = await _client.SendAsync(req);
        Assert.Equal(HttpStatusCode.Forbidden, res.StatusCode);
    }

    [Fact]
    public async Task Reprogramar_credito_sin_admin_devuelve_403()
    {
        if (string.Equals(Environment.GetEnvironmentVariable("CI"), "true", StringComparison.OrdinalIgnoreCase))
        {
            return;
        }

        var token = await DevTokenAsync(["GESTOR"]);
        using var req = new HttpRequestMessage(
            HttpMethod.Post,
            "/api/v1/credito/reprogramar-credito")
        {
            Content = JsonContent.Create(new { oficinaId = 1, creditoId = 1 }),
        };
        req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        var res = await _client.SendAsync(req);
        Assert.Equal(HttpStatusCode.Forbidden, res.StatusCode);
    }

    [Fact]
    public async Task Condonar_credito_admin_no_devuelve_403_por_rol()
    {
        if (string.Equals(Environment.GetEnvironmentVariable("CI"), "true", StringComparison.OrdinalIgnoreCase))
        {
            return;
        }

        var token = await DevTokenAsync(["ADMINISTRADOR"]);
        using var req = new HttpRequestMessage(
            HttpMethod.Post,
            "/api/v1/credito/condonar-credito")
        {
            Content = JsonContent.Create(new
            {
                oficinaId = 1,
                creditoId = 1,
                montoCxc = 0m,
                montoCondonar = 0m,
                observacion = "TEST",
            }),
        };
        req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        var res = await _client.SendAsync(req);
        Assert.NotEqual(HttpStatusCode.Forbidden, res.StatusCode);
    }

    [Fact]
    public async Task Aprobar_credito_aprobador1_no_devuelve_403_por_rol()
    {
        if (string.Equals(Environment.GetEnvironmentVariable("CI"), "true", StringComparison.OrdinalIgnoreCase))
        {
            return;
        }

        var token = await DevTokenAsync(["APROBADOR 1"]);
        using var req = new HttpRequestMessage(
            HttpMethod.Post,
            "/api/v1/credito/aprobar-credito")
        {
            Content = JsonContent.Create(new { oficinaId = 1, creditoId = 1, opcion = 0 }),
        };
        req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        var res = await _client.SendAsync(req);
        Assert.NotEqual(HttpStatusCode.Forbidden, res.StatusCode);
    }

    [Fact]
    public async Task Aprobar_credito_apro1_alias_no_devuelve_403_por_rol()
    {
        if (string.Equals(Environment.GetEnvironmentVariable("CI"), "true", StringComparison.OrdinalIgnoreCase))
        {
            return;
        }

        var token = await DevTokenAsync(["APRO1"]);
        using var req = new HttpRequestMessage(
            HttpMethod.Post,
            "/api/v1/credito/aprobar-credito")
        {
            Content = JsonContent.Create(new { oficinaId = 1, creditoId = 1, opcion = 0 }),
        };
        req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        var res = await _client.SendAsync(req);
        Assert.NotEqual(HttpStatusCode.Forbidden, res.StatusCode);
    }

    [Fact]
    public async Task Aprobar_credito_encargado_sede_no_devuelve_403_por_rol()
    {
        if (string.Equals(Environment.GetEnvironmentVariable("CI"), "true", StringComparison.OrdinalIgnoreCase))
        {
            return;
        }

        var token = await DevTokenAsync(["ENCARGADO"]);
        using var req = new HttpRequestMessage(
            HttpMethod.Post,
            "/api/v1/credito/aprobar-credito")
        {
            Content = JsonContent.Create(new { oficinaId = 1, creditoId = 1, opcion = 0 }),
        };
        req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        var res = await _client.SendAsync(req);
        Assert.NotEqual(HttpStatusCode.Forbidden, res.StatusCode);
    }

    [Fact]
    public async Task Crear_solicitud_reporteparcial_devuelve_403()
    {
        if (string.Equals(Environment.GetEnvironmentVariable("CI"), "true", StringComparison.OrdinalIgnoreCase))
        {
            return;
        }

        var token = await DevTokenAsync(["REPORTEPARCIAL"]);
        using var req = new HttpRequestMessage(
            HttpMethod.Post,
            "/api/v1/credito/crear-solicitud-credito")
        {
            Content = JsonContent.Create(new { oficinaId = 1, personaId = 1 }),
        };
        req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        var res = await _client.SendAsync(req);
        Assert.Equal(HttpStatusCode.Forbidden, res.StatusCode);
    }

    [Fact]
    public async Task Crear_solicitud_analista_con_aprobadores_no_devuelve_403_por_rol()
    {
        if (string.Equals(Environment.GetEnvironmentVariable("CI"), "true", StringComparison.OrdinalIgnoreCase))
        {
            return;
        }

        var token = await DevTokenAsync(["ANALISTA", "APROBADOR 1", "APROBADOR 2"]);
        using var req = new HttpRequestMessage(
            HttpMethod.Post,
            "/api/v1/credito/crear-solicitud-credito")
        {
            Content = JsonContent.Create(new { oficinaId = 1, personaId = 1 }),
        };
        req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        var res = await _client.SendAsync(req);
        Assert.NotEqual(HttpStatusCode.Forbidden, res.StatusCode);
    }

    [Fact]
    public async Task Pagar_cuotas_reporteparcial_devuelve_403()
    {
        if (string.Equals(Environment.GetEnvironmentVariable("CI"), "true", StringComparison.OrdinalIgnoreCase))
        {
            return;
        }

        var token = await DevTokenAsync(["REPORTEPARCIAL"]);
        using var req = new HttpRequestMessage(
            HttpMethod.Post,
            "/api/v1/credito/pagar-cuotas")
        {
            Content = JsonContent.Create(new
            {
                oficinaId = 1,
                cajaDiarioId = 1,
                creditoId = 1,
                listaPlanPagoId = "1",
                importeRecibido = 10m,
                tipoPagoId = 1,
            }),
        };
        req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        var res = await _client.SendAsync(req);
        Assert.Equal(HttpStatusCode.Forbidden, res.StatusCode);
    }

    [Fact]
    public async Task Pagar_cuotas_analista_no_devuelve_403_por_rol()
    {
        if (string.Equals(Environment.GetEnvironmentVariable("CI"), "true", StringComparison.OrdinalIgnoreCase))
        {
            return;
        }

        var token = await DevTokenAsync(["ANALISTA"]);
        using var req = new HttpRequestMessage(
            HttpMethod.Post,
            "/api/v1/credito/pagar-cuotas")
        {
            Content = JsonContent.Create(new
            {
                oficinaId = 1,
                cajaDiarioId = 1,
                creditoId = 1,
                listaPlanPagoId = "1",
                importeRecibido = 10m,
                tipoPagoId = 1,
            }),
        };
        req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        var res = await _client.SendAsync(req);
        Assert.NotEqual(HttpStatusCode.Forbidden, res.StatusCode);
    }

    [Fact]
    public async Task Guardar_marca_analista_no_devuelve_403_por_rol()
    {
        var token = await DevTokenAsync(["ANALISTA"]);
        using var req = new HttpRequestMessage(HttpMethod.Post, "/api/v1/marcas/guardar")
        {
            Content = JsonContent.Create(new
            {
                marcaId = 0,
                denominacion = "MARCA TEST",
                estado = true,
            }),
        };
        req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);

        var res = await _client.SendAsync(req);

        Assert.NotEqual(HttpStatusCode.Forbidden, res.StatusCode);
    }

    [Fact]
    public async Task Guardar_articulo_analista_no_devuelve_403_por_rol()
    {
        var token = await DevTokenAsync(["ANALISTA"]);
        using var req = new HttpRequestMessage(HttpMethod.Post, "/api/v1/articulos/guardar")
        {
            Content = JsonContent.Create(new
            {
                articuloId = 0,
                modeloId = 1,
                tipoArticuloId = 1,
                codArticulo = "TEST",
                denominacion = "ARTICULO TEST",
                descripcion = "TEST",
                precio = 1m,
                descuento = 0m,
                indPerecible = false,
                indImportado = false,
                indCanjeable = false,
                estado = true,
            }),
        };
        req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);

        var res = await _client.SendAsync(req);

        Assert.NotEqual(HttpStatusCode.Forbidden, res.StatusCode);
    }

    [Fact]
    public async Task Modificar_tramite_adm_analista_devuelve_403()
    {
        var token = await DevTokenAsync(["ANALISTA"]);
        using var req = new HttpRequestMessage(HttpMethod.Post, "/api/v1/credito/modificar-tramite-adm-credito")
        {
            Content = JsonContent.Create(new { oficinaId = 1, creditoId = 1, montoGastosAdm = 10m }),
        };
        req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);

        var res = await _client.SendAsync(req);

        Assert.Equal(HttpStatusCode.Forbidden, res.StatusCode);
    }

    [Fact]
    public async Task Actualizar_descuento_plan_pago_aprobador_devuelve_403()
    {
        var token = await DevTokenAsync(["APROBADOR 1"]);
        using var req = new HttpRequestMessage(HttpMethod.Post, "/api/v1/credito/actualizar-descuento-plan-pago")
        {
            Content = JsonContent.Create(new
            {
                oficinaId = 1,
                creditoId = 1,
                planPagoId = 1,
                descuento = 1m,
            }),
        };
        req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);

        var res = await _client.SendAsync(req);

        Assert.Equal(HttpStatusCode.Forbidden, res.StatusCode);
    }

    [Fact]
    public async Task Verificar_pago_transferencia_analista_devuelve_403()
    {
        var token = await DevTokenAsync(["ANALISTA"]);
        using var req = new HttpRequestMessage(HttpMethod.Post, "/api/v1/credito/verificar-pago-transferencia")
        {
            Content = JsonContent.Create(new { oficinaId = 1, movimientoCajaId = 1 }),
        };
        req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);

        var res = await _client.SendAsync(req);

        Assert.Equal(HttpStatusCode.Forbidden, res.StatusCode);
    }

    [Fact]
    public async Task Recalcular_caja_diario_analista_devuelve_403()
    {
        var token = await DevTokenAsync(["ANALISTA"]);
        using var req = new HttpRequestMessage(HttpMethod.Post, "/api/v1/credito/recalcular-caja-diario")
        {
            Content = JsonContent.Create(new { oficinaId = 1, cajaDiarioId = 1 }),
        };
        req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);

        var res = await _client.SendAsync(req);

        Assert.Equal(HttpStatusCode.Forbidden, res.StatusCode);
    }

    [Fact]
    public async Task Canjear_puntos_reporteparcial_devuelve_403()
    {
        var token = await DevTokenAsync(["REPORTEPARCIAL"]);
        using var req = new HttpRequestMessage(HttpMethod.Post, "/api/v1/ventas/canjear-puntos")
        {
            Content = JsonContent.Create(new { personaId = 1, numeroSerie = "TEST" }),
        };
        req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);

        var res = await _client.SendAsync(req);

        Assert.Equal(HttpStatusCode.Forbidden, res.StatusCode);
    }

    private async Task<string> DevTokenAsync(string[] roles)
    {
        var tokenRes = await _client.PostAsJsonAsync(
            "/api/v1/dev/token",
            new { usuarioId = 1, oficinaId = 1, roles });
        tokenRes.EnsureSuccessStatusCode();
        using var doc = await JsonDocument.ParseAsync(await tokenRes.Content.ReadAsStreamAsync());
        return doc.RootElement.GetProperty("accessToken").GetString()
            ?? throw new InvalidOperationException("accessToken vacío");
    }
}
