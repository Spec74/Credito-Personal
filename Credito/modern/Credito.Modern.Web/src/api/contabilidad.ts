import { apiFetch } from './client'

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
    body: JSON.stringify(body),
  })
}

export function fetchContabilidadBitacora(top = 50): Promise<ContabilidadBitacoraRow[]> {
  return apiFetch(`/contabilidad/bitacora?top=${top}`)
}
