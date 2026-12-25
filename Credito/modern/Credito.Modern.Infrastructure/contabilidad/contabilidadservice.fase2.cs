using Credito.Modern.Application.Contabilidad;
using Dapper;
using Microsoft.Data.SqlClient;

namespace Credito.Modern.Infrastructure.Contabilidad;

public sealed partial class ContabilidadService
{
    public async Task<ContabilidadGenerarAsientosResultDto> GenerarAsientosPeriodoAsync(
        string periodo,
        int? oficinaId,
        int usuarioId,
        CancellationToken ct = default)
    {
        var (inicioMes, finMes) = ParsePeriodo(periodo);

        await using var cn = new SqlConnection(_cs);
        await cn.OpenAsync(ct).ConfigureAwait(false);

        var cerrado = await cn.ExecuteScalarAsync<int>(
            new CommandDefinition(
                """
                SELECT COUNT(*) FROM CONTA.CierreMensual
                WHERE Periodo = @periodo AND Estado = 'CERRADO'
                  AND ((@oficinaId IS NULL AND OficinaId IS NULL) OR OficinaId = @oficinaId)
                """,
                new { periodo, oficinaId },
                cancellationToken: ct)).ConfigureAwait(false) > 0;

        if (cerrado)
        {
            throw new InvalidOperationException($"El periodo {periodo} está CERRADO. Reabra el periodo antes de generar asientos.");
        }

        // Cargar mapa PCGE por RolAutomatico (cero códigos hardcodeados)
        var cuentas = (await cn.QueryAsync<(string RolAutomatico, string CuentaCodigo)>(
            new CommandDefinition(
                "SELECT RolAutomatico, CuentaCodigo FROM CONTA.PlanCuenta WHERE Estado = 1 AND RolAutomatico IS NOT NULL",
                cancellationToken: ct)).ConfigureAwait(false))
            .GroupBy(x => x.RolAutomatico, StringComparer.OrdinalIgnoreCase)
            .ToDictionary(g => g.Key, g => g.First().CuentaCodigo, StringComparer.OrdinalIgnoreCase);

        string Cuenta(string rol) =>
            cuentas.TryGetValue(rol, out var c)
                ? c
                : throw new InvalidOperationException($"Falta configurar una cuenta PCGE activa con RolAutomatico = '{rol}' en CONTA.PlanCuenta.");

        var ctaCaja = Cuenta("CAJA_BANCOS");
        var ctaPrestamos = Cuenta("PRESTAMOS_X_COBRAR");
        var ctaIntXCobrar = Cuenta("INTERESES_X_COBRAR");
        var ctaIngFin = Cuenta("INGRESOS_FINANCIEROS");
        var ctaMora = Cuenta("MORA_INGRESO");
        var ctaIgv = Cuenta("IGV_DEBITO");
        var ctaSaldoFavor = Cuenta("SALDO_A_FAVOR");
        var ctaGasto = Cuenta("GASTOS_OPERATIVOS");

        var oficinas = (await cn.QueryAsync<int>(
            new CommandDefinition(
                "SELECT OficinaId FROM MAESTRO.Oficina WHERE Estado = 1 AND (@oficinaId IS NULL OR OficinaId = @oficinaId) ORDER BY OficinaId",
                new { oficinaId },
                cancellationToken: ct)).ConfigureAwait(false)).ToList();

        var asientosGenerados = 0;
        var totalDebeGlobal = 0m;
        var totalHaberGlobal = 0m;

        await using var tx = (SqlTransaction)await cn.BeginTransactionAsync(ct).ConfigureAwait(false);
        try
        {
            foreach (var ofId in oficinas)
            {
                // 1) Asiento consolidado de DESEMBOLSOS del mes (idempotente por Origen + Periodo + OficinaId)
                var existeDes = await cn.ExecuteScalarAsync<int>(
                    new CommandDefinition(
                        "SELECT COUNT(*) FROM CONTA.Asiento WHERE Periodo = @periodo AND OficinaId = @ofId AND Origen = 'DESEMBOLSO' AND Estado = 'VIGENTE'",
                        new { periodo, ofId },
                        transaction: tx,
                        cancellationToken: ct)).ConfigureAwait(false) > 0;

                if (!existeDes)
                {
                    var montoDes = await cn.ExecuteScalarAsync<decimal>(
                        new CommandDefinition(
                            """
                            SELECT ISNULL(SUM(MontoCredito), 0)
                            FROM CREDITO.Credito
                            WHERE OficinaId = @ofId AND Estado <> 'ANU'
                              AND CAST(FechaDesembolso AS date) BETWEEN @inicioMes AND @finMes
                            """,
                            new { ofId, inicioMes, finMes },
                            transaction: tx,
                            cancellationToken: ct)).ConfigureAwait(false);

                    if (montoDes > 0m)
                    {
                        await InsertarAsientoAsync(
                            cn, tx, ofId, periodo, finMes, "DESEMBOLSO",
                            $"Desembolsos de capital del periodo {periodo} (Oficina #{ofId})",
                            usuarioId,
                            [(ctaPrestamos, montoDes, 0m, "Capital desembolsado"), (ctaCaja, 0m, montoDes, "Salida caja/bancos")],
                            ct).ConfigureAwait(false);
                        asientosGenerados++;
                        totalDebeGlobal += montoDes;
                        totalHaberGlobal += montoDes;
                    }
                }

                // 2) Asiento de DEVENGO del periodo (solo líneas sin AsientoId → nunca duplica)
                var montoDev = await cn.ExecuteScalarAsync<decimal>(
                    new CommandDefinition(
                        """
                        SELECT ISNULL(SUM(ImporteDiario), 0)
                        FROM CONTA.DevengoDiario
                        WHERE Periodo = @periodo AND OficinaId = @ofId AND Estado = 'DEVENGADO' AND AsientoId IS NULL
                        """,
                        new { periodo, ofId },
                        transaction: tx,
                        cancellationToken: ct)).ConfigureAwait(false);

                if (montoDev > 0m)
                {
                    var asientoId = await InsertarAsientoAsync(
                        cn, tx, ofId, periodo, finMes, "DEVENGO",
                        $"Intereses devengados del periodo {periodo} (Oficina #{ofId})",
                        usuarioId,
                        [(ctaIntXCobrar, montoDev, 0m, "Intereses por cobrar"), (ctaIngFin, 0m, montoDev, "Ingresos financieros devengados")],
                        ct).ConfigureAwait(false);

                    await cn.ExecuteAsync(
                        new CommandDefinition(
                            """
                            UPDATE CONTA.DevengoDiario
                            SET AsientoId = @asientoId
                            WHERE Periodo = @periodo AND OficinaId = @ofId AND Estado = 'DEVENGADO' AND AsientoId IS NULL
                            """,
                            new { asientoId, periodo, ofId },
                            transaction: tx,
                            cancellationToken: ct)).ConfigureAwait(false);

                    asientosGenerados++;
                    totalDebeGlobal += montoDev;
                    totalHaberGlobal += montoDev;
                }

                // 3) Asiento de COBROS del periodo (solo PagoDesglose sin AsientoId)
                var cob = await cn.QuerySingleAsync<(decimal Cap, decimal IntCob, decimal Mora, decimal Igv, decimal Favor, decimal Otros, decimal Total)>(
                    new CommandDefinition(
                        """
                        SELECT
                            ISNULL(SUM(Capital), 0) AS Cap,
                            ISNULL(SUM(InteresDevengado + InteresNoDevengado), 0) AS IntCob,
                            ISNULL(SUM(Mora), 0) AS Mora,
                            ISNULL(SUM(Igv), 0) AS Igv,
                            ISNULL(SUM(SaldoAFavor), 0) AS Favor,
                            ISNULL(SUM(Otros + GastoAdm), 0) AS Otros,
                            ISNULL(SUM(TotalRecibido), 0) AS Total
                        FROM CONTA.PagoDesglose
                        WHERE Periodo = @periodo AND OficinaId = @ofId AND EsReversion = 0 AND AsientoId IS NULL
                        """,
                        new { periodo, ofId },
                        transaction: tx,
                        cancellationToken: ct)).ConfigureAwait(false);

                if (cob.Total > 0m)
                {
                    var lineas = new List<(string Cuenta, decimal Debe, decimal Haber, string Ref)>
                    {
                        (ctaCaja, cob.Total, 0m, "Cobros recibidos caja/bancos"),
                    };
                    if (cob.Cap > 0m) lineas.Add((ctaPrestamos, 0m, cob.Cap, "Recuperación de capital"));
                    if (cob.IntCob > 0m) lineas.Add((ctaIntXCobrar, 0m, cob.IntCob, "Cobro de intereses devengados"));
                    if (cob.Mora > 0m) lineas.Add((ctaMora, 0m, cob.Mora, "Cobro de interés moratorio"));
                    if (cob.Igv > 0m) lineas.Add((ctaIgv, 0m, cob.Igv, "IGV débito fiscal"));
                    if (cob.Favor > 0m) lineas.Add((ctaSaldoFavor, 0m, cob.Favor, "Saldos a favor de clientes"));
                    if (cob.Otros > 0m) lineas.Add((ctaIngFin, 0m, cob.Otros, "Otros conceptos cobrados"));

                    var asientoId = await InsertarAsientoAsync(
                        cn, tx, ofId, periodo, finMes, "COBRO",
                        $"Cobranzas desglosadas del periodo {periodo} (Oficina #{ofId})",
                        usuarioId,
                        lineas,
                        ct).ConfigureAwait(false);

                    await cn.ExecuteAsync(
                        new CommandDefinition(
                            """
                            UPDATE CONTA.PagoDesglose
                            SET AsientoId = @asientoId
                            WHERE Periodo = @periodo AND OficinaId = @ofId AND EsReversion = 0 AND AsientoId IS NULL
                            """,
                            new { asientoId, periodo, ofId },
                            transaction: tx,
                            cancellationToken: ct)).ConfigureAwait(false);

                    asientosGenerados++;
                    totalDebeGlobal += cob.Total;
                    totalHaberGlobal += cob.Total;
                }

                // 4) Asiento de GASTOS del periodo sin AsientoId
                var gastos = await cn.QuerySingleAsync<(decimal BaseImp, decimal Igv, decimal Total)>(
                    new CommandDefinition(
                        """
                        SELECT ISNULL(SUM(BaseImponible), 0), ISNULL(SUM(Igv), 0), ISNULL(SUM(Total), 0)
                        FROM CONTA.Gasto
                        WHERE Periodo = @periodo AND OficinaId = @ofId AND Estado = 'VIGENTE' AND AsientoId IS NULL
                        """,
                        new { periodo, ofId },
                        transaction: tx,
                        cancellationToken: ct)).ConfigureAwait(false);

                if (gastos.Total > 0m)
                {
                    var lineasGasto = new List<(string Cuenta, decimal Debe, decimal Haber, string Ref)>
                    {
                        (ctaGasto, gastos.BaseImp, 0m, "Gastos operativos devengados"),
                    };
                    if (gastos.Igv > 0m) lineasGasto.Add((ctaIgv, gastos.Igv, 0m, "IGV crédito fiscal de compras"));
                    lineasGasto.Add((ctaCaja, 0m, gastos.Total, "Pago/provisión de gastos"));

                    var asientoId = await InsertarAsientoAsync(
                        cn, tx, ofId, periodo, finMes, "GASTO",
                        $"Gastos operativos del periodo {periodo} (Oficina #{ofId})",
                        usuarioId,
                        lineasGasto,
                        ct).ConfigureAwait(false);

                    await cn.ExecuteAsync(
                        new CommandDefinition(
                            """
                            UPDATE CONTA.Gasto
                            SET AsientoId = @asientoId
                            WHERE Periodo = @periodo AND OficinaId = @ofId AND Estado = 'VIGENTE' AND AsientoId IS NULL
                            """,
                            new { asientoId, periodo, ofId },
                            transaction: tx,
                            cancellationToken: ct)).ConfigureAwait(false);

                    asientosGenerados++;
                    totalDebeGlobal += gastos.Total;
                    totalHaberGlobal += gastos.Total;
                }
            }

            await tx.CommitAsync(ct).ConfigureAwait(false);

            return new ContabilidadGenerarAsientosResultDto(
                Periodo: periodo,
                OficinaId: oficinaId,
                AsientosGenerados: asientosGenerados,
                TotalDebe: totalDebeGlobal,
                TotalHaber: totalHaberGlobal,
                Mensaje: asientosGenerados > 0
                    ? $"Se generaron {asientosGenerados} asiento(s) cuadrados (Debe = Haber = S/ {totalDebeGlobal:N2})."
                    : "No hay movimientos pendientes de contabilizar en este periodo (idempotente).");
        }
        catch
        {
            await tx.RollbackAsync(ct).ConfigureAwait(false);
            throw;
        }
    }

