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

    /// <summary>
    /// Posición del círculo de distrito: GPS promedio de clientes → centroide de catálogo
    /// (Ayacucho/Huanta/…) → sede con offset determinista (evita apilar círculos).
    /// </summary>
    public static (double Lat, double Lng)? ResolveDistritoCoords(
        string? distrito,
        double? latGps,
        double? lngGps,
        double? oficinaLat,
        double? oficinaLng,
        int? distritoId,
        int oficinaId)
    {
        if (IsValid(latGps, lngGps))
        {
            return (latGps!.Value, lngGps!.Value);
        }

        var key = Normalize(distrito);
        if (key.Length > 0 && CatalogoCentroides.TryGetValue(key, out var centro))
        {
            return centro;
        }

        var ancla = IsValid(oficinaLat, oficinaLng)
            ? (Lat: oficinaLat!.Value, Lng: oficinaLng!.Value)
            : OficinaAncla(oficinaId);

        // Offset ~300–900 m alrededor de la sede (o ancla operativa) para que varios
        // distritos sin GPS / sin catálogo se distingan y no queden fuera del mapa.
        var seed = unchecked((distritoId ?? 0) * 397) ^ (oficinaId * 17) ^ key.GetHashCode(StringComparison.Ordinal);
        var angle = (seed & 0xFFFF) / 65535.0 * Math.PI * 2;
        var radius = 0.003 + ((seed >> 16) & 0xFF) / 255.0 * 0.006;
        return (
            ancla.Lat + Math.Sin(angle) * radius,
            ancla.Lng + Math.Cos(angle) * radius);
    }

    /// <summary>Ancla geográfica por sede cuando MAESTRO.Oficina aún no tiene Lat/Lng.</summary>
    private static (double Lat, double Lng) OficinaAncla(int oficinaId) =>
        oficinaId switch
        {
            4 => (-12.9399, -74.2480),  // Huanta
            5 => (-12.3977, -73.8355),  // Pichari
            _ => (-13.15878, -74.22321), // Ayacucho / Central / desconocida
        };

    private static bool IsValid(double? lat, double? lng) =>
        lat is not null and not 0
        && lng is not null and not 0
        && double.IsFinite(lat.Value)
        && double.IsFinite(lng.Value);

    private static string Normalize(string? value)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            return string.Empty;
        }

        var s = value.Trim().ToUpperInvariant();
        return s
            .Replace("Á", "A", StringComparison.Ordinal)
            .Replace("É", "E", StringComparison.Ordinal)
            .Replace("Í", "I", StringComparison.Ordinal)
            .Replace("Ó", "O", StringComparison.Ordinal)
            .Replace("Ú", "U", StringComparison.Ordinal)
            .Replace("Ñ", "N", StringComparison.Ordinal);
    }

    /// <summary>Centroides aproximados de distritos operativos (Ayacucho / Huanta / VRAEM).</summary>
    private static readonly Dictionary<string, (double Lat, double Lng)> CatalogoCentroides =
        new(StringComparer.Ordinal)
        {
            ["AYACUCHO"] = (-13.1631, -74.2236),
            ["HUAMANGA"] = (-13.1631, -74.2236),
            ["SAN JUAN BAUTISTA"] = (-13.1669, -74.2165),
            ["CARMEN ALTO"] = (-13.1785, -74.2248),
            ["JESUS NAZARENO"] = (-13.1502, -74.2198),
            ["ANDRES AVELINO CACERES DORREGARAY"] = (-13.1405, -74.2088),
            ["PACAYCASA"] = (-13.0540, -74.1350),
            ["CHIARA"] = (-13.2850, -74.2100),
            ["ACOCRO"] = (-13.1600, -74.0500),
            ["SOCOS"] = (-13.2200, -74.2800),
            ["HUANTA"] = (-12.9399, -74.2480),
            ["LURICOCHA"] = (-12.9100, -74.2700),
            ["PICHARI"] = (-12.3977, -73.8355),
            ["KIMBIRI"] = (-12.6200, -73.7900),
            ["SANTA ROSA"] = (-12.4500, -73.9000),
            ["QUINUA"] = (-13.0520, -74.1390),
            ["IGUAIN"] = (-12.9800, -74.2100),
            ["AYAHUANCO"] = (-12.6000, -74.3200),
        };
}
