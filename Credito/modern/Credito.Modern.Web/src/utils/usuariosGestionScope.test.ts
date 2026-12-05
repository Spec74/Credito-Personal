import { describe, expect, it } from 'vitest'
import {
  resolveOficinaRolesCatalogId,
  resolveUsuariosAlcanceRed,
} from './usuariosGestionScope'

describe('resolveUsuariosAlcanceRed', () => {
  it('sin página → false (hooks seguros antes de cargar)', () => {
    expect(resolveUsuariosAlcanceRed(undefined)).toBe(false)
    expect(resolveUsuariosAlcanceRed(null)).toBe(false)
  })

  it('alcanceRed explícito manda sobre esCentral', () => {
    expect(resolveUsuariosAlcanceRed({ alcanceRed: true, esCentral: false })).toBe(true)
    expect(resolveUsuariosAlcanceRed({ alcanceRed: false, esCentral: true })).toBe(false)
  })

  it('sin alcanceRed usa esCentral (compat API antigua)', () => {
    expect(resolveUsuariosAlcanceRed({ esCentral: true })).toBe(true)
    expect(resolveUsuariosAlcanceRed({ esCentral: false })).toBe(false)
  })
})

describe('resolveOficinaRolesCatalogId', () => {
  it('sin alcance de red siempre usa la sede de sesión', () => {
    expect(
      resolveOficinaRolesCatalogId({
        alcanceRed: false,
        oficinaSesionId: 3,
        oficinaIdsSeleccionadas: [9, 10],
        oficinaAsignadaDetalleId: 8,
      }),
    ).toBe(3)
  })

  it('con alcance: prioriza selección del form', () => {
    expect(
      resolveOficinaRolesCatalogId({
        alcanceRed: true,
        oficinaSesionId: 1,
        oficinaIdsSeleccionadas: [7, 2],
        oficinaAsignadaDetalleId: 4,
      }),
    ).toBe(7)
  })

  it('con alcance: si el form está vacío usa detalle, luego sesión', () => {
    expect(
      resolveOficinaRolesCatalogId({
        alcanceRed: true,
        oficinaSesionId: 1,
        oficinaIdsSeleccionadas: [],
        oficinaAsignadaDetalleId: 4,
      }),
    ).toBe(4)

    expect(
      resolveOficinaRolesCatalogId({
        alcanceRed: true,
        oficinaSesionId: 1,
        oficinaIdsSeleccionadas: undefined,
        oficinaAsignadaDetalleId: null,
      }),
    ).toBe(1)
  })

  it('ignora ids inválidos en la selección', () => {
    expect(
      resolveOficinaRolesCatalogId({
        alcanceRed: true,
        oficinaSesionId: 2,
        oficinaIdsSeleccionadas: [0, -1, 5],
      }),
    ).toBe(5)
  })
})
