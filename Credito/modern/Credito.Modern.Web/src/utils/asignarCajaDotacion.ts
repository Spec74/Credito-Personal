import { TIPO_PAGO_EFECTIVO, medioNombrePorItemId } from './tipoPago'

export type MedioDisponible = {
  tipoPagoId: number
  nombre: string
  monto: number
}

export type DotacionLinea = {
  key: string
  tipoPagoId: number | null
  monto: number | null
}

/** Medios no efectivo con saldo &gt; 0 (candidatos a dotación post-apertura). */
export function mediosDigitalesDotables(medios: MedioDisponible[]): MedioDisponible[] {
  return medios.filter(
    (m) => Number(m.tipoPagoId) !== TIPO_PAGO_EFECTIVO && Number(m.monto) > 0,
  )
}

export function efectivoDisponible(medios: MedioDisponible[], montoFallback?: number): number {
  const row = medios.find((m) => Number(m.tipoPagoId) === TIPO_PAGO_EFECTIVO)
  if (row) return Number(row.monto) || 0
  return Number(montoFallback) || 0
}

export function totalOtrosMedios(medios: MedioDisponible[]): number {
  return medios
    .filter((m) => Number(m.tipoPagoId) !== TIPO_PAGO_EFECTIVO)
    .reduce((acc, m) => acc + (Number(m.monto) || 0), 0)
}

export function etiquetaMedio(m: MedioDisponible): string {
  return (
    medioNombrePorItemId(Number(m.tipoPagoId)) ??
    (m.nombre?.trim() || `Tipo ${m.tipoPagoId}`)
  )
}

/**
 * Valida líneas de dotación digital (mismo medio 1:1 vía transferir-boveda-caja).
 * El efectivo de apertura se valida aparte contra `efectivoDisponible`.
 */
export function validarDotacionesDigitales(
  lineas: DotacionLinea[],
  medios: MedioDisponible[],
): string | null {
  const disponibles = new Map(
    mediosDigitalesDotables(medios).map((m) => [Number(m.tipoPagoId), Number(m.monto)]),
  )
  const usados = new Map<number, number>()

  for (const linea of lineas) {
    const tipo = linea.tipoPagoId == null ? null : Number(linea.tipoPagoId)
    const monto = linea.monto == null ? null : Number(linea.monto)
    if (tipo == null || !Number.isFinite(tipo) || tipo < 1) {
      return 'Elija el medio de cada dotación digital.'
    }
    if (tipo === TIPO_PAGO_EFECTIVO) {
      return 'El efectivo de apertura va en «Saldo inicial», no como dotación digital.'
    }
    if (monto == null || !Number.isFinite(monto) || monto <= 0) {
      return 'Cada dotación digital debe tener un monto mayor a cero.'
    }
    if (!disponibles.has(tipo)) {
      return `El medio ${etiquetaMedio({ tipoPagoId: tipo, nombre: '', monto: 0 })} no tiene saldo en bóveda.`
    }
    usados.set(tipo, (usados.get(tipo) ?? 0) + monto)
  }

  for (const [tipo, sum] of usados) {
    const max = disponibles.get(tipo) ?? 0
    if (sum > max + 0.001) {
      const nombre = etiquetaMedio({
        tipoPagoId: tipo,
        nombre: '',
        monto: max,
      })
      return `Saldo insuficiente de ${nombre}. Disponible S/ ${max.toFixed(2)}; solicitado S/ ${sum.toFixed(2)}.`
    }
  }

  return null
}

export function crearLineaDotacion(): DotacionLinea {
  return {
    key: `d-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    tipoPagoId: null,
    monto: null,
  }
}
