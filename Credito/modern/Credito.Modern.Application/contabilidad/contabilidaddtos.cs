namespace Credito.Modern.Application.Contabilidad;

public sealed record ContabilidadResumenMensualDto(
    string Periodo,
    int? OficinaId,
    string AlcanceLabel,
    decimal CapitalDesembolsado,
    decimal CapitalRecuperado,
    decimal InteresDevengadoMes,
    decimal InteresCobradoMes,
    decimal InteresPorCobrarCierre,
    decimal InteresFuturoCierre,
    decimal MoraCobradaMes,
    decimal TotalGastosMes,
    string EstadoCierre,
    int VersionCierre,
    int CreditosConDevengo,
    int IncidenciasAbiertas);

public sealed record ContabilidadCreditoDetalleRowDto(
    int CreditoId,
    string Cliente,
    int OficinaId,
    string Agencia,
    string Analista,
    int ProductoId,
    string Producto,
    DateTime? FechaDesembolso,
    DateTime? FechaVencimiento,
    decimal CapitalInicial,
    decimal CapitalSaldo,
    decimal InteresContractual,
    decimal DevengoAnterior,
    decimal DevengoPeriodo,
    decimal DevengoAcumulado,
    decimal InteresCobradoPeriodo,
    decimal InteresPorCobrarCierre,
    decimal InteresFuturo,
    decimal Mora,
    decimal Ajustes,
    string Estado);

public sealed record ContabilidadCreditoDetallePageDto(
    IReadOnlyList<ContabilidadCreditoDetalleRowDto> Items,
    int TotalCount,
    int Page,
    int PageSize);

public sealed record ContabilidadPagoDesgloseRowDto(
    long PagoDesgloseId,
    int MovimientoCajaId,
    int CreditoId,
    string Cliente,
    string Agencia,
    DateTime FechaEfectiva,
    decimal Capital,
    decimal InteresDevengado,
    decimal InteresNoDevengado,
    decimal Mora,
    decimal GastoAdm,
    decimal Igv,
    decimal SaldoAFavor,
    decimal Otros,
    decimal TotalRecibido,
    bool EsReversion,
    bool AfectaPeriodoCerrado);

public sealed record ContabilidadPagoDesglosePageDto(
    IReadOnlyList<ContabilidadPagoDesgloseRowDto> Items,
    int TotalCount,
    int Page,
    int PageSize);

public sealed record ContabilidadEjecutarProcesoRequest(
    string Periodo,
    int? OficinaId = null);

public sealed record ContabilidadEjecutarProcesoResultDto(
    string Periodo,
    int? OficinaId,
    int CreditosProcesados,
    int DevengosInsertados,
    int PagosDesglosados,
    int Incidencias,
    string Estado,
    string Mensaje);

public sealed record ContabilidadCierreMensualDto(
    int CierreMensualId,
    string Periodo,
    int? OficinaId,
    string Agencia,
    int Version,
    string Estado,
    decimal CapitalDesembolsado,
    decimal CapitalRecuperado,
    decimal InteresDevengadoMes,
    decimal InteresCobradoMes,
    decimal InteresPorCobrarCierre,
    decimal InteresFuturoCierre,
    decimal MoraCobradaMes,
    decimal TotalGastosMes,
    int IncidenciasCount,
    DateTime? FechaCierre,
    string? MotivoReapertura);

public sealed record ContabilidadCerrarPeriodoRequest(
    string Periodo,
    int? OficinaId = null);

public sealed record ContabilidadReabrirPeriodoRequest(
    string Periodo,
    int? OficinaId,
    string Motivo);

public sealed record ContabilidadBitacoraRowDto(
    long BitacoraProcesoId,
    string Proceso,
    DateTime FechaObjetivo,
    int? OficinaId,
    DateTime InicioUtc,
    DateTime? FinUtc,
    int RegistrosProcesados,
    int Incidencias,
    string Estado,
    string? Detalle);

// ---- Fase 2: Asientos PCGE, Conciliación, Gastos y Reporte Tributario ----

public sealed record ContabilidadAsientoDetalleDto(
    long AsientoDetalleId,
    int Linea,
    string CuentaCodigo,
    string CuentaNombre,
    int CentroCostoOficinaId,
    decimal Debe,
    decimal Haber,
    string? Referencia);

