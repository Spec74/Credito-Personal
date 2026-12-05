import { apiFetch } from './client'

export type ControlCobranzaCeldaEstado =
  | 'GRIS'
  | 'PENDIENTE'
  | 'VERDE'
  | 'AZUL'
  | 'AMARILLO'
  | 'ROJO'

export interface ControlCobranzaPermisos {
  puedeConsultar: boolean
  alcanceRed: boolean
  oficinaId: number
  oficina: string | null
}

export interface ControlCobranzaColumna {
  fecha: string
  diaSemana: string
  programable: boolean
}

export interface ControlCobranzaCelda {
  fecha: string
  estado: ControlCobranzaCeldaEstado | string
  planPagoId: number | null
  numero: number | null
  cuota: number | null
  aplicado: number | null
  pendiente: number | null
  fechaPago: string | null
  horaPago: string | null
}

export interface ControlCobranzaFila {
  creditoId: number
  personaId: number
  cliente: string
  documento: string | null
  oficinaId: number
  oficina: string | null
  gestorId: number
  gestor: string | null
  cuotaReferencia: number
  atrasoAcumulado: number
  rachaSinPago: number
  rachaIncumplimiento: number
  celdas: ControlCobranzaCelda[]
}

export interface ControlCobranzaAnalista {
  gestorId: number
  gestor: string | null
  programados: number
  cubiertos: number
  parciales: number
  sinPago: number
  programadoMonto: number
  cubiertoMonto: number
  pendienteMonto: number
  efectividadPct: number | null
}

export interface ControlCobranzaKpis {
  programados: number
  cubiertos: number
  parciales: number
  sinPago: number
  programadoMonto: number
  cubiertoMonto: number
  pendienteMonto: number
  efectividadPct: number | null
  creditos: number
  clientesUnicos: number
}

export interface ControlCobranzaDiariaResponse {
  ok: boolean
  fechaCorte: string
  fechaIni: string
  fechaFin: string
  generadoEn: string
  esCentral: boolean
  oficinaSesionId: number
  oficinaFiltro: number | null
  gestorFiltro: number | null
  kpis: ControlCobranzaKpis
  porAnalista: ControlCobranzaAnalista[]
  columnas: ControlCobranzaColumna[]
  filas: ControlCobranzaFila[]
  mensaje: string | null
}

export type ControlCobranzaFiltroEstado =
  | 'TODOS'
  | 'CUBIERTA'
  | 'PARCIAL'
  | 'SIN_PAGO'
  | 'RACHA_3'
  | 'ATRASO'

export function fetchControlCobranzaPermisos(): Promise<ControlCobranzaPermisos> {
  return apiFetch('/cobranzas/control-diario/permisos')
}

export function fetchControlCobranzaDiaria(params: {
  fechaCorte?: string
  fechaIni?: string
  fechaFin?: string
  dias?: 7 | 15 | 26
  oficinaId?: number
  gestorId?: number
}): Promise<ControlCobranzaDiariaResponse> {
  const q = new URLSearchParams()
  if (params.fechaCorte) q.set('fechaCorte', params.fechaCorte)
  if (params.fechaIni) q.set('fechaIni', params.fechaIni)
  if (params.fechaFin) q.set('fechaFin', params.fechaFin)
  if (params.dias) q.set('dias', String(params.dias))
  if (params.oficinaId != null && params.oficinaId >= 1) {
    q.set('oficinaId', String(params.oficinaId))
  }
  if (params.gestorId != null && params.gestorId >= 1) {
    q.set('gestorId', String(params.gestorId))
  }
  const qs = q.toString()
  return apiFetch(`/cobranzas/control-diario${qs ? `?${qs}` : ''}`)
}

export type CobranzaAlertaPrioridad = 'PREVENTIVO' | 'MODERADO' | 'ALTO' | 'CRITICO'
export type CobranzaAlertaEstado = 'ABIERTA' | 'EN_GESTION' | 'RESUELTA'

