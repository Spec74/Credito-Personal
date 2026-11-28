import { describe, expect, it } from 'vitest'
import type { ArticuloVentaRapida } from '../api/ventas'
import {
  serieYaEnCarrito,
  unidadesReservadasEnCarrito,
  validarAltaCarrito,
} from './ventaRapidaCarrito'

const art = (over: Partial<ArticuloVentaRapida> = {}): ArticuloVentaRapida => ({
  articuloId: 10,
  codArticulo: 'PRM10',
  denominacion: 'Celular',
  precioVenta: 100,
  stock: 2,
  ...over,
})

describe('ventaRapidaCarrito', () => {
  it('reserva unidades de series y de cantidad', () => {
    expect(
      unidadesReservadasEnCarrito(
        [
          { articuloId: 10, cantidad: 1, serieArticuloId: 5 },
          { articuloId: 10, cantidad: 1 },
          { articuloId: 11, cantidad: 3 },
        ],
        10,
      ),
    ).toBe(2)
  })

  it('detecta serie duplicada', () => {
    expect(serieYaEnCarrito([{ articuloId: 10, cantidad: 1, serieArticuloId: 7 }], 7)).toBe(
      true,
    )
  })

  it('rechaza sin precio', () => {
    const r = validarAltaCarrito(art({ precioVenta: null }), [], 1)
    expect(r.ok).toBe(false)
  })

  it('serie escaneada fuerza cantidad 1', () => {
    const r = validarAltaCarrito(art({ serieArticuloId: 9, numeroSerie: 'PRM10', stock: 1 }), [], 5)
    expect(r).toEqual({ ok: true, serieId: 9, cantidad: 1 })
  })

  it('resta stock ya en ticket al agregar por código', () => {
    const r = validarAltaCarrito(art({ stock: 2 }), [{ articuloId: 10, cantidad: 1, serieArticuloId: 1 }], 2)
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.error).toMatch(/1 disponible/)
  })

  it('permite completar stock restante', () => {
    const r = validarAltaCarrito(art({ stock: 2 }), [{ articuloId: 10, cantidad: 1 }], 1)
    expect(r).toEqual({ ok: true, serieId: null, cantidad: 1 })
  })
})
