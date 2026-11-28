namespace Credito.Modern.Application.Ventas;

/// <summary>
/// Paridad JSON de <c>VentaRapidaController.ObtenerArticulo</c>.
/// <paramref name="SerieArticuloId"/> / <paramref name="NumeroSerie"/> se llenan
/// cuando el código resuelve una serie EN_ALMACEN (escaneo de etiqueta).
/// </summary>
public sealed record ArticuloVentaRapidaDto(
    int ArticuloId,
    string CodArticulo,
    string Denominacion,
    decimal? PrecioVenta,
    int Stock,
    int? SerieArticuloId = null,
    string? NumeroSerie = null);
