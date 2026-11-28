namespace Credito.Modern.Application.Ventas;

/// <summary>
/// Normaliza payloads de etiqueta QR / tipado para lookup de venta rápida.
/// Paridad con <c>productScanCode.ts</c> (CREDIX1|cod · CREDIX1|S|serie).
/// </summary>
public static class ProductScanCodeNormalizer
{
    public const string Prefix = "CREDIX1|";

    /// <summary>
    /// Devuelve el código a buscar (CodArticulo, ArticuloId o NumeroSerie) o null si vacío.
    /// </summary>
    public static string? Normalize(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw))
        {
            return null;
        }

        var codigo = raw.Trim();
        if (codigo.StartsWith(Prefix, StringComparison.OrdinalIgnoreCase))
        {
            var rest = codigo[Prefix.Length..];
            if (rest.StartsWith("S|", StringComparison.OrdinalIgnoreCase))
            {
                var serie = rest[2..].Trim();
                return string.IsNullOrEmpty(serie) ? null : serie;
            }

            var articulo = rest.Trim();
            return string.IsNullOrEmpty(articulo) ? null : articulo;
        }

        return codigo;
    }
}
