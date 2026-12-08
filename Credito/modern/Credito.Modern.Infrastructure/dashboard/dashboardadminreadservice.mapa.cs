using Credito.Modern.Application.Dashboard;
using Dapper;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Caching.Memory;

namespace Credito.Modern.Infrastructure.Dashboard;

public sealed partial class DashboardAdminReadService
{
    private const int MapaCommandTimeoutSeconds = 45;
    private static readonly TimeSpan MapaCacheTtl = TimeSpan.FromSeconds(120);

    /// <summary>
    /// Cartera DES por distrito con saldo/mora (misma lógica de PlanPago PEN que el tablero).
    /// Sirve concentración geográfica y early-warning para Central/sede.
    /// </summary>
    private static readonly string SqlMapaDistritos = """
        DECLARE @Hoy date = CAST(SYSDATETIME() AS date);

        ;WITH Creditos AS (
            SELECT
                c.CreditoId,
                c.PersonaId,
                c.OficinaId,
                ISNULL(o.Denominacion, N'Oficina') AS Oficina,
                d.idDist AS DistritoId,
                ISNULL(NULLIF(LTRIM(RTRIM(d.Denominacion)), ''), N'Sin distrito') AS Distrito,
                NULLIF(LTRIM(RTRIM(pr.Denominacion)), '') AS Provincia,
                CASE
                    WHEN cl.Latitud IS NOT NULL AND cl.Longitud IS NOT NULL
                         AND cl.Latitud <> 0 AND cl.Longitud <> 0
                    THEN 1 ELSE 0 END AS TieneGps,
                CASE
                    WHEN cl.Latitud IS NOT NULL AND cl.Longitud IS NOT NULL
                         AND cl.Latitud <> 0 AND cl.Longitud <> 0
                    THEN CAST(cl.Latitud AS float) END AS Lat,
                CASE
                    WHEN cl.Latitud IS NOT NULL AND cl.Longitud IS NOT NULL
                         AND cl.Latitud <> 0 AND cl.Longitud <> 0
                    THEN CAST(cl.Longitud AS float) END AS Lng
            FROM CREDITO.Credito AS c
            INNER JOIN MAESTRO.Persona AS p ON p.PersonaId = c.PersonaId
            INNER JOIN MAESTRO.Cliente AS cl ON cl.PersonaId = p.PersonaId
            LEFT JOIN MAESTRO.Distrito AS d ON d.idDist = p.DistritoId
            LEFT JOIN MAESTRO.Provincia AS pr ON pr.idProv = d.idProv
            LEFT JOIN MAESTRO.Oficina AS o ON o.OficinaId = c.OficinaId
            WHERE c.Estado = N'DES'
              AND c.IndIrrecuperable = CAST(0 AS bit)
              AND (@OficinaId IS NULL OR c.OficinaId = @OficinaId)
        ),
        Saldos AS (
            SELECT
                cr.CreditoId,
                cr.PersonaId,
                cr.OficinaId,
                cr.Oficina,
                cr.DistritoId,
                cr.Distrito,
                cr.Provincia,
                cr.TieneGps,
                cr.Lat,
                cr.Lng,
                ISNULL(pen.Saldo, 0) AS Saldo,
                CAST(ISNULL(pen.EnMora, 0) AS bit) AS EnMora
            FROM Creditos AS cr
            LEFT JOIN (
                SELECT
                    pp.CreditoId,
                    SUM(CASE
                        WHEN pp.Cuota + pp.Cargo - ISNULL(pp.PagoCuota, 0) - pp.PagoLibre > 0
                        THEN pp.Cuota + pp.Cargo - ISNULL(pp.PagoCuota, 0) - pp.PagoLibre
                        ELSE 0 END) AS Saldo,
                    MAX(CASE WHEN pp.FechaVencimiento < @Hoy THEN 1 ELSE 0 END) AS EnMora
                FROM CREDITO.PlanPago AS pp
                INNER JOIN Creditos AS c2 ON c2.CreditoId = pp.CreditoId
                WHERE pp.Estado = N'PEN'
                GROUP BY pp.CreditoId
            ) AS pen ON pen.CreditoId = cr.CreditoId
        )
        SELECT
            DistritoId,
            Distrito,
            Provincia,
            OficinaId,
            Oficina,
            COUNT(DISTINCT PersonaId) AS Clientes,
            COUNT(DISTINCT CASE WHEN TieneGps = 1 THEN PersonaId END) AS ConGps,
            COUNT(DISTINCT CASE WHEN EnMora = 1 AND Saldo > 0 THEN PersonaId END) AS ClientesMora,
            CAST(ISNULL(SUM(Saldo), 0) AS decimal(18, 2)) AS SaldoCartera,
            CAST(ISNULL(SUM(CASE WHEN EnMora = 1 THEN Saldo ELSE 0 END), 0) AS decimal(18, 2)) AS SaldoMora,
            AVG(CASE WHEN TieneGps = 1 THEN Lat END) AS Lat,
            AVG(CASE WHEN TieneGps = 1 THEN Lng END) AS Lng
        FROM Saldos
        GROUP BY
            DistritoId,
            Distrito,
            Provincia,
            OficinaId,
            Oficina
        ORDER BY COUNT(DISTINCT PersonaId) DESC, Distrito;
        """;

