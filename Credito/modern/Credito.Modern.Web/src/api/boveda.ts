import { apiDownload, apiFetch } from './client'
import type { CajaDiarioOperacionResponse } from '../types/api'

export interface BovedaAbiertaDto {
  bovedaId: number
  oficinaId: number
  saldoInicial: number
  entradas: number
  salidas: number
  saldoFinal: number
  fechaIniOperacion: string
  fechaFinOperacion: string | null
  indCierre: boolean
  indTemporal: boolean
  sumaMedios?: number
  deltaMedios?: number
}

export interface RptMovimientoBovedaRow {
  movimientoBovedaId: number
  fechaReg: string
  codOperacion: string | null
  glosa: string | null
  entrada: number | null
  salida: number | null
  tipoPago: string | null
  /** Quien registró el asiento (BovedaMov.UsuarioRegId). */
  usuarioReg?: string | null
  /** Cajero de caja diaria vinculada (si aplica). */
  agenteCaja?: string | null
  /** Coalesce usuarioReg || agenteCaja (compat). */
  agente: string | null
}

export interface ResumenCuentaBovedaResponse {
  texto: string | null
}

export interface ExisteBovedaTemporalResponse {
  existe: boolean
}

export interface BovedaEstadoDinero {
  saldoBoveda: number
  montoCajaChica: number
  montoCajas: number
  montoPlanPagoPendiente: number
  creditoVencido: number
  vencidoMenor60: number
  vencidoMayor60: number
  vencidoIrrecuperable: number
  totalFondo: number
  efectivoOficina?: number
  /** Ledger bóveda principal abierta. */
  montoBovedaPrincipal?: number
  /** Ledger bóveda temporal abierta (0 si no hay). */
  montoBovedaTemporal?: number
}

export interface BovedaListadoRow {
  bovedaId: number
  tipo: string
  saldoInicial: number
  entradas: number
  salidas: number
  saldoFinal: number
  fechaIniOperacion: string
  fechaFinOperacion: string | null
  indCierre: boolean
}

export interface BovedaListadoResult {
  rows: BovedaListadoRow[]
  total: number
  page: number
  pageSize: number
}

export interface BovedaDestinoTransferencia {
  bovedaId: number
  oficinaId: number
  oficina: string
  saldoFinal: number
  fechaIniOperacion: string
  /** true = destino es la oficina Central (IndPrincipal). */
  indPrincipal?: boolean
}

export interface BovedaRedPosicion {
  oficinaId: number
  oficina: string
  indPrincipal: boolean
  bovedaId: number | null
  saldoInicial: number
  entradas: number
  salidas: number
  saldoFinal: number
  sumaMedios: number
  deltaMedios: number
  montoCajas: number
  montoCajaChica: number
  efectivoOficina: number
}

export function fetchBovedaRedPosicion(oficinaId: number): Promise<BovedaRedPosicion[]> {
  return apiFetch<BovedaRedPosicion[]>(
    `/credito/boveda-red-posicion?oficinaId=${oficinaId}`,
  )
}

export interface BovedaMedioSede {
  oficinaId: number
  oficina: string
  indPrincipal: boolean
  bovedaId: number | null
  monto: number
  esLegado: boolean
}

export interface BovedaMedioMarca {
  tipoPagoId: number
  marca: string
  variant: string
  total: number
  sedes: BovedaMedioSede[]
}

export interface BovedaMedioCapas {
  principal: number
  temporal: number
  cajasPendientes: number
}

export interface BovedaMediosRed {
  esCentral: boolean
  oficinaId: number
  oficina: string
  /** Posición operativa consolidada (PRI + TMP + caja pendiente). */
  marcas: BovedaMedioMarca[]
  /** Totales por capa de liquidez. */
  capas?: BovedaMedioCapas | null
  /** Cobros/saldos aún en caja (antes de TRE a bóveda). */
  enCajas?: BovedaMedioMarca[] | null
}

