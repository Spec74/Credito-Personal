import { apiDownload, apiFetch } from './client'

export interface CierreGerencialPermisos {
  puedeConsultar: boolean
  puedeGestionarMetas: boolean
}

export interface AvanceMetaGerencialRow {
  orden: number | null
  usuarioId: number
  nombreUsuario: string
  nombreCompleto: string
  asesor: string
  supervisor: string
  mercado: string
  tipoCartera: string
  periodo: string
  capitalBase: number | null
  metaCapitalCierre: number | null
  capitalActual: number
  diferenciaCapital: number | null
  cumplimientoCapitalPct: number | null
  estadoCapital: string
  clientesBase: number | null
  metaClientesActivosCierre: number | null
  clientesActivosActual: number
  diferenciaClientes: number | null
  cumplimientoClientesPct: number | null
  estadoClientes: string
  vencidosBaseComparable: number | null
  metaVencidosMaximoCierre: number | null
  vencidosActual: number
  margenVencidos: number | null
  estadoVencidos: string
  clientesVencidosActual: number
  metaRecuperacionVencidosMes: number | null
  recuperacionVencidosActual: number | null
  estadoRecuperacion: string
  metaConfigurada: boolean
  fechaCalculo: string
  avanceNoOficial: boolean
  clientesNuevosMes: number
  montoCobradoMes: number
  desembolsosMes: number
  nroOperacionesMes: number
  oficinaId: number
  oficina: string | null
}

export interface CierreGerencialAvance {
  periodo: string
  fechaCalculo: string | null
  avanceNoOficial: boolean
  total: number
  filas: AvanceMetaGerencialRow[]
  esCentral?: boolean
  oficinaId?: number
  oficina?: string | null
  /** Aviso operativo (p. ej. mes pasado sin cierre CER). */
  aviso?: string | null
}

export interface MetaGerencialRow {
  usuarioId: number
  nombreUsuario: string
  nombreCompleto: string
  periodo: string
  capitalBase: number
  clientesActivosBase: number
  vencidosBaseComparable: number | null
  metaCapitalCierre: number | null
  metaClientesActivosCierre: number | null
  metaVencidosMaximoCierre: number | null
  metaRecuperacionVencidosMes: number | null
  configurada: boolean
  periodoCerrado: boolean
  puedeEditar: boolean
  fechaLimiteEdicion: string
  tipoCartera: string
  orden: number | null
  oficinaId?: number
  oficina?: string | null
}

export interface CierreGerencialMetas {
  periodo: string
  periodoCerrado: boolean
  puedeEditar: boolean
  fechaLimiteEdicion: string | null
  metas: MetaGerencialRow[]
  esCentral?: boolean
  oficinaId?: number
  oficina?: string | null
}

function periodoQuery(periodo: string): string {
  // API espera DateTime; enviamos YYYY-MM-01
  const d = periodo.length >= 7 ? `${periodo.slice(0, 7)}-01` : periodo
  return encodeURIComponent(d)
}

export function fetchCierreGerencialPermisos(): Promise<CierreGerencialPermisos> {
  return apiFetch('/cierre-gerencial/permisos')
}

function sedeQuery(sedeId?: number | null): string {
  return sedeId != null && sedeId > 0 ? `&sedeId=${sedeId}` : ''
}

export function fetchCierreGerencialAvance(
  periodo: string,
  sedeId?: number | null,
): Promise<CierreGerencialAvance> {
  return apiFetch(`/cierre-gerencial/avance?periodo=${periodoQuery(periodo)}${sedeQuery(sedeId)}`)
}

export function fetchCierreGerencialMetas(
  periodo: string,
  sedeId?: number | null,
): Promise<CierreGerencialMetas> {
  return apiFetch(`/cierre-gerencial/metas?periodo=${periodoQuery(periodo)}${sedeQuery(sedeId)}`)
}

export function downloadCierreGerencialExcel(
  periodo: string,
  sedeId?: number | null,
): Promise<void> {
  const d = periodo.length >= 7 ? `${periodo.slice(0, 7)}-01` : periodo
  const stamp = d.replace(/-/g, '_')
  return apiDownload(
    `/cierre-gerencial/excel?periodo=${periodoQuery(periodo)}${sedeQuery(sedeId)}`,
    `cierre_gerencial_${stamp}.xlsx`,
  )
}

export function guardarCierreGerencialMetas(body: {
  periodo: string
  metas: Array<{
    usuarioId: number
    tipoCartera: string
    metaCapitalCierre: number | null
    metaClientesActivosCierre: number | null
    metaVencidosMaximoCierre: number | null
    metaRecuperacionVencidosMes: number | null
  }>
}): Promise<{ success: boolean; message: string; total: number }> {
  return apiFetch('/cierre-gerencial/metas', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}
