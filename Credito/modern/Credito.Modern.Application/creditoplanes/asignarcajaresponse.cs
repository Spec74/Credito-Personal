namespace Credito.Modern.Application.CreditoPlanes;

/// <summary>
/// Resultado de asignar caja.
/// <c>CajaDiarioId</c> solo para caja diario (no chica).
/// <c>CajaId</c> permite encadenar dotaciones digitales con <c>transferir-boveda-caja</c>.
/// </summary>
public sealed record AsignarCajaResponse(int? CajaDiarioId, bool EsCajaChica, int CajaId);
