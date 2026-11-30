namespace Credito.Modern.Application.CreditoPlanes;

public interface ICajaAsignacionReadService
{
    Task<List<CajaParaAsignarRowDto>> ListarCajasParaAsignarAsync(
        int oficinaId,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Saldo de la bóveda fuente para <c>asignar-caja</c>: temporal si está abierta;
    /// si no, principal. <c>Monto</c> = efectivo; <c>Medios</c> = desglose completo.
    /// </summary>
    Task<MontoBovedaAsignacionResponse> ObtenerMontoBovedaAsignacionAsync(
        int oficinaId,
        int usuarioId,
        CancellationToken cancellationToken = default);
}
