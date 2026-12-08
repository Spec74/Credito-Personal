namespace Credito.Modern.Application.Dashboard;

public sealed record DashboardMapaClientesDto(
    bool AlcanceRed,
    int? OficinaId,
    string AlcanceEtiqueta,
    DashboardMapaResumenDto Resumen,
    IReadOnlyList<DashboardMapaDistritoDto> Distritos,
    IReadOnlyList<DashboardMapaPuntoDto> Puntos);

public sealed record DashboardMapaResumenDto(
    int TotalClientes,
    int ConGps,
    int SinGps,
    int ClientesMora,
    decimal SaldoCartera,
    decimal SaldoMora,
    decimal PctMora,
    decimal PctCoberturaGps,
    string? DistritoTop,
    decimal PctConcentracionTop,
    string Insight);

public sealed record DashboardMapaDistritoDto(
    int? DistritoId,
    string Distrito,
    string? Provincia,
    int OficinaId,
    string Oficina,
    int Clientes,
    int ConGps,
    int ClientesMora,
    decimal SaldoCartera,
    decimal SaldoMora,
    decimal PctMora,
    decimal PctShare,
    string NivelRiesgo,
    double? Lat,
    double? Lng);

public sealed record DashboardMapaPuntoDto(
    int PersonaId,
    string Nombre,
    string? Distrito,
    int OficinaId,
    string Oficina,
    bool EnMora,
    decimal Saldo,
    double Lat,
    double Lng);
