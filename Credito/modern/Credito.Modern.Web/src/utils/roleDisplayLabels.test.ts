import { describe, expect, it } from 'vitest'
import { roleDisplayHint, roleDisplayLabel, roleSelectLabel } from './roleDisplayLabels'

describe('roleDisplayLabels', () => {
  it('distingue administrador de red vs en sede sin nuevo RolId', () => {
    expect(roleDisplayLabel('ADMINISTRADOR', { esCentral: true })).toBe('Administrador de red')
    expect(roleDisplayLabel('ADMINISTRADOR', { esCentral: false })).toMatch(/preferir Encargado/i)
    expect(roleDisplayLabel('ADMINISTRADOR')).toBe('Administrador de red')
    expect(roleDisplayLabel('ENCARGADO')).toBe('Encargado de sede')
  })

  it('no duplica conceptos: un APROBADOR y CAJA como cajero vivo', () => {
    expect(roleDisplayLabel('APROBADOR')).toBe('Aprobador')
    expect(roleDisplayLabel('APROBADOR 1')).toBe('Aprobador (legacy)')
    expect(roleDisplayLabel('APROBADOR 2')).toBe('Aprobador (legacy)')
    expect(roleDisplayLabel('CAJA')).toBe('Cajero')
    expect(roleDisplayLabel('CAJA CENTRAL')).toMatch(/legacy/i)
    expect(roleDisplayHint('CAJA CENTRAL')).toMatch(/CAJA/i)
  })

  it('aclara trio de lectura / saldos', () => {
    expect(roleDisplayHint('LECTURA')).toMatch(/crédito/i)
    expect(roleDisplayHint('LECTURA_SALDO')).toMatch(/saldos/i)
    expect(roleDisplayHint('SALDOS CAJA')).toMatch(/saldos/i)
    expect(roleDisplayLabel('ANULACION_MOV')).toBe('Capacidad anulación')
  })

  it('select muestra etiqueta y código', () => {
    expect(roleSelectLabel('ENCARGADO')).toContain('ENCARGADO')
    expect(roleSelectLabel('APROBADOR 1')).toContain('APROBADOR 1')
  })
})
