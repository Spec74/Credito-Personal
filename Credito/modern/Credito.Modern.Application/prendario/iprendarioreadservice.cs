namespace Credito.Modern.Application.Prendario;

public interface IPrendarioReadService
{
    /// <param name="usuarioRegId">
    /// Si tiene valor, acota a créditos del analista (<c>Credito.UsuarioRegId</c>).
    /// <c>null</c> = toda la oficina (admin / job automático).
    /// </param>
    Task<PrendarioResumenDto> ObtenerResumenAsync(
        int oficinaId,
        int? usuarioRegId = null,
        CancellationToken cancellationToken = default);

    Task<PrendarioListaPageDto> ListarAsync(
        int oficinaId,
        string? buscar,
        int page,
        int pageSize,
        PrendarioCategoria? categoria = null,
        int? usuarioRegId = null,
        CancellationToken cancellationToken = default);

    Task<PrendarioDocumentoConsulta<PrendarioContratoDto>> ObtenerContratoAsync(
        int oficinaId,
        int creditoId,
        CancellationToken cancellationToken = default);

    Task<PrendarioDocumentoConsulta<PrendarioActaDto>> ObtenerActaAsync(
        int oficinaId,
        int creditoId,
        CancellationToken cancellationToken = default);

    Task<PrendarioDocumentoConsulta<PrendarioDevolucionDto>> ObtenerDevolucionAsync(
        int oficinaId,
        long prendaId,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<PrendarioAvisoVencimientoDto>> ListarAvisosVencimientoAsync(
        int? oficinaId,
        int diasAntes,
        int? usuarioRegId = null,
        CancellationToken cancellationToken = default);

    Task<bool> MarcarNotificadoWhatsAppAsync(
        int oficinaId,
        int creditoId,
        CancellationToken cancellationToken = default);

    Task<PrendarioCobroPreviewDto?> ObtenerCobroPreviewAsync(
        int oficinaId,
        int creditoId,
        CancellationToken cancellationToken = default);

    Task<PrendarioFotoArchivoDto?> ObtenerFotoArchivoAsync(
        int oficinaId,
        long prendaId,
        CancellationToken cancellationToken = default);
}