    public async Task<IReadOnlyList<ContabilidadAsientoDto>> ListarAsientosAsync(
        string periodo,
        int? oficinaId,
        CancellationToken ct = default)
    {
        _ = ParsePeriodo(periodo);
        await using var cn = new SqlConnection(_cs);
        await cn.OpenAsync(ct).ConfigureAwait(false);

        const string sql = """
            SELECT
                a.AsientoId, a.OficinaId, o.Denominacion AS Agencia, a.Periodo,
                CAST(a.FechaContable AS datetime) AS FechaContable, a.Origen, a.Glosa,
                a.Moneda, a.TotalDebe, a.TotalHaber, a.Estado
            FROM CONTA.Asiento a
            JOIN MAESTRO.Oficina o ON o.OficinaId = a.OficinaId
            WHERE a.Periodo = @periodo
              AND (@oficinaId IS NULL OR a.OficinaId = @oficinaId)
            ORDER BY a.AsientoId DESC;

            SELECT
                d.AsientoId, d.AsientoDetalleId, d.Linea, d.CuentaCodigo,
                pc.Denominacion AS CuentaNombre, d.CentroCostoOficinaId,
                d.Debe, d.Haber, d.Referencia
            FROM CONTA.AsientoDetalle d
            JOIN CONTA.Asiento a ON a.AsientoId = d.AsientoId
            JOIN CONTA.PlanCuenta pc ON pc.CuentaCodigo = d.CuentaCodigo
            WHERE a.Periodo = @periodo
              AND (@oficinaId IS NULL OR a.OficinaId = @oficinaId)
            ORDER BY d.AsientoId, d.Linea;
            """;

        using var multi = await cn.QueryMultipleAsync(
            new CommandDefinition(sql, new { periodo, oficinaId }, cancellationToken: ct)).ConfigureAwait(false);

        var headers = (await multi.ReadAsync<AsientoHeaderRow>().ConfigureAwait(false)).ToList();
        var details = (await multi.ReadAsync<AsientoDetailRow>().ConfigureAwait(false))
            .GroupBy(d => d.AsientoId)
            .ToDictionary(
                g => g.Key,
                g => (IReadOnlyList<ContabilidadAsientoDetalleDto>)g.Select(x => new ContabilidadAsientoDetalleDto(
                    x.AsientoDetalleId, x.Linea, x.CuentaCodigo, x.CuentaNombre,
                    x.CentroCostoOficinaId, x.Debe, x.Haber, x.Referencia)).ToList());

        return headers.Select(h => new ContabilidadAsientoDto(
            h.AsientoId, h.OficinaId, h.Agencia, h.Periodo, h.FechaContable,
            h.Origen, h.Glosa, h.Moneda, h.TotalDebe, h.TotalHaber, h.Estado,
            details.TryGetValue(h.AsientoId, out var d) ? d : Array.Empty<ContabilidadAsientoDetalleDto>())).ToList();
    }

