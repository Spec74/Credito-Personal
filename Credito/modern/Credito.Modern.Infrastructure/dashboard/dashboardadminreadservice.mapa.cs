using Credito.Modern.Application.Dashboard;
using Dapper;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Caching.Memory;

namespace Credito.Modern.Infrastructure.Dashboard;

public sealed partial class DashboardAdminReadService
{
    private const int MapaCommandTimeoutSeconds = 30;
    private static readonly TimeSpan MapaCacheTtl = TimeSpan.FromSeconds(120);

    private static readonly string SqlMapaDistritos = """
        SELECT
            d.idDist AS DistritoId,
            ISNULL(NULLIF(LTRIM(RTRIM(d.Denominacion)), ''), N'Sin distrito') AS Distrito,
            NULLIF(LTRIM(RTRIM(pr.Denominacion)), '') AS Provincia,
            c.OficinaId,
            ISNULL(o.Denominacion, N'Oficina') AS Oficina,
            COUNT(DISTINCT c.PersonaId) AS Clientes,
            COUNT(DISTINCT CASE
                WHEN cl.Latitud IS NOT NULL AND cl.Longitud IS NOT NULL
                     AND cl.Latitud <> 0 AND cl.Longitud <> 0
                THEN c.PersonaId END) AS ConGps,
            AVG(CASE
                WHEN cl.Latitud IS NOT NULL AND cl.Longitud IS NOT NULL
                     AND cl.Latitud <> 0 AND cl.Longitud <> 0
                THEN CAST(cl.Latitud AS float) END) AS Lat,
            AVG(CASE
                WHEN cl.Latitud IS NOT NULL AND cl.Longitud IS NOT NULL
                     AND cl.Latitud <> 0 AND cl.Longitud <> 0
                THEN CAST(cl.Longitud AS float) END) AS Lng
        FROM CREDITO.Credito AS c
        INNER JOIN MAESTRO.Persona AS p ON p.PersonaId = c.PersonaId
        INNER JOIN MAESTRO.Cliente AS cl ON cl.PersonaId = p.PersonaId
        LEFT JOIN MAESTRO.Distrito AS d ON d.idDist = p.DistritoId
        LEFT JOIN MAESTRO.Provincia AS pr ON pr.idProv = d.idProv
        LEFT JOIN MAESTRO.Oficina AS o ON o.OficinaId = c.OficinaId
        WHERE c.Estado = N'DES'
          AND c.IndIrrecuperable = CAST(0 AS bit)
          AND (@OficinaId IS NULL OR c.OficinaId = @OficinaId)
        GROUP BY
            d.idDist,
            ISNULL(NULLIF(LTRIM(RTRIM(d.Denominacion)), ''), N'Sin distrito'),
            NULLIF(LTRIM(RTRIM(pr.Denominacion)), ''),
            c.OficinaId,
            ISNULL(o.Denominacion, N'Oficina')
        ORDER BY Clientes DESC, Distrito;
        """;

    private static readonly string SqlMapaPuntos = """
        SELECT TOP (500)
            p.PersonaId,
            ISNULL(NULLIF(LTRIM(RTRIM(p.NombreCompleto)), ''), N'Cliente') AS Nombre,
            NULLIF(LTRIM(RTRIM(d.Denominacion)), '') AS Distrito,
            c.OficinaId,
            ISNULL(o.Denominacion, N'Oficina') AS Oficina,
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
        GROUP BY
            p.PersonaId,
            ISNULL(NULLIF(LTRIM(RTRIM(p.NombreCompleto)), ''), N'Cliente'),
            NULLIF(LTRIM(RTRIM(d.Denominacion)), ''),
            c.OficinaId,
            ISNULL(o.Denominacion, N'Oficina'),
            CAST(cl.Latitud AS float),
            CAST(cl.Longitud AS float)
        ORDER BY p.NombreCompleto;
        """;

    public async Task<DashboardMapaClientesDto> ObtenerMapaClientesAsync(
        int? oficinaId,
        bool alcanceRed,
        CancellationToken cancellationToken = default)
    {
        var cacheKey = $"dash:mapa-clientes:{(oficinaId?.ToString() ?? "red")}";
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
        var distritos = (await connection.QueryAsync<DistritoMapaRow>(cmdDistritos).ConfigureAwait(false))
            .Select(r => new DashboardMapaDistritoDto(
                r.DistritoId,
                r.Distrito,
                r.Provincia,
                r.OficinaId,
                r.Oficina,
                r.Clientes,
                r.ConGps,
                r.Lat,
                r.Lng))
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
                r.Lat,
                r.Lng))
            .ToList();

        var etiqueta = alcanceRed
            ? "Toda la red"
            : distritos.FirstOrDefault()?.Oficina
              ?? (oficinaId is >= 1 ? $"Oficina {oficinaId}" : "Sede");

        var dto = new DashboardMapaClientesDto(
            alcanceRed,
            oficinaId,
            etiqueta,
            distritos,
            puntos);
        cache.Set(cacheKey, dto, MapaCacheTtl);
        return dto;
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
        public double Lat { get; init; }
        public double Lng { get; init; }
    }
}