    private static readonly string SqlMapaPuntos = """
        DECLARE @Hoy date = CAST(SYSDATETIME() AS date);

        ;WITH Creditos AS (
            SELECT
                c.CreditoId,
                c.PersonaId,
                c.OficinaId,
                ISNULL(o.Denominacion, N'Oficina') AS Oficina,
                ISNULL(NULLIF(LTRIM(RTRIM(p.NombreCompleto)), ''), N'Cliente') AS Nombre,
                NULLIF(LTRIM(RTRIM(d.Denominacion)), '') AS Distrito,
                CAST(cl.Latitud AS float) AS Lat,
                CAST(cl.Longitud AS float) AS Lng
            FROM CREDITO.Credito AS c
            INNER JOIN MAESTRO.Persona AS p ON p.PersonaId = c.PersonaId
            INNER JOIN MAESTRO.Cliente AS cl ON cl.PersonaId = p.PersonaId
            LEFT JOIN MAESTRO.Distrito AS d ON d.idDist = p.DistritoId
            LEFT JOIN MAESTRO.Oficina AS o ON o.OficinaId = c.OficinaId
            WHERE c.Estado = N'DES'
              AND c.IndIrrecuperable = CAST(0 AS bit)
              AND (@OficinaId IS NULL OR c.OficinaId = @OficinaId)
              AND cl.Latitud IS NOT NULL AND cl.Longitud IS NOT NULL
              AND cl.Latitud <> 0 AND cl.Longitud <> 0
        ),
        Saldos AS (
            SELECT
                cr.PersonaId,
                cr.OficinaId,
                cr.Oficina,
                cr.Nombre,
                cr.Distrito,
                cr.Lat,
                cr.Lng,
                ISNULL(SUM(pen.Saldo), 0) AS Saldo,
                CAST(MAX(CASE WHEN pen.EnMora = 1 THEN 1 ELSE 0 END) AS bit) AS EnMora
            FROM Creditos AS cr
            LEFT JOIN (
                SELECT
                    pp.CreditoId,
                    SUM(CASE
                        WHEN pp.Cuota + pp.Cargo - ISNULL(pp.PagoCuota, 0) - pp.PagoLibre > 0
                        THEN pp.Cuota + pp.Cargo - ISNULL(pp.PagoCuota, 0) - pp.PagoLibre
                        ELSE 0 END) AS Saldo,
                    MAX(CASE WHEN pp.FechaVencimiento < @Hoy THEN 1 ELSE 0 END) AS EnMora
                FROM CREDITO.PlanPago AS pp
                INNER JOIN Creditos AS c2 ON c2.CreditoId = pp.CreditoId
                WHERE pp.Estado = N'PEN'
                GROUP BY pp.CreditoId
            ) AS pen ON pen.CreditoId = cr.CreditoId
            GROUP BY
                cr.PersonaId,
                cr.OficinaId,
                cr.Oficina,
                cr.Nombre,
                cr.Distrito,
                cr.Lat,
                cr.Lng
        )
        SELECT TOP (500)
            PersonaId,
            Nombre,
            Distrito,
            OficinaId,
            Oficina,
            EnMora,
            CAST(Saldo AS decimal(18, 2)) AS Saldo,
            Lat,
            Lng
        FROM Saldos
        ORDER BY EnMora DESC, Saldo DESC, Nombre;
        """;