    public async Task<ContabilidadConciliacionDto> ObtenerConciliacionAsync(
        string periodo,
        int? oficinaId,
        CancellationToken ct = default)
    {
        var (inicioMes, finMes) = ParsePeriodo(periodo);
        var resumen = await ObtenerResumenMensualAsync(periodo, oficinaId, null, ct).ConfigureAwait(false);

        await using var cn = new SqlConnection(_cs);
        await cn.OpenAsync(ct).ConfigureAwait(false);

        const string sql = """
            SELECT
                ISNULL((
                    SELECT SUM(c.MontoCredito) FROM CREDITO.Credito c
                    WHERE CAST(c.FechaDesembolso AS date) < @inicioMes AND c.Estado <> 'ANU'
                      AND (@oficinaId IS NULL OR c.OficinaId = @oficinaId)
                ), 0) - ISNULL((
                    SELECT SUM(pd.Capital) FROM CONTA.PagoDesglose pd
                    WHERE pd.Periodo < @periodo AND pd.EsReversion = 0
                      AND (@oficinaId IS NULL OR pd.OficinaId = @oficinaId)
                ), 0) AS CapitalInicial,
                ISNULL((
                    SELECT SUM(dd.ImporteDiario) FROM CONTA.DevengoDiario dd
                    WHERE dd.Periodo < @periodo AND dd.Estado = 'DEVENGADO'
                      AND (@oficinaId IS NULL OR dd.OficinaId = @oficinaId)
                ), 0) - ISNULL((
                    SELECT SUM(pd.InteresDevengado + pd.InteresNoDevengado) FROM CONTA.PagoDesglose pd
                    WHERE pd.Periodo < @periodo AND pd.EsReversion = 0
                      AND (@oficinaId IS NULL OR pd.OficinaId = @oficinaId)
                ), 0) AS InteresPorCobrarInicial,
                ISNULL((
                    SELECT SUM(pd.TotalRecibido) FROM CONTA.PagoDesglose pd
                    WHERE pd.Periodo = @periodo AND pd.EsReversion = 0
                      AND (@oficinaId IS NULL OR pd.OficinaId = @oficinaId)
                ), 0) AS AuxiliarCobrosMes,
                ISNULL((
                    SELECT SUM(mc.ImportePago)
                    FROM CREDITO.MovimientoCaja mc
                    JOIN CREDITO.Credito c ON c.CreditoId = mc.CreditoId
                    WHERE mc.Estado = 1 AND mc.IndEntrada = 1 AND mc.CreditoId IS NOT NULL
                      AND CAST(mc.FechaReg AS date) BETWEEN @inicioMes AND @finMes
                      AND (@oficinaId IS NULL OR c.OficinaId = @oficinaId)
                ), 0) AS CajaCobrosMes,
                ISNULL((
                    SELECT SUM(mc.ImportePago)
                    FROM CREDITO.MovimientoCaja mc
                    JOIN CREDITO.Credito c ON c.CreditoId = mc.CreditoId
                    WHERE mc.Estado = 1 AND mc.IndEntrada = 0 AND mc.CreditoId IS NOT NULL
                      AND CAST(mc.FechaReg AS date) BETWEEN @inicioMes AND @finMes
                      AND (@oficinaId IS NULL OR c.OficinaId = @oficinaId)
                ), 0) AS CajaDesembolsosMes;
            """;

        var row = await cn.QuerySingleAsync(
            new CommandDefinition(sql, new { periodo, inicioMes, finMes, oficinaId }, cancellationToken: ct))
            .ConfigureAwait(false);

        var capIni = (decimal)row.CapitalInicial;
        var capFin = capIni + resumen.CapitalDesembolsado - resumen.CapitalRecuperado;
        var intIni = Math.Max(0m, (decimal)row.InteresPorCobrarInicial);
        var intFin = Math.Max(0m, intIni + resumen.InteresDevengadoMes - resumen.InteresCobradoMes);

        var auxCob = (decimal)row.AuxiliarCobrosMes;
        var cajaCob = (decimal)row.CajaCobrosMes;
        var difCob = auxCob - cajaCob;

        var auxDes = resumen.CapitalDesembolsado;
        var cajaDes = (decimal)row.CajaDesembolsosMes;
        var difDes = auxDes - cajaDes;

        return new ContabilidadConciliacionDto(
            Periodo: periodo,
            OficinaId: oficinaId,
            AlcanceLabel: resumen.AlcanceLabel,
            CapitalInicial: capIni,
            DesembolsosMes: resumen.CapitalDesembolsado,
            AmortizacionesMes: resumen.CapitalRecuperado,
            CapitalFinal: capFin,
            InteresPorCobrarInicial: intIni,
            InteresDevengadoMes: resumen.InteresDevengadoMes,
            InteresCobradoMes: resumen.InteresCobradoMes,
            InteresPorCobrarFinal: intFin,
            InteresFuturoCierre: resumen.InteresFuturoCierre,
            AuxiliarCobrosMes: auxCob,
            CajaCobrosMes: cajaCob,
            DiferenciaCobrosCaja: difCob,
            AuxiliarDesembolsosMes: auxDes,
            CajaDesembolsosMes: cajaDes,
            DiferenciaDesembolsosCaja: difDes,
            TodoCuadrado: difCob == 0m);
    }

