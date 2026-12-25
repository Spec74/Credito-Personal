using System.Net;

namespace Credito.Modern.Tests;

public sealed class ResponseCompressionEndpointTests : IClassFixture<CreditoModernWebApplicationFactory>
{
    private readonly HttpClient _client;

    public ResponseCompressionEndpointTests(CreditoModernWebApplicationFactory factory)
    {
        _client = factory.CreateClient();
    }

    [Fact]
    public async Task Health_responde_comprimido_cuando_el_cliente_lo_acepta()
    {
        using var req = new HttpRequestMessage(HttpMethod.Get, "/health");
        req.Headers.AcceptEncoding.ParseAdd("gzip");
        var response = await _client.SendAsync(req);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Contains("gzip", response.Content.Headers.ContentEncoding);
    }
}
