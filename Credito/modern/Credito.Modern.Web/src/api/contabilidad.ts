import { apiDownload, apiFetch } from './client'

export interface ContabilidadResumenMensual {
  periodo: string
  oficinaId: number | null
  alcanceLabel: string
  capitalDesembolsado: number
  capitalRecuperado: number
  interesDevengadoMes: number
  interesCobradoMes: number
  interesPorCobrarCierre: number
  interesFuturoCierre: number
  moraCobradaMes: number
  totalGastosMes: number
  estadoCierre: string
  versionCierre: number
  creditosConDevengo: number
  incidenciasAbiertas: number
}

export interface ContabilidadCreditoDetalleRow {
  creditoId: number
  cliente: string
  oficinaId: number
  agencia: string
  analista: string
  productoId: number
  producto: string
  fechaDesembolso: string | null
  fechaVencimiento: string | null
  capitalInicial: number
  capitalSaldo: number
  interesContractual: number
  devengoAnterior: number
  devengoPeriodo: number
  devengoAcumulado: number
  interesCobradoPeriodo: number
  interesPorCobrarCierre: number
  interesFuturo: number
  mora: number
  ajustes: number
  estado: string
}

export interface ContabilidadCreditoDetallePage {
  items: ContabilidadCreditoDetalleRow[]
  totalCount: number
  page: number
  pageSize: number
}

export interface ContabilidadPagoDesgloseRow {
  pagoDesgloseId: number
  movimientoCajaId: number
  creditoId: number
  cliente: string
  agencia: string
  fechaEfectiva: string
  capital: number
  interesDevengado: number
  interesNoDevengado: number
  mora: number
  gastoAdm: number
  igv: number
  saldoAFavor: number
  otros: number
  totalRecibido: number
  esReversion: boolean
  afectaPeriodoCerrado: boolean
}

export interface ContabilidadPagoDesglosePage {
  items: ContabilidadPagoDesgloseRow[]
  totalCount: number
  page: number
  pageSize: number
}

export interface ContabilidadEjecutarProcesoResult {
  periodo: string
  oficinaId: number | null
  creditosProcesados: number
  devengosInsertados: number
  pagosDesglosados: number
  incidencias: number
  estado: string
  mensaje: string
}

export interface ContabilidadCierreMensual {
  cierreMensualId: number
  periodo: string
  oficinaId: number | null
  agencia: string
  version: number
  estado: string
  capitalDesembolsado: number
  capitalRecuperado: number
  interesDevengadoMes: number
  interesCobradoMes: number
  interesPorCobrarCierre: number
  interesFuturoCierre: number
  moraCobradaMes: number
  totalGastosMes: number
  incidenciasCount: number
  fechaCierre: string | null
  motivoReapertura: string | null
}

export interface ContabilidadBitacoraRow {
  bitacoraProcesoId: number
  proceso: string
  fechaObjetivo: string
  oficinaId: number | null
  inicioUtc: string
  finUtc: string | null
  registrosProcesados: number
  incidencias: number
  estado: string
  detalle: string | null
}

export function fetchContabilidadResumen(params: {
  periodo: string
  sedeId?: number
  productoId?: number
}): Promise<ContabilidadResumenMensual> {
  const q = new URLSearchParams({ periodo: params.periodo })
  if (params.sedeId && params.sedeId >= 1) q.set('sedeId', String(params.sedeId))
  if (params.productoId && params.productoId >= 1) q.set('productoId', String(params.productoId))
  return apiFetch(`/contabilidad/resumen?${q}`)
}

export function fetchContabilidadDevengados(params: {
  periodo: string
  sedeId?: number
  productoId?: number
  estado?: string
  buscar?: string
  page?: number
  pageSize?: number
}): Promise<ContabilidadCreditoDetallePage> {
  const q = new URLSearchParams({
    periodo: params.periodo,
    page: String(params.page ?? 1),
    pageSize: String(params.pageSize ?? 25),
  })
  if (params.sedeId && params.sedeId >= 1) q.set('sedeId', String(params.sedeId))
  if (params.productoId && params.productoId >= 1) q.set('productoId', String(params.productoId))
  if (params.estado) q.set('estado', params.estado)
  if (params.buscar?.trim()) q.set('buscar', params.buscar.trim())
  return apiFetch(`/contabilidad/devengados?${q}`)
}

