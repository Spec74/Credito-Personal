/** @vitest-environment happy-dom */
import { afterEach, describe, expect, it } from 'vitest'
import {
  base64UrlABytes,
  borrarHuellaLocal,
  bytesABase64Url,
  guardarHuellaLocal,
  leerHuellaLocal,
} from './huellaLocal'

describe('huella local', () => {
  afterEach(() => {
    localStorage.removeItem('credix.huella')
  })

  it('conserva el identificador de la credencial de este navegador', () => {
    guardarHuellaLocal({ credentialId: 'abc1234567890abcd', usuario: 'EBER', oficinaId: 2 })
    expect(leerHuellaLocal()).toEqual({
      credentialId: 'abc1234567890abcd',
      usuario: 'EBER',
      oficinaId: 2,
    })
  })

  it('olvida la credencial de este navegador', () => {
    guardarHuellaLocal({ credentialId: 'abc1234567890abcd', usuario: 'EBER', oficinaId: 2 })
    borrarHuellaLocal()
    expect(leerHuellaLocal()).toBeNull()
  })

  it('ignora un valor guardado incompleto', () => {
    localStorage.setItem('credix.huella', JSON.stringify({ usuario: 'EBER' }))
    expect(leerHuellaLocal()).toBeNull()
  })

  it('codifica bytes en base64url', () => {
    const raw = new Uint8Array([1, 2, 250, 255, 0, 16])
    expect(base64UrlABytes(bytesABase64Url(raw))).toEqual(raw)
  })
})
