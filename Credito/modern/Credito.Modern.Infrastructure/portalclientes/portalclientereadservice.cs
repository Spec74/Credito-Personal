using System.Globalization;
using Credito.Modern.Application.CreditoPlanes;
using Credito.Modern.Application.PortalClientes;
using Dapper;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Options;

namespace Credito.Modern.Infrastructure.PortalClientes;

public sealed class PortalClienteReadService(
    IOptions<SqlDatabaseOptions> options,
    IPortalClienteAuthService authService,
    IEstadoPlanPagoReadService estadoPlanPago,
    IRptMovimientoCreditoReadService movimientoCredito,
    IMemoryCache cache)
    : IPortalClienteReadService
{
    private static readonly TimeSpan CacheTtl = TimeSpan.FromSeconds(90);
    private readonly string _cs = options.Value.ConnectionString;

    public async Task<PortalMisCreditosResponse?> ListarMisCreditosAsync(
        int personaId,
        CancellationToken cancellationToken = default)
    {
        Ensure();
        if (personaId < 1) return null;

        var cacheKey = $"portal-cli:list:{personaId}";
        if (cache.TryGetValue(cacheKey, out PortalMisCreditosResponse? cached) && cached is not null)
        {
            return cached;
        }

        var perfil = await authService.ObtenerPerfilAsync(personaId, cancellationToken).ConfigureAwait(false);
        if (perfil is null) return null;

        await using var conn = new SqlConnection(_cs);
        await conn.OpenAsync(cancellationToken).ConfigureAwait(false);

        const string sql = """
            SELECT TOP (30)
                c.CreditoId,
                c.PersonaId,
                c.OficinaId,
                o.Denominacion AS Oficina,
                NULLIF(LTRIM(RTRIM(o.Descripcion)), N'') AS OficinaDireccion,
                NULLIF(LTRIM(RTRIM(o.Telefono)), N'') AS OficinaTelefono,
                pr.Denominacion AS Producto,
                c.FormaPago,
                ISNULL(NULLIF(LTRIM(RTRIM(g.NombreCompleto)), N''), u.NombreUsuario) AS Analista,
                c.Estado,
                CAST(ISNULL(c.MontoCredito, 0) AS decimal(16, 2)) AS MontoCredito,
                ISNULL(c.NumeroCuotas, 0) AS NumeroCuotas,
                c.FechaDesembolso,
                c.FechaPrimerPago,
                c.FechaVencimiento
            FROM CREDITO.Credito AS c
            INNER JOIN MAESTRO.Oficina AS o ON o.OficinaId = c.OficinaId
            INNER JOIN CREDITO.Producto AS pr ON pr.ProductoId = c.ProductoId
            INNER JOIN MAESTRO.Usuario AS u ON u.UsuarioId = c.UsuarioRegId
            LEFT JOIN MAESTRO.Persona AS g ON g.PersonaId = u.PersonaId
            WHERE c.PersonaId = @PersonaId
              AND c.Estado IN ('DES', 'APR', 'PAG')
            ORDER BY
                CASE c.Estado WHEN 'DES' THEN 0 WHEN 'APR' THEN 1 ELSE 2 END,
                c.CreditoId DESC;
            """;

        var rawRows = (await conn.QueryAsync<CreditoDbRow>(
            new CommandDefinition(sql, new { PersonaId = personaId }, cancellationToken: cancellationToken))
            .ConfigureAwait(false)).ToList();

        var hoy = HoyPeru();
        var baseRows = rawRows.Select(ToBaseRow).ToList();

        // Paralelizar carga de cuotas solo para créditos activos (DES/APR); los PAG no requieren SP.
        // Tope de 4 consultas simultáneas por solicitud: evita agotar el pool de conexiones
        // cuando muchas personas consultan a la vez y un cliente tiene varios créditos activos.
        using var limite = new SemaphoreSlim(4);
        async Task<List<EstadoPlanPagoCuotaDto>> ListarAcotadoAsync(int creditoId)
        {
            await limite.WaitAsync(cancellationToken).ConfigureAwait(false);
            try
            {
                return await estadoPlanPago.ListarPorCreditoAsync(creditoId, cancellationToken).ConfigureAwait(false);
            }
            finally
            {
                limite.Release();
            }
        }

        var activosTasks = baseRows
            .Where(b => !string.Equals(b.Estado.Trim(), "PAG", StringComparison.OrdinalIgnoreCase))
            .ToDictionary(
                b => b.CreditoId,
                b => ListarAcotadoAsync(b.CreditoId));

        if (activosTasks.Count > 0)
        {
            await Task.WhenAll(activosTasks.Values).ConfigureAwait(false);
        }

        var resumenes = new List<PortalCreditoResumenDto>(baseRows.Count);
        foreach (var baseRow in baseRows)
        {
            var est = baseRow.Estado.Trim().ToUpperInvariant();
            if (est == "PAG")
            {
                resumenes.Add(new PortalCreditoResumenDto(
                    baseRow.CreditoId,
                    baseRow.Producto,
                    baseRow.Modalidad,
                    baseRow.Oficina,
                    baseRow.Analista,
                    "PAG",
                    PortalClienteSituacion.Cancelado,
                    Math.Round(baseRow.MontoCredito, 2, MidpointRounding.AwayFromZero),
                    baseRow.NumeroCuotas,
                    baseRow.NumeroCuotas,
                    0,
                    0,
                    Math.Round(baseRow.MontoCredito, 2, MidpointRounding.AwayFromZero),
                    0m,
                    0m,
                    baseRow.FechaDesembolso?.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
                    baseRow.FechaPrimerPago?.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
                    baseRow.FechaVencimiento?.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
                    null));
                continue;
            }

            var cuotas = activosTasks[baseRow.CreditoId].Result;
            resumenes.Add(PortalClienteResumenBuilder.BuildResumen(baseRow, cuotas, hoy));
        }

        var activos = resumenes.Count(r => r.EstadoCredito is "DES" or "APR");
        var cancelados = resumenes.Count(r => r.EstadoCredito == "PAG");
        var saldoTotal = Math.Round(resumenes.Sum(r => r.SaldoPendiente), 2, MidpointRounding.AwayFromZero);

        var response = new PortalMisCreditosResponse(
            perfil,
            activos,
            cancelados,
            saldoTotal,
            DateTimeOffset.UtcNow.ToString("yyyy-MM-dd'T'HH:mm:sszzz", CultureInfo.InvariantCulture),
            resumenes);

        cache.Set(cacheKey, response, CacheTtl);
        return response;
    }

    public async Task<PortalCreditoDetalleDto?> ObtenerDetalleCreditoAsync(
        int personaId,
        int creditoId,
        CancellationToken cancellationToken = default)
    {
        Ensure();
        if (personaId < 1 || creditoId < 1) return null;

        var cacheKey = $"portal-cli:det:{personaId}:{creditoId}";
        if (cache.TryGetValue(cacheKey, out PortalCreditoDetalleDto? cached) && cached is not null)
        {
            return cached;
        }

        await using var conn = new SqlConnection(_cs);
        await conn.OpenAsync(cancellationToken).ConfigureAwait(false);

        const string sql = """
            SELECT
                c.CreditoId,
                c.PersonaId,
                c.OficinaId,
                o.Denominacion AS Oficina,
                NULLIF(LTRIM(RTRIM(o.Descripcion)), N'') AS OficinaDireccion,
                NULLIF(LTRIM(RTRIM(o.Telefono)), N'') AS OficinaTelefono,
                pr.Denominacion AS Producto,
                c.FormaPago,
                ISNULL(NULLIF(LTRIM(RTRIM(g.NombreCompleto)), N''), u.NombreUsuario) AS Analista,
                c.Estado,
                CAST(ISNULL(c.MontoCredito, 0) AS decimal(16, 2)) AS MontoCredito,
                ISNULL(c.NumeroCuotas, 0) AS NumeroCuotas,
                c.FechaDesembolso,
                c.FechaPrimerPago,
                c.FechaVencimiento
            FROM CREDITO.Credito AS c
            INNER JOIN MAESTRO.Oficina AS o ON o.OficinaId = c.OficinaId
            INNER JOIN CREDITO.Producto AS pr ON pr.ProductoId = c.ProductoId
            INNER JOIN MAESTRO.Usuario AS u ON u.UsuarioId = c.UsuarioRegId
            LEFT JOIN MAESTRO.Persona AS g ON g.PersonaId = u.PersonaId
            WHERE c.CreditoId = @CreditoId
              AND c.PersonaId = @PersonaId
              AND c.Estado IN ('DES', 'APR', 'PAG');
            """;

        var raw = await conn.QueryFirstOrDefaultAsync<CreditoDbRow>(
            new CommandDefinition(sql, new { CreditoId = creditoId, PersonaId = personaId }, cancellationToken: cancellationToken))
            .ConfigureAwait(false);

        if (raw is null) return null;

        var cuotasTask = estadoPlanPago.ListarPorCreditoAsync(creditoId, cancellationToken);
        var movsTask = movimientoCredito.ListarPorCreditoAsync(creditoId, cancellationToken);
        await Task.WhenAll(cuotasTask, movsTask).ConfigureAwait(false);

        var hoy = HoyPeru();
        var baseRow = ToBaseRow(raw);
        var resumen = PortalClienteResumenBuilder.BuildResumen(baseRow, cuotasTask.Result, hoy);
        var cuotasUi = PortalClienteResumenBuilder.MapCuotas(cuotasTask.Result, hoy);
        var pagosUi = PortalClienteResumenBuilder.MapPagos(movsTask.Result);

        var detalle = new PortalCreditoDetalleDto(
            resumen,
            baseRow.OficinaDireccion,
            baseRow.OficinaTelefono,
            cuotasUi,
            pagosUi);

        cache.Set(cacheKey, detalle, CacheTtl);
        return detalle;
    }

    public async Task<bool> PerteneceCreditoAClienteAsync(
        int personaId,
        int creditoId,
        CancellationToken cancellationToken = default)
    {
        Ensure();
        if (personaId < 1 || creditoId < 1) return false;

        await using var conn = new SqlConnection(_cs);
        await conn.OpenAsync(cancellationToken).ConfigureAwait(false);
        var exists = await conn.ExecuteScalarAsync<int>(
            new CommandDefinition(
                """
                SELECT COUNT(1)
                FROM CREDITO.Credito
                WHERE CreditoId = @CreditoId
                  AND PersonaId = @PersonaId
                  AND Estado IN ('DES', 'APR', 'PAG');
                """,
                new { CreditoId = creditoId, PersonaId = personaId },
                cancellationToken: cancellationToken)).ConfigureAwait(false);
        return exists > 0;
    }

    private static PortalCreditoBaseRow ToBaseRow(CreditoDbRow r) =>
        new(
            r.CreditoId,
            r.PersonaId,
            r.OficinaId,
            r.Oficina,
            r.OficinaDireccion,
            r.OficinaTelefono,
            r.Producto,
            MapModalidad(r.FormaPago),
            r.Analista,
            r.Estado,
            r.MontoCredito,
            r.NumeroCuotas,
            r.FechaDesembolso,
            r.FechaPrimerPago,
            r.FechaVencimiento);

    private static string MapModalidad(string? formaPago) =>
        (formaPago ?? string.Empty).Trim().ToUpperInvariant() switch
        {
            "D" => "Diario",
            "S" => "Semanal",
            "Q" => "Quincenal",
            "M" => "Mensual",
            var other => other,
        };

    private static DateTime HoyPeru()
    {
        try
        {
            var tz = TimeZoneInfo.FindSystemTimeZoneById(
                OperatingSystem.IsWindows() ? "SA Pacific Standard Time" : "America/Lima");
            return TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, tz).Date;
        }
        catch
        {
            return DateTime.UtcNow.AddHours(-5).Date;
        }
    }

    private void Ensure()
    {
        if (string.IsNullOrWhiteSpace(_cs))
            throw new InvalidOperationException("Configure CreditoDatabase:ConnectionString.");
    }

    private sealed class CreditoDbRow
    {
        public int CreditoId { get; init; }
        public int PersonaId { get; init; }
        public int OficinaId { get; init; }
        public string Oficina { get; init; } = string.Empty;
        public string? OficinaDireccion { get; init; }
        public string? OficinaTelefono { get; init; }
        public string Producto { get; init; } = string.Empty;
        public string? FormaPago { get; init; }
        public string? Analista { get; init; }
        public string Estado { get; init; } = string.Empty;
        public decimal MontoCredito { get; init; }
        public int NumeroCuotas { get; init; }
        public DateTime? FechaDesembolso { get; init; }
        public DateTime? FechaPrimerPago { get; init; }
        public DateTime? FechaVencimiento { get; init; }
    }
}
