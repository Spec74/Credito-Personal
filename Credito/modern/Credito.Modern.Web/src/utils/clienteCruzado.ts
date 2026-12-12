/** El DNI/RUC sigue siendo único en la empresa; la grilla no abre el catálogo de otra sede. */
export const CLIENTE_CRUZADO_AVISO =
  'Busque antes de crear. Si el DNI ya existe, use esa ficha. La cartera de otra sede se ve al cambiar de oficina.'

export function esBusquedaPersonaGlobal(): boolean {
  return true
}

export function etiquetaAlcanceClientes(
  alcance?: string | null,
  alcanceEtiqueta?: string | null,
  buscando = false,
): string {
  if (alcanceEtiqueta?.trim()) {
    return buscando ? `Búsqueda · ${alcanceEtiqueta.trim()}` : alcanceEtiqueta.trim()
  }
  if (alcance === 'RED') return buscando ? 'Búsqueda · Red' : 'Red'
  if (alcance === 'SEDE') return buscando ? 'Búsqueda · Sede' : 'Sede'
  return buscando ? 'Búsqueda · Mis clientes' : 'Mis clientes'
}
