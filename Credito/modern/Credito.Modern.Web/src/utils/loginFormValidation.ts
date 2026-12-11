import { parseInternalPath } from './internalReturnTo'

/** Límites alineados a usabilidad + defensa en profundidad (el servidor sigue siendo la autoridad). */
export const LOGIN_USERNAME_MAX = 64
export const LOGIN_PASSWORD_MAX = 128

export type LoginFieldErrors = {
  username?: string
  password?: string
  oficinaId?: string
}

// eslint-disable-next-line no-control-regex
const CONTROL_CHARS = /[\u0000-\u001F\u007F]/

export function sanitizeLoginUsername(raw: string): string {
  return raw.replace(CONTROL_CHARS, '').trim()
}

/**
 * Destino post-login seguro: solo rutas internas SPA.
 * Evita open-redirect vía `location.state.from`.
 */
export function resolveLoginReturnTo(raw: unknown): string {
  if (typeof raw !== 'string') return '/inicio'
  const path = parseInternalPath(raw)
  if (!path) return '/inicio'
  const pathname = path.split('?')[0]?.split('#')[0] ?? path
  if (pathname === '/login' || pathname === '/') return '/inicio'
  return path
}

export function validateLoginForm(input: {
  username: string
  password: string
  oficinaId: number | null
  officeIds: readonly number[]
}): { ok: true; username: string } | { ok: false; errors: LoginFieldErrors } {
  const errors: LoginFieldErrors = {}
  const username = sanitizeLoginUsername(input.username)

  if (!username) {
    errors.username = 'Ingrese su usuario'
  } else if (username.length > LOGIN_USERNAME_MAX) {
    errors.username = `El usuario no puede superar ${LOGIN_USERNAME_MAX} caracteres`
  }

  if (!input.password) {
    errors.password = 'Ingrese su contraseña'
  } else if (input.password.length > LOGIN_PASSWORD_MAX) {
    errors.password = 'Contraseña demasiado larga'
  }

  if (input.oficinaId == null || input.oficinaId < 1) {
    errors.oficinaId = 'Seleccione oficina'
  } else if (input.officeIds.length > 0 && !input.officeIds.includes(input.oficinaId)) {
    errors.oficinaId = 'La oficina seleccionada no es válida'
  }

  if (errors.username || errors.password || errors.oficinaId) {
    return { ok: false, errors }
  }
  return { ok: true, username }
}

/** Cooldown local tras fallos (complementa rate-limit del API). */
export function loginCooldownMs(failureCount: number): number {
  if (failureCount < 3) return 0
  if (failureCount < 5) return 5_000
  if (failureCount < 8) return 15_000
  return 30_000
}
