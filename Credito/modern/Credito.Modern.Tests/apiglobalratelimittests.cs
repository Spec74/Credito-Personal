using System.Net;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Configuration;

namespace Credito.Modern.Tests;

public sealed class ApiGlobalRateLimitTests : IClassFixture<CreditoModernWebApplicationFactory>
{
    private readonly CreditoModernWebApplicationFactory _factory;

    public ApiGlobalRateLimitTests(CreditoModernWebApplicationFactory factory) => _factory = factory;

    private HttpClient ClienteConTope(int permisosPorMinuto) =>
        _factory.WithWebHostBuilder(b => b.ConfigureAppConfiguration((_, cfg) =>
            cfg.AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["RateLimiting:Disabled"] = "false",
                ["RateLimiting:ApiPermitLimitPerMinute"] = permisosPorMinuto.ToString(),
            }))).CreateClient();

    [Fact]
    public async Task Supera_el_tope_global_devuelve_429_pero_health_nunca_se_limita()
    {
        var client = ClienteConTope(3);

        var codigos = new List<HttpStatusCode>();
        for (var i = 0; i < 6; i++)
        {
            codigos.Add((await client.GetAsync("/api/v1/tipos-documento")).StatusCode);
        }

        Assert.All(codigos.Take(3), c => Assert.NotEqual(HttpStatusCode.TooManyRequests, c));
        Assert.All(codigos.Skip(3), c => Assert.Equal(HttpStatusCode.TooManyRequests, c));

        for (var i = 0; i < 10; i++)
        {
            Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/health")).StatusCode);
        }
    }

    [Fact]
    public async Task Tope_cero_desactiva_el_limite_global()
    {
        var client = ClienteConTope(0);
        for (var i = 0; i < 8; i++)
        {
            Assert.NotEqual(HttpStatusCode.TooManyRequests, (await client.GetAsync("/api/v1/tipos-documento")).StatusCode);
        }
    }
}
