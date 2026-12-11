namespace Credito.Modern.Application.Contabilidad;

public interface IContabilidadService
{
    Task<ContabilidadResumenMensualDto> ObtenerResumenMensualAsync(
        string periodo,
        int? oficinaId,
        int? productoId,
        CancellationToken ct = default);

    Task<ContabilidadCreditoDetallePageDto> ListarDetalleCreditosAsync(
        string periodo,
        int? oficinaId,
        int? productoId,
        int? analistaId,
        string? estado,
        string? buscar,
        int page,
        int pageSize,
        CancellationToken ct = default);

    Task<ContabilidadPagoDesglosePageDto> ListarCobradosAsync(
        string periodo,
        int? oficinaId,
        int page,
        int pageSize,
        CancellationToken ct = default);

    Task<ContabilidadEjecutarProcesoResultDto> EjecutarProcesoPeriodoAsync(
        string periodo,
        int? oficinaId,
        int usuarioId,
        CancellationToken ct = default);

    Task<IReadOnlyList<ContabilidadCierreMensualDto>> ListarCierresAsync(
        int? oficinaId,
        CancellationToken ct = default);

    Task<ContabilidadCierreMensualDto> CerrarPeriodoAsync(
        string periodo,
        int? oficinaId,
        int usuarioId,
        CancellationToken ct = default);

    Task<ContabilidadCierreMensualDto> ReabrirPeriodoAsync(
        string periodo,
        int? oficinaId,
        string motivo,
        int usuarioId,
        CancellationToken ct = default);

    Task<IReadOnlyList<ContabilidadBitacoraRowDto>> ListarBitacoraAsync(
        int top,
        CancellationToken ct = default);
}
