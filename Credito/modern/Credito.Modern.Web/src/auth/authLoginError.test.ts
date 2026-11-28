import { describe, expect, it } from 'vitest'
import { ApiError } from '../api/errors'
import { getAuthLoginErrorMessage } from './authLoginError'

describe('getAuthLoginErrorMessage', () => {
  it('no filtra detalle de 401 al cliente', () => {
    expect(
      getAuthLoginErrorMessage(
        new ApiError('Usuario no existe en X', 401, { detail: 'Usuario no existe en X' }),
      ),
    ).toBe('Usuario, clave u oficina no válidos.')
  })

  it('trata 429 y red', () => {
    expect(getAuthLoginErrorMessage(new ApiError('Too Many', 429))).toMatch(/Demasiados/)
    expect(getAuthLoginErrorMessage(new TypeError('Failed to fetch'))).toMatch(/conexión/i)
  })
})
