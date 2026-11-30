namespace Credito.Modern.Application.CreditoPlanes;

/// <summary>
/// Cuerpo de <c>POST /api/v1/credito/transferir-boveda</c> (paridad <c>usp_TransferirBoveda</c> /
/// <c>BovedaMovBL.TransferiraOficina</c> / aceptación temporal).
/// <para>
/// Preferir <see cref="TipoPagoOrigenId"/> + <see cref="TipoPagoDestinoId"/> (catálogo de cada sede).
/// <see cref="TipoPagoId"/> queda como legado: un solo id con mapeo familia automático.
/// </para>
/// </summary>
public sealed record TransferirBovedaRequest(
    int OficinaId,
    int BovedaInicioId = 0,
    int BovedaDestinoId = 0,
    string Glosa = "",
    decimal Monto = 0m,
    int FlagAceptar = 0,
    int BovedaMovTempId = 0,
    short TipoPagoId = 1,
    short TipoPagoOrigenId = 0,
    short TipoPagoDestinoId = 0);
