import { describe, expect, it } from 'vitest'
import { gestoresSedeCatalogoQueryKey } from './gestoresSedeCatalogoKeys'

describe('gestoresSedeCatalogoQueryKey', () => {
  it('acota por sede cuando oficinaId es válido', () => {
    expect(gestoresSedeCatalogoQueryKey(5)).toEqual([
      'usuarios-gestores-reporte',
      'legacy',
      5,
    ])
  })

  it('usa alcance de sesión si no hay sede', () => {
    expect(gestoresSedeCatalogoQueryKey(undefined)).toEqual([
      'usuarios-gestores-reporte',
      'legacy',
      'sesion',
    ])
    expect(gestoresSedeCatalogoQueryKey(null)).toEqual([
      'usuarios-gestores-reporte',
      'legacy',
      'sesion',
    ])
    expect(gestoresSedeCatalogoQueryKey(0)).toEqual([
      'usuarios-gestores-reporte',
      'legacy',
      'sesion',
    ])
  })
})
