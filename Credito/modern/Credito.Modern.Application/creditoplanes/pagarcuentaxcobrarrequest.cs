namespace Credito.Modern.Application.CreditoPlanes;

/// <summary>Cuerpo de <c>POST /api/v1/credito/pagar-cuenta-por-cobrar</c> (GAD / CxC).</summary>
/// <param name="TipoPagoId">Medio de la oficina (default 1 = efectivo). Paridad cobro de cuotas.</param>
/// <param name="FechaPagoTransferencia">Obligatoria si el medio es digital (Yape/Plin/banco).</param>
public sealed record PagarCuentaxCobrarRequest(
    int OficinaId,
    int CajaDiarioId,
    int OrdenVentaId,
    int CuentaxCobrarId,
    int TipoPagoId = 1,
    string? FechaPagoTransferencia = null);
