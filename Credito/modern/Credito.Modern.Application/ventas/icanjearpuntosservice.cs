namespace Credito.Modern.Application.Ventas;

public interface ICanjearPuntosService
{
    Task<TarjetaPuntoDto?> ObtenerTarjetaAsync(
        int personaId,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<ArticuloCanjeListItemDto>> ListarArticulosCanjeablesAsync(
        int personaId,
        CancellationToken cancellationToken = default);

    /// <param name="oficinaId">Oficina JWT: la serie debe estar en un almacén de esa sede.</param>
    Task<string> CanjearAsync(
        int personaId,
        string numeroSerie,
        int oficinaId,
        CancellationToken cancellationToken = default);
}
