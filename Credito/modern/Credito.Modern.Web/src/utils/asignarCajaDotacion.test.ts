import { describe, expect, it } from 'vitest'
import {
  crearLineaDotacion,
  efectivoDisponible,
  mediosDigitalesDotables,
  totalOtrosMedios,
  validarDotacionesDigitales,
} from './asignarCajaDotacion'

const medios = [
  { tipoPagoId: 1, nombre: 'Efectivo', monto: 0 },
  { tipoPagoId: 4, nombre: 'BCP', monto: 1500 },
  { tipoPagoId: 2, nombre: 'Yape', monto: 200 },
]

describe('asignarCajaDotacion', () => {
  it('separa efectivo de digitales con saldo', () => {
    expect(efectivoDisponible(medios, 99)).toBe(0)
    expect(totalOtrosMedios(medios)).toBe(1700)
    expect(mediosDigitalesDotables(medios).map((m) => m.tipoPagoId)).toEqual([4, 2])
  })

  it('permite abrir con SI 0 y dotar BCP', () => {
    const err = validarDotacionesDigitales(
      [{ key: '1', tipoPagoId: 4, monto: 500 }],
      medios,
    )
    expect(err).toBeNull()
  })

  it('rechaza sobrepasar BCP o meter efectivo en dotación', () => {
    expect(
      validarDotacionesDigitales([{ key: '1', tipoPagoId: 4, monto: 2000 }], medios),
    ).toMatch(/insuficiente/i)
    expect(
      validarDotacionesDigitales([{ key: '1', tipoPagoId: 1, monto: 10 }], medios),
    ).toMatch(/Saldo inicial/i)
  })

  it('suma varias líneas del mismo medio', () => {
    expect(
      validarDotacionesDigitales(
        [
          { key: 'a', tipoPagoId: 4, monto: 800 },
          { key: 'b', tipoPagoId: 4, monto: 800 },
        ],
        medios,
      ),
    ).toMatch(/insuficiente/i)
    expect(
      validarDotacionesDigitales(
        [
          { key: 'a', tipoPagoId: 4, monto: 700 },
          { key: 'b', tipoPagoId: 4, monto: 700 },
        ],
        medios,
      ),
    ).toBeNull()
  })

  it('crearLineaDotacion genera key única', () => {
    const a = crearLineaDotacion()
    const b = crearLineaDotacion()
    expect(a.key).not.toBe(b.key)
  })
})
