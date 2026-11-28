import type { ArticuloVentaRapida } from '../api/ventas'

export type LineaCarritoBase = {
  articuloId: number
  cantidad: number
  serieArticuloId?: number | null
}

/**
 * Unidades ya comprometidas en el ticket para un artículo
 * (líneas por cantidad + series escaneadas del mismo SKU).
 */
export function unidadesReservadasEnCarrito(
  carrito: readonly LineaCarritoBase[],
  articuloId: number,
): number {
  return carrito.reduce((acc, l) => {
    if (l.articuloId !== articuloId) return acc
    return acc + Math.max(0, l.cantidad)
  }, 0)
}

export function serieYaEnCarrito(
  carrito: readonly LineaCarritoBase[],
  serieArticuloId: number,
): boolean {
  return carrito.some((l) => l.serieArticuloId === serieArticuloId)
}

export type ValidarAltaCarritoResult =
  | { ok: true; serieId: number | null; cantidad: number }
  | { ok: false; error: string }

/**
 * Valida stock / precio / duplicados antes de mutar el carrito.
 * `stock` del API = series EN_ALMACEN del artículo.
 */
export function validarAltaCarrito(
  art: ArticuloVentaRapida,
  carrito: readonly LineaCarritoBase[],
  cantidadSolicitada: number,
): ValidarAltaCarritoResult {
  if (!(cantidadSolicitada >= 1)) {
    return { ok: false, error: 'Cantidad mínima 1' }
  }

  const precio = art.precioVenta
  if (precio == null || !(precio > 0)) {
    return {
      ok: false,
      error: 'El artículo no tiene precio de venta activo. Revise Lista de precios.',
    }
  }

  const serieId =
    art.serieArticuloId != null && art.serieArticuloId > 0 ? art.serieArticuloId : null

  if (serieId != null) {
    if (serieYaEnCarrito(carrito, serieId)) {
      return { ok: false, error: 'Esa serie ya está en el ticket' }
    }
    if (art.stock < 1) {
      return {
        ok: false,
        error:
          'Sin series en almacén (0 disponible). El stock de giro entra al rematar la prenda, no por compra a proveedor.',
      }
    }
    return { ok: true, serieId, cantidad: 1 }
  }

  const reservadas = unidadesReservadasEnCarrito(carrito, art.articuloId)
  const disponibles = art.stock - reservadas
  if (disponibles < cantidadSolicitada) {
    if (art.stock < 1) {
      return {
        ok: false,
        error:
          'Sin series en almacén (0 disponible). El stock de giro entra al rematar la prenda, no por compra a proveedor.',
      }
    }
    return {
      ok: false,
      error: `Stock insuficiente (${Math.max(0, disponibles)} disponible; ${reservadas} ya en ticket)`,
    }
  }

  return { ok: true, serieId: null, cantidad: cantidadSolicitada }
}