    public async Task<IReadOnlyList<ContabilidadGastoDto>> ListarGastosAsync(
        string periodo,
        int? oficinaId,
        CancellationToken ct = default)
    {
        _ = ParsePeriodo(periodo);
        await using var cn = new SqlConnection(_cs);
        await cn.OpenAsync(ct).ConfigureAwait(false);

        const string sql = """
            SELECT
                g.GastoId, g.OficinaId, o.Denominacion AS Agencia, g.Periodo,
                g.ProveedorRuc, g.ProveedorNombre, g.TipoComprobante, g.SerieNumero,
                CAST(g.FechaDevengo AS datetime) AS FechaDevengo,
                CAST(g.FechaPago AS datetime) AS FechaPago,
                g.CuentaCodigo, g.BaseImponible, g.Igv, g.Total,
                g.EsDeducibleTributario, g.Sustento, g.AsientoId, g.Estado
            FROM CONTA.Gasto g
            JOIN MAESTRO.Oficina o ON o.OficinaId = g.OficinaId
            WHERE g.Periodo = @periodo
              AND (@oficinaId IS NULL OR g.OficinaId = @oficinaId)
            ORDER BY g.FechaDevengo DESC, g.GastoId DESC;
            """;

        return (await cn.QueryAsync<ContabilidadGastoDto>(
            new CommandDefinition(sql, new { periodo, oficinaId }, cancellationToken: ct)).ConfigureAwait(false)).ToList();
    }

