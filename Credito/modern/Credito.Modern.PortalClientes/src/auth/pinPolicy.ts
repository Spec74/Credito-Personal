/**
 * Reglas del PIN y del código de activación.
 * Espejo de `PortalCredencialPolicy` (backend): aquí solo se da feedback inmediato;
 * la validación que cuenta es la del servidor.
 */
export const PIN_LENGTH = 6
export const CODIGO_LENGTH = 6

const PINS_COMUNES = new Set([
  '123321', '159753', '147258', '258369', '789456', '456123', '100000', '200000', '202020', '696969', '121314',
])

export function soloDigitos(value: string, max = PIN_LENGTH): string {
  return value.replace(/\D/g, '').slice(0, max)
}

function esSecuencia(pin: string): boolean {
  let asc = true
  let desc = true
  for (let i = 1; i < pin.length; i++) {
    const delta = pin.charCodeAt(i) - pin.charCodeAt(i - 1)
    asc &&= delta === 1
    desc &&= delta === -1
  }
  return asc || desc
}

function esPatronRepetido(pin: string): boolean {
  return (
    pin.slice(0, 3) === pin.slice(3) ||
    (pin.slice(0, 2) === pin.slice(2, 4) && pin.slice(2, 4) === pin.slice(4)) ||
    (pin[0] === pin[1] && pin[2] === pin[3] && pin[4] === pin[5])
  )
}

/** Devuelve el mensaje de error, o `null` si el PIN es aceptable. */
export function validarPin(pin: string, documento = ''): string | null {
  if (!/^\d{6}$/.test(pin)) return `Tu PIN debe tener exactamente ${PIN_LENGTH} números.`
  if (/^(\d)\1+$/.test(pin)) return 'Elige un PIN menos obvio: no uses el mismo número repetido.'
  if (esSecuencia(pin)) return 'Elige un PIN menos obvio: no uses números consecutivos (123456, 654321).'
  if (esPatronRepetido(pin) || PINS_COMUNES.has(pin)) {
    return 'Elige un PIN menos obvio: evita patrones repetidos o muy comunes.'
  }

  const doc = documento.trim()
  if (/^\d{6,}$/.test(doc) && (doc.slice(0, PIN_LENGTH) === pin || doc.slice(-PIN_LENGTH) === pin)) {
    return 'Por seguridad, tu PIN no puede formarse con los números de tu DNI.'
  }

  return null
}

export function validarCodigo(codigo: string): string | null {
  return /^\d{6}$/.test(codigo) ? null : `El código de activación tiene ${CODIGO_LENGTH} números.`
}
