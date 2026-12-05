/**
 * Alcance y sede de catálogo de roles en gestión de usuarios.
 * Separado de la UI para poder testear sin Form/React Query.
 */

export type UsuariosGestionAlcanceInput = {
  /** Preferido: permiso de red del API actual. */
  alcanceRed?: boolean
  /** Compat APIs antiguas que reutilizaban IndPrincipal. */
  esCentral?: boolean
}

/**
 * Admin de red (gestiona todas las sedes) vs gerente limitado a la sede de sesión.
 * Si el API envía `alcanceRed`, manda; si no, cae a `esCentral`.
 */
export function resolveUsuariosAlcanceRed(
  page: UsuariosGestionAlcanceInput | null | undefined,
): boolean {
  if (!page) return false
  if (typeof page.alcanceRed === 'boolean') return page.alcanceRed
  return page.esCentral === true
}

export type OficinaRolesCatalogInput = {
  alcanceRed: boolean
  oficinaSesionId: number
  /** Selección del formulario (multi-sede). El catálogo de roles es por una sede. */
  oficinaIdsSeleccionadas?: readonly number[] | null
  /** Primera sede ya asignada en el detalle (edición). */
  oficinaAsignadaDetalleId?: number | null
}

function firstValidOficinaId(ids: readonly number[] | null | undefined): number {
  if (!ids?.length) return 0
  const hit = ids.find((id) => Number.isFinite(id) && id >= 1)
  return hit ?? 0
}

/**
 * Oficina usada en GET roles-disponibles / roles-asignacion.
 * - Sin alcance de red: siempre la sede de sesión.
 * - Con alcance de red: selección del form → sede asignada del detalle → sesión.
 */
export function resolveOficinaRolesCatalogId(input: OficinaRolesCatalogInput): number {
  const sesion = input.oficinaSesionId >= 1 ? input.oficinaSesionId : 0

  if (!input.alcanceRed) return sesion

  const desdeForm = firstValidOficinaId(input.oficinaIdsSeleccionadas)
  if (desdeForm >= 1) return desdeForm

  const desdeDetalle =
    input.oficinaAsignadaDetalleId != null && input.oficinaAsignadaDetalleId >= 1
      ? input.oficinaAsignadaDetalleId
      : 0
  if (desdeDetalle >= 1) return desdeDetalle

  return sesion
}
