import { apiFetch } from './client'

export interface CajaParaAsignarRow {
  cajaId: number
  denominacion: string
  cajeroId?: number | null
  cajeroNombre?: string | null
}

export interface AsignarCajaResult {
  cajaDiarioId: number | null
  esCajaChica: boolean
  /** Caja física abierta; sirve para encadenar transferir-boveda-caja. */
  cajaId: number
}

export interface BovedaMedioDisponibleItem {
  tipoPagoId: number
  nombre: string
  monto: number
}

export interface MontoBovedaAsignacion {
  /** Efectivo (TipoPagoId=1) disponible para el saldo inicial de apertura. */
  monto: number
  /** True = hay bóveda temporal abierta → el SI de caja sale de esa temporal. */
  esBovedaTemporal: boolean
  /** Desglose por medio de la misma fuente (efectivo + digitales con saldo). */
  medios: BovedaMedioDisponibleItem[]
}

export function fetchCajasParaAsignar(
  oficinaId: number,
): Promise<CajaParaAsignarRow[]> {
  return apiFetch<CajaParaAsignarRow[]>(
    `/credito/cajas-para-asignar?oficinaId=${oficinaId}`,
  )
}

export function fetchMontoBovedaAsignacion(
  oficinaId: number,
): Promise<MontoBovedaAsignacion> {
  return apiFetch<MontoBovedaAsignacion>(
    `/credito/monto-boveda-asignacion?oficinaId=${oficinaId}`,
  )
}

export function asignarCaja(body: {
  oficinaId: number
  cajaId: number
  saldoInicial: number
}): Promise<AsignarCajaResult> {
  return apiFetch<AsignarCajaResult>('/credito/asignar-caja', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}
