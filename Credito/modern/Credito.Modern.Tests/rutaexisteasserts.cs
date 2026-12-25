using System.Net;

namespace Credito.Modern.Tests;

internal static class RutaExisteAsserts
{
    /// <summary>
    /// La ruta existe y el token fue aceptado. Un 404 de dominio («no existe la caja») llega como
    /// problem+json; un 404 de enrutamiento no trae cuerpo JSON. Así la prueba no depende de que
    /// exista una caja con id 1 en la base local.
    /// </summary>
    internal static void RutaExiste(HttpResponseMessage res)
    {
        Assert.NotEqual(HttpStatusCode.Unauthorized, res.StatusCode);
        if (res.StatusCode == HttpStatusCode.NotFound)
        {
            var tipo = res.Content.Headers.ContentType?.MediaType ?? string.Empty;
            Assert.Contains("json", tipo, StringComparison.OrdinalIgnoreCase);
        }
    }
}