    public async Task<DashboardMapaClientesDto> ObtenerMapaClientesAsync(
        int? oficinaId,
        bool alcanceRed,
        CancellationToken cancellationToken = default)
    {
        var cacheKey = $"dash:mapa-clientes:v2:{(oficinaId?.ToString() ?? "red")}";
        if (cache.TryGetValue(cacheKey, out DashboardMapaClientesDto? cached) && cached is not null)
        {
            return cached;
        }

        await using var connection = new SqlConnection(options.Value.ConnectionString);
        await connection.OpenAsync(cancellationToken).ConfigureAwait(false);

        var param = new { OficinaId = oficinaId };
        var cmdDistritos = new CommandDefinition(
            SqlMapaDistritos,
            param,
            commandTimeout: MapaCommandTimeoutSeconds,
            cancellationToken: cancellationToken);
        var rows = (await connection.QueryAsync<DistritoMapaRow>(cmdDistritos).ConfigureAwait(false))
            .ToList();

        var totalClientes = rows.Sum(r => r.Clientes);
        var totalGps = rows.Sum(r => r.ConGps);
        var totalMora = rows.Sum(r => r.ClientesMora);
        var saldoCartera = rows.Sum(r => r.SaldoCartera);
        var saldoMora = rows.Sum(r => r.SaldoMora);
        var pctMora = saldoCartera > 0
            ? Math.Round(saldoMora / saldoCartera * 100m, 1)
            : 0m;
        var pctGps = totalClientes > 0
            ? Math.Round((decimal)totalGps / totalClientes * 100m, 1)
            : 0m;

        var top = rows.FirstOrDefault();
        var pctTop = totalClientes > 0 && top is not null
            ? Math.Round((decimal)top.Clientes / totalClientes * 100m, 1)
            : 0m;

        var distritos = rows
            .Select(r =>
            {
                var share = totalClientes > 0
                    ? Math.Round((decimal)r.Clientes / totalClientes * 100m, 1)
                    : 0m;
                var pctMoraDist = r.SaldoCartera > 0
                    ? Math.Round(r.SaldoMora / r.SaldoCartera * 100m, 1)
                    : 0m;
                return new DashboardMapaDistritoDto(
                    r.DistritoId,
                    r.Distrito,
                    r.Provincia,
                    r.OficinaId,
                    r.Oficina,
                    r.Clientes,
                    r.ConGps,
                    r.ClientesMora,
                    r.SaldoCartera,
                    r.SaldoMora,
                    pctMoraDist,
                    share,
                    NivelRiesgo(pctMoraDist, share),
                    r.Lat,
                    r.Lng);
            })
            .ToList();

        var cmdPuntos = new CommandDefinition(
            SqlMapaPuntos,
            param,
            commandTimeout: MapaCommandTimeoutSeconds,
            cancellationToken: cancellationToken);
        var puntos = (await connection.QueryAsync<PuntoMapaRow>(cmdPuntos).ConfigureAwait(false))
            .Select(r => new DashboardMapaPuntoDto(
                r.PersonaId,
                r.Nombre,
                r.Distrito,
                r.OficinaId,
                r.Oficina,
                r.EnMora,
                r.Saldo,
                r.Lat,
                r.Lng))
            .ToList();

        var etiqueta = alcanceRed
            ? "Toda la red"
            : distritos.FirstOrDefault()?.Oficina
              ?? (oficinaId is >= 1 ? $"Oficina {oficinaId}" : "Sede");

        var resumen = new DashboardMapaResumenDto(
            totalClientes,
            totalGps,
            Math.Max(0, totalClientes - totalGps),
            totalMora,
            saldoCartera,
            saldoMora,
            pctMora,
            pctGps,
            top?.Distrito,
            pctTop,
            BuildInsight(alcanceRed, pctMora, pctGps, pctTop, top?.Distrito, totalMora));

        var dto = new DashboardMapaClientesDto(
            alcanceRed,
            oficinaId,
            etiqueta,
            resumen,
            distritos,
            puntos);
        cache.Set(cacheKey, dto, MapaCacheTtl);
        return dto;
    }

    private static string NivelRiesgo(decimal pctMora, decimal pctShare) =>
        pctMora >= 30m || (pctShare >= 25m && pctMora >= 15m)
            ? "alto"
            : pctMora >= 15m || pctShare >= 20m
                ? "medio"
                : "bajo";

    private static string BuildInsight(
        bool alcanceRed,
        decimal pctMora,
        decimal pctGps,
        decimal pctTop,
        string? distritoTop,
        int clientesMora)
    {
        if (pctMora >= 25m)
        {
            return alcanceRed
                ? $"Alerta red: mora {pctMora:0.#}% del saldo. Priorice cobranza en distritos en rojo y pause colocación donde concentre riesgo."
                : $"Alerta sede: mora {pctMora:0.#}% del saldo. Refuerce visitas en hotspots y revise analistas de esos distritos.";
        }

        if (pctTop >= 30m && !string.IsNullOrWhiteSpace(distritoTop))
        {
            return $"Concentración: {distritoTop} concentra {pctTop:0.#}% de clientes. Diversifique colocación hacia distritos con buena cobertura y baja mora.";
        }

        if (pctGps < 40m)
        {
            return $"Cobertura GPS {pctGps:0.#}%. Complete ubicación en ficha cliente para rutas de cobranza y mapa operativo.";
        }

        if (clientesMora > 0)
        {
            return $"{clientesMora} clientes en mora geolocalizables. Use el mapa para planificar rutas de cobranza por distrito.";
        }

        return "Cartera saludable en el alcance. Identifique distritos verdes con baja densidad para crecer con control de concentración.";
    }

    private sealed class DistritoMapaRow
    {
        public int? DistritoId { get; init; }
        public string Distrito { get; init; } = "Sin distrito";
        public string? Provincia { get; init; }
        public int OficinaId { get; init; }
        public string Oficina { get; init; } = "Oficina";
        public int Clientes { get; init; }
        public int ConGps { get; init; }
        public int ClientesMora { get; init; }
        public decimal SaldoCartera { get; init; }
        public decimal SaldoMora { get; init; }
        public double? Lat { get; init; }
        public double? Lng { get; init; }
    }

    private sealed class PuntoMapaRow
    {
        public int PersonaId { get; init; }
        public string Nombre { get; init; } = "Cliente";
        public string? Distrito { get; init; }
        public int OficinaId { get; init; }
        public string Oficina { get; init; } = "Oficina";
        public bool EnMora { get; init; }
        public decimal Saldo { get; init; }
        public double Lat { get; init; }
        public double Lng { get; init; }
    }
}
