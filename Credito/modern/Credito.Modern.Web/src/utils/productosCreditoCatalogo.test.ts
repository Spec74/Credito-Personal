import { describe, expect, it } from 'vitest'
import {
  PRODUCTOS_CREDITO_CATALOGO,
  labelProductoConTem,
  metaProductoCredito,
} from './productosCreditoCatalogo'

describe('productosCreditoCatalogo', () => {
  it('cubre los 4 productos operativos', () => {
    expect(PRODUCTOS_CREDITO_CATALOGO.map((p) => p.productoId)).toEqual([1, 2, 3, 4])
  })

  it('resuelve meta por id', () => {
    expect(metaProductoCredito(2)?.nombre).toBe('CREDI PRENDARIO')
    expect(metaProductoCredito(99)).toBeUndefined()
  })

  it('arma etiqueta con banda TEM', () => {
    expect(labelProductoConTem('CREDI RAPP', 6, 20)).toBe('CREDI RAPP · TEM 6–20%')
  })
})