export interface CobranzaAlerta {
  cobranzaAlertaId: number
  creditoId: number
  personaId: number
  cliente: string
  documento: string | null
  oficinaId: number
  oficina: string | null
  gestorId: number | null
  gestor: string | null
  tipo: string
  prioridad: CobranzaAlertaPrioridad | string
  estado: CobranzaAlertaEstado | string
  fechaCorte: string
  rachaIncumplimiento: number
  rachaSinPago: number
  atrasoAcumulado: number
  responsableUsuarioId: number | null
  responsable: string | null
  fechaCompromiso: string | null
  comentario: string | null
  fechaAlta: string
  gestionesCount: number
}

export interface CobranzaAlertaGestion {
  cobranzaAlertaGestionId: number
  cobranzaAlertaId: number
  estadoAnterior: string
  estadoNuevo: string
  comentario: string
  fechaCompromiso: string | null
  evidenciaUrl: string | null
  fechaReg: string
  usuarioRegId: number
  usuarioReg: string | null
}

export interface CobranzaAlertaResumen {
  abiertas: number
  enGestion: number
  criticas: number
  altas: number
  totalActivas: number
}

export interface CobranzaAlertasResponse {
  ok: boolean
  fechaCorte: string
  resumen: CobranzaAlertaResumen
  alertas: CobranzaAlerta[]
  mensaje: string | null
}

export interface CobranzaAlertaSyncResult {
  ok: boolean
  creadas: number
  actualizadas: number
  autoResueltas: number
  activas: number
  fechaCorte: string
  mensaje: string | null
}

export interface CobranzaAlertaDetalleResponse {
  ok: boolean
  alerta: CobranzaAlerta
  gestiones: CobranzaAlertaGestion[]
}

function qsOficinaGestor(oficinaId?: number, gestorId?: number): URLSearchParams {
  const q = new URLSearchParams()
  if (oficinaId != null && oficinaId >= 1) q.set('oficinaId', String(oficinaId))
  if (gestorId != null && gestorId >= 1) q.set('gestorId', String(gestorId))
  return q
}

export function syncControlCobranzaAlertas(params: {
  fechaCorte?: string
  fechaIni?: string
  dias?: 7 | 15 | 26
  oficinaId?: number
  gestorId?: number
}): Promise<CobranzaAlertaSyncResult> {
  const q = qsOficinaGestor(params.oficinaId, params.gestorId)
  if (params.fechaCorte) q.set('fechaCorte', params.fechaCorte)
  if (params.fechaIni) q.set('fechaIni', params.fechaIni)
  if (params.dias) q.set('dias', String(params.dias))
  const qs = q.toString()
  return apiFetch(`/cobranzas/control-diario/alertas/sync${qs ? `?${qs}` : ''}`, {
    method: 'POST',
  })
}

export function fetchControlCobranzaAlertas(params: {
  fechaCorte?: string
  oficinaId?: number
  gestorId?: number
  prioridad?: string
  estado?: string
}): Promise<CobranzaAlertasResponse> {
  const q = qsOficinaGestor(params.oficinaId, params.gestorId)
  if (params.fechaCorte) q.set('fechaCorte', params.fechaCorte)
  if (params.prioridad) q.set('prioridad', params.prioridad)
  if (params.estado) q.set('estado', params.estado)
  const qs = q.toString()
  return apiFetch(`/cobranzas/control-diario/alertas${qs ? `?${qs}` : ''}`)
}

export function fetchControlCobranzaAlertaDetalle(
  alertaId: number,
): Promise<CobranzaAlertaDetalleResponse> {
  return apiFetch(`/cobranzas/control-diario/alertas/${alertaId}`)
}

export function postControlCobranzaAlertaGestion(
  alertaId: number,
  body: {
    estado: CobranzaAlertaEstado | string
    comentario: string
    fechaCompromiso?: string | null
    evidenciaUrl?: string | null
  },
): Promise<CobranzaAlertaDetalleResponse> {
  return apiFetch(`/cobranzas/control-diario/alertas/${alertaId}/gestiones`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}
