namespace Credito.Modern.Application.CreditoPlanes;

/// <summary>Respuesta de <c>GET /api/v1/credito/monto-boveda-asignacion</c>.</summary>
/// <param name="Monto">Efectivo disponible (TipoPagoId=1) para el saldo inicial de apertura.</param>
/// <param name="EsBovedaTemporal">
/// True si hay bóveda temporal abierta en la oficina (débito de temporal);
/// false = bóveda principal. Independiente del rol ENCARGADO (gerente de sede).
/// </param>
/// <param name="Medios">
/// Desglose por medio (efectivo + digitales/bancos) de la misma fuente.
/// El SI de caja solo debita efectivo; digitales se dotan luego con
/// <c>transferir-boveda-caja</c> (mismo medio).
/// </param>
public sealed record MontoBovedaAsignacionResponse(
    decimal Monto,
    bool EsBovedaTemporal,
    IReadOnlyList<BovedaMedioDisponibleItemDto> Medios);
