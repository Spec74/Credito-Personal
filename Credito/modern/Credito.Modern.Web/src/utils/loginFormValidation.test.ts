import { describe, expect, it } from 'vitest'
import {
  loginCooldownMs,
  resolveLoginReturnTo,
  sanitizeLoginUsername,
  validateLoginForm,
} from './loginFormValidation'

describe('resolveLoginReturnTo', () => {
  it('acepta rutas internas', () => {
    expect(resolveLoginReturnTo('/credito/prendario')).toBe('/credito/prendario')
    expect(resolveLoginReturnTo('/clientes?x=1')).toBe('/clientes?x=1')
  })

  it('rechaza open-redirect y login loop', () => {
    expect(resolveLoginReturnTo('https://evil.test/x')).toBe('/inicio')
    expect(resolveLoginReturnTo('//evil.test')).toBe('/inicio')
    expect(resolveLoginReturnTo('/login')).toBe('/inicio')
    expect(resolveLoginReturnTo('/login?x=1')).toBe('/inicio')
    expect(resolveLoginReturnTo(null)).toBe('/inicio')
  })
})

describe('sanitizeLoginUsername', () => {
  it('quita controles y recorta', () => {
    expect(sanitizeLoginUsername('  admin\u0000  ')).toBe('admin')
  })
})

describe('validateLoginForm', () => {
  it('exige campos y oficina del catálogo', () => {
    const bad = validateLoginForm({
      username: '',
      password: '',
      oficinaId: null,
      officeIds: [1, 2],
    })
    expect(bad.ok).toBe(false)
    if (!bad.ok) {
      expect(bad.errors.username).toBeTruthy()
      expect(bad.errors.password).toBeTruthy()
      expect(bad.errors.oficinaId).toBeTruthy()
    }

    const spoof = validateLoginForm({
      username: 'u',
      password: 'p',
      oficinaId: 99,
      officeIds: [1, 2],
    })
    expect(spoof.ok).toBe(false)

    const ok = validateLoginForm({
      username: '  demo  ',
      password: 'secret',
      oficinaId: 1,
      officeIds: [1, 2],
    })
    expect(ok).toEqual({ ok: true, username: 'demo' })
  })
})

describe('loginCooldownMs', () => {
  it('escala tras varios fallos', () => {
    expect(loginCooldownMs(0)).toBe(0)
    expect(loginCooldownMs(3)).toBe(5_000)
    expect(loginCooldownMs(5)).toBe(15_000)
    expect(loginCooldownMs(8)).toBe(30_000)
  })
})
