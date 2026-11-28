/**
 * Formato de etiqueta QR para PWA (cámara del teléfono).
 * Preferimos QR sobre barras 1D: mejor foco, corrección de error y soporte
 * BarcodeDetector / jsQR en Android/iOS.
 *
 * Payload v1 (texto plano en el QR):
 *   CREDIX1|{codArticulo}
 *   CREDIX1|S|{numeroSerie}
 * También se acepta código suelto (PRM…, serie de equipo) por tipado / wedge.
 */

export const PRODUCT_SCAN_PREFIX = 'CREDIX1'

export type ProductScanKind = 'articulo' | 'serie' | 'raw'

export type ProductScanParsed = {
  kind: ProductScanKind
  /** Valor a enviar a articulo-venta-rapida */
  codigo: string
  raw: string
}

export function encodeProductArticuloQr(codArticulo: string): string {
  const c = codArticulo.trim()
  if (!c) throw new Error('codArticulo vacío')
  return `${PRODUCT_SCAN_PREFIX}|${c}`
}

export function encodeProductSerieQr(numeroSerie: string): string {
  const s = numeroSerie.trim()
  if (!s) throw new Error('numeroSerie vacío')
  return `${PRODUCT_SCAN_PREFIX}|S|${s}`
}

export function parseProductScanPayload(rawInput: string): ProductScanParsed {
  const raw = rawInput.trim()
  if (!raw) {
    return { kind: 'raw', codigo: '', raw: '' }
  }

  const upper = raw.toUpperCase()
  if (upper.startsWith(`${PRODUCT_SCAN_PREFIX}|`)) {
    const rest = raw.slice(PRODUCT_SCAN_PREFIX.length + 1)
    const parts = rest.split('|')
    if (parts.length >= 2 && parts[0].toUpperCase() === 'S') {
      const serie = parts.slice(1).join('|').trim()
      return { kind: 'serie', codigo: serie, raw }
    }
    const cod = rest.trim()
    return { kind: 'articulo', codigo: cod, raw }
  }

  return { kind: 'raw', codigo: raw, raw }
}