export function fetchBovedaMediosRed(oficinaId: number): Promise<BovedaMediosRed> {
  return apiFetch<BovedaMediosRed>(
    `/credito/boveda-medios-red?oficinaId=${oficinaId}`,
  )
}

/**
 * Saldo de medio para remesa/fondeo.
 * `disponible` = solo bóveda (paridad USP). `pendienteCaja` = cobros aún no TRE.
 */
export interface BovedaSaldoMedio {
  bovedaId: number
  oficinaId: number
  tipoPagoId: number
  /** Remesable ahora (ledger bóveda; = disponibleBoveda). */
  disponible: number
  disponibleBoveda: number
  /** En caja diaria con TransBoveda=0 (visible en Medios, no remesable). */
  pendienteCaja: number
  /** Suma vault de la familia Yape/Interbank; igual a disponible si no hay legado. */
  disponibleFamiliaBoveda: number
}

export function fetchBovedaSaldoMedio(
  bovedaId: number,
  tipoPagoId: number,
): Promise<BovedaSaldoMedio> {
  const q = new URLSearchParams({
    bovedaId: String(bovedaId),
    tipoPagoId: String(tipoPagoId),
  })
  return apiFetch<BovedaSaldoMedio>(`/credito/boveda-saldo-medio?${q}`)
}

export function fetchBovedaEstadoDinero(oficinaId: number): Promise<BovedaEstadoDinero> {
  return apiFetch<BovedaEstadoDinero>(
    `/credito/boveda-estado-dinero?oficinaId=${oficinaId}`,
  )
}

export function listarBovedasHistorial(
  oficinaId: number,
  page = 1,
  pageSize = 5,
): Promise<BovedaListadoResult> {
  return apiFetch<BovedaListadoResult>(
    `/credito/boveda-listar?oficinaId=${oficinaId}&page=${page}&pageSize=${pageSize}`,
  )
}

export interface ValidarCierreSaldosResponse {
  puedeCerrar: boolean
  mensaje: string
}

export function fetchBovedaAbierta(oficinaId: number): Promise<BovedaAbiertaDto> {
  return apiFetch<BovedaAbiertaDto>(
    `/credito/boveda-abierta?oficinaId=${oficinaId}`,
  )
}

export function fetchBovedasDestinoTransferencia(
  oficinaId: number,
): Promise<BovedaDestinoTransferencia[]> {
  return apiFetch<BovedaDestinoTransferencia[]>(
    `/credito/bovedas-destino-transferencia?oficinaId=${oficinaId}`,
  )
}

export interface BovedaTransferenciaPendiente {
  bovedaMovTempId: number
  monto: number
  oficinaOrigen: string
  descripcion: string | null
  usuarioReg: string
  fechaReg: string
}

export function fetchBovedaTransferenciasPendientes(
  bovedaId: number,
): Promise<BovedaTransferenciaPendiente[]> {
  return apiFetch<BovedaTransferenciaPendiente[]>(
    `/credito/boveda-transferencias-pendientes?bovedaId=${bovedaId}`,
  )
}

export function fetchExisteBovedaTemporal(
  oficinaId: number,
): Promise<ExisteBovedaTemporalResponse> {
  return apiFetch<ExisteBovedaTemporalResponse>(
    `/credito/existe-boveda-temporal?oficinaId=${oficinaId}`,
  )
}

export function fetchResumenCuentaBoveda(
  bovedaId: number,
): Promise<ResumenCuentaBovedaResponse> {
  return apiFetch<ResumenCuentaBovedaResponse>(
    `/credito/resumen-cuenta-boveda?bovedaId=${bovedaId}`,
  )
}

export function fetchRptMovimientoBoveda(
  bovedaId: number,
): Promise<RptMovimientoBovedaRow[]> {
  return apiFetch<RptMovimientoBovedaRow[]>(
    `/credito/rpt-movimiento-boveda?bovedaId=${bovedaId}`,
  )
}