    public async Task<ContabilidadGastoDto> RegistrarGastoAsync(
        ContabilidadRegistrarGastoRequest request,
        int usuarioId,
        CancellationToken ct = default)
    {
        if (request.OficinaId < 1) throw new ArgumentException("OficinaId inválido.");
        if (string.IsNullOrWhiteSpace(request.ProveedorRuc)) throw new ArgumentException("RUC/documento del proveedor es obligatorio.");
        if (string.IsNullOrWhiteSpace(request.ProveedorNombre)) throw new ArgumentException("Nombre del proveedor es obligatorio.");
        if (string.IsNullOrWhiteSpace(request.SerieNumero)) throw new ArgumentException("Serie y número de comprobante son obligatorios.");
        if (request.BaseImponible < 0m || request.Igv < 0m) throw new ArgumentException("Base imponible e IGV no pueden ser negativos.");

        var total = decimal.Round(request.BaseImponible + request.Igv, 2, MidpointRounding.AwayFromZero);
        var periodo = $"{request.FechaDevengo.Year:0000}{request.FechaDevengo.Month:00}";

        await using var cn = new SqlConnection(_cs);
        await cn.OpenAsync(ct).ConfigureAwait(false);

        var cuentaCodigo = string.IsNullOrWhiteSpace(request.CuentaCodigo) ? "6399" : request.CuentaCodigo.Trim();

        var cuentaExiste = await cn.ExecuteScalarAsync<int>(
            new CommandDefinition(
                "SELECT COUNT(1) FROM CONTA.PlanCuenta WHERE CuentaCodigo = @cuentaCodigo;",
                new { cuentaCodigo },
                cancellationToken: ct)).ConfigureAwait(false);
        if (cuentaExiste == 0)
        {
            throw new ArgumentException($"La cuenta contable {cuentaCodigo} no existe en el plan de cuentas.");
        }

        const string sql = """
            INSERT INTO CONTA.Gasto (
                OficinaId, Periodo, ProveedorRuc, ProveedorNombre, TipoComprobante, SerieNumero,
                FechaDevengo, FechaPago, CuentaCodigo, BaseImponible, Igv, Total,
                EsDeducibleTributario, Sustento, CajaChicaId, UsuarioRegId
            )
            OUTPUT INSERTED.GastoId
            VALUES (
                @OficinaId, @periodo, @ProveedorRuc, @ProveedorNombre, @TipoComprobante, @SerieNumero,
                @FechaDevengo, @FechaPago, @cuentaCodigo, @BaseImponible, @Igv, @total,
                @EsDeducibleTributario, @Sustento, @CajaChicaId, @usuarioId
            );
            """;

        var id = await cn.ExecuteScalarAsync<long>(
            new CommandDefinition(
                sql,
                new
                {
                    request.OficinaId,
                    periodo,
                    ProveedorRuc = request.ProveedorRuc.Trim(),
                    ProveedorNombre = request.ProveedorNombre.Trim(),
                    TipoComprobante = string.IsNullOrWhiteSpace(request.TipoComprobante) ? "FACTURA" : request.TipoComprobante.Trim().ToUpperInvariant(),
                    SerieNumero = request.SerieNumero.Trim().ToUpperInvariant(),
                    FechaDevengo = request.FechaDevengo.ToDateTime(TimeOnly.MinValue),
                    FechaPago = request.FechaPago?.ToDateTime(TimeOnly.MinValue),
                    cuentaCodigo,
                    BaseImponible = decimal.Round(request.BaseImponible, 2, MidpointRounding.AwayFromZero),
                    Igv = decimal.Round(request.Igv, 2, MidpointRounding.AwayFromZero),
                    total,
                    request.EsDeducibleTributario,
                    Sustento = request.Sustento?.Trim(),
                    request.CajaChicaId,
                    usuarioId,
                },
                cancellationToken: ct)).ConfigureAwait(false);

        var list = await ListarGastosAsync(periodo, request.OficinaId, ct).ConfigureAwait(false);
        return list.First(g => g.GastoId == id);
    }

