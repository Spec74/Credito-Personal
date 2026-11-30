import type { BovedaListadoRow, RptMovimientoBovedaRow } from '../../../api/boveda'
import type { SaldoCajaSesionRow } from '../../../api/saldosCaja'
import { matchesSearchText, normalizeSearchText } from '../../../utils/normalizeSearch'

/** Etiquetas de negocio para códigos de BovedaMov (paridad SSD-04). */
export const COD_OPERACION_BOVEDA: Record<
  string,
  { label: string; sentido: 'entrada' | 'salida' | 'neutro' }
> = {
  TRE: { label: 'Entrada por transferencia', sentido: 'entrada' },
  TRS: { label: 'Salida por transferencia', sentido: 'salida' },
  ING: { label: 'Ingreso registrado', sentido: 'entrada' },
  EGR: { label: 'Egreso registrado', sentido: 'salida' },
  TBC: { label: 'A caja diaria', sentido: 'salida' },
  TBA: { label: 'A analista / embudo', sentido: 'salida' },
  TBB: { label: 'Entre medios (bancos)', sentido: 'neutro' },
  TBT: { label: 'A temporal', sentido: 'salida' },
  CCI: { label: 'A caja chica', sentido: 'salida' },
  APE: { label: 'Apertura / saldo inicial', sentido: 'entrada' },
  CIE: { label: 'Cierre', sentido: 'neutro' },
}

export function etiquetaCodOperacion(cod: string | null | undefined): string {
  const key = (cod ?? '').trim().toUpperCase()
  if (!key) return 'Sin código'
  return COD_OPERACION_BOVEDA[key]?.label ?? `Operación ${key}`
}

export function etiquetaTipoBoveda(tipo: string | null | undefined): string {
  const t = (tipo ?? '').trim().toUpperCase()
  if (t === 'PRI' || t === 'P') return 'Principal'
  if (t === 'TMP' || t === 'T') return 'Temporal'
  return tipo?.trim() || '—'
}

export type MovimientosKpis = {
  cantidad: number
  entradas: number
  salidas: number
  neto: number
  porCodigo: { codigo: string; label: string; cantidad: number; monto: number }[]
}

export function resumenMovimientos(
  rows: RptMovimientoBovedaRow[],
): MovimientosKpis {
  let entradas = 0
  let salidas = 0
  const byCode = new Map<string, { cantidad: number; monto: number }>()

  for (const row of rows) {
    const e = Number(row.entrada ?? 0)
    const s = Number(row.salida ?? 0)
    if (Number.isFinite(e)) entradas += e
    if (Number.isFinite(s)) salidas += s
    const cod = (row.codOperacion ?? '—').trim().toUpperCase() || '—'
    const prev = byCode.get(cod) ?? { cantidad: 0, monto: 0 }
    prev.cantidad += 1
    prev.monto += e > 0 ? e : s
    byCode.set(cod, prev)
  }

  const porCodigo = [...byCode.entries()]
    .map(([codigo, v]) => ({
      codigo,
      label: etiquetaCodOperacion(codigo),
      cantidad: v.cantidad,
      monto: v.monto,
    }))
    .sort((a, b) => b.cantidad - a.cantidad)

  return {
    cantidad: rows.length,
    entradas,
    salidas,
    neto: entradas - salidas,
    porCodigo,
  }
}

export function netoSesion(row: BovedaListadoRow): number {
  return Number(row.entradas ?? 0) - Number(row.salidas ?? 0)
}

export function cajasPendientesTre(rows: SaldoCajaSesionRow[]): number {
  return rows.filter((r) => !r.transBoveda).length
}

/** Nombre a mostrar: quien registró; si no, cajero. */
export function nombreResponsableMov(row: RptMovimientoBovedaRow): string {
  const reg = row.usuarioReg?.trim()
  if (reg) return reg
  const agente = row.agente?.trim()
  if (agente) return agente
  const caja = row.agenteCaja?.trim()
  if (caja) return caja
  return ''
}

/** Haystack preciso para buscador profesional de movimientos. */
export function haystackMovimiento(row: RptMovimientoBovedaRow): string {
  return [
    row.movimientoBovedaId,
    formatSafe(row.fechaReg),
    row.codOperacion,
    etiquetaCodOperacion(row.codOperacion),
    row.glosa,
    row.tipoPago,
    row.usuarioReg,
    row.agenteCaja,
    row.agente,
    nombreResponsableMov(row),
    row.entrada,
    row.salida,
  ]
    .filter((v) => v != null && v !== '')
    .join(' ')
}

function formatSafe(value: string | null | undefined): string {
  if (!value) return ''
  try {
    const d = new Date(value)
    if (Number.isNaN(d.getTime())) return value
    return d.toLocaleString('es-PE')
  } catch {
    return value
  }
}

/**
 * Búsqueda precisa: todos los tokens deben aparecer.
 * Si el query coincide exactamente con un responsable (normalizado),
 * exige match en el campo de responsable (evita falsos positivos en glosa).
 */
export function matchMovimientoBusqueda(
  row: RptMovimientoBovedaRow,
  query: string,
): boolean {
  const q = normalizeSearchText(query)
  if (!q) return true

  const responsable = normalizeSearchText(nombreResponsableMov(row))
  if (responsable && (responsable === q || responsable.includes(q))) {
    // Nombre de persona: aceptar si el responsable contiene el query completo
    // o todos los tokens del query están en el responsable.
    const tokens = q.split(/\s+/).filter(Boolean)
    if (tokens.every((t) => responsable.includes(t))) return true
  }

  return matchesSearchText(haystackMovimiento(row), query)
}

export function responsablesUnicos(
  rows: RptMovimientoBovedaRow[],
): { value: string; label: string }[] {
  const set = new Map<string, string>()
  for (const row of rows) {
    const name = nombreResponsableMov(row)
    if (!name) continue
    const key = normalizeSearchText(name)
    if (!set.has(key)) set.set(key, name)
  }
  return [...set.values()]
    .sort((a, b) => a.localeCompare(b, 'es'))
    .map((label) => ({ value: label, label }))
}