export function downloadRptMovimientoBovedaCsv(bovedaId: number): Promise<void> {
  return apiDownload(
    `/credito/rpt-movimiento-boveda-csv?bovedaId=${bovedaId}`,
    'movimiento-boveda.csv',
  )
}

export function downloadMovimientoBovedaTicketPdf(
  movimientoBovedaId: number,
): Promise<void> {
  return apiDownload(
    `/credito/movimiento-boveda-ticket-pdf?movimientoBovedaId=${movimientoBovedaId}`,
    `ticket-boveda-${movimientoBovedaId}.pdf`,
  )
}

export function downloadRptMovimientoBovedaPdf(bovedaId: number): Promise<void> {
  return apiDownload(
    `/credito/rpt-movimiento-boveda-pdf?bovedaId=${bovedaId}`,
    'movimiento-boveda.pdf',
  )
}

export function fetchValidarCierreCajaChica(
  oficinaId: number,
): Promise<ValidarCierreSaldosResponse> {
  return apiFetch<ValidarCierreSaldosResponse>(
    `/credito/validar-cierre-caja-chica?oficinaId=${oficinaId}`,
  )
}

export function fetchValidarCierreSaldos(
  oficinaId: number,
): Promise<ValidarCierreSaldosResponse> {
  return apiFetch<ValidarCierreSaldosResponse>(
    `/credito/validar-cierre-saldos?oficinaId=${oficinaId}`,
  )
}

/** Paridad BovedaController.ValidarCierre (previo a cerrar bóveda principal). */
export function fetchValidarCierreBoveda(
  oficinaId: number,
): Promise<ValidarCierreSaldosResponse> {
  return apiFetch<ValidarCierreSaldosResponse>(
    `/credito/validar-cierre-boveda?oficinaId=${oficinaId}`,
  )
}

/** Previo a cerrar solo la temporal (cuadre temporal; cajas cerradas/enviadas). */
export function fetchValidarCierreBovedaTemporal(
  oficinaId: number,
): Promise<ValidarCierreSaldosResponse> {
  return apiFetch<ValidarCierreSaldosResponse>(
    `/credito/validar-cierre-boveda-temporal?oficinaId=${oficinaId}`,
  )
}

export interface BovedaMovOperacionResponse {
  movimientoBovedaId: number
  movimientoCajaId: number | null
}

export interface CajaAbiertaTransferenciaRow {
  cajaId: number
  cajaDiarioId: number
  etiqueta: string
  usuarioAsignadoId: number
  saldoFinal: number
}

export interface AsignarBovedaTemporalResponse {
  bovedaTemporalId: number | null
}

