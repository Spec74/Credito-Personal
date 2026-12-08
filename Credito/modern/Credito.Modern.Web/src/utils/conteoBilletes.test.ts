import { describe, expect, it } from 'vitest'
import { evaluarConteoCierre, sumarConteoBilletes } from './conteoBilletes'

describe('evaluarConteoCierre', () => {
  it('efectivo 0 + conteo 0 = cierre normal (suficiente, sin sobrante)', () => {
    const r = evaluarConteoCierre(0, 0)
    expect(r.sinEfectivo).toBe(true)
    expect(r.suficiente).toBe(true)
    expect(r.sobrante).toBe(0)
    expect(r.faltante).toBe(0)
  })

  it('efectivo 0 + sobrante físico registra exceso', () => {
    const r = evaluarConteoCierre(0, 5)
    expect(r.sinEfectivo).toBe(true)
    expect(r.suficiente).toBe(true)
    expect(r.sobrante).toBe(5)
  })

  it('conteo menor al efectivo tipado bloquea', () => {
    const r = evaluarConteoCierre(100, 99.95)
    expect(r.suficiente).toBe(false)
    expect(r.faltante).toBe(0.05)
    expect(r.sobrante).toBe(0)
  })

  it('conteo exacto habilita cierre', () => {
    const r = evaluarConteoCierre(123.45, 123.45)
    expect(r.suficiente).toBe(true)
    expect(r.sobrante).toBe(0)
    expect(r.faltante).toBe(0)
  })

  it('conteo mayor genera sobrante', () => {
    const r = evaluarConteoCierre(100, 105.5)
    expect(r.suficiente).toBe(true)
    expect(r.sobrante).toBe(5.5)
  })
})

describe('sumarConteoBilletes', () => {
  it('suma denominaciones sin drift float', () => {
    expect(
      sumarConteoBilletes({
        d100: 1,
        d20: 2,
        c5: 1,
      }),
    ).toBe(140.05)
  })

  it('cantidades vacías = 0', () => {
    expect(sumarConteoBilletes({})).toBe(0)
  })
})
