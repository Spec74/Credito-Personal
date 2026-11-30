import type { BovedaListadoRow, RptMovimientoBovedaRow } from '../../../api/boveda'
import type { SaldoCajaSesionRow } from '../../../api/saldosCaja'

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