function postJson<T>(path: string, body: unknown): Promise<T> {
  return apiFetch<T>(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

export function ingresoEgresoBoveda(body: {
  oficinaId: number
  importe: number
  descripcion: string
  tipoOperacionId: number
  tipoPagoId: number
  /** Obligatoria si el medio es digital (Yape/Plin/banco). */
  fechaPagoTransferencia?: string | null
}): Promise<BovedaMovOperacionResponse> {
  return postJson('/credito/ingreso-egreso-boveda', body)
}

export function transferirBovedaCaja(body: {
  oficinaId: number
  cajaId: number
  importe: number
  descripcion: string
  tipoPagoOrigenId?: number
  tipoPagoDestinoId?: number
}): Promise<BovedaMovOperacionResponse> {
  return postJson('/credito/transferir-boveda-caja', {
    tipoPagoOrigenId: 1,
    tipoPagoDestinoId: 1,
    ...body,
  })
}

export function transferirBovedaAnalista(body: {
  oficinaId: number
  usuarioAnalistaId: number
  tipoPagoOrigenId: number
  importe: number
  descripcion: string
}): Promise<BovedaMovOperacionResponse> {
  return postJson('/credito/transferir-boveda-analista', body)
}

export interface TransferirBovedaBancosResponse {
  success: boolean
  mensaje: string
}

export function transferirBovedaBancos(body: {
  oficinaId: number
  tipoPagoOrigenId: number
  tipoPagoDestinoId: number
  importe: number
  glosa: string
}): Promise<TransferirBovedaBancosResponse> {
  return postJson('/credito/transferir-boveda-bancos', body)
}

export function cerrarBoveda(oficinaId: number): Promise<CajaDiarioOperacionResponse> {
  return postJson('/credito/cerrar-boveda', { oficinaId })
}

export function cerrarBovedaTemporal(
  oficinaId: number,
): Promise<CajaDiarioOperacionResponse> {
  return postJson('/credito/cerrar-boveda-temporal', { oficinaId })
}

export function transferirBoveda(body: {
  oficinaId: number
  bovedaInicioId: number
  bovedaDestinoId: number
  glosa: string
  monto: number
  /** Legado: un solo id (mapeo familia en servidor). Preferir origen+destino. */
  tipoPagoId?: number
  tipoPagoOrigenId?: number
  tipoPagoDestinoId?: number
}): Promise<CajaDiarioOperacionResponse> {
  const dual =
    body.tipoPagoOrigenId != null &&
    body.tipoPagoOrigenId > 0 &&
    body.tipoPagoDestinoId != null &&
    body.tipoPagoDestinoId > 0
  return postJson('/credito/transferir-boveda', {
    oficinaId: body.oficinaId,
    bovedaInicioId: body.bovedaInicioId,
    bovedaDestinoId: body.bovedaDestinoId,
    glosa: body.glosa,
    monto: body.monto,
    tipoPagoId: dual
      ? body.tipoPagoOrigenId
      : body.tipoPagoId && body.tipoPagoId > 0
        ? body.tipoPagoId
        : 1,
    tipoPagoOrigenId: dual ? body.tipoPagoOrigenId : 0,
    tipoPagoDestinoId: dual ? body.tipoPagoDestinoId : 0,
    flagAceptar: 0,
    bovedaMovTempId: 0,
  })
}

/** Anula leftover BovedaMovTemp. El USP solo entiende flag 2; no hay aceptación. */
export function anularTransferenciaPendienteBoveda(body: {
  oficinaId: number
  bovedaMovTempId: number
}): Promise<CajaDiarioOperacionResponse> {
  return postJson('/credito/transferir-boveda', {
    oficinaId: body.oficinaId,
    bovedaInicioId: 0,
    bovedaDestinoId: 0,
    glosa: '',
    monto: 0,
    bovedaMovTempId: body.bovedaMovTempId,
    flagAceptar: 2,
  })
}

export function asignarBovedaTemporal(body: {
  oficinaId: number
  importe: number
  descripcion: string
  usuarioId: number
  tipoPagoId?: number
}): Promise<AsignarBovedaTemporalResponse> {
  return postJson('/credito/asignar-boveda-temporal', body)
}

export function fetchCajasAbiertasTransferenciaBoveda(
  oficinaId: number,
): Promise<CajaAbiertaTransferenciaRow[]> {
  return apiFetch<CajaAbiertaTransferenciaRow[]>(
    `/credito/cajas-abiertas-transferencia-boveda?oficinaId=${oficinaId}`,
  )
}

/** Usuario activo para asignar bóveda temporal (usuarioId operativo, no personaId). */
export interface UsuarioBovedaBuscarItem {
  usuarioId: number
  personaId: number
  label: string
}

export function buscarUsuariosBoveda(term: string): Promise<UsuarioBovedaBuscarItem[]> {
  return apiFetch<UsuarioBovedaBuscarItem[]>(
    `/usuarios/buscar?term=${encodeURIComponent(term)}`,
  )
}

export function transferirCierreCajaChica(
  oficinaId: number,
): Promise<{ cajasTransferidas: number }> {
  return postJson('/credito/transferir-cierre-caja-chica', { oficinaId })
}

export function actualizarDatosPostCierreBoveda(
  oficinaId: number,
): Promise<void> {
  return postJson('/credito/actualizar-datos-post-cierre-boveda', { oficinaId })
}

/** Anular leftover inter-oficina (flagAceptar=2). No hay aceptación flag 1. */