public sealed record ContabilidadAsientoDto(
    long AsientoId,
    int OficinaId,
    string Agencia,
    string Periodo,
    DateTime FechaContable,
    string Origen,
    string Glosa,
    string Moneda,
    decimal TotalDebe,
    decimal TotalHaber,
    string Estado,
    IReadOnlyList<ContabilidadAsientoDetalleDto> Detalles);

public sealed record ContabilidadGenerarAsientosResultDto(
    string Periodo,
    int? OficinaId,
    int AsientosGenerados,
    decimal TotalDebe,
    decimal TotalHaber,
    string Mensaje);

public sealed record ContabilidadConciliacionDto(
    string Periodo,
    int? OficinaId,
    string AlcanceLabel,
    decimal CapitalInicial,
    decimal DesembolsosMes,
    decimal AmortizacionesMes,
    decimal CapitalFinal,
    decimal InteresPorCobrarInicial,
    decimal InteresDevengadoMes,
    decimal InteresCobradoMes,
    decimal InteresPorCobrarFinal,
    decimal InteresFuturoCierre,
    decimal AuxiliarCobrosMes,
    decimal CajaCobrosMes,
    decimal DiferenciaCobrosCaja,
    decimal AuxiliarDesembolsosMes,
    decimal CajaDesembolsosMes,
    decimal DiferenciaDesembolsosCaja,
    bool TodoCuadrado);

public sealed record ContabilidadGastoDto(
    long GastoId,
    int OficinaId,
    string Agencia,
    string Periodo,
    string ProveedorRuc,
    string ProveedorNombre,
    string TipoComprobante,
    string SerieNumero,
    DateTime FechaDevengo,
    DateTime? FechaPago,
    string CuentaCodigo,
    decimal BaseImponible,
    decimal Igv,
    decimal Total,
    bool EsDeducibleTributario,
    string? Sustento,
    long? AsientoId,
    string Estado);

public sealed record ContabilidadRegistrarGastoRequest(
    int OficinaId,
    string ProveedorRuc,
    string ProveedorNombre,
    string TipoComprobante,
    string SerieNumero,
    DateOnly FechaDevengo,
    DateOnly? FechaPago,
    string CuentaCodigo,
    decimal BaseImponible,
    decimal Igv,
    bool EsDeducibleTributario,
    string? Sustento,
    int? CajaChicaId = null);

public sealed record ContabilidadReporteTributarioDto(
    string Periodo,
    int? OficinaId,
    string AlcanceLabel,
    string RegimenTributario,
    decimal TasaPagoCuentaRenta,
    decimal TasaIgv,
    bool ConfiguracionAprobada,
    string? AprobadoPor,
    decimal IngresosFinancierosDevengados,
    decimal OtrosIngresosGravables,
    decimal DescuentosYAjustes,
    decimal BasePagoCuentaRenta,
    decimal PagoCuentaRentaEstimado,
    decimal GastosContablesMes,
    decimal GastosDeduciblesMes,
    decimal GastosNoDeduciblesMes,
    decimal OperacionesGravadasIgv,
    decimal OperacionesNoGravadasIgv,
    decimal DebitoFiscalIgv,
    decimal CreditoFiscalIgv,
    decimal SaldoIgvPagarOAplicar,
    int ComprobantesGastoCount);

// ---- Fase 3: Estados Financieros (Balance de Comprobación / Mayor / Estado de Resultados) ----

public sealed record ContabilidadBalanceCuentaDto(
    string CuentaCodigo,
    string Denominacion,
    string TipoCuenta,
    string Naturaleza,
    decimal DebePeriodo,
    decimal HaberPeriodo,
    decimal SaldoDeudor,
    decimal SaldoAcreedor);

public sealed record ContabilidadEstadosFinancierosDto(
    string Periodo,
    int? OficinaId,
    string AlcanceLabel,
    IReadOnlyList<ContabilidadBalanceCuentaDto> BalanceComprobacion,
    decimal TotalDebe,
    decimal TotalHaber,
    decimal TotalSaldoDeudor,
    decimal TotalSaldoAcreedor,
    decimal IngresosFinancieros,
    decimal IngresosMoratoriosYOtros,
    decimal TotalIngresos,
    decimal TotalGastosOperativos,
    decimal ResultadoNetoPeriodo,
    decimal MargenNetoPorcentaje);
