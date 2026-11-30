namespace Credito.Modern.Application.CreditoPlanes;

/// <summary>Cuerpo de <c>POST /api/v1/credito/entrada-salida-caja-diario</c>.</summary>
/// <param name="FechaPagoTransferencia">Obligatoria si el medio es digital (paridad cobros / verificar pagos).</param>
public sealed record EntradaSalidaCajaDiarioRequest(
    int OficinaId,
    int CajaDiarioId,
    int PersonaId,
    int TipoOperacionId,
    decimal Importe,
    string? Descripcion,
    int TipoPagoId,
    string? FechaPagoTransferencia = null);
