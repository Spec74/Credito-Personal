namespace Credito.Modern.Application.Cobranzas;

/// <summary>
/// Estados de celda del Control de Cobranza Diaria (req. Gerencia 2026-12).
/// Evaluación al corte: un pago posterior no “limpia” un día ya cerrado en rojo.
/// </summary>
public enum ControlCobranzaCeldaEstado
{
    Gris = 0,
    Pendiente = 1,
    Verde = 2,
    Azul = 3,
    Amarillo = 4,
    Rojo = 5,
}

public static class ControlCobranzaCelda
{
    public const string CodigoGris = "GRIS";
    public const string CodigoPendiente = "PENDIENTE";
    public const string CodigoVerde = "VERDE";
    public const string CodigoAzul = "AZUL";
    public const string CodigoAmarillo = "AMARILLO";
    public const string CodigoRojo = "ROJO";

    public static string ToCodigo(ControlCobranzaCeldaEstado estado) =>
        estado switch
        {
            ControlCobranzaCeldaEstado.Pendiente => CodigoPendiente,
            ControlCobranzaCeldaEstado.Verde => CodigoVerde,
            ControlCobranzaCeldaEstado.Azul => CodigoAzul,
            ControlCobranzaCeldaEstado.Amarillo => CodigoAmarillo,
            ControlCobranzaCeldaEstado.Rojo => CodigoRojo,
            _ => CodigoGris,
        };

    /// <summary>
    /// Evalúa una cuota programada para el día <paramref name="fechaVencimiento"/>
    /// con la información conocida hasta <paramref name="asOf"/> (inclusive).
    /// <paramref name="diaOperativoAbierto"/> = true solo para el día de corte actual
    /// (PENDIENTE); los días ya cerrados sin cobertura quedan en ROJO aunque asOf == vencimiento.
    /// </summary>
    public static ControlCobranzaCeldaEstado Evaluar(
        DateOnly fechaVencimiento,
        DateOnly asOf,
        string? estadoPlanPago,
        decimal cuotaProgramada,
        decimal? pagoCuota,
        DateTime? fechaPagoCuota,
        bool diaOperativoAbierto = false)
    {
        if (fechaVencimiento > asOf)
        {
            return ControlCobranzaCeldaEstado.Gris;
        }

        var programado = Math.Max(0m, Round2(cuotaProgramada));
        if (programado <= 0m)
        {
            return ControlCobranzaCeldaEstado.Gris;
        }

        var aplicado = 0m;
        DateOnly? pagoDia = null;
        if (fechaPagoCuota is { } fp)
        {
            var d = DateOnly.FromDateTime(fp);
            if (d <= asOf)
            {
                pagoDia = d;
                aplicado = Math.Max(0m, Round2(pagoCuota ?? 0m));
                // Si el SP marcó PAG sin PagoCuota, asumir cobertura completa.
                if (aplicado <= 0m && EsPagado(estadoPlanPago))
                {
                    aplicado = programado;
                }
            }
        }

        if (aplicado <= 0m)
        {
            return diaOperativoAbierto && fechaVencimiento == asOf
                ? ControlCobranzaCeldaEstado.Pendiente
                : ControlCobranzaCeldaEstado.Rojo;
        }

        if (aplicado + 0.009m < programado)
        {
            return ControlCobranzaCeldaEstado.Amarillo;
        }

        // Cobertura completa al corte.
        if (pagoDia is { } pd && pd < fechaVencimiento)
        {
            return ControlCobranzaCeldaEstado.Azul;
        }

        return ControlCobranzaCeldaEstado.Verde;
    }

    public static decimal PendienteCuota(
        decimal cuotaProgramada,
        decimal aplicadoAlCorte) =>
        Math.Max(0m, Round2(cuotaProgramada) - Round2(aplicadoAlCorte));

    /// <summary>
    /// Racha hacia atrás desde el último día programado ≤ corte:
    /// días consecutivos con estado indicado (sin romper por GRIS).
    /// </summary>
    public static int CalcularRacha(
        IReadOnlyList<(DateOnly Fecha, ControlCobranzaCeldaEstado Estado)> celdasOrdenadas,
        DateOnly fechaCorte,
        Func<ControlCobranzaCeldaEstado, bool> cuentaComoIncumplimiento)
    {
        var racha = 0;
        for (var i = celdasOrdenadas.Count - 1; i >= 0; i--)
        {
            var (fecha, estado) = celdasOrdenadas[i];
            if (fecha > fechaCorte)
            {
                continue;
            }

            if (estado == ControlCobranzaCeldaEstado.Gris)
            {
                continue;
            }

            if (cuentaComoIncumplimiento(estado))
            {
                racha++;
                continue;
            }

            break;
        }

        return racha;
    }

    public static bool EsSinPago(ControlCobranzaCeldaEstado e) =>
        e is ControlCobranzaCeldaEstado.Rojo or ControlCobranzaCeldaEstado.Pendiente;

    public static bool EsIncumplimiento(ControlCobranzaCeldaEstado e) =>
        e is ControlCobranzaCeldaEstado.Rojo
            or ControlCobranzaCeldaEstado.Amarillo
            or ControlCobranzaCeldaEstado.Pendiente;

    public static bool EsCubierta(ControlCobranzaCeldaEstado e) =>
        e is ControlCobranzaCeldaEstado.Verde or ControlCobranzaCeldaEstado.Azul;

    private static bool EsPagado(string? estado) =>
        string.Equals((estado ?? string.Empty).Trim(), "PAG", StringComparison.OrdinalIgnoreCase);

    private static decimal Round2(decimal v) =>
        Math.Round(v, 2, MidpointRounding.AwayFromZero);
}
