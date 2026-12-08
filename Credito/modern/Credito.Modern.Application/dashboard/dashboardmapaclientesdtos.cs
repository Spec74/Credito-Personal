namespace Credito.Modern.Application.Dashboard;

public sealed record DashboardMapaClientesDto(
    bool AlcanceRed,
    int? OficinaId,
    string AlcanceEtiqueta,
    IReadOnlyList<DashboardMapaDistritoDto> Distritos,
    IReadOnlyList<DashboardMapaPuntoDto> Puntos);

public sealed record DashboardMapaDistritoDto(
    int? DistritoId,
    string Distrito,
    string? Provincia,
    int OficinaId,
    string Oficina,
    int Clientes,
    int ConGps,
    double? Lat,
    double? Lng);

public sealed record DashboardMapaPuntoDto(
    int PersonaId,
    string Nombre,
    string? Distrito,
    int OficinaId,
    string Oficina,
    double Lat,
    double Lng);