    public async Task<ContabilidadReporteTributarioDto> ObtenerReporteTributarioAsync(
        string periodo,
        int? oficinaId,
        CancellationToken ct = default)
    {
        var resumen = await ObtenerResumenMensualAsync(periodo, oficinaId, null, ct).ConfigureAwait(false);
        await using var cn = new SqlConnection(_cs);
        await cn.OpenAsync(ct).ConfigureAwait(false);

        var cfg = await cn.QueryFirstOrDefaultAsync<ConfigFiscalRow>(
            new CommandDefinition(
                "SELECT TOP (1) RegimenTributario, TasaPagoCuentaRenta, TasaIgv, AprobadoPor FROM CONTA.ConfiguracionFiscal WHERE Estado = 1 ORDER BY Version DESC",
                cancellationToken: ct)).ConfigureAwait(false);

        var regimen = cfg?.RegimenTributario ?? "GENERAL";
        var tasaRenta = cfg?.TasaPagoCuentaRenta ?? 0.015m;
        var tasaIgv = cfg?.TasaIgv ?? 0.18m;

        const string sql = """
            SELECT
                ISNULL((
                    SELECT SUM(pd.GastoAdm + pd.Otros) FROM CONTA.PagoDesglose pd
                    WHERE pd.Periodo = @periodo AND pd.EsReversion = 0 AND (@oficinaId IS NULL OR pd.OficinaId = @oficinaId)
                ), 0) AS OtrosIngresos,
                ISNULL((
                    SELECT SUM(pd.Igv) FROM CONTA.PagoDesglose pd
                    WHERE pd.Periodo = @periodo AND pd.EsReversion = 0 AND (@oficinaId IS NULL OR pd.OficinaId = @oficinaId)
                ), 0) AS DebitoFiscalIgv,
                ISNULL((
                    SELECT SUM(g.BaseImponible) FROM CONTA.Gasto g
                    WHERE g.Periodo = @periodo AND g.Estado = 'VIGENTE' AND g.EsDeducibleTributario = 1
                      AND (@oficinaId IS NULL OR g.OficinaId = @oficinaId)
                ), 0) AS GastosDeducibles,
                ISNULL((
                    SELECT SUM(g.BaseImponible) FROM CONTA.Gasto g
                    WHERE g.Periodo = @periodo AND g.Estado = 'VIGENTE' AND g.EsDeducibleTributario = 0
                      AND (@oficinaId IS NULL OR g.OficinaId = @oficinaId)
                ), 0) AS GastosNoDeducibles,
                ISNULL((
                    SELECT SUM(g.Igv) FROM CONTA.Gasto g
                    WHERE g.Periodo = @periodo AND g.Estado = 'VIGENTE' AND g.EsDeducibleTributario = 1
                      AND (@oficinaId IS NULL OR g.OficinaId = @oficinaId)
                ), 0) AS CreditoFiscalIgv,
                ISNULL((
                    SELECT COUNT(*) FROM CONTA.Gasto g
                    WHERE g.Periodo = @periodo AND g.Estado = 'VIGENTE'
                      AND (@oficinaId IS NULL OR g.OficinaId = @oficinaId)
                ), 0) AS ComprobantesCount;
            """;

        var row = await cn.QuerySingleAsync(
            new CommandDefinition(sql, new { periodo, oficinaId }, cancellationToken: ct)).ConfigureAwait(false);

        var otrosGrav = resumen.MoraCobradaMes + (decimal)row.OtrosIngresos;
        var baseRenta = Math.Max(0m, resumen.InteresDevengadoMes + otrosGrav);
        var pagoCuenta = decimal.Round(baseRenta * tasaRenta, 2, MidpointRounding.AwayFromZero);

        var debitoIgv = (decimal)row.DebitoFiscalIgv;
        var creditoIgv = (decimal)row.CreditoFiscalIgv;
        var opGravadasIgv = tasaIgv > 0m ? decimal.Round(debitoIgv / tasaIgv, 2, MidpointRounding.AwayFromZero) : 0m;
        var opNoGravadasIgv = Math.Max(0m, baseRenta - opGravadasIgv);

        var gDed = (decimal)row.GastosDeducibles;
        var gNoDed = (decimal)row.GastosNoDeducibles;

        return new ContabilidadReporteTributarioDto(
            Periodo: periodo,
            OficinaId: oficinaId,
            AlcanceLabel: resumen.AlcanceLabel,
            RegimenTributario: regimen,
            TasaPagoCuentaRenta: tasaRenta,
            TasaIgv: tasaIgv,
            ConfiguracionAprobada: !string.IsNullOrWhiteSpace(cfg?.AprobadoPor),
            AprobadoPor: cfg?.AprobadoPor,
            IngresosFinancierosDevengados: resumen.InteresDevengadoMes,
            OtrosIngresosGravables: otrosGrav,
            DescuentosYAjustes: 0m,
            BasePagoCuentaRenta: baseRenta,
            PagoCuentaRentaEstimado: pagoCuenta,
            GastosContablesMes: gDed + gNoDed,
            GastosDeduciblesMes: gDed,
            GastosNoDeduciblesMes: gNoDed,
            OperacionesGravadasIgv: opGravadasIgv,
            OperacionesNoGravadasIgv: opNoGravadasIgv,
            DebitoFiscalIgv: debitoIgv,
            CreditoFiscalIgv: creditoIgv,
            SaldoIgvPagarOAplicar: debitoIgv - creditoIgv,
            ComprobantesGastoCount: (int)row.ComprobantesCount);
    }

