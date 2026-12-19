/** Preferencias locales del dispositivo. Todo acceso al almacenamiento tolera fallos (modo privado, bloqueo). */
const DNI_KEY = 'crediconfiable_portal_dni'

export function loadRememberedDni(): string {
  try {
    return localStorage.getItem(DNI_KEY) ?? ''
  } catch {
    return ''
  }
}

export function saveRememberedDni(dni: string | null): void {
  try {
    if (dni) localStorage.setItem(DNI_KEY, dni)
    else localStorage.removeItem(DNI_KEY)
  } catch {
    // sin almacenamiento disponible: se ignora
  }
}
