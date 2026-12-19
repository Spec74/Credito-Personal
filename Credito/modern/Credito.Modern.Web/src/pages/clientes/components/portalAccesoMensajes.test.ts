import { describe, expect, it } from 'vitest'
import {
  buildEnlaceActivacion,
  buildMensajeActivacion,
  buildWhatsappUrl,
  normalizarCelularPe,
} from './portalAccesoMensajes'

describe('normalizarCelularPe', () => {
  it('antepone 51 a un celular de 9 dígitos', () => {
    expect(normalizarCelularPe('987 654 321')).toBe('51987654321')
  })
  it('respeta un número que ya trae código de país', () => {
    expect(normalizarCelularPe('+51 987654321')).toBe('51987654321')
  })
  it('descarta vacíos y números cortos', () => {
    expect(normalizarCelularPe(null)).toBeNull()
    expect(normalizarCelularPe('12345')).toBeNull()
  })
})

describe('buildEnlaceActivacion', () => {
  it('pone DNI y código en el fragmento, no en la query', () => {
    const url = buildEnlaceActivacion('https://portal.example.com/', '45871234', '000123')
    expect(url).toBe('https://portal.example.com/#/activar?d=45871234&c=000123')
  })
  it('devuelve null sin URL base', () => {
    expect(buildEnlaceActivacion(undefined, '45871234', '000123')).toBeNull()
    expect(buildEnlaceActivacion('  ', '45871234', '000123')).toBeNull()
  })
})

describe('buildMensajeActivacion', () => {
  const base = { nombre: 'MARIA LOPEZ', dni: '45871234', codigo: '481926', expiraEn: '2026-12-22 10:15' }

  it('usa el enlace cuando existe y no repite el código en claro', () => {
    const msg = buildMensajeActivacion({ ...base, enlace: 'https://p.example/#/activar?d=1&c=2' })
    expect(msg).toContain('https://p.example/#/activar?d=1&c=2')
    expect(msg).not.toContain('481926')
    expect(msg).toContain('Hola MARIA')
  })

  it('sin enlace entrega DNI y código', () => {
    const msg = buildMensajeActivacion({ ...base, enlace: null })
    expect(msg).toContain('481926')
    expect(msg).toContain('45871234')
  })

  it('advierte vigencia y que no se comparta', () => {
    const msg = buildMensajeActivacion({ ...base, enlace: null })
    expect(msg).toContain('2026-12-22 10:15')
    expect(msg).toContain('No lo compartas')
  })
})

describe('buildWhatsappUrl', () => {
  it('codifica el mensaje', () => {
    expect(buildWhatsappUrl('987654321', 'Hola mundo')).toBe('https://wa.me/51987654321?text=Hola%20mundo')
  })
  it('devuelve null sin celular válido', () => {
    expect(buildWhatsappUrl(null, 'x')).toBeNull()
  })
})
