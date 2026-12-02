export type CreditoSaldoCliente = {
  cliente: string | null
  estado: string | null
  saldo: number | null
  mora: number | null
  diasAtrazo: number | null
}

export type ConcentracionCliente = {
  cliente: string
  creditos: number
  saldo: number
  mora: number
  dias: number
  participacion: number
}

export function concentracionPorCliente(
  rows: CreditoSaldoCliente[],
  top = 15,
): ConcentracionCliente[] {
  const byCliente = new Map<string, ConcentracionCliente>()
  for (const row of rows) {
    const estado = (row.estado ?? '').toUpperCase()
    const saldo = row.saldo ?? 0
    if (!estado.startsWith('DES') || saldo <= 0) continue
    const cliente = row.cliente?.trim() || 'Sin nombre'
    const key = cliente.toUpperCase()
    const prev = byCliente.get(key)
    if (prev) {
      prev.creditos += 1
      prev.saldo += saldo
      prev.mora += row.mora ?? 0
      prev.dias = Math.max(prev.dias, row.diasAtrazo ?? 0)
    } else {
      byCliente.set(key, {
        cliente,
        creditos: 1,
        saldo,
        mora: row.mora ?? 0,
        dias: row.diasAtrazo ?? 0,
        participacion: 0,
      })
    }
  }

  const todos = [...byCliente.values()]
  const total = todos.reduce((sum, r) => sum + r.saldo, 0)
  return todos
    .sort((a, b) => b.saldo - a.saldo)
    .slice(0, top)
    .map((r) => ({
      ...r,
      participacion: total > 0 ? (r.saldo / total) * 100 : 0,
    }))
}
