import { describe, expect, it } from 'vitest'
import { soloDigitos, validarCodigo, validarPin } from './pinPolicy'

describe('validarPin', () => {
  it.each(['483915', '907254', '051728'])('acepta %s', (pin) => {
    expect(validarPin(pin, '45871234')).toBeNull()
  })

  it.each(['', '12345', '1234567', '48391a', '48 915'])('rechaza forma inválida "%s"', (pin) => {
    expect(validarPin(pin)).not.toBeNull()
  })

  it.each(['000000', '111111', '123456', '654321', '234567', '121212', '123123', '112233', '159753'])(
    'rechaza PIN obvio %s',
    (pin) => {
      expect(validarPin(pin, '45871234')).not.toBeNull()
    },
  )

  it('rechaza PIN formado con el DNI', () => {
    expect(validarPin('458712', '45871234')).not.toBeNull()
    expect(validarPin('871234', '45871234')).not.toBeNull()
  })

  it('no compara contra documentos con letras', () => {
    expect(validarPin('483915', 'CE0012345')).toBeNull()
  })
})

describe('validarCodigo', () => {
  it('acepta 6 dígitos, incluso con ceros a la izquierda', () => {
    expect(validarCodigo('000123')).toBeNull()
    expect(validarCodigo('481926')).toBeNull()
  })

  it('rechaza otros formatos', () => {
    expect(validarCodigo('12345')).not.toBeNull()
    expect(validarCodigo('12345a')).not.toBeNull()
  })
})

describe('soloDigitos', () => {
  it('quita no numéricos y limita la longitud', () => {
    expect(soloDigitos('48a3-91 5x7')).toBe('483915')
    expect(soloDigitos('12', 6)).toBe('12')
  })
})
