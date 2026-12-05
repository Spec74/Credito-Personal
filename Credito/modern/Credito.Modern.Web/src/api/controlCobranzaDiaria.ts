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
