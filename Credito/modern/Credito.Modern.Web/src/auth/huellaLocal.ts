const STORAGE_KEY = 'credix.huella'

export type HuellaLocal = {
  credentialId: string
  usuario: string
  oficinaId: number
}

export function bytesABase64Url(bytes: ArrayBuffer | ArrayBufferView): string {
  const view = bytes instanceof ArrayBuffer
    ? new Uint8Array(bytes)
    : new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  let bin = ''
  for (const byte of view) {
    bin += String.fromCharCode(byte)
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

export function base64UrlABytes(value: string): Uint8Array<ArrayBuffer> {
  const pad = value.replace(/-/g, '+').replace(/_/g, '/')
  const padded = pad + '='.repeat((4 - (pad.length % 4)) % 4)
  const bin = atob(padded)
  const bytes = new Uint8Array(new ArrayBuffer(bin.length))
  for (let i = 0; i < bin.length; i += 1) {
    bytes[i] = bin.charCodeAt(i)
  }
  return bytes
}

export function leerHuellaLocal(): HuellaLocal | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<HuellaLocal>
    if (
      typeof parsed.credentialId !== 'string'
      || parsed.credentialId.length < 16
      || typeof parsed.usuario !== 'string'
      || !parsed.usuario.trim()
      || typeof parsed.oficinaId !== 'number'
      || parsed.oficinaId < 1
    ) {
      return null
    }
    return {
      credentialId: parsed.credentialId,
      usuario: parsed.usuario.trim(),
      oficinaId: parsed.oficinaId,
    }
  } catch {
    return null
  }
}

export function guardarHuellaLocal(value: HuellaLocal): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(value))
}

export function borrarHuellaLocal(): void {
  localStorage.removeItem(STORAGE_KEY)
}
