namespace Credito.Modern.Application.Dashboard;

/// <summary>Reglas de riesgo/insight del mapa gerencial (unit-testable, sin SQL).</summary>
public static class DashboardMapaAnalytics
{
    public static string NivelRiesgo(decimal pctMora, decimal pctShare) =>
        pctMora >= 30m || (pctShare >= 25m && pctMora >= 15m)
            ? "alto"
            : pctMora >= 15m || pctShare >= 20m
                ? "medio"
                : "bajo";

    public static string BuildInsight(
        bool alcanceRed,
        decimal pctMora,
        decimal pctGps,
        decimal pctTop,
        string? distritoTop,
        int clientesMora,
        int puntosGpsTotal,
        int puntosMostrados)
    {
        if (pctMora >= 25m)
        {
            return alcanceRed
                ? $"Alerta red: mora {pctMora:0.#}% del saldo DES (misma lógica del tablero). Priorice cobranza en distritos en rojo."
                : $"Alerta sede: mora {pctMora:0.#}% del saldo DES. Refuerce visitas en hotspots de mora.";
        }

        if (pctTop >= 30m && !string.IsNullOrWhiteSpace(distritoTop))
        {
            return $"Concentración geográfica: {distritoTop} agrupa {pctTop:0.#}% de los clientes DES. Diversifique colocación.";
        }

        if (pctGps < 40m)
        {
            return $"Cobertura GPS {pctGps:0.#}% ({puntosGpsTotal} de clientes con coordenadas). Complete ubicación en ficha para rutas.";
        }

        if (clientesMora > 0)
        {
            var capa = puntosMostrados < puntosGpsTotal
                ? $" Capa GPS muestra {puntosMostrados} de {puntosGpsTotal} (prioriza mora/saldo)."
                : string.Empty;
            return $"{clientesMora} clientes DES con al menos un crédito en mora.{capa}";
        }

        return "Cartera DES sin alertas de mora/concentración en el alcance. Use distritos verdes de baja densidad para crecer con control.";
    }

    public static decimal Pct(
        decimal numerador,
        decimal denominador,
        int decimals = 1) =>
        denominador > 0
            ? Math.Round(numerador / denominador * 100m, decimals, MidpointRounding.AwayFromZero)
            : 0m;
}
