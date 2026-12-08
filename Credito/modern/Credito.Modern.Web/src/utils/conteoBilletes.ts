import { moneyEquals, moneyGreater, roundMoney, sumMoney } from './money'

/** Denominaciones PEN en circulación (incl. moneda de 5 céntimos). */
export const CONTEO_DENOMINACIONES = [
  { name: 'd200', label: 'S/ 200', unit: 200 },
  { name: 'd100', label: 'S/ 100', unit: 100 },
  { name: 'd50', label: 'S/ 50', unit: 50 },
  { name: 'd20', label: 'S/ 20', unit: 20 },
  { name: 'd10', label: 'S/ 10', unit: 10 },
  { name: 'd5', label: 'S/ 5', unit: 5 },
  { name: 'd2', label: 'S/ 2', unit: 2 },
  { name: 'd1', label: 'S/ 1', unit: 1 },
  { name: 'c50', label: 'S/ 0.50', unit: 0.5 },
  { name: 'c20', label: 'S/ 0.20', unit: 0.2 },
  { name: 'c10', label: 'S/ 0.10', unit: 0.1 },
  { name: 'c5', label: 'S/ 0.05', unit: 0.05 },
] as const

export type ConteoDenomName = (typeof CONTEO_DENOMINACIONES)[number]['name']
export type ConteoFormValues = Record<ConteoDenomName, number>

export function sumarConteoBilletes(cantidades: Partial<ConteoFormValues>): number {
  return sumMoney(
    CONTEO_DENOMINACIONES.map((d) =>
      roundMoney(Math.max(0, Number(cantidades[d.name] ?? 0)) * d.unit),
    ),
  )
}

/** Regla de cierre: conteo >= efectivo tipado; sobrante = exceso (nunca negativo). */
export function evaluarConteoCierre(efectivoRequerido: number, conteoTotal: number) {
  const requerido = roundMoney(Math.max(0, efectivoRequerido))
  const total = roundMoney(Math.max(0, conteoTotal))
  const suficiente = !moneyGreater(requerido, total)
  const sobrante = suficiente ? Math.max(0, roundMoney(total - requerido)) : 0
  const faltante = suficiente ? 0 : Math.max(0, roundMoney(requerido - total))
  return { requerido, total, suficiente, sobrante, faltante, sinEfectivo: moneyEquals(requerido, 0) }
}

export const CONTEO_ZERO_VALUES = Object.fromEntries(
  CONTEO_DENOMINACIONES.map((d) => [d.name, 0]),
) as ConteoFormValues
