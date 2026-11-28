import { describe, expect, it } from 'vitest'
import {
  encodeProductArticuloQr,
  encodeProductSerieQr,
  parseProductScanPayload,
} from './productScanCode'

describe('productScanCode', () => {
  it('encode / parse artículo', () => {
    const payload = encodeProductArticuloQr('PRM1842')
    expect(payload).toBe('CREDIX1|PRM1842')
    expect(parseProductScanPayload(payload)).toEqual({
      kind: 'articulo',
      codigo: 'PRM1842',
      raw: payload,
    })
  })

  it('encode / parse serie', () => {
    const payload = encodeProductSerieQr('SN-99')
    expect(payload).toBe('CREDIX1|S|SN-99')
    expect(parseProductScanPayload(payload)).toEqual({
      kind: 'serie',
      codigo: 'SN-99',
      raw: payload,
    })
  })

  it('acepta código crudo (wedge / tipado)', () => {
    expect(parseProductScanPayload('  PRM10  ')).toEqual({
      kind: 'raw',
      codigo: 'PRM10',
      raw: 'PRM10',
    })
  })
})
