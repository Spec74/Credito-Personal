using Credito.Modern.Application.Dashboard;
using Dapper;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Caching.Memory;

namespace Credito.Modern.Infrastructure.Dashboard;

public sealed partial class DashboardAdminReadService
{
    private const int MapaCommandTimeoutSeconds = 45;
    private const int MapaPuntosLimite = 500;
    private static readonly TimeSpan MapaCacheTtl = TimeSpan.FromSeconds(90);

    /// <summary>
    /// Misma semántica de cartera/mora que el tablero admin (#Saldos / PlanPago PEN + dbo.ufnFecha).
    /// Resumen con COUNT(DISTINCT PersonaId) — no sumar filas distrito×sede.
    /// </summary>
    private static readonly string SqlMapaBatch = """
        DECLARE @Hoy date = dbo.ufnFecha();

        IF OBJECT_ID('tempdb..#MapaCreditos') IS NOT NULL DROP TABLE #MapaCreditos;
        IF OBJECT_ID('tempdb..#MapaSaldos') IS NOT NULL DROP TABLE #MapaSaldos;

        CREATE TABLE #MapaCreditos (
            CreditoId int NOT NULL PRIMARY KEY,
            PersonaId int NOT NULL,
            OficinaId int NOT NULL,
            Oficina nvarchar(120) NOT NULL,
            DistritoId int NULL,
            Distrito nvarchar(120) NOT NULL,
            Provincia nvarchar(120) NULL,
            TieneGps bit NOT NULL,
            Lat float NULL,
            Lng float NULL,
            Nombre nvarchar(200) NOT NULL
        );

        INSERT INTO #MapaCreditos (
            CreditoId, PersonaId, OficinaId, Oficina, DistritoId, Distrito, Provincia,
            TieneGps, Lat, Lng, Nombre)
        SELECT
            c.CreditoId,
            c.PersonaId,
            c.OficinaId,
            ISNULL(o.Denominacion, N'Oficina'),
            d.idDist,
            ISNULL(NULLIF(LTRIM(RTRIM(d.Denominacion)), ''), N'Sin distrito'),
            NULLIF(LTRIM(RTRIM(pr.Denominacion)), ''),
            CASE
                WHEN cl.Latitud IS NOT NULL AND cl.Longitud IS NOT NULL
                     AND cl.Latitud <> 0 AND cl.Longitud <> 0
                THEN CAST(1 AS bit) ELSE CAST(0 AS bit) END,
            CASE
                WHEN cl.Latitud IS NOT NULL AND cl.Longitud IS NOT NULL
                     AND cl.Latitud <> 0 AND cl.Longitud <> 0
                THEN CAST(cl.Latitud AS float) END,
            CASE
                WHEN cl.Latitud IS NOT NULL AND cl.Longitud IS NOT NULL
                     AND cl.Latitud <> 0 AND cl.Longitud <> 0
                THEN CAST(cl.Longitud AS float) END,
            ISNULL(NULLIF(LTRIM(RTRIM(p.NombreCompleto)), ''), N'Cliente')
        FROM CREDITO.Credito AS c
        INNER JOIN MAESTRO.Persona AS p ON p.PersonaId = c.PersonaId
        INNER JOIN MAESTRO.Cliente AS cl ON cl.PersonaId = p.PersonaId
        LEFT JOIN MAESTRO.Distrito AS d ON d.idDist = p.DistritoId
        LEFT JOIN MAESTRO.Provincia AS pr ON pr.idProv = d.idProv
        LEFT JOIN MAESTRO.Oficina AS o ON o.OficinaId = c.OficinaId
        WHERE c.Estado = N'DES'
          AND c.IndIrrecuperable = CAST(0 AS bit)
          AND (@OficinaId IS NULL OR c.OficinaId = @OficinaId);

        CREATE TABLE #MapaSaldos (
            CreditoId int NOT NULL PRIMARY KEY,
            PersonaId int NOT NULL,
            OficinaId int NOT NULL,
            Oficina nvarchar(120) NOT NULL,
            DistritoId int NULL,
            Distrito nvarchar(120) NOT NULL,
            Provincia nvarchar(120) NULL,
            TieneGps bit NOT NULL,
            Lat float NULL,
            Lng float NULL,
            Nombre nvarchar(200) NOT NULL,
            Saldo decimal(18, 2) NOT NULL,
            EnMora bit NOT NULL
        );

        INSERT INTO #MapaSaldos (
            CreditoId, PersonaId, OficinaId, Oficina, DistritoId, Distrito, Provincia,
            TieneGps, Lat, Lng, Nombre, Saldo, EnMora)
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
            cr.Nombre,
            ISNULL(pen.Saldo, 0),
            CAST(ISNULL(pen.EnMora, 0) AS bit)
        FROM #MapaCreditos AS cr
        LEFT JOIN (
            SELECT
                pp.CreditoId,
                SUM(CASE
                    WHEN pp.Cuota + pp.Cargo - ISNULL(pp.PagoCuota, 0) - pp.PagoLibre > 0
                    THEN pp.Cuota + pp.Cargo - ISNULL(pp.PagoCuota, 0) - pp.PagoLibre
                    ELSE 0 END) AS Saldo,
                -- Paridad tablero admin: cuota PEN vencida marca mora del crédito.
                MAX(CASE WHEN pp.FechaVencimiento < @Hoy THEN 1 ELSE 0 END) AS EnMora
            FROM CREDITO.PlanPago AS pp
            INNER JOIN #MapaCreditos AS c2 ON c2.CreditoId = pp.CreditoId
            WHERE pp.Estado = N'PEN'
            GROUP BY pp.CreditoId
        ) AS pen ON pen.CreditoId = cr.CreditoId;

        -- 0) Fecha de corte (misma ufnFecha del tablero)
        SELECT CAST(@Hoy AS date) AS FechaCorte;

        -- 1) Resumen: personas distintas (verificable vs tablero TotalClientes / cartera)
        SELECT
            COUNT(DISTINCT PersonaId) AS TotalClientes,
            COUNT(DISTINCT CASE WHEN TieneGps = 1 THEN PersonaId END) AS ConGps,
            COUNT(DISTINCT CASE WHEN EnMora = 1 AND Saldo > 0 THEN PersonaId END) AS ClientesMora,
            CAST(ISNULL(SUM(Saldo), 0) AS decimal(18, 2)) AS SaldoCartera,
            CAST(ISNULL(SUM(CASE WHEN EnMora = 1 THEN Saldo ELSE 0 END), 0) AS decimal(18, 2)) AS SaldoMora
        FROM #MapaSaldos;

        -- 2) Distritos × sede (granularidad operativa)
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
        FROM #MapaSaldos
        GROUP BY
            DistritoId,
            Distrito,
            Provincia,
            OficinaId,
            Oficina
        ORDER BY COUNT(DISTINCT PersonaId) DESC, Distrito;

        -- 3) Concentración geográfica (distrito, sumando sedes) — para insight Central
        SELECT TOP (1)
            Distrito,
            COUNT(DISTINCT PersonaId) AS Clientes
        FROM #MapaSaldos
        GROUP BY DistritoId, Distrito
        ORDER BY COUNT(DISTINCT PersonaId) DESC, Distrito;

        -- 4) Puntos GPS (tope), prioriza mora y saldo — mismos criterios de saldo/mora
        ;WITH PersonaGps AS (
            SELECT
                PersonaId,
                OficinaId,
                Oficina,
                Nombre,
                Distrito,
                Lat,
                Lng,
                CAST(ISNULL(SUM(Saldo), 0) AS decimal(18, 2)) AS Saldo,
                CAST(MAX(CASE WHEN EnMora = 1 AND Saldo > 0 THEN 1 ELSE 0 END) AS bit) AS EnMora
            FROM #MapaSaldos
            WHERE TieneGps = 1
            GROUP BY
                PersonaId,
                OficinaId,
                Oficina,
                Nombre,
                Distrito,
                Lat,
                Lng
        )
        SELECT TOP (@PuntosLimite)
            PersonaId,
            Nombre,
            Distrito,
            OficinaId,
            Oficina,
            EnMora,
            Saldo,
            Lat,
            Lng
        FROM PersonaGps
        ORDER BY EnMora DESC, Saldo DESC, Nombre;

        DROP TABLE #MapaSaldos;
        DROP TABLE #MapaCreditos;
        """;

