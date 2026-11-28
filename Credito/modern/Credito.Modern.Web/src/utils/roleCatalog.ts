/**
 * Catálogo canónico vs legacy (códigos MAESTRO.Rol).
 * No renombrar códigos de políticas; deprecar alias en UI y SQL de consolidación.
 */

/** Códigos vivos recomendados en altas / asignación. */
export const ROLES_CANONICOS = [
  'ADMINISTRADOR',
  'ENCARGADO',
  'ANALISTA',
  'CAJA',
  'APROBADOR',
  'LECTURA',
  'LECTURA_SALDO',
  'REPORTE',
  'REPORTEPARCIAL',
  'ANULACION_MOV',
  'SALDOS CAJA',
] as const

/** No crear ni reactivar; migrar a canónico. */
export const ROLES_LEGACY_NO_ASIGNAR = [
  'CAJA CENTRAL',
  'CAJERO',
  'APROBADOR 1',
  'APROBADOR 2',
  'ADMIN',
  'GESTOR',
] as const

/** Denominación de políticas: no renombrar el código en BD. */
export const ROLES_CODIGO_BLOQUEADO = [
  'ADMINISTRADOR',
  'ENCARGADO',
  'ANALISTA',
  'CAJA',
  'APROBADOR',
  'LECTURA',
  'LECTURA_SALDO',
  'ANULACION_MOV',
  'SALDOS CAJA',
  'REPORTE',
  'REPORTEPARCIAL',
] as const

function norm(d: string): string {
  return d.trim().toUpperCase().replace(/\s+/g, ' ')
}

export function isRoleLegacy(denominacion: string): boolean {
  const n = norm(denominacion)
  return (ROLES_LEGACY_NO_ASIGNAR as readonly string[]).some((x) => norm(x) === n)
}

export function isRoleCodigoBloqueado(denominacion: string): boolean {
  const n = norm(denominacion)
  return (ROLES_CODIGO_BLOQUEADO as readonly string[]).some((x) => norm(x) === n)
}

/** Roles que el encargado/admin debería ofrecer al asignar (activos y no legacy). */
export function filterRolesParaAsignacion<T extends { denominacion: string; estado?: boolean }>(
  roles: T[],
): T[] {
  return roles.filter((r) => {
    if (r.estado === false) return false
    return !isRoleLegacy(r.denominacion)
  })
}

export function legacyMigrationHint(denominacion: string): string | undefined {
  const n = norm(denominacion)
  if (n === 'CAJA CENTRAL' || n === 'CAJERO')
    return 'Legacy: use CAJA (cajero). La caja física «CAJA CENTRAL» está en el maestro de cajas.'
  if (n.startsWith('APROBADOR ') || n === 'APROBADOR 1' || n === 'APROBADOR 2')
    return 'Legacy: use APROBADOR unificado.'
  if (n === 'ADMIN') return 'Legacy: use ADMINISTRADOR.'
  if (n === 'GESTOR') return 'Legacy: preferir ANALISTA.'
  return undefined
}
