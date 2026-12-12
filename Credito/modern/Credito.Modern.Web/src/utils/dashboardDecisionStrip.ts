export type DashboardDecisionTone = 'success' | 'warning' | 'danger' | 'info'

export type DashboardDecisionItem = {
  id: string
  tone: DashboardDecisionTone
  titulo: string
  mensaje: string
  to?: string
  cta?: string
}

export type DashboardDecisionInput = {
  pctMoraCartera: number
  coberturaMes: number | null
  flujoNetoHoy: number
  cobradoHoy: number
  cobradoAyer: number
  creditosPorVencerSemana: number
  clientesMora: number
  saldoMora?: number
  saldoCartera?: number
  cobradoMes?: number
  desembolsoMes?: number
}

function soles(n: number | undefined): string | null {
  if (n == null || !Number.isFinite(n)) return null
  return `S/ ${n.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

/** Prioridades a partir de KPIs del tablero (mismo origen que las tarjetas). */
export function buildDashboardDecisions(input: DashboardDecisionInput): DashboardDecisionItem[] {
  const items: DashboardDecisionItem[] = []
  const moraSoles = soles(input.saldoMora)
  const carteraSoles = soles(input.saldoCartera)
  const cobradoMes = soles(input.cobradoMes)
  const desembolsoMes = soles(input.desembolsoMes)

  if (input.pctMoraCartera >= 20) {
    const detalle =
      moraSoles && carteraSoles
        ? `${input.pctMoraCartera.toFixed(1)}% de la cartera en mora (${moraSoles} de ${carteraSoles}; ${input.clientesMora} clientes). Priorice visitas y acuerdos.`
        : `${input.pctMoraCartera.toFixed(1)}% de la cartera en mora (${input.clientesMora} clientes). Priorice visitas y acuerdos.`
    items.push({
      id: 'mora-alta',
      tone: 'danger',
      titulo: 'Mora elevada',
      mensaje: detalle,
      to: '/informes/cobro-diario?soloMora=1',
      cta: 'Abrir cobro diario',
    })
  } else if (input.pctMoraCartera >= 10) {
    items.push({
      id: 'mora-media',
      tone: 'warning',
      titulo: 'Mora en vigilancia',
      mensaje: `${input.pctMoraCartera.toFixed(1)}% en mora${
        moraSoles ? ` (${moraSoles})` : ''
      }. Contenga el deterioro antes del cierre.`,
      to: '/informes/cobro-diario?soloMora=1',
      cta: 'Ver mora',
    })
  }

  if (input.flujoNetoHoy < 0) {
    items.push({
      id: 'flujo-negativo',
      tone: 'warning',
      titulo: 'Flujo neto negativo hoy',
      mensaje: `Salidas superan entradas (${soles(input.flujoNetoHoy)}). Revise egresos y transferencias.`,
      to: '/caja/saldos',
      cta: 'Ir a saldos',
    })
  }

  if (input.coberturaMes != null && input.coberturaMes < 70) {
    const ratio =
      cobradoMes && desembolsoMes
        ? `Cobrado ${cobradoMes} vs desembolsado ${desembolsoMes} (${input.coberturaMes.toFixed(0)}%).`
        : `Cobrado vs desembolsado: ${input.coberturaMes.toFixed(0)}%.`
    items.push({
      id: 'cobertura-baja',
      tone: 'warning',
      titulo: 'Cobertura débil del mes',
      mensaje: `${ratio} La colocación adelanta a la recuperación.`,
      to: '/caja/diario',
      cta: 'Caja diario',
    })
  } else if (input.coberturaMes != null && input.coberturaMes >= 100) {
    items.push({
      id: 'cobertura-sana',
      tone: 'success',
      titulo: 'Cobertura saludable',
      mensaje:
        cobradoMes && desembolsoMes
          ? `Cobranza del mes (${cobradoMes}) cubre el desembolso (${desembolsoMes}; ${input.coberturaMes.toFixed(0)}%). Mantenga el ritmo.`
          : `La cobranza cubre el desembolso (${input.coberturaMes.toFixed(0)}%). Mantenga el ritmo.`,
    })
  }

  if (input.cobradoAyer > 0 && input.cobradoHoy < input.cobradoAyer * 0.6) {
    items.push({
      id: 'cobranza-rezagada',
      tone: 'info',
      titulo: 'Cobranza bajo el ritmo de ayer',
      mensaje: `Hoy ${soles(input.cobradoHoy) ?? 'S/ 0'} vs ayer ${soles(input.cobradoAyer)}. Revise cola de campo y cuotas del día.`,
      to: '/caja/cobro',
      cta: 'Cobro campo',
    })
  }

  if (input.creditosPorVencerSemana >= 5) {
    items.push({
      id: 'por-vencer',
      tone: 'info',
      titulo: 'Vencimientos próximos',
      mensaje: `${input.creditosPorVencerSemana} créditos vencen en 7 días. Contacto anticipado para prevenir mora.`,
      to: '/informes/cobro-diario',
      cta: 'Agenda de cobro',
    })
  }

  if (items.length === 0) {
    items.push({
      id: 'estable',
      tone: 'success',
      titulo: 'Operación estable',
      mensaje: 'Sin alertas críticas en mora, flujo ni cobertura.',
    })
  }

  return items.slice(0, 4)
}
