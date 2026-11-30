namespace Credito.Modern.Application.CreditoPlanes;

/// <summary>Saldo de un medio en la bóveda fuente de asignar/fondear cajas.</summary>
public sealed record BovedaMedioDisponibleItemDto(short TipoPagoId, string Nombre, decimal Monto);
