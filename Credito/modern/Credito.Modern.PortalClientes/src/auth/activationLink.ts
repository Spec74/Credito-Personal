/**
 * Enlace de activación que el personal envía por WhatsApp:
 *   https://<portal>/#/activar?d=<DNI>&c=<CODIGO>
 * Va en el fragmento (#) para que el código no viaje al servidor ni a los registros del CDN.
 */
export interface ActivationLink {
  dni: string
  codigo: string
}

export function parseActivationLink(hash: string): ActivationLink | null {
  const raw = hash.startsWith('#') ? hash.slice(1) : hash
  const [path, query = ''] = raw.split('?')
  if (path !== '/activar') return null

  const params = new URLSearchParams(query)
  const dni = (params.get('d') ?? '').trim()
  const codigo = (params.get('c') ?? '').trim()
  if (!dni && !codigo) return { dni: '', codigo: '' }

  return {
    dni: /^[A-Za-z0-9]{6,15}$/.test(dni) ? dni : '',
    codigo: /^\d{6}$/.test(codigo) ? codigo : '',
  }
}

export function buildActivationHash(link: ActivationLink): string {
  const q = new URLSearchParams({ d: link.dni, c: link.codigo })
  return `#/activar?${q.toString()}`
}
