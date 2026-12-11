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
