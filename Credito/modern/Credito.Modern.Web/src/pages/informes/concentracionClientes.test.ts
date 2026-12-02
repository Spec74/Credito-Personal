import { describe, expect, it } from 'vitest'
import { concentracionPorCliente } from './concentracionClientes'

describe('concentracionPorCliente', () => {
  it('suma solo cartera desembolsada con saldo y ordena por saldo', () => {
    const rows = concentracionPorCliente([
      { cliente: 'Ana', estado: 'DESEMBOLSADO', saldo: 100, mora: 10, diasAtrazo: 5 },
      { cliente: 'ana', estado: 'DESEMBOLSADO', saldo: 50, mora: 0, diasAtrazo: 40 },
      { cliente: 'Luis', estado: 'PAGADO', saldo: 900, mora: 0, diasAtrazo: 0 },
      { cliente: 'Eva', estado: 'DESEMBOLSADO', saldo: 0, mora: 0, diasAtrazo: 0 },
      { cliente: 'Beto', estado: 'DESEMBOLSADO', saldo: 300, mora: 20, diasAtrazo: 2 },
    ])
    expect(rows.map((r) => r.cliente)).toEqual(['Beto', 'Ana'])
    expect(rows[1].creditos).toBe(2)
    expect(rows[1].saldo).toBe(150)
    expect(rows[1].dias).toBe(40)
    expect(rows[0].participacion).toBeCloseTo(66.666, 2)
  })
})
