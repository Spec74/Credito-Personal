namespace Credito.Modern.Application.Cobranzas;

/// <summary>
/// Reglas de alerta del Control de Cobranza Diaria (req. Gerencia §04).
/// Umbrales configurables en código; una alerta activa por (crédito, tipo).
/// </summary>
public static class CobranzaAlertaRules
{
    public const string TipoIncumplimiento = "INCUMPLIMIENTO";
    public const string TipoSinPago3 = "SIN_PAGO_3";

    public const string PrioridadPreventivo = "PREVENTIVO";
    public const string PrioridadModerado = "MODERADO";
    public const string PrioridadAlto = "ALTO";
    public const string PrioridadCritico = "CRITICO";

    public const string EstadoAbierta = "ABIERTA";
    public const string EstadoEnGestion = "EN_GESTION";
    public const string EstadoResuelta = "RESUELTA";

    public const string MotivoAutoCondicion = "AUTO_CONDICION";
    public const string MotivoManual = "MANUAL";

    public static readonly HashSet<string> EstadosActivos = new(StringComparer.OrdinalIgnoreCase)
    {
        EstadoAbierta,
        EstadoEnGestion,
    };

    public static readonly HashSet<string> EstadosGestionables = new(StringComparer.OrdinalIgnoreCase)
    {
        EstadoAbierta,
        EstadoEnGestion,
        EstadoResuelta,
    };

    /// <summary>Prioridad por racha de incumplimiento (días programados consecutivos).</summary>
    public static string? PrioridadPorRachaIncumplimiento(int rachaIncumplimiento) =>
        rachaIncumplimiento switch
        {
            >= 5 => PrioridadCritico,
            >= 3 => PrioridadAlto,
            >= 2 => PrioridadModerado,
            >= 1 => PrioridadPreventivo,
            _ => null,
        };

    public static bool RequiereAlertaSinPago3(int rachaSinPago) => rachaSinPago >= 3;

    public static int OrdenPrioridad(string? prioridad) =>
        (prioridad ?? string.Empty).Trim().ToUpperInvariant() switch
        {
            PrioridadCritico => 4,
            PrioridadAlto => 3,
            PrioridadModerado => 2,
            PrioridadPreventivo => 1,
            _ => 0,
        };

    public static bool DebeEscalarPrioridad(string prioridadActual, string prioridadNueva) =>
        OrdenPrioridad(prioridadNueva) > OrdenPrioridad(prioridadActual);

    public static bool EsEstadoActivo(string? estado) =>
        EstadosActivos.Contains((estado ?? string.Empty).Trim());

    public static bool PuedeTransicionar(string estadoActual, string estadoNuevo)
    {
        var a = (estadoActual ?? string.Empty).Trim().ToUpperInvariant();
        var n = (estadoNuevo ?? string.Empty).Trim().ToUpperInvariant();
        if (a == n) return true;
        return (a, n) switch
        {
            (EstadoAbierta, EstadoEnGestion) => true,
            (EstadoAbierta, EstadoResuelta) => true,
            (EstadoEnGestion, EstadoResuelta) => true,
            (EstadoEnGestion, EstadoAbierta) => true,
            // Reabrir solo con nueva condición financiera (sync), no desde UI libre.
            _ => false,
        };
    }

    /// <summary>
    /// Auto-resolución solo en sync operativo del corte de hoy (evita cerrar alertas al explorar histórico).
    /// </summary>
    public static bool PermiteAutoResolver(DateOnly fechaCorte, DateOnly hoy) =>
        fechaCorte == hoy;

    /// <summary>
    /// Solo auto-resuelve créditos evaluados en este sync y que ya no son candidatas.
    /// </summary>
    public static bool DebeAutoResolver(
        int creditoId,
        string tipo,
        IReadOnlySet<int> creditosEvaluados,
        IReadOnlySet<string> clavesCandidatas)
    {
        if (!creditosEvaluados.Contains(creditoId))
        {
            return false;
        }

        var key = $"{creditoId}|{(tipo ?? string.Empty).Trim().ToUpperInvariant()}";
        return !clavesCandidatas.Contains(key);
    }

    public sealed record AlertaCandidata(
        int CreditoId,
        int OficinaId,
        int? GestorId,
        string Tipo,
        string Prioridad,
        int RachaIncumplimiento,
        int RachaSinPago,
        decimal AtrasoAcumulado);

    /// <summary>
    /// Deriva candidatas desde filas de matriz (ya calculadas en Fase 1).
    /// </summary>
    public static IReadOnlyList<AlertaCandidata> DerivarCandidatas(
        IEnumerable<ControlCobranzaFilaDto> filas)
    {
        var list = new List<AlertaCandidata>();
        foreach (var f in filas)
        {
            var prio = PrioridadPorRachaIncumplimiento(f.RachaIncumplimiento);
            if (prio is not null)
            {
                list.Add(new AlertaCandidata(
                    f.CreditoId,
                    f.OficinaId,
                    f.GestorId >= 1 ? f.GestorId : null,
                    TipoIncumplimiento,
                    prio,
                    f.RachaIncumplimiento,
                    f.RachaSinPago,
                    f.AtrasoAcumulado));
            }

            if (RequiereAlertaSinPago3(f.RachaSinPago))
            {
                list.Add(new AlertaCandidata(
                    f.CreditoId,
                    f.OficinaId,
                    f.GestorId >= 1 ? f.GestorId : null,
                    TipoSinPago3,
                    f.RachaSinPago >= 5 ? PrioridadCritico
                        : f.RachaSinPago >= 3 ? PrioridadAlto
                        : PrioridadModerado,
                    f.RachaIncumplimiento,
                    f.RachaSinPago,
                    f.AtrasoAcumulado));
            }
        }

        return list;
    }
}
