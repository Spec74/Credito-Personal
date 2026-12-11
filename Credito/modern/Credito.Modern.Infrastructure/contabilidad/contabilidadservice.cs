using System.Globalization;
using Credito.Modern.Application.Contabilidad;
using Credito.Modern.Domain.Contabilidad;
using Dapper;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Options;

namespace Credito.Modern.Infrastructure.Contabilidad;

public sealed partial class ContabilidadService(IOptions<SqlDatabaseOptions> options) : IContabilidadService
{
    private readonly string _cs = options.Value.ConnectionString;

    public async Task<ContabilidadResumenMensualDto> ObtenerResumenMensualAsync(
        string periodo,
        int? oficinaId,
        int? productoId,
        CancellationToken ct = default)
    {
        var (inicioMes, finMes) = ParsePeriodo(periodo);
        await using var cn = new SqlConnection(_cs);
        await cn.OpenAsync(ct).ConfigureAwait(false);

        var alcanceLabel = "Toda la red (Consolidado empresa)";
        if (oficinaId is >= 1)
        {
            alcanceLabel = await cn.QuerySingleOrDefaultAsync<string>(
                new CommandDefinition(
                    "SELECT Denominacion FROM MAESTRO.Oficina WHERE OficinaId = @oficinaId",
                    new { oficinaId },
                    cancellationToken: ct)).ConfigureAwait(false) ?? $"Oficina #{oficinaId}";
        }

        const string sql = """
            SELECT
                ISNULL((
                    SELECT SUM(c.MontoCredito)
                    FROM CREDITO.Credito c
                    WHERE CAST(c.FechaDesembolso AS date) BETWEEN @inicioMes AND @finMes
                      AND c.Estado <> 'ANU'
                      AND (@oficinaId IS NULL OR c.OficinaId = @oficinaId)
                      AND (@productoId IS NULL OR c.ProductoId = @productoId)
                ), 0) AS CapitalDesembolsado,
                ISNULL((
                    SELECT SUM(pd.Capital)
                    FROM CONTA.PagoDesglose pd
                    JOIN CREDITO.Credito c ON c.CreditoId = pd.CreditoId
                    WHERE pd.Periodo = @periodo
                      AND pd.EsReversion = 0
                      AND (@oficinaId IS NULL OR pd.OficinaId = @oficinaId)
                      AND (@productoId IS NULL OR c.ProductoId = @productoId)
                ), 0) AS CapitalRecuperado,
                ISNULL((
                    SELECT SUM(dd.ImporteDiario)
                    FROM CONTA.DevengoDiario dd
                    WHERE dd.Periodo = @periodo
                      AND dd.Estado = 'DEVENGADO'
                      AND (@oficinaId IS NULL OR dd.OficinaId = @oficinaId)
                      AND (@productoId IS NULL OR dd.ProductoId = @productoId)
                ), 0) AS InteresDevengadoMes,
                ISNULL((
                    SELECT SUM(pd.InteresDevengado + pd.InteresNoDevengado)
                    FROM CONTA.PagoDesglose pd
                    JOIN CREDITO.Credito c ON c.CreditoId = pd.CreditoId
                    WHERE pd.Periodo = @periodo
                      AND pd.EsReversion = 0
                      AND (@oficinaId IS NULL OR pd.OficinaId = @oficinaId)
                      AND (@productoId IS NULL OR c.ProductoId = @productoId)
                ), 0) AS InteresCobradoMes,
                ISNULL((
                    SELECT SUM(pd.Mora)
                    FROM CONTA.PagoDesglose pd
                    JOIN CREDITO.Credito c ON c.CreditoId = pd.CreditoId
                    WHERE pd.Periodo = @periodo
                      AND pd.EsReversion = 0
                      AND (@oficinaId IS NULL OR pd.OficinaId = @oficinaId)
                      AND (@productoId IS NULL OR c.ProductoId = @productoId)
                ), 0) AS MoraCobradaMes,
                ISNULL((
                    SELECT SUM(g.Total)
                    FROM CONTA.Gasto g
                    WHERE g.Periodo = @periodo
                      AND g.Estado = 'VIGENTE'
                      AND (@oficinaId IS NULL OR g.OficinaId = @oficinaId)
                ), 0) AS TotalGastosMes,
                ISNULL((
                    SELECT COUNT(DISTINCT dd.CreditoId)
                    FROM CONTA.DevengoDiario dd
                    WHERE dd.Periodo = @periodo
                      AND dd.Estado = 'DEVENGADO'
                      AND (@oficinaId IS NULL OR dd.OficinaId = @oficinaId)
                      AND (@productoId IS NULL OR dd.ProductoId = @productoId)
                ), 0) AS CreditosConDevengo,
                ISNULL((
                    SELECT COUNT(*)
                    FROM CONTA.PagoDesglose pd
                    WHERE pd.Periodo = @periodo
                      AND pd.AfectaPeriodoCerrado = 1
                      AND (@oficinaId IS NULL OR pd.OficinaId = @oficinaId)
                ), 0) AS IncidenciasAbiertas;
            """;

        var row = await cn.QuerySingleAsync(
            new CommandDefinition(sql, new { periodo, inicioMes, finMes, oficinaId, productoId }, cancellationToken: ct))
            .ConfigureAwait(false);

        const string sqlSaldos = """
            ;WITH DevAcum AS (
                SELECT dd.CreditoId, SUM(dd.ImporteDiario) AS DevengadoHastaCierre
                FROM CONTA.DevengoDiario dd
                WHERE dd.Periodo <= @periodo
                  AND dd.Estado = 'DEVENGADO'
                  AND (@oficinaId IS NULL OR dd.OficinaId = @oficinaId)
                  AND (@productoId IS NULL OR dd.ProductoId = @productoId)
                GROUP BY dd.CreditoId
            ),
            CobAcum AS (
                SELECT pd.CreditoId, SUM(pd.InteresDevengado + pd.InteresNoDevengado) AS CobradoHastaCierre
                FROM CONTA.PagoDesglose pd
                JOIN CREDITO.Credito c ON c.CreditoId = pd.CreditoId
                WHERE pd.Periodo <= @periodo
                  AND pd.EsReversion = 0
                  AND (@oficinaId IS NULL OR pd.OficinaId = @oficinaId)
                  AND (@productoId IS NULL OR c.ProductoId = @productoId)
                GROUP BY pd.CreditoId
            ),
            IntTotal AS (
                SELECT pp.CreditoId, SUM(ISNULL(pp.Interes, 0)) AS InteresContractual
                FROM CREDITO.PlanPago pp
                GROUP BY pp.CreditoId
            )
            SELECT
                ISNULL(SUM(CASE WHEN ISNULL(da.DevengadoHastaCierre, 0) - ISNULL(ca.CobradoHastaCierre, 0) > 0
                                THEN ISNULL(da.DevengadoHastaCierre, 0) - ISNULL(ca.CobradoHastaCierre, 0) ELSE 0 END), 0) AS InteresPorCobrarCierre,
                ISNULL(SUM(CASE WHEN ISNULL(it.InteresContractual, 0) - ISNULL(da.DevengadoHastaCierre, 0) > 0
                                THEN ISNULL(it.InteresContractual, 0) - ISNULL(da.DevengadoHastaCierre, 0) ELSE 0 END), 0) AS InteresFuturoCierre
            FROM DevAcum da
            LEFT JOIN CobAcum ca ON ca.CreditoId = da.CreditoId
            LEFT JOIN IntTotal it ON it.CreditoId = da.CreditoId;
            """;

        var saldos = await cn.QuerySingleAsync(
            new CommandDefinition(sqlSaldos, new { periodo, oficinaId, productoId }, cancellationToken: ct))
            .ConfigureAwait(false);

        var cierre = await cn.QueryFirstOrDefaultAsync<(string Estado, int Version)>(
            new CommandDefinition(
                """
                SELECT TOP (1) Estado, Version
                FROM CONTA.CierreMensual
                WHERE Periodo = @periodo
                  AND ((@oficinaId IS NULL AND OficinaId IS NULL) OR OficinaId = @oficinaId)
                ORDER BY Version DESC
                """,
                new { periodo, oficinaId },
                cancellationToken: ct)).ConfigureAwait(false);

        return new ContabilidadResumenMensualDto(
            Periodo: periodo,
            OficinaId: oficinaId,
            AlcanceLabel: alcanceLabel,
            CapitalDesembolsado: (decimal)row.CapitalDesembolsado,
            CapitalRecuperado: (decimal)row.CapitalRecuperado,
            InteresDevengadoMes: (decimal)row.InteresDevengadoMes,
            InteresCobradoMes: (decimal)row.InteresCobradoMes,
            InteresPorCobrarCierre: (decimal)saldos.InteresPorCobrarCierre,
            InteresFuturoCierre: (decimal)saldos.InteresFuturoCierre,
            MoraCobradaMes: (decimal)row.MoraCobradaMes,
            TotalGastosMes: (decimal)row.TotalGastosMes,
            EstadoCierre: string.IsNullOrEmpty(cierre.Estado) ? "ABIERTO" : cierre.Estado,
            VersionCierre: cierre.Version,
            CreditosConDevengo: (int)row.CreditosConDevengo,
            IncidenciasAbiertas: (int)row.IncidenciasAbiertas);
    }

