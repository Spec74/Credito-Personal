import type {
  ProyeccionAnalistaEvaluado,
  ProyeccionGuardarItem,
  ProyeccionResultadoTipo,
} from '../../../api/proyecciones'
import { ApiError } from '../../../api/errors'

export type VistaTab = 'CUMPLIMIENTO' | 'REGISTRO' | 'HISTORIAL'

export interface DraftRow {
  usuarioId: number
  analista: string
  nombreUsuario: string
  metaMonto: number
  metaOperaciones: number
  vencidosMonto: number | null
  vencidosClientes: number | null
  retomantesCantidad: number | null
  retomantesMonto: number | null
  nuevosCantidad: number | null
  nuevosMonto: number | null
  observacion: string
}

export interface DraftTotals {
  metaMonto: number
  metaOperaciones: number
  vencidosMonto: number
  vencidosClientes: number
  retomantesCantidad: number
  retomantesMonto: number
  nuevosCantidad: number
  nuevosMonto: number
}

export function buildDraftRows(filas: ProyeccionAnalistaEvaluado[]): DraftRow[] {
  return filas.map((f) => ({
    usuarioId: f.usuarioId,
    analista: f.analista,
    nombreUsuario: f.nombreUsuario,
    metaMonto: f.metaMonto,
    metaOperaciones: f.metaOperaciones,
    vencidosMonto: f.vencidosMonto,
    vencidosClientes: f.vencidosClientes,
    retomantesCantidad: f.retomantesCantidad,
    retomantesMonto: f.retomantesMonto,
    nuevosCantidad: f.nuevosCantidad,
    nuevosMonto: f.nuevosMonto,
    observacion: f.observacion ?? '',
  }))
}

export function toGuardarDetalles(draft: DraftRow[]): ProyeccionGuardarItem[] {
  return draft.map((r) => ({
    usuarioId: r.usuarioId,
    metaMonto: Number(r.metaMonto) || 0,
    metaOperaciones: Math.max(0, Math.trunc(Number(r.metaOperaciones) || 0)),
    vencidosMonto: r.vencidosMonto,
    vencidosClientes: r.vencidosClientes,
    retomantesCantidad: r.retomantesCantidad,
    retomantesMonto: r.retomantesMonto,
    nuevosCantidad: r.nuevosCantidad,
    nuevosMonto: r.nuevosMonto,
    observacion: r.observacion.trim() || null,
  }))
}

export function computeDraftTotals(draft: DraftRow[]): DraftTotals {
  return draft.reduce<DraftTotals>(
    (acc, r) => ({
      metaMonto: acc.metaMonto + (Number(r.metaMonto) || 0),
      metaOperaciones: acc.metaOperaciones + (Number(r.metaOperaciones) || 0),
      vencidosMonto: acc.vencidosMonto + (Number(r.vencidosMonto) || 0),
      vencidosClientes: acc.vencidosClientes + (Number(r.vencidosClientes) || 0),
      retomantesCantidad: acc.retomantesCantidad + (Number(r.retomantesCantidad) || 0),
      retomantesMonto: acc.retomantesMonto + (Number(r.retomantesMonto) || 0),
      nuevosCantidad: acc.nuevosCantidad + (Number(r.nuevosCantidad) || 0),
      nuevosMonto: acc.nuevosMonto + (Number(r.nuevosMonto) || 0),
    }),
    {
      metaMonto: 0,
      metaOperaciones: 0,
      vencidosMonto: 0,
      vencidosClientes: 0,
      retomantesCantidad: 0,
      retomantesMonto: 0,
      nuevosCantidad: 0,
      nuevosMonto: 0,
    },
  )
}

export function formatPct(pct: number | null): string {
  return pct != null ? `${pct.toFixed(1)}%` : 'Sin meta'
}

export function resultadoBadgeMeta(res: ProyeccionResultadoTipo): { className: string; label: string } {
  switch (res) {
    case 'CUMPLE':
      return { className: 'proy-badge proy-badge--cumple', label: 'CUMPLE' }
    case 'PARCIAL':
      return { className: 'proy-badge proy-badge--parcial', label: 'PARCIAL' }
    case 'NO_CUMPLE':
      return { className: 'proy-badge proy-badge--nocumple', label: 'NO CUMPLE' }
    default:
      return { className: 'proy-badge proy-badge--sinmeta', label: 'SIN META' }
  }
}

export function accionHistorialMeta(accion: string): { color: string; label: string } {
  switch (accion.toUpperCase()) {
    case 'REGISTRO':
      return { color: 'blue', label: 'Registro inicial' }
    case 'MODIFICACION':
      return { color: 'geekblue', label: 'Modificación' }
    case 'CIERRE':
      return { color: 'gold', label: 'Cierre / Congelado' }
    case 'REAPERTURA':
      return { color: 'purple', label: 'Reapertura (Admin)' }
    case 'COPIA_ANTERIOR':
      return { color: 'cyan', label: 'Copia día anterior' }
    default:
      return { color: 'default', label: accion }
  }
}

export function apiErrorText(e: unknown, fallback: string): string {
  return e instanceof ApiError ? e.message : fallback
}
