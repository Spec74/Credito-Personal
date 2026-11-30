namespace Credito.Modern.Application.CreditoPlanes;

/// <summary>
/// Cuerpo de <c>POST /api/v1/credito/aprobar-credito</c>.
/// Aprobación única PEN/AP1→APR. <c>Opcion</c> se acepta por compat (0|1) e se ignora.
/// </summary>
public sealed record AprobarCreditoRequest(int OficinaId, int CreditoId, int Opcion = 1);
