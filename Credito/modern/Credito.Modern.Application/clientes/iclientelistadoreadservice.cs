namespace Credito.Modern.Application.Clientes;

public interface IClienteListadoReadService
{
    /// <summary>
    /// Grilla del módulo Clientes: el <paramref name="filtro"/> recorta red, sede o cartera propia.
    /// La búsqueda (2+ caracteres) no abre el catálogo global.
    /// </summary>
    Task<ClienteListadoResultDto> ListarAsync(
        ClienteCarteraFiltro filtro,
        string? buscar,
        int page,
        int pageSize,
        string sortField,
        string sortDirection,
        CancellationToken cancellationToken = default);
}