    public async Task<ContabilidadCreditoDetallePageDto> ListarDetalleCreditosAsync(
        string periodo,
        int? oficinaId,
        int? productoId,
        int? analistaId,
        string? estado,
        string? buscar,
        int page,
        int pageSize,
        CancellationToken ct = default)
    {
        _ = ParsePeriodo(periodo);
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 10, 50000);
        var offset = (page - 1) * pageSize;
        var buscarLike = string.IsNullOrWhiteSpace(buscar) ? null : $"%{buscar.Trim()}%";

        await using var cn = new SqlConnection(_cs);
        await cn.OpenAsync(ct).ConfigureAwait(false);

        const string sql = """
            ;WITH Base AS (
                SELECT DISTINCT dd.CreditoId
                FROM CONTA.DevengoDiario dd
                WHERE dd.Periodo <= @periodo
                  AND dd.Estado = 'DEVENGADO'
                  AND (@oficinaId IS NULL OR dd.OficinaId = @oficinaId)
                  AND (@productoId IS NULL OR dd.ProductoId = @productoId)
            ),
            Detalle AS (
                SELECT
                    c.CreditoId,
                    ISNULL(NULLIF(LTRIM(RTRIM(p.NombreCompleto)), ''), CONCAT(p.ApePaterno, ' ', p.ApeMaterno, ', ', p.Nombre)) AS Cliente,
                    c.OficinaId,
                    o.Denominacion AS Agencia,
                    ISNULL(u.NombreUsuario, '') AS Analista,
                    c.ProductoId,
                    pr.Denominacion AS Producto,
                    c.FechaDesembolso,
                    CAST(c.FechaVencimiento AS datetime) AS FechaVencimiento,
                    ISNULL(c.MontoCredito, 0) AS CapitalInicial,
                    ISNULL(c.MontoCredito, 0) - ISNULL((
                        SELECT SUM(pd.Capital) FROM CONTA.PagoDesglose pd
                        WHERE pd.CreditoId = c.CreditoId AND pd.Periodo <= @periodo AND pd.EsReversion = 0
                    ), 0) AS CapitalSaldo,
                    ISNULL((SELECT SUM(ISNULL(pp.Interes, 0)) FROM CREDITO.PlanPago pp WHERE pp.CreditoId = c.CreditoId), 0) AS InteresContractual,
                    ISNULL((
                        SELECT SUM(dd.ImporteDiario) FROM CONTA.DevengoDiario dd
                        WHERE dd.CreditoId = c.CreditoId AND dd.Periodo < @periodo AND dd.Estado = 'DEVENGADO'
                    ), 0) AS DevengoAnterior,
                    ISNULL((
                        SELECT SUM(dd.ImporteDiario) FROM CONTA.DevengoDiario dd
                        WHERE dd.CreditoId = c.CreditoId AND dd.Periodo = @periodo AND dd.Estado = 'DEVENGADO'
                    ), 0) AS DevengoPeriodo,
                    ISNULL((
                        SELECT SUM(dd.ImporteDiario) FROM CONTA.DevengoDiario dd
                        WHERE dd.CreditoId = c.CreditoId AND dd.Periodo <= @periodo AND dd.Estado = 'DEVENGADO'
                    ), 0) AS DevengoAcumulado,
                    ISNULL((
                        SELECT SUM(pd.InteresDevengado + pd.InteresNoDevengado) FROM CONTA.PagoDesglose pd
                        WHERE pd.CreditoId = c.CreditoId AND pd.Periodo = @periodo AND pd.EsReversion = 0
                    ), 0) AS InteresCobradoPeriodo,
                    ISNULL((
                        SELECT SUM(pd.InteresDevengado + pd.InteresNoDevengado) FROM CONTA.PagoDesglose pd
                        WHERE pd.CreditoId = c.CreditoId AND pd.Periodo <= @periodo AND pd.EsReversion = 0
                    ), 0) AS InteresCobradoAcumulado,
                    ISNULL((
                        SELECT SUM(pd.Mora) FROM CONTA.PagoDesglose pd
                        WHERE pd.CreditoId = c.CreditoId AND pd.Periodo = @periodo AND pd.EsReversion = 0
                    ), 0) AS Mora,
                    ISNULL(c.MontoCondonacion, 0) AS Ajustes,
                    LTRIM(RTRIM(c.Estado)) AS Estado
                FROM Base b
                JOIN CREDITO.Credito c ON c.CreditoId = b.CreditoId
                JOIN MAESTRO.Persona p ON p.PersonaId = c.PersonaId
                JOIN MAESTRO.Oficina o ON o.OficinaId = c.OficinaId
                JOIN CREDITO.Producto pr ON pr.ProductoId = c.ProductoId
                LEFT JOIN MAESTRO.Usuario u ON u.UsuarioId = c.UsuarioRegId
                WHERE (@analistaId IS NULL OR c.UsuarioRegId = @analistaId)
                  AND (@estado IS NULL OR LTRIM(RTRIM(c.Estado)) = @estado)
                  AND (@buscarLike IS NULL OR CAST(c.CreditoId AS varchar(20)) LIKE @buscarLike
                       OR p.NombreCompleto LIKE @buscarLike OR o.Denominacion LIKE @buscarLike)
            )
            SELECT COUNT(*) FROM Detalle;

            ;WITH Base AS (
                SELECT DISTINCT dd.CreditoId
                FROM CONTA.DevengoDiario dd
                WHERE dd.Periodo <= @periodo
                  AND dd.Estado = 'DEVENGADO'
                  AND (@oficinaId IS NULL OR dd.OficinaId = @oficinaId)
                  AND (@productoId IS NULL OR dd.ProductoId = @productoId)
            ),
            Detalle AS (
                SELECT
                    c.CreditoId,
                    ISNULL(NULLIF(LTRIM(RTRIM(p.NombreCompleto)), ''), CONCAT(p.ApePaterno, ' ', p.ApeMaterno, ', ', p.Nombre)) AS Cliente,
                    c.OficinaId,
                    o.Denominacion AS Agencia,
                    ISNULL(u.NombreUsuario, '') AS Analista,
                    c.ProductoId,
                    pr.Denominacion AS Producto,
                    c.FechaDesembolso,
                    CAST(c.FechaVencimiento AS datetime) AS FechaVencimiento,
                    ISNULL(c.MontoCredito, 0) AS CapitalInicial,
                    ISNULL(c.MontoCredito, 0) - ISNULL((
                        SELECT SUM(pd.Capital) FROM CONTA.PagoDesglose pd
                        WHERE pd.CreditoId = c.CreditoId AND pd.Periodo <= @periodo AND pd.EsReversion = 0
                    ), 0) AS CapitalSaldo,
                    ISNULL((SELECT SUM(ISNULL(pp.Interes, 0)) FROM CREDITO.PlanPago pp WHERE pp.CreditoId = c.CreditoId), 0) AS InteresContractual,
                    ISNULL((
                        SELECT SUM(dd.ImporteDiario) FROM CONTA.DevengoDiario dd
                        WHERE dd.CreditoId = c.CreditoId AND dd.Periodo < @periodo AND dd.Estado = 'DEVENGADO'
                    ), 0) AS DevengoAnterior,
                    ISNULL((
                        SELECT SUM(dd.ImporteDiario) FROM CONTA.DevengoDiario dd
                        WHERE dd.CreditoId = c.CreditoId AND dd.Periodo = @periodo AND dd.Estado = 'DEVENGADO'
                    ), 0) AS DevengoPeriodo,
                    ISNULL((
                        SELECT SUM(dd.ImporteDiario) FROM CONTA.DevengoDiario dd
                        WHERE dd.CreditoId = c.CreditoId AND dd.Periodo <= @periodo AND dd.Estado = 'DEVENGADO'
                    ), 0) AS DevengoAcumulado,
                    ISNULL((
                        SELECT SUM(pd.InteresDevengado + pd.InteresNoDevengado) FROM CONTA.PagoDesglose pd
                        WHERE pd.CreditoId = c.CreditoId AND pd.Periodo = @periodo AND pd.EsReversion = 0
                    ), 0) AS InteresCobradoPeriodo,
                    ISNULL((
                        SELECT SUM(pd.InteresDevengado + pd.InteresNoDevengado) FROM CONTA.PagoDesglose pd
                        WHERE pd.CreditoId = c.CreditoId AND pd.Periodo <= @periodo AND pd.EsReversion = 0
                    ), 0) AS InteresCobradoAcumulado,
                    ISNULL((
                        SELECT SUM(pd.Mora) FROM CONTA.PagoDesglose pd
                        WHERE pd.CreditoId = c.CreditoId AND pd.Periodo = @periodo AND pd.EsReversion = 0
                    ), 0) AS Mora,
                    ISNULL(c.MontoCondonacion, 0) AS Ajustes,
                    LTRIM(RTRIM(c.Estado)) AS Estado
                FROM Base b
                JOIN CREDITO.Credito c ON c.CreditoId = b.CreditoId
                JOIN MAESTRO.Persona p ON p.PersonaId = c.PersonaId
                JOIN MAESTRO.Oficina o ON o.OficinaId = c.OficinaId
                JOIN CREDITO.Producto pr ON pr.ProductoId = c.ProductoId
                LEFT JOIN MAESTRO.Usuario u ON u.UsuarioId = c.UsuarioRegId
                WHERE (@analistaId IS NULL OR c.UsuarioRegId = @analistaId)
                  AND (@estado IS NULL OR LTRIM(RTRIM(c.Estado)) = @estado)
                  AND (@buscarLike IS NULL OR CAST(c.CreditoId AS varchar(20)) LIKE @buscarLike
                       OR p.NombreCompleto LIKE @buscarLike OR o.Denominacion LIKE @buscarLike)
            )
            SELECT
                CreditoId, Cliente, OficinaId, Agencia, Analista, ProductoId, Producto,
                FechaDesembolso, FechaVencimiento, CapitalInicial,
                CASE WHEN CapitalSaldo < 0 THEN 0 ELSE CapitalSaldo END AS CapitalSaldo,
                InteresContractual, DevengoAnterior, DevengoPeriodo, DevengoAcumulado,
                InteresCobradoPeriodo,
                CASE WHEN DevengoAcumulado - InteresCobradoAcumulado > 0 THEN DevengoAcumulado - InteresCobradoAcumulado ELSE 0 END AS InteresPorCobrarCierre,
                CASE WHEN InteresContractual - DevengoAcumulado > 0 THEN InteresContractual - DevengoAcumulado ELSE 0 END AS InteresFuturo,
                Mora, Ajustes, Estado
            FROM Detalle
            ORDER BY DevengoPeriodo DESC, CreditoId DESC
            OFFSET @offset ROWS FETCH NEXT @pageSize ROWS ONLY;
            """;

