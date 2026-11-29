import { describe, expect, it } from 'vitest'
import { normalizeMenuItem, normalizeMenuItems } from './normalizeMenu'

describe('normalizeMenu', () => {
  it('acepta camelCase y PascalCase con ruta canónica', () => {
    expect(
      normalizeMenuItem({
        MenuId: 7,
        Denominacion: 'Tareas',
        Modulo: 'CREDITO',
        Url: '/Tareas/Index',
        Ruta: '/credito/tareas',
        Retirado: false,
        IndPadre: 0,
      }),
    ).toEqual(
      expect.objectContaining({
        menuId: 7,
        denominacion: 'Tareas',
        url: '/Tareas/Index',
        ruta: '/credito/tareas',
        retirado: false,
        indPadre: false,
      }),
    )
  })

  it('no inventa ruta si la API no la envía', () => {
    const item = normalizeMenuItem({
      menuId: 8,
      denominacion: 'Tareas',
      modulo: 'CREDITO',
      url: '/Tareas/Index',
    })
    expect(item.ruta).toBeNull()
  })

  it('retirado anula ruta', () => {
    const item = normalizeMenuItem({
      menuId: 9,
      denominacion: 'Caja chica',
      ruta: '/algo',
      retirado: true,
    })
    expect(item.retirado).toBe(true)
    expect(item.ruta).toBeNull()
  })

  it('filtra menuId inválido', () => {
    expect(normalizeMenuItems([{ menuId: 0, ruta: '/inicio' } as never])).toEqual([])
  })
})
