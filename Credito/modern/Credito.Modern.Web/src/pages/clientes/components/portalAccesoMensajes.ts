/** Mensajes y enlaces del acceso al Portal de Clientes (lógica pura, probada en portalAccesoMensajes.test.ts). */

export function normalizarCelularPe(celular: string | null): string | null {
  if (!celular) return null
  const digits = celular.replace(/\D/g, '')
  if (digits.length < 9) return null
  return digits.length === 9 ? `51${digits}` : digits
}

/** Enlace de activación; el código va en el fragmento (#) para que no llegue a servidores ni registros. */
export function buildEnlaceActivacion(baseUrl: string | undefined, dni: string, codigo: string): string | null {
  const base = (baseUrl ?? '').trim().replace(/\/+$/, '')
  if (!base) return null
  const q = new URLSearchParams({ d: dni, c: codigo })
  return `${base}/#/activar?${q.toString()}`
}

export function buildMensajeActivacion(params: {
  nombre: string
  dni: string
  codigo: string
  expiraEn: string
  enlace: string | null
}): string {
  const { nombre, dni, codigo, expiraEn, enlace } = params
  const primerNombre = nombre.trim().split(/\s+/)[0] ?? ''
  const lineas = [
    `Hola${primerNombre ? ` ${primerNombre}` : ''}, ya puedes consultar tus créditos en el Portal de Clientes de CrediConfiable.`,
    '',
    enlace
      ? `1. Abre este enlace y crea tu PIN de 6 números:\n${enlace}`
      : `1. Entra al portal e indica tu DNI (${dni}) y este código de activación: ${codigo}`,
    '2. La próxima vez entras solo con tu DNI y tu PIN.',
    '',
    `El código es de un solo uso y vence el ${expiraEn}. No lo compartas con nadie.`,
  ]
  return lineas.join('\n')
}

export function buildWhatsappUrl(celular: string | null, mensaje: string): string | null {
  const phone = normalizarCelularPe(celular)
  return phone ? `https://wa.me/${phone}?text=${encodeURIComponent(mensaje)}` : null
}
