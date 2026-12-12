namespace Credito.Modern.Application.Clientes;

public interface IClienteBuscarReadService
{
    Task<IReadOnlyList<ClienteBuscarItemDto>> BuscarAsync(
        string term,
        ClienteCarteraFiltro filtro,
        CancellationToken cancellationToken = default);
}