export function fetchContabilidadCobrados(params: {
  periodo: string
  sedeId?: number
  page?: number
  pageSize?: number
}): Promise<ContabilidadPagoDesglosePage> {
  const q = new URLSearchParams({
    periodo: params.periodo,
    page: String(params.page ?? 1),
    pageSize: String(params.pageSize ?? 25),
  })
  if (params.sedeId && params.sedeId >= 1) q.set('sedeId', String(params.sedeId))
  return apiFetch(`/contabilidad/cobrados?${q}`)
}

export function ejecutarContabilidadPeriodo(body: {
  periodo: string
  oficinaId?: number
}): Promise<ContabilidadEjecutarProcesoResult> {
  return apiFetch('/contabilidad/ejecutar-periodo', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

export function fetchContabilidadCierres(sedeId?: number): Promise<ContabilidadCierreMensual[]> {
  const q = new URLSearchParams()
  if (sedeId && sedeId >= 1) q.set('sedeId', String(sedeId))
  const suffix = q.toString() ? `?${q}` : ''
  return apiFetch(`/contabilidad/cierres${suffix}`)
}

export function cerrarContabilidadPeriodo(body: {
  periodo: string
  oficinaId?: number
}): Promise<ContabilidadCierreMensual> {
  return apiFetch('/contabilidad/cierres/cerrar', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

export function reabrirContabilidadPeriodo(body: {
  periodo: string
  oficinaId?: number
  motivo: string
}): Promise<ContabilidadCierreMensual> {
  return apiFetch('/contabilidad/cierres/reabrir', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

export function fetchContabilidadBitacora(top = 50): Promise<ContabilidadBitacoraRow[]> {
  return apiFetch(`/contabilidad/bitacora?top=${top}`)
}

// ---- Fase 2 ----

export interface ContabilidadAsientoDetalle {
  asientoDetalleId: number
  linea: number
  cuentaCodigo: string
  cuentaNombre: string
  centroCostoOficinaId: number
  debe: number
  haber: number
  referencia: string | null
}

export interface ContabilidadAsiento {
  asientoId: number
  oficinaId: number
  agencia: string
  periodo: string
  fechaContable: string
  origen: string
  glosa: string
  moneda: string
  totalDebe: number
  totalHaber: number
  estado: string
  detalles: ContabilidadAsientoDetalle[]
}

export interface ContabilidadConciliacion {
  periodo: string
  oficinaId: number | null
  alcanceLabel: string
  capitalInicial: number
  desembolsosMes: number
  amortizacionesMes: number
  capitalFinal: number
  interesPorCobrarInicial: number
  interesDevengadoMes: number
  interesCobradoMes: number
  interesPorCobrarFinal: number
  interesFuturoCierre: number
  auxiliarCobrosMes: number
  cajaCobrosMes: number
  diferenciaCobrosCaja: number
  auxiliarDesembolsosMes: number
  cajaDesembolsosMes: number
  diferenciaDesembolsosCaja: number
  todoCuadrado: boolean
}

export interface ContabilidadGasto {
  gastoId: number
  oficinaId: number
  agencia: string
  periodo: string
  proveedorRuc: string
  proveedorNombre: string
  tipoComprobante: string
  serieNumero: string
  fechaDevengo: string
  fechaPago: string | null
  cuentaCodigo: string
  baseImponible: number
  igv: number
  total: number
  esDeducibleTributario: boolean
  sustento: string | null
  asientoId: number | null
  estado: string
}

export interface ContabilidadReporteTributario {
  periodo: string
  oficinaId: number | null
  alcanceLabel: string
  regimenTributario: string
  tasaPagoCuentaRenta: number
  tasaIgv: number
  configuracionAprobada: boolean
  aprobadoPor: string | null
  ingresosFinancierosDevengados: number
  otrosIngresosGravables: number
  descuentosYAjustes: number
  basePagoCuentaRenta: number
  pagoCuentaRentaEstimado: number
  gastosContablesMes: number
  gastosDeduciblesMes: number
  gastosNoDeduciblesMes: number
  operacionesGravadasIgv: number
  operacionesNoGravadasIgv: number
  debitoFiscalIgv: number
  creditoFiscalIgv: number
  saldoIgvPagarOAplicar: number
  comprobantesGastoCount: number
}

export function generarAsientosPeriodo(body: {
  periodo: string
  oficinaId?: number
}): Promise<{ asientosGenerados: number; mensaje: string }> {
  return apiFetch('/contabilidad/asientos/generar', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

export function fetchContabilidadAsientos(periodo: string, sedeId?: number): Promise<ContabilidadAsiento[]> {
  const q = new URLSearchParams({ periodo })
  if (sedeId && sedeId >= 1) q.set('sedeId', String(sedeId))
  return apiFetch(`/contabilidad/asientos?${q}`)
}

export function fetchContabilidadConciliacion(periodo: string, sedeId?: number): Promise<ContabilidadConciliacion> {
  const q = new URLSearchParams({ periodo })
  if (sedeId && sedeId >= 1) q.set('sedeId', String(sedeId))
  return apiFetch(`/contabilidad/conciliacion?${q}`)
}

export function fetchContabilidadGastos(periodo: string, sedeId?: number): Promise<ContabilidadGasto[]> {
  const q = new URLSearchParams({ periodo })
  if (sedeId && sedeId >= 1) q.set('sedeId', String(sedeId))
  return apiFetch(`/contabilidad/gastos?${q}`)
}

export function registrarContabilidadGasto(body: {
  oficinaId: number
  proveedorRuc: string
  proveedorNombre: string
  tipoComprobante: string
  serieNumero: string
  fechaDevengo: string
  fechaPago?: string | null
  cuentaCodigo: string
  baseImponible: number
  igv: number
  esDeducibleTributario: boolean
  sustento?: string
}): Promise<ContabilidadGasto> {
  return apiFetch('/contabilidad/gastos', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

export function fetchContabilidadTributario(periodo: string, sedeId?: number): Promise<ContabilidadReporteTributario> {
  const q = new URLSearchParams({ periodo })
  if (sedeId && sedeId >= 1) q.set('sedeId', String(sedeId))
  return apiFetch(`/contabilidad/tributario?${q}`)
}

// ---- Fase 3 ----

export interface ContabilidadBalanceCuenta {
  cuentaCodigo: string
  denominacion: string
  tipoCuenta: string
  naturaleza: string
  debePeriodo: number
  haberPeriodo: number
  saldoDeudor: number
  saldoAcreedor: number
}

export interface ContabilidadEstadosFinancieros {
  periodo: string
  oficinaId: number | null
  alcanceLabel: string
  balanceComprobacion: ContabilidadBalanceCuenta[]
  totalDebe: number
  totalHaber: number
  totalSaldoDeudor: number
  totalSaldoAcreedor: number
  ingresosFinancieros: number
  ingresosMoratoriosYOtros: number
  totalIngresos: number
  totalGastosOperativos: number
  resultadoNetoPeriodo: number
  margenNetoPorcentaje: number
}

export function fetchContabilidadEstadosFinancieros(
  periodo: string,
  sedeId?: number,
): Promise<ContabilidadEstadosFinancieros> {
  const q = new URLSearchParams({ periodo })
  if (sedeId && sedeId >= 1) q.set('sedeId', String(sedeId))
  return apiFetch(`/contabilidad/estados-financieros?${q}`)
}

export function downloadContabilidadDevengadosCsv(params: {
  periodo: string
  sedeId?: number
  productoId?: number
}): Promise<void> {
  const q = new URLSearchParams({ periodo: params.periodo })
  if (params.sedeId && params.sedeId >= 1) q.set('sedeId', String(params.sedeId))
  if (params.productoId && params.productoId >= 1) q.set('productoId', String(params.productoId))
  return apiDownload(`/contabilidad/export/devengados-csv?${q}`, `contabilidad-devengados-${params.periodo}.csv`)
}
