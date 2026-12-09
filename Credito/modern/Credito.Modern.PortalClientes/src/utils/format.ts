import type { PortalCuota, SituacionCredito } from '../api/portalApi'

const MESES_CORTOS = [
  'ene', 'feb', 'mar', 'abr', 'may', 'jun',
  'jul', 'ago', 'sep', 'oct', 'nov', 'dic',
]

export function formatSoles(amount: number): string {
  return `S/ ${amount.toLocaleString('es-PE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

export function formatFechaCorta(iso: string | null): string {
  if (!iso) return '—'
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso)
  if (!m) return iso
  const year = m[1]
  const monthIdx = Number(m[2]) - 1
  const day = m[3]
  const mes = MESES_CORTOS[monthIdx] ?? m[2]
  return `${day} ${mes} ${year}`
}

export function situacionMeta(sit: SituacionCredito): { label: string; tone: string } {
  switch (sit) {
    case 'AL_DIA':
      return { label: 'Al día', tone: 'ok' }
    case 'POR_VENCER':
      return { label: 'Por vencer', tone: 'warn' }
    case 'VENCIDO':
      return { label: 'Vencido', tone: 'danger' }
    case 'CANCELADO':
      return { label: 'Cancelado', tone: 'muted' }
    case 'POR_DESEMBOLSAR':
      return { label: 'Aprobado', tone: 'info' }
  }
}

export function cuotaEstadoMeta(estado: PortalCuota['estado']): { label: string; tone: string } {
  switch (estado) {
    case 'PAGADA':
      return { label: 'Pagada', tone: 'ok' }
    case 'VENCIDA':
      return { label: 'Vencida', tone: 'danger' }
    case 'PARCIAL':
      return { label: 'Parcial', tone: 'warn' }
    default:
      return { label: 'Pendiente', tone: 'muted' }
  }
}

export function primerNombre(nombreCompleto: string): string {
  const limpio = nombreCompleto.trim()
  if (!limpio) return 'Cliente'
  // En MAESTRO.Persona suele venir "APELLIDOS, NOMBRES"
  if (limpio.includes(',')) {
    const nombres = limpio.split(',')[1]?.trim()
    if (nombres) return nombres.split(/\s+/)[0]
  }
  return limpio.split(/\s+/)[0]
}