        using var multi = await cn.QueryMultipleAsync(
            new CommandDefinition(
                sql,
                new { periodo, oficinaId, productoId, analistaId, estado, buscarLike, offset, pageSize },
                cancellationToken: ct)).ConfigureAwait(false);

        var total = await multi.ReadSingleAsync<int>().ConfigureAwait(false);
        var items = (await multi.ReadAsync<ContabilidadCreditoDetalleRowDto>().ConfigureAwait(false)).ToList();

        return new ContabilidadCreditoDetallePageDto(items, total, page, pageSize);
    }

    public async Task<ContabilidadPagoDesglosePageDto> ListarCobradosAsync(
        string periodo,
        int? oficinaId,
        int page,
        int pageSize,
        CancellationToken ct = default)
    {
        _ = ParsePeriodo(periodo);
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 10, 200);
        var offset = (page - 1) * pageSize;

        await using var cn = new SqlConnection(_cs);
        await cn.OpenAsync(ct).ConfigureAwait(false);

        const string sql = """
            SELECT COUNT(*)
            FROM CONTA.PagoDesglose pd
            WHERE pd.Periodo = @periodo
              AND (@oficinaId IS NULL OR pd.OficinaId = @oficinaId);

            SELECT
                pd.PagoDesgloseId,
                pd.MovimientoCajaId,
                pd.CreditoId,
                ISNULL(NULLIF(LTRIM(RTRIM(p.NombreCompleto)), ''), CONCAT(p.ApePaterno, ' ', p.ApeMaterno, ', ', p.Nombre)) AS Cliente,
                o.Denominacion AS Agencia,
                CAST(pd.FechaEfectiva AS datetime) AS FechaEfectiva,
                pd.Capital,
                pd.InteresDevengado,
                pd.InteresNoDevengado,
                pd.Mora,
                pd.GastoAdm,
                pd.Igv,
                pd.SaldoAFavor,
                pd.Otros,
                pd.TotalRecibido,
                pd.EsReversion,
                pd.AfectaPeriodoCerrado
            FROM CONTA.PagoDesglose pd
            JOIN CREDITO.Credito c ON c.CreditoId = pd.CreditoId
            JOIN MAESTRO.Persona p ON p.PersonaId = c.PersonaId
            JOIN MAESTRO.Oficina o ON o.OficinaId = pd.OficinaId
            WHERE pd.Periodo = @periodo
              AND (@oficinaId IS NULL OR pd.OficinaId = @oficinaId)
            ORDER BY pd.FechaEfectiva DESC, pd.PagoDesgloseId DESC
            OFFSET @offset ROWS FETCH NEXT @pageSize ROWS ONLY;
            """;

        using var multi = await cn.QueryMultipleAsync(
            new CommandDefinition(sql, new { periodo, oficinaId, offset, pageSize }, cancellationToken: ct))
            .ConfigureAwait(false);

        var total = await multi.ReadSingleAsync<int>().ConfigureAwait(false);
        var items = (await multi.ReadAsync<ContabilidadPagoDesgloseRowDto>().ConfigureAwait(false)).ToList();
        return new ContabilidadPagoDesglosePageDto(items, total, page, pageSize);
    }

    public async Task<ContabilidadEjecutarProcesoResultDto> EjecutarProcesoPeriodoAsync(
        string periodo,
        int? oficinaId,
        int usuarioId,
        CancellationToken ct = default)
    {
        var (inicioMes, finMes) = ParsePeriodo(periodo);
        var inicioUtc = DateTime.UtcNow;

        await using var cn = new SqlConnection(_cs);
        await cn.OpenAsync(ct).ConfigureAwait(false);

        var estaCerrado = await cn.ExecuteScalarAsync<int>(
            new CommandDefinition(
                """
                SELECT COUNT(*)
                FROM CONTA.CierreMensual
                WHERE Periodo = @periodo
                  AND Estado = 'CERRADO'
                  AND ((@oficinaId IS NULL AND OficinaId IS NULL) OR OficinaId = @oficinaId)
                """,
                new { periodo, oficinaId },
                cancellationToken: ct)).ConfigureAwait(false) > 0;

        if (estaCerrado)
        {
            throw new InvalidOperationException($"El periodo {periodo} se encuentra CERRADO. Debe solicitar reapertura autorizada antes de reprocesar.");
        }

        // 1. Obtener créditos con vigencia traslapada con el periodo
        const string sqlCreditos = """
            SELECT
                c.CreditoId,
                c.OficinaId,
                c.ProductoId,
                CAST(c.FechaDesembolso AS date) AS FechaDesembolso,
                c.FechaVencimiento,
                ISNULL(c.MontoCredito, 0) AS CapitalInicial,
                ISNULL(c.Interes, 0) AS TasaAplicada,
                ISNULL((SELECT SUM(ISNULL(pp.Interes, 0)) FROM CREDITO.PlanPago pp WHERE pp.CreditoId = c.CreditoId), 0) AS InteresContractualTotal
            FROM CREDITO.Credito c
            WHERE c.Estado IN ('DES', 'PAG', 'REP')
              AND c.FechaDesembolso IS NOT NULL
              AND c.FechaVencimiento IS NOT NULL
              AND c.FechaVencimiento > CAST(c.FechaDesembolso AS date)
              AND CAST(c.FechaDesembolso AS date) <= @finMes
              AND c.FechaVencimiento >= @inicioMes
              AND (@oficinaId IS NULL OR c.OficinaId = @oficinaId);
            """;

        var creditos = (await cn.QueryAsync<CreditoSeedRow>(
            new CommandDefinition(sqlCreditos, new { inicioMes, finMes, oficinaId }, cancellationToken: ct))
            .ConfigureAwait(false)).ToList();

        var devengosInsertados = 0;
        var incidencias = 0;

        await using var tx = (SqlTransaction)await cn.BeginTransactionAsync(ct).ConfigureAwait(false);
        try
        {
            const string sqlInsertDevengo = """
                IF NOT EXISTS (
                    SELECT 1 FROM CONTA.DevengoDiario
                    WHERE CreditoId = @CreditoId AND Fecha = @Fecha AND Concepto = 'INTERES_ORDINARIO' AND Version = 1
                )
                BEGIN
                    INSERT INTO CONTA.DevengoDiario (
                        CreditoId, OficinaId, ProductoId, Fecha, Periodo, Concepto, Version,
                        SaldoBase, TasaAplicada, AcumuladoInterno, AcumuladoRedondeado, ImporteDiario,
                        MetodoDevengo, Estado
                    )
                    VALUES (
                        @CreditoId, @OficinaId, @ProductoId, @Fecha, @Periodo, 'INTERES_ORDINARIO', 1,
                        @SaldoBase, @TasaAplicada, @AcumuladoInterno, @AcumuladoRedondeado, @ImporteDiario,
                        'LINEAL', 'DEVENGADO'
                    );
                    SELECT 1;
                END
                ELSE SELECT 0;
                """;

            foreach (var cr in creditos)
            {
                if (cr.InteresContractualTotal <= 0m) continue;

                var lineas = DevengoCalculator.CalcularLineal(new CreditoDevengoInput(
                    cr.CreditoId,
                    cr.OficinaId,
                    cr.ProductoId,
                    DateOnly.FromDateTime(cr.FechaDesembolso),
                    DateOnly.FromDateTime(cr.FechaVencimiento),
                    cr.CapitalInicial,
                    cr.InteresContractualTotal,
                    MetodoDevengo.Lineal,
                    cr.TasaAplicada));

                foreach (var l in lineas.Where(x => x.Periodo == periodo))
                {
                    var inserted = await cn.ExecuteScalarAsync<int>(
                        new CommandDefinition(
                            sqlInsertDevengo,
                            new
                            {
                                l.CreditoId,
                                l.OficinaId,
                                l.ProductoId,
                                Fecha = l.Fecha.ToDateTime(TimeOnly.MinValue),
                                l.Periodo,
                                l.SaldoBase,
                                l.TasaAplicada,
                                l.AcumuladoInterno,
                                l.AcumuladoRedondeado,
                                l.ImporteDiario,
                            },
                            transaction: tx,
                            cancellationToken: ct)).ConfigureAwait(false);
                    devengosInsertados += inserted;
                }
            }

            // 2. Sincronizar descomposición de pagos (MovimientoCaja + PlanPago) del periodo
            const string sqlInsertPagos = """
                INSERT INTO CONTA.PagoDesglose (
                    MovimientoCajaId, CreditoId, OficinaId, Periodo, FechaEfectiva, FechaRegistro,
                    TipoPagoId, Capital, InteresDevengado, InteresNoDevengado, Mora, GastoAdm,
                    Igv, SaldoAFavor, Otros, TotalRecibido, EsReversion, AfectaPeriodoCerrado, UsuarioRegId
                )
                SELECT
                    mc.MovimientoCajaId,
                    c.CreditoId,
                    c.OficinaId,
                    @periodo,
                    CAST(mc.FechaReg AS date),
                    mc.FechaReg,
                    mc.TipoPagoId,
                    CAST(CASE WHEN ISNULL(ppAgg.Amort, 0) <= mc.ImportePago THEN ISNULL(ppAgg.Amort, 0) ELSE mc.ImportePago END AS DECIMAL(18,2)) AS Capital,
                    CAST(CASE WHEN ISNULL(ppAgg.Amort, 0) + ISNULL(ppAgg.Interes, 0) <= mc.ImportePago
                              THEN ISNULL(ppAgg.Interes, 0)
                              ELSE CASE WHEN mc.ImportePago - ISNULL(ppAgg.Amort, 0) > 0 THEN mc.ImportePago - ISNULL(ppAgg.Amort, 0) ELSE 0 END
                         END AS DECIMAL(18,2)) AS InteresDevengado,
                    CAST(0 AS DECIMAL(18,2)) AS InteresNoDevengado,
                    CAST(CASE WHEN ISNULL(ppAgg.Amort, 0) + ISNULL(ppAgg.Interes, 0) + ISNULL(ppAgg.Mora, 0) <= mc.ImportePago
                              THEN ISNULL(ppAgg.Mora, 0) ELSE 0 END AS DECIMAL(18,2)) AS Mora,
                    CAST(0 AS DECIMAL(18,2)) AS GastoAdm,
                    CAST(0 AS DECIMAL(18,2)) AS Igv,
                    CAST(0 AS DECIMAL(18,2)) AS SaldoAFavor,
                    CAST(
                        mc.ImportePago
                        - (CASE WHEN ISNULL(ppAgg.Amort, 0) <= mc.ImportePago THEN ISNULL(ppAgg.Amort, 0) ELSE mc.ImportePago END)
                        - (CASE WHEN ISNULL(ppAgg.Amort, 0) + ISNULL(ppAgg.Interes, 0) <= mc.ImportePago
                                THEN ISNULL(ppAgg.Interes, 0)
                                ELSE CASE WHEN mc.ImportePago - ISNULL(ppAgg.Amort, 0) > 0 THEN mc.ImportePago - ISNULL(ppAgg.Amort, 0) ELSE 0 END
                           END)
                        - (CASE WHEN ISNULL(ppAgg.Amort, 0) + ISNULL(ppAgg.Interes, 0) + ISNULL(ppAgg.Mora, 0) <= mc.ImportePago
                                THEN ISNULL(ppAgg.Mora, 0) ELSE 0 END)
                        AS DECIMAL(18,2)
                    ) AS Otros,
                    mc.ImportePago AS TotalRecibido,
                    0 AS EsReversion,
                    0 AS AfectaPeriodoCerrado,
                    @usuarioId
                FROM CREDITO.MovimientoCaja mc
                JOIN CREDITO.Credito c ON c.CreditoId = mc.CreditoId
                OUTER APPLY (
                    SELECT
                        SUM(ISNULL(pp.Amortizacion, 0)) AS Amort,
                        SUM(ISNULL(pp.Interes, 0)) AS Interes,
                        SUM(ISNULL(pp.ImporteMora, 0)) AS Mora
                    FROM CREDITO.PlanPago pp
                    WHERE pp.MovimientoCajaId = mc.MovimientoCajaId
                ) ppAgg
                WHERE mc.Estado = 1
                  AND mc.IndEntrada = 1
                  AND mc.CreditoId IS NOT NULL
                  AND mc.ImportePago > 0
                  AND CAST(mc.FechaReg AS date) BETWEEN @inicioMes AND @finMes
                  AND (@oficinaId IS NULL OR c.OficinaId = @oficinaId)
                  AND NOT EXISTS (
                      SELECT 1 FROM CONTA.PagoDesglose pd
                      WHERE pd.MovimientoCajaId = mc.MovimientoCajaId AND pd.EsReversion = 0
                  );
                """;

            var pagosDesglosados = await cn.ExecuteAsync(
                new CommandDefinition(sqlInsertPagos, new { periodo, inicioMes, finMes, oficinaId, usuarioId }, transaction: tx, cancellationToken: ct))
                .ConfigureAwait(false);

            // 3. Registrar bitácora de ejecución
            const string sqlBitacora = """
                INSERT INTO CONTA.BitacoraProceso (
                    Proceso, FechaObjetivo, OficinaId, InicioUtc, FinUtc,
                    RegistrosProcesados, Incidencias, Estado, Detalle, UsuarioId
                )
                VALUES (
                    'DEVENGO_Y_DESGLOSE', @finMes, @oficinaId, @inicioUtc, SYSUTCDATETIME(),
                    @registros, @incidencias, 'COMPLETADO', @detalle, @usuarioId
                );
                """;

            var detalle = $"Periodo {periodo}: {creditos.Count} créditos evaluados, {devengosInsertados} devengos nuevos, {pagosDesglosados} pagos desglosados.";
            await cn.ExecuteAsync(
                new CommandDefinition(
                    sqlBitacora,
                    new
                    {
                        finMes,
                        oficinaId,
                        inicioUtc,
                        registros = devengosInsertados + pagosDesglosados,
                        incidencias,
                        detalle,
                        usuarioId,
                    },
                    transaction: tx,
                    cancellationToken: ct)).ConfigureAwait(false);

            await tx.CommitAsync(ct).ConfigureAwait(false);

            return new ContabilidadEjecutarProcesoResultDto(
                Periodo: periodo,
                OficinaId: oficinaId,
                CreditosProcesados: creditos.Count,
                DevengosInsertados: devengosInsertados,
                PagosDesglosados: pagosDesglosados,
                Incidencias: incidencias,
                Estado: "COMPLETADO",
                Mensaje: detalle);
        }
        catch
        {
            await tx.RollbackAsync(ct).ConfigureAwait(false);
            throw;
        }
    }

    public async Task<IReadOnlyList<ContabilidadCierreMensualDto>> ListarCierresAsync(
        int? oficinaId,
        CancellationToken ct = default)
    {
        await using var cn = new SqlConnection(_cs);
        await cn.OpenAsync(ct).ConfigureAwait(false);

        const string sql = """
            SELECT
                cm.CierreMensualId,
                cm.Periodo,
                cm.OficinaId,
                ISNULL(o.Denominacion, 'Consolidado empresa') AS Agencia,
                cm.Version,
                cm.Estado,
                cm.CapitalDesembolsado,
                cm.CapitalRecuperado,
                cm.InteresDevengadoMes,
                cm.InteresCobradoMes,
                cm.InteresPorCobrarCierre,
                cm.InteresFuturoCierre,
                cm.MoraCobradaMes,
                cm.TotalGastosMes,
                cm.IncidenciasCount,
                cm.FechaCierre,
                cm.MotivoReapertura
            FROM CONTA.CierreMensual cm
            LEFT JOIN MAESTRO.Oficina o ON o.OficinaId = cm.OficinaId
            WHERE (@oficinaId IS NULL OR cm.OficinaId = @oficinaId)
            ORDER BY cm.Periodo DESC, cm.Version DESC, cm.OficinaId;
            """;

        return (await cn.QueryAsync<ContabilidadCierreMensualDto>(
            new CommandDefinition(sql, new { oficinaId }, cancellationToken: ct)).ConfigureAwait(false)).ToList();
    }

    public async Task<ContabilidadCierreMensualDto> CerrarPeriodoAsync(
        string periodo,
        int? oficinaId,
        int usuarioId,
        CancellationToken ct = default)
    {
        var resumen = await ObtenerResumenMensualAsync(periodo, oficinaId, null, ct).ConfigureAwait(false);
        if (string.Equals(resumen.EstadoCierre, "CERRADO", StringComparison.OrdinalIgnoreCase))
        {
            throw new InvalidOperationException($"El periodo {periodo} ya se encuentra CERRADO (versión {resumen.VersionCierre}).");
        }

        await using var cn = new SqlConnection(_cs);
        await cn.OpenAsync(ct).ConfigureAwait(false);

        var nextVersion = await cn.ExecuteScalarAsync<int>(
            new CommandDefinition(
                """
                SELECT ISNULL(MAX(Version), 0) + 1
                FROM CONTA.CierreMensual
                WHERE Periodo = @periodo
                  AND ((@oficinaId IS NULL AND OficinaId IS NULL) OR OficinaId = @oficinaId)
                """,
                new { periodo, oficinaId },
                cancellationToken: ct)).ConfigureAwait(false);

        const string sqlInsert = """
            INSERT INTO CONTA.CierreMensual (
                Periodo, OficinaId, Version, Estado,
                CapitalDesembolsado, CapitalRecuperado, InteresDevengadoMes, InteresCobradoMes,
                InteresPorCobrarCierre, InteresFuturoCierre, MoraCobradaMes, TotalGastosMes,
                IncidenciasCount, PreparadoPorUsuarioId, FechaPreparacion, AutorizadoPorUsuarioId, FechaCierre
            )
            OUTPUT INSERTED.CierreMensualId
            VALUES (
                @periodo, @oficinaId, @nextVersion, 'CERRADO',
                @CapitalDesembolsado, @CapitalRecuperado, @InteresDevengadoMes, @InteresCobradoMes,
                @InteresPorCobrarCierre, @InteresFuturoCierre, @MoraCobradaMes, @TotalGastosMes,
                @IncidenciasAbiertas, @usuarioId, SYSUTCDATETIME(), @usuarioId, SYSUTCDATETIME()
            );
            """;

        var cierreId = await cn.ExecuteScalarAsync<int>(
            new CommandDefinition(
                sqlInsert,
                new
                {
                    periodo,
                    oficinaId,
                    nextVersion,
                    resumen.CapitalDesembolsado,
                    resumen.CapitalRecuperado,
                    resumen.InteresDevengadoMes,
                    resumen.InteresCobradoMes,
                    resumen.InteresPorCobrarCierre,
                    resumen.InteresFuturoCierre,
                    resumen.MoraCobradaMes,
                    resumen.TotalGastosMes,
                    resumen.IncidenciasAbiertas,
                    usuarioId,
                },
                cancellationToken: ct)).ConfigureAwait(false);

        return new ContabilidadCierreMensualDto(
            cierreId,
            periodo,
            oficinaId,
            resumen.AlcanceLabel,
            nextVersion,
            "CERRADO",
            resumen.CapitalDesembolsado,
            resumen.CapitalRecuperado,
            resumen.InteresDevengadoMes,
            resumen.InteresCobradoMes,
            resumen.InteresPorCobrarCierre,
            resumen.InteresFuturoCierre,
            resumen.MoraCobradaMes,
            resumen.TotalGastosMes,
            resumen.IncidenciasAbiertas,
            DateTime.UtcNow,
            null);
    }

    public async Task<ContabilidadCierreMensualDto> ReabrirPeriodoAsync(
        string periodo,
        int? oficinaId,
        string motivo,
        int usuarioId,
        CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(motivo) || motivo.Trim().Length < 5)
        {
            throw new ArgumentException("Debe indicar un motivo de reapertura (mínimo 5 caracteres).", nameof(motivo));
        }

        await using var cn = new SqlConnection(_cs);
        await cn.OpenAsync(ct).ConfigureAwait(false);

        const string sql = """
            UPDATE TOP (1) cm
            SET cm.Estado = 'REABIERTO',
                cm.MotivoReapertura = @motivo,
                cm.ReabiertoPorUsuarioId = @usuarioId,
                cm.FechaReapertura = SYSUTCDATETIME()
            FROM CONTA.CierreMensual cm
            WHERE cm.CierreMensualId = (
                SELECT TOP (1) CierreMensualId
                FROM CONTA.CierreMensual
                WHERE Periodo = @periodo
                  AND Estado = 'CERRADO'
                  AND ((@oficinaId IS NULL AND OficinaId IS NULL) OR OficinaId = @oficinaId)
                ORDER BY Version DESC
            );
            """;

        var affected = await cn.ExecuteAsync(
            new CommandDefinition(sql, new { periodo, oficinaId, motivo = motivo.Trim(), usuarioId }, cancellationToken: ct))
            .ConfigureAwait(false);

        if (affected == 0)
        {
            throw new InvalidOperationException($"No existe un cierre CERRADO para el periodo {periodo} en el alcance indicado.");
        }

        var cierres = await ListarCierresAsync(oficinaId, ct).ConfigureAwait(false);
        return cierres.First(c => c.Periodo == periodo && c.OficinaId == oficinaId);
    }

    public async Task<IReadOnlyList<ContabilidadBitacoraRowDto>> ListarBitacoraAsync(
        int top,
        CancellationToken ct = default)
    {
        top = Math.Clamp(top, 10, 200);
        await using var cn = new SqlConnection(_cs);
        await cn.OpenAsync(ct).ConfigureAwait(false);

        return (await cn.QueryAsync<ContabilidadBitacoraRowDto>(
            new CommandDefinition(
                """
                SELECT TOP (@top)
                    BitacoraProcesoId, Proceso, CAST(FechaObjetivo AS datetime) AS FechaObjetivo,
                    OficinaId, InicioUtc, FinUtc, RegistrosProcesados, Incidencias, Estado, Detalle
                FROM CONTA.BitacoraProceso
                ORDER BY BitacoraProcesoId DESC
                """,
                new { top },
                cancellationToken: ct)).ConfigureAwait(false)).ToList();
    }

    private static (DateTime InicioMes, DateTime FinMes) ParsePeriodo(string periodo)
    {
        if (string.IsNullOrWhiteSpace(periodo) || periodo.Length != 6 ||
            !DateTime.TryParseExact(periodo + "01", "yyyyMMdd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var inicio))
        {
            throw new ArgumentException("El periodo debe tener formato YYYYMM (ej. 202612).", nameof(periodo));
        }

        var fin = inicio.AddMonths(1).AddDays(-1);
        return (inicio, fin);
    }

    private sealed class CreditoSeedRow
    {
        public int CreditoId { get; set; }
        public int OficinaId { get; set; }
        public int ProductoId { get; set; }
        public DateTime FechaDesembolso { get; set; }
        public DateTime FechaVencimiento { get; set; }
        public decimal CapitalInicial { get; set; }
        public decimal TasaAplicada { get; set; }
        public decimal InteresContractualTotal { get; set; }
    }
}
