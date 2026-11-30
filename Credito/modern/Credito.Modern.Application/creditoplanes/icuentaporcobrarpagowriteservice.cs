namespace Credito.Modern.Application.CreditoPlanes;

public interface ICuentaPorCobrarPagoWriteService
{
    Task<PagoCajaResultResponse> PagarAsync(
        int ordenVentaId,
        int cuentaxCobrarId,
        int cajaDiarioId,
        int usuarioId,
        int tipoPagoId = 1,
        string? fechaPagoTransferencia = null,
        CancellationToken cancellationToken = default);
}
