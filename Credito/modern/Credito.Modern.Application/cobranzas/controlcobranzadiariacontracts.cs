namespace Credito.Modern.Application.Cobranzas;

public sealed record ControlCobranzaPermisosResponse(
    bool PuedeConsultar,
    bool AlcanceRed,
    int OficinaId,
    string? Oficina);

public sealed record ControlCobranzaColumnaDto(
    string Fecha,
    string DiaSemana,
    bool Programable);

public sealed record ControlCobranzaCeldaDto(
    string Fecha,
    string Estado,
    int? PlanPagoId,
    int? Numero,
    decimal? Cuota,
    decimal? Aplicado,
    decimal? Pendiente,
    string? FechaPago,
    string? HoraPago);

public sealed record ControlCobranzaFilaDto(
    int CreditoId,
    int PersonaId,
    string Cliente,
    string? Documento,
    int OficinaId,
    string? Oficina,
    int GestorId,
    string? Gestor,
    decimal CuotaReferencia,
    decimal AtrasoAcumulado,
    int RachaSinPago,
    int RachaIncumplimiento,
    IReadOnlyList<ControlCobranzaCeldaDto> Celdas);

public sealed record ControlCobranzaAnalistaDto(
    int GestorId,
    string? Gestor,
    int Programados,
    int Cubiertos,
    int Parciales,
    int SinPago,
    decimal ProgramadoMonto,
    decimal CubiertoMonto,
    decimal PendienteMonto,
    decimal? EfectividadPct);

public sealed record ControlCobranzaKpisDto(
    int Programados,
    int Cubiertos,
    int Parciales,
    int SinPago,
    decimal ProgramadoMonto,
    decimal CubiertoMonto,
    decimal PendienteMonto,
    decimal? EfectividadPct,
    int Creditos,
    int ClientesUnicos);

public sealed record ControlCobranzaDiariaResponse(
    bool Ok,
    string FechaCorte,
    string FechaIni,
    string FechaFin,
    string GeneradoEn,
    bool EsCentral,
    int OficinaSesionId,
    int? OficinaFiltro,
    int? GestorFiltro,
    ControlCobranzaKpisDto Kpis,
    IReadOnlyList<ControlCobranzaAnalistaDto> PorAnalista,
    IReadOnlyList<ControlCobranzaColumnaDto> Columnas,
    IReadOnlyList<ControlCobranzaFilaDto> Filas,
    string? Mensaje);

/// <summary>Fila cruda desde SQL antes de armar la matriz.</summary>
public sealed class ControlCobranzaPlanPagoRow
{
    public int CreditoId { get; init; }
    public int PersonaId { get; init; }
    public string Cliente { get; init; } = string.Empty;
    public string? Documento { get; init; }
    public int OficinaId { get; init; }
    public string? Oficina { get; init; }
    public int GestorId { get; init; }
    public string? Gestor { get; init; }
    public int PlanPagoId { get; init; }
    public int Numero { get; init; }
    public DateTime FechaVencimiento { get; init; }
    public decimal Cuota { get; init; }
    public string Estado { get; init; } = string.Empty;
    public decimal? PagoCuota { get; init; }
    public DateTime? FechaPagoCuota { get; init; }
}

public interface IControlCobranzaDiariaReadService
{
    Task<IReadOnlyList<ControlCobranzaPlanPagoRow>> ObtenerPlanPagoRangoAsync(
        DateOnly fechaIni,
        DateOnly fechaFin,
        int? oficinaId,
        int? gestorId,
        CancellationToken cancellationToken = default);
}