    public async Task<DashboardMapaClientesDto> ObtenerMapaClientesAsync(
        int? oficinaId,
        bool alcanceRed,
        CancellationToken cancellationToken = default)
    {
        var cacheKey = $"dash:mapa-clientes:v3:{(oficinaId?.ToString() ?? "red")}";
        if (cache.TryGetValue(cacheKey, out DashboardMapaClientesDto? cached) && cached is not null)
        {
            return cached;
        }

        await using var connection = new SqlConnection(options.Value.ConnectionString);
        await connection.OpenAsync(cancellationToken).ConfigureAwait(false);

        var cmd = new CommandDefinition(
            SqlMapaBatch,
            new { OficinaId = oficinaId, PuntosLimite = MapaPuntosLimite },
            commandTimeout: MapaCommandTimeoutSeconds,
            cancellationToken: cancellationToken);

        await using var multi = await connection.QueryMultipleAsync(cmd).ConfigureAwait(false);

        var fechaRow = await multi.ReadSingleAsync<FechaCorteRow>().ConfigureAwait(false);
        var resumenRow = await multi.ReadSingleAsync<ResumenMapaRow>().ConfigureAwait(false);
        var distritoRows = (await multi.ReadAsync<DistritoMapaRow>().ConfigureAwait(false)).ToList();
        var concRow = await multi.ReadFirstOrDefaultAsync<ConcentracionMapaRow>().ConfigureAwait(false);
        var puntoRows = (await multi.ReadAsync<PuntoMapaRow>().ConfigureAwait(false)).ToList();

        var totalClientes = resumenRow.TotalClientes;
        var conGps = resumenRow.ConGps;
        var sinGps = Math.Max(0, totalClientes - conGps);
        var clientesMora = resumenRow.ClientesMora;
        var saldoCartera = resumenRow.SaldoCartera;
        var saldoMora = resumenRow.SaldoMora;
        var pctMora = saldoCartera > 0
            ? Math.Round(saldoMora / saldoCartera * 100m, 1, MidpointRounding.AwayFromZero)
            : 0m;
        var pctGps = totalClientes > 0
            ? Math.Round((decimal)conGps / totalClientes * 100m, 1, MidpointRounding.AwayFromZero)
            : 0m;

        // Share sobre suma de filas (distrito×sede) para que el ranking sume ~100%.
        var baseShare = distritoRows.Sum(r => r.Clientes);
        var distritos = distritoRows
            .Select(r =>
            {
                var share = baseShare > 0
                    ? Math.Round((decimal)r.Clientes / baseShare * 100m, 1, MidpointRounding.AwayFromZero)
                    : 0m;
                var pctMoraDist = r.SaldoCartera > 0
                    ? Math.Round(r.SaldoMora / r.SaldoCartera * 100m, 1, MidpointRounding.AwayFromZero)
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

        // Concentración geográfica real (por distrito, no por fila sede).
        var pctTop = totalClientes > 0 && concRow is not null
            ? Math.Round((decimal)concRow.Clientes / totalClientes * 100m, 1, MidpointRounding.AwayFromZero)
            : 0m;
        var distritoTop = concRow?.Distrito;

        var puntos = puntoRows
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
            conGps,
            sinGps,
            clientesMora,
            saldoCartera,
            saldoMora,
            pctMora,
            pctGps,
            distritoTop,
            pctTop,
            conGps,
            puntos.Count,
            BuildInsight(alcanceRed, pctMora, pctGps, pctTop, distritoTop, clientesMora, conGps, puntos.Count));

        var dto = new DashboardMapaClientesDto(
            alcanceRed,
            oficinaId,
            etiqueta,
            DateOnly.FromDateTime(fechaRow.FechaCorte),
            resumen,
            distritos,
            puntos);
        cache.Set(cacheKey, dto, MapaCacheTtl);
        return dto;
    }

    private sealed class FechaCorteRow
    {
        public DateTime FechaCorte { get; init; }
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

    private sealed class ResumenMapaRow
    {
        public int TotalClientes { get; init; }
        public int ConGps { get; init; }
        public int ClientesMora { get; init; }
        public decimal SaldoCartera { get; init; }
        public decimal SaldoMora { get; init; }
    }

    private sealed class ConcentracionMapaRow
    {
        public string Distrito { get; init; } = string.Empty;
        public int Clientes { get; init; }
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
