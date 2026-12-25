using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;

namespace Credito.Modern.Tests;

/// <summary>Contrato de roles para ejecutar el devengo contable: solo ADMINISTRADOR o CONTADOR (ENCARGADO solo con rol CONTADOR).</summary>
public class ContabilidadRoleAuthorizationEndpointTests : IClassFixture<CreditoModernWebApplicationFactory>
{
    private readonly HttpClient _client;

    public ContabilidadRoleAuthorizationEndpointTests(CreditoModernWebApplicationFactory factory)
    {
        _client = factory.CreateClient();
    }

    [Theory]
    [InlineData("CAJERO")]
    [InlineData("ANALISTA")]
    [InlineData("AUDITOR")]
    [InlineData("ENCARGADO")]
    public async Task Ejecutar_periodo_sin_rol_operativo_devuelve_403(string rol)
    {
        if (EsCi()) return;

        var res = await EjecutarPeriodoAsync(rol);

        Assert.Equal(HttpStatusCode.Forbidden, res.StatusCode);
    }

    [Theory]
    [InlineData("ADMINISTRADOR")]
    [InlineData("CONTADOR")]
    public async Task Ejecutar_periodo_roles_habilitados_no_devuelven_403_por_rol(string rol)
    {
        if (EsCi()) return;

        var res = await EjecutarPeriodoAsync(rol);
        var body = await res.Content.ReadAsStringAsync();

        // Sin BD puede fallar por otra causa (500/503); lo que no debe pasar es el rechazo por rol.
        Assert.False(
            res.StatusCode == HttpStatusCode.Forbidden && body.Contains("pueden ejecutar el devengo", StringComparison.OrdinalIgnoreCase),
            $"El rol {rol} fue rechazado por rol: {body}");
    }

    [Fact]
    public async Task Cerrar_periodo_encargado_devuelve_403_solo_administrador()
    {
        if (EsCi()) return;

        var token = await DevTokenAsync(["ENCARGADO"]);
        using var req = new HttpRequestMessage(HttpMethod.Post, "/api/v1/contabilidad/cierres/cerrar")
        {
            Content = JsonContent.Create(new { periodo = "202612", oficinaId = 1 }),
        };
        req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);

        var res = await _client.SendAsync(req);

        Assert.Equal(HttpStatusCode.Forbidden, res.StatusCode);
    }

    [Theory]
    [InlineData("/api/v1/contabilidad/conciliacion?periodo=2026-11&oficinaId=1")]
    [InlineData("/api/v1/contabilidad/resumen?periodo=noesperiodo")]
    public async Task Periodo_mal_formado_devuelve_400_y_no_500(string url)
    {
        if (EsCi()) return;

        var token = await DevTokenAsync(["ADMINISTRADOR"]);
        using var req = new HttpRequestMessage(HttpMethod.Get, url);
        req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);

        var res = await _client.SendAsync(req);

        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
    }

    private async Task<HttpResponseMessage> EjecutarPeriodoAsync(string rol)
    {
        var token = await DevTokenAsync([rol]);
        using var req = new HttpRequestMessage(HttpMethod.Post, "/api/v1/contabilidad/ejecutar-periodo")
        {
            Content = JsonContent.Create(new { periodo = "202612", oficinaId = 1 }),
        };
        req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return await _client.SendAsync(req);
    }

    private static bool EsCi() =>
        string.Equals(Environment.GetEnvironmentVariable("CI"), "true", StringComparison.OrdinalIgnoreCase);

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
