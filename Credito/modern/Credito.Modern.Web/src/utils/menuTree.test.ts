import { describe, expect, it } from 'vitest'
import type { MenuItemDto } from '../types/api'
import { buildAntMenuItems } from './menuTree'

function item(partial: Partial<MenuItemDto> & Pick<MenuItemDto, 'menuId'>): MenuItemDto {
  return {
    denominacion: null,
    modulo: null,
    url: null,
    icono: null,
    indPadre: false,
    orden: null,
    referencia: null,
    ruta: null,
    ...partial,
  }
}

type Node = { key?: unknown; children?: Node[] }

function childKeys(nodes: Node[], parentKey: string): string[] {
  const parent = nodes.find((n) => n.key === parentKey)
  return (parent?.children ?? []).map((c) => String(c.key))
}

describe('buildAntMenuItems — enlace hijo→padre por Orden', () => {
  const reportes = item({ menuId: 8, denominacion: 'REPORTES', indPadre: true, orden: 30 })

  it('muestra CONTABILIDAD bajo REPORTES cuando Referencia = Orden del padre', () => {
    const contab = item({
      menuId: 49,
      denominacion: 'CONTABILIDAD',
      modulo: 'REPORTES',
      ruta: '/contabilidad',
      orden: 30.8,
      referencia: 30,
    })
    const tree = buildAntMenuItems([reportes, contab]) as Node[]
    expect(childKeys(tree, 'parent-8')).toContain('49')
  })

  it('NO muestra el hijo si Referencia apunta al MenuId del padre (bug corregido)', () => {
    const contabMal = item({
      menuId: 49,
      denominacion: 'CONTABILIDAD',
      modulo: 'REPORTES',
      ruta: '/contabilidad',
      orden: 30.8,
      referencia: 8,
    })
    const tree = buildAntMenuItems([reportes, contabMal]) as Node[]
    expect(childKeys(tree, 'parent-8')).not.toContain('49')
  })
})
