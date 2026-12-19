import { describe, expect, it } from 'vitest'
import { buildActivationHash, parseActivationLink } from './activationLink'

describe('parseActivationLink', () => {
  it('lee DNI y código del fragmento', () => {
    expect(parseActivationLink('#/activar?d=45871234&c=481926')).toEqual({ dni: '45871234', codigo: '481926' })
  })

  it('devuelve null si el fragmento no es de activación', () => {
    expect(parseActivationLink('')).toBeNull()
    expect(parseActivationLink('#/otra-cosa?d=1&c=2')).toBeNull()
  })

  it('abre el formulario vacío si no trae datos', () => {
    expect(parseActivationLink('#/activar')).toEqual({ dni: '', codigo: '' })
  })

  it('descarta valores con formato inválido', () => {
    expect(parseActivationLink('#/activar?d=<script>&c=12ab')).toEqual({ dni: '', codigo: '' })
  })

  it('es inverso de buildActivationHash', () => {
    const link = { dni: '45871234', codigo: '000123' }
    expect(parseActivationLink(buildActivationHash(link))).toEqual(link)
  })
})
