namespace Credito.Modern.Application.Dashboard;

public sealed record DashboardMapaClientesDto(
    bool AlcanceRed,
    int? OficinaId,
    string AlcanceEtiqueta,
    /// <summary>Fecha de corte de mora/cartera (<c>dbo.ufnFecha()</c>), misma del tablero.</summary>
    DateOnly FechaCorte,
    DashboardMapaResumenDto Resumen,
    IReadOnlyList<DashboardMapaDistritoDto> Distritos,
    IReadOnlyList<DashboardMapaPuntoDto> Puntos);

public sealed record DashboardMapaResumenDto(
    /// <summary>Personas distintas con crédito DES (no suma de filas distrito×sede).</summary>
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
    /// <summary>Puntos GPS totales (personas con coordenadas).</summary>
    int PuntosGpsTotal,
    /// <summary>Puntos incluidos en la capa (tope 500, prioriza mora/saldo).</summary>
    int PuntosGpsMostrados,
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
    /// <summary>% sobre el total de filas distrito×sede (suma 100%).</summary>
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
