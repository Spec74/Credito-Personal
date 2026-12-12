/**
 * Catálogo operativo de productos CrediConfiable.
 * Las bandas TEM reales viven en CREDITO.Producto (API /productos);
 * aquí queda la definición de negocio para UI / Contabilidad.
 *
 * Interés del crédito = TEM (% mensual) guardado en CREDITO.Credito.Interes.
 */
export type ProductoCreditoId = 1 | 2 | 3 | 4

export type ProductoCreditoMeta = {
  productoId: ProductoCreditoId
  nombre: string
  /** Qué es / para quién */
  definicion: string
  /** Cómo se opera en el sistema */
  operacion: string
  /** TEM típica observada en cartera (referencia, no sustituye a BD) */
  temTipica: string
}

export const PRODUCTOS_CREDITO_CATALOGO: readonly ProductoCreditoMeta[] = [
  {
    productoId: 1,
    nombre: 'CREDI RAPP',
    definicion:
      'Crédito personal de consumo (producto principal de colocación diaria). Cuotas fijas por forma de pago diaria/semanal/quincenal/mensual.',
    operacion:
      'Simulador / nueva solicitud / aprobación / desembolso. Mora según IndMora del producto. Devengo contable LINEAL sobre el interés contractual (TEM).',
    temTipica: 'Mayormente 8% TEM (rango de catálogo 6–20%)',
  },
  {
    productoId: 2,
    nombre: 'CREDI PRENDARIO',
    definicion:
      'Crédito con garantía prendaria (bien en custodia). Identificado por ProductoId=2 y/o EsPrendario=1.',
    operacion:
      'Módulo Prendario: alta con prenda, renovar interés, abonar capital, liberar o rematar. No inventa %: cobra el interés del plan (PlanPago).',
    temTipica: 'Mayormente 10% TEM (rango de catálogo 6–20%)',
  },
  {
    productoId: 3,
    nombre: 'CREDI FACIL',
    definicion:
      'Producto de catálogo activo con la misma banda TEM que CREDI RAPP; pensado como línea alternativa de colocación.',
    operacion:
      'Misma vía de crédito personal. Hoy sin créditos históricos en cartera local (filtro Contabilidad = S/ 0 es esperado hasta que se coloque).',
    temTipica: 'Catálogo 6–20% TEM (sin cartera vigente aún)',
  },
  {
    productoId: 4,
    nombre: 'CREDI SOCIAL',
    definicion:
      'Línea social / preferencial con tope de TEM más bajo (hasta 8%). Incluye casos a tasa 0 según política.',
    operacion:
      'Misma originación que crédito personal, con InteresMinima/Maxima del producto (0–8%). Contabilidad lo devenga igual (LINEAL) con su TEM contractual.',
    temTipica: '0–6% TEM observada (catálogo 0–8%)',
  },
] as const

export function metaProductoCredito(productoId: number): ProductoCreditoMeta | undefined {
  return PRODUCTOS_CREDITO_CATALOGO.find((p) => p.productoId === productoId)
}

export function labelProductoConTem(
  denominacion: string,
  interesMinima: number,
  interesMaxima: number,
): string {
  const min = Number(interesMinima).toFixed(0)
  const max = Number(interesMaxima).toFixed(0)
  return `${denominacion} · TEM ${min}–${max}%`
}