    private static async Task<long> InsertarAsientoAsync(
        SqlConnection cn,
        SqlTransaction tx,
        int oficinaId,
        string periodo,
        DateTime fechaContable,
        string origen,
        string glosa,
        int usuarioId,
        IReadOnlyList<(string Cuenta, decimal Debe, decimal Haber, string Ref)> lineas,
        CancellationToken ct)
    {
        var totalDebe = lineas.Sum(l => l.Debe);
        var totalHaber = lineas.Sum(l => l.Haber);
        if (totalDebe != totalHaber || totalDebe <= 0m)
        {
            throw new InvalidOperationException($"Asiento descuadrado ({origen}): Debe {totalDebe} != Haber {totalHaber}.");
        }

        const string sqlCab = """
            INSERT INTO CONTA.Asiento (OficinaId, Periodo, FechaContable, Origen, Glosa, Moneda, TotalDebe, TotalHaber, Estado, UsuarioRegId)
            OUTPUT INSERTED.AsientoId
            VALUES (@oficinaId, @periodo, @fechaContable, @origen, @glosa, 'PEN', @totalDebe, @totalHaber, 'VIGENTE', @usuarioId);
            """;

        var asientoId = await cn.ExecuteScalarAsync<long>(
            new CommandDefinition(sqlCab, new { oficinaId, periodo, fechaContable, origen, glosa, totalDebe, totalHaber, usuarioId }, transaction: tx, cancellationToken: ct))
            .ConfigureAwait(false);

        const string sqlDet = """
            INSERT INTO CONTA.AsientoDetalle (AsientoId, Linea, CuentaCodigo, CentroCostoOficinaId, Debe, Haber, Referencia)
            VALUES (@asientoId, @linea, @cuenta, @oficinaId, @debe, @haber, @referencia);
            """;

        for (var i = 0; i < lineas.Count; i++)
        {
            var l = lineas[i];
            await cn.ExecuteAsync(
                new CommandDefinition(
                    sqlDet,
                    new { asientoId, linea = i + 1, cuenta = l.Cuenta, oficinaId, debe = l.Debe, haber = l.Haber, referencia = l.Ref },
                    transaction: tx,
                    cancellationToken: ct)).ConfigureAwait(false);
        }

        return asientoId;
    }

    private sealed class AsientoHeaderRow
    {
        public long AsientoId { get; set; }
        public int OficinaId { get; set; }
        public string Agencia { get; set; } = "";
        public string Periodo { get; set; } = "";
        public DateTime FechaContable { get; set; }
        public string Origen { get; set; } = "";
        public string Glosa { get; set; } = "";
        public string Moneda { get; set; } = "PEN";
        public decimal TotalDebe { get; set; }
        public decimal TotalHaber { get; set; }
        public string Estado { get; set; } = "";
    }

    private sealed class AsientoDetailRow
    {
        public long AsientoId { get; set; }
        public long AsientoDetalleId { get; set; }
        public int Linea { get; set; }
        public string CuentaCodigo { get; set; } = "";
        public string CuentaNombre { get; set; } = "";
        public int CentroCostoOficinaId { get; set; }
        public decimal Debe { get; set; }
        public decimal Haber { get; set; }
        public string? Referencia { get; set; }
    }

    private sealed class ConfigFiscalRow
    {
        public string RegimenTributario { get; set; } = "GENERAL";
        public decimal TasaPagoCuentaRenta { get; set; }
        public decimal TasaIgv { get; set; }
        public string? AprobadoPor { get; set; }
    }
}
