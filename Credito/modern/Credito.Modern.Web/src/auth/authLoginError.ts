import { ApiError } from '../api/errors'

/** Mensajes genéricos: no filtrar existencia de usuario ni detalle interno al atacante. */
export function getAuthLoginErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 429) {
      return 'Demasiados intentos. Espere un momento e intente de nuevo.'
    }
    if (error.status === 401) {
      return 'Usuario, clave u oficina no válidos.'
    }
    if (error.status === 403) {
      return error.problem?.detail?.trim() || 'Acceso no autorizado.'
    }
    if (error.status === 409) {
      return (
        error.problem?.detail?.trim() ||
        'Hay un conflicto con ese usuario. Contacte al administrador.'
      )
    }
    if (error.status === 503) {
      return 'El servicio de acceso no está disponible. Intente más tarde.'
    }
    if (error.status === 400) {
      return error.problem?.detail?.trim() || 'Datos de acceso incompletos o inválidos.'
    }
    const detail = error.problem?.detail?.trim()
    if (detail && error.status < 500) {
      return detail
    }
    return 'No se pudo iniciar sesión. Intente de nuevo.'
  }
  if (error instanceof TypeError) {
    return 'Sin conexión con el servidor. Compruebe la red e intente de nuevo.'
  }
  if (error instanceof Error && error.message.trim()) {
    return error.message
  }
  return 'No se pudo iniciar sesión.'
}
