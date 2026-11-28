import { describe, expect, it } from 'vitest'
import {
  filterRolesParaAsignacion,
  isRoleCodigoBloqueado,
  isRoleLegacy,
  legacyMigrationHint,
} from './roleCatalog'

describe('roleCatalog', () => {
  it('marca CAJA CENTRAL y APROBADOR 1/2 como legacy', () => {
    expect(isRoleLegacy('CAJA CENTRAL')).toBe(true)
    expect(isRoleLegacy('CAJA')).toBe(false)
    expect(isRoleLegacy('APROBADOR 2')).toBe(true)
    expect(isRoleLegacy('APROBADOR')).toBe(false)
  })

  it('bloquea renombre de códigos de política', () => {
    expect(isRoleCodigoBloqueado('ENCARGADO')).toBe(true)
    expect(isRoleCodigoBloqueado('CAJA')).toBe(true)
    expect(isRoleCodigoBloqueado('PROMOTOR')).toBe(false)
  })

  it('filtra asignación a canónicos activos', () => {
    const list = filterRolesParaAsignacion([
      { denominacion: 'CAJA', estado: true },
      { denominacion: 'CAJA CENTRAL', estado: true },
      { denominacion: 'ANALISTA', estado: false },
      { denominacion: 'ENCARGADO', estado: true },
    ])
    expect(list.map((r) => r.denominacion)).toEqual(['CAJA', 'ENCARGADO'])
  })

  it('hint de migración caja central', () => {
    expect(legacyMigrationHint('CAJA CENTRAL')).toMatch(/CAJA/i)
  })
})
