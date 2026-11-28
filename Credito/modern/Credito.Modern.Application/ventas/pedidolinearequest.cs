namespace Credito.Modern.Application.Ventas;

/// <param name="SerieArticuloId">
/// Si viene, se vende esa serie concreta (escaneo QR); exige cantidad 1.
/// </param>
public sealed record PedidoLineaRequest(
    int ArticuloId,
    int Cantidad,
    decimal Descuento,
    int? SerieArticuloId = null);
