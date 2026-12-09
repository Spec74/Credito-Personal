import { apiDownload, apiFetch } from './client'

export type ProyeccionResultadoTipo = 'CUMPLE' | 'PARCIAL' | 'NO_CUMPLE' | 'SIN_META'
export type ProyeccionEstadoTipo = 'ABIERTA' | 'CERRADA'

export interface ProyeccionPermisos {
  puedeConsultar: boolean
  puedeEditar: boolean
  alcanceRed: boolean
  puedeReabrir: boolean
  oficinaId: number
  oficina: string | null
}

export interface CreditoAprobadoItem {
  creditoId: number
  personaId: number
  cliente: string
  documento: string | null
  montoCredito: number
  montoDesembolso: number
  estado: string
  fechaAprobacion: string
}

export interface ProyeccionAnalistaEvaluado {
  oficinaId: number
  oficina: string
  usuarioId: number
  nombreUsuario: string
  analista: string
  metaMonto: number
  aprobadoMonto: number
  porcentajeMonto: number | null
  metaOperaciones: number
  aprobadoOperaciones: number
  porcentajeOperaciones: number | null
  resultado: ProyeccionResultadoTipo
  vencidosMonto: number | null
  vencidosClientes: number | null
  retomantesCantidad: number | null
  retomantesMonto: number | null
  nuevosCantidad: number | null
  nuevosMonto: number | null
  observacion: string | null
  creditos: CreditoAprobadoItem[]
}

export interface ProyeccionResumenOficina {
  oficinaId: number
  oficina: string
  proyeccionDiariaId: number | null
  estado: ProyeccionEstadoTipo
  observacionBrechas: string | null
  usuarioReg: string | null
  fechaReg: string | null
  usuarioMod: string | null
  fechaMod: string | null
  usuarioCierre: string | null
  fechaCierre: string | null
  metaMonto: number
  aprobadoMonto: number
  porcentajeMonto: number | null
  metaOperaciones: number
  aprobadoOperaciones: number
  porcentajeOperaciones: number | null
  cumplen: number
  parciales: number
  noCumplen: number
  sinMeta: number
}

export interface ProyeccionKpis {
  metaMonto: number
  aprobadoMonto: number
  porcentajeMonto: number | null
  metaOperaciones: number
  aprobadoOperaciones: number
  porcentajeOperaciones: number | null
  totalAnalistas: number
  cumplen: number
  parciales: number
  noCumplen: number
  sinMeta: number
}

export interface ProyeccionHistorialItem {
  proyeccionDiariaHistorialId: number
  proyeccionDiariaId: number
  oficinaId: number
  oficina: string | null
  accion: string
  resumen: string
  usuarioId: number
  usuario: string
  fechaReg: string
}

export interface ProyeccionDiariaResponse {
  fecha: string
  alcanceRed: boolean
  oficinaSesionId: number
  oficinaFiltroId: number | null
  oficinaTitulo: string
  proyeccionDiariaId: number | null
  estado: ProyeccionEstadoTipo
  puedeEditarEstaVista: boolean
  observacionBrechas: string | null
  usuarioReg: string | null
  fechaReg: string | null
  usuarioMod: string | null
  fechaMod: string | null
  usuarioCierre: string | null
  fechaCierre: string | null
  generadoEn: string
  kpis: ProyeccionKpis
  porOficina: ProyeccionResumenOficina[]
  filas: ProyeccionAnalistaEvaluado[]
  historial: ProyeccionHistorialItem[]
}

export interface ProyeccionGuardarItem {
  usuarioId: number
  metaMonto: number
  metaOperaciones: number
  vencidosMonto: number | null
  vencidosClientes: number | null
  retomantesCantidad: number | null
  retomantesMonto: number | null
  nuevosCantidad: number | null
  nuevosMonto: number | null
  observacion: string | null
}

export interface ProyeccionGuardarResponse {
  proyeccionDiariaId: number
  oficinaId: number
  fecha: string
  estado: ProyeccionEstadoTipo
  analistasGuardados: number
  mensaje: string
}

export interface ProyeccionCopiarAnteriorResponse {
  proyeccionDiariaId: number
  fechaOrigen: string
  analistasCopiados: number
  mensaje: string
}

export function fetchProyeccionPermisos(): Promise<ProyeccionPermisos> {
  return apiFetch('/proyecciones/permisos')
}

export function fetchProyeccionDiaria(params: {
  fecha: string
  oficinaId?: number
}): Promise<ProyeccionDiariaResponse> {
  const q = new URLSearchParams()
  q.set('fecha', params.fecha)
  if (params.oficinaId != null && params.oficinaId >= 1) {
    q.set('oficinaId', String(params.oficinaId))
  }
  return apiFetch(`/proyecciones/diaria?${q}`)
}

export function guardarProyeccionDiaria(body: {
  fecha: string
  oficinaId?: number
  observacionBrechas: string | null
  detalles: ProyeccionGuardarItem[]
}): Promise<ProyeccionGuardarResponse> {
  return apiFetch('/proyecciones/diaria', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

export function cambiarEstadoProyeccionDiaria(
  estado: ProyeccionEstadoTipo,
  body: { fecha: string; oficinaId?: number; motivo?: string },
): Promise<ProyeccionGuardarResponse> {
  return apiFetch(`/proyecciones/diaria/estado?estado=${encodeURIComponent(estado)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

export function copiarProyeccionDiaAnterior(body: {
  fechaDestino: string
  oficinaId?: number
}): Promise<ProyeccionCopiarAnteriorResponse> {
  return apiFetch('/proyecciones/diaria/copiar-anterior', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

export function downloadProyeccionPdf(fecha: string, oficinaId?: number): Promise<void> {
  const q = new URLSearchParams({ fecha })
  if (oficinaId != null && oficinaId >= 1) q.set('oficinaId', String(oficinaId))
  return apiDownload(`/proyecciones/diaria/pdf?${q}`, `PROYECCION_DIARIA_${fecha}.pdf`)
}

export function downloadProyeccionExcel(fecha: string, oficinaId?: number): Promise<void> {
  const q = new URLSearchParams({ fecha })
  if (oficinaId != null && oficinaId >= 1) q.set('oficinaId', String(oficinaId))
  return apiDownload(`/proyecciones/diaria/excel?${q}`, `PROYECCION_DIARIA_${fecha}.xlsx`)
}
