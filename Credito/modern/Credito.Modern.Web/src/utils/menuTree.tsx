import type { MenuProps } from 'antd'
import type { MenuItemDto } from '../types/api'
import { formatMenuLabel } from './formatMenuLabel'
import { dashboardMenuIcon, menuItemIcon, parentMenuIcon } from './menuIcons'
import { readMenuIndPadre } from './normalizeMenu'

type AntMenuItem = Required<MenuProps>['items'][number]

function sortItems(items: MenuItemDto[]): MenuItemDto[] {
  return [...items].sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0))
}

function toMenuNode(item: MenuItemDto): AntMenuItem {
  const key = String(item.menuId)
  const text = formatMenuLabel(item.denominacion) || `Menú ${item.menuId}`
  return {
    key,
    icon: menuItemIcon(item.icono, item.denominacion, item.modulo),
    // title nativo: si aún corta en pantallas angostas, el hover muestra el nombre completo.
    label: (
      <span className="credix-menu-label" title={text}>
        {text}
      </span>
    ),
  }
}

function ordenKey(value: number | null | undefined): number | null {
  if (value == null) {
    return null
  }
  return Math.trunc(value)
}

function isPadre(item: MenuItemDto): boolean {
  return readMenuIndPadre(item.indPadre)
}

/** Gerencia: módulos retirados. No se pintan aunque el menú aún exista en SQL. */
function isMenuRetirado(item: MenuItemDto): boolean {
  return item.retirado === true
}

/** Ruta SPA canónica del ítem (viene de la API / normalizeMenu). */
export function menuItemRuta(item: MenuItemDto): string | null {
  const ruta = item.ruta?.trim()
  return ruta || null
}

/**
 * Árbol de menú Credix (jerarquía del maestro: IndPadre + Referencia = Orden del padre).
 */
export function buildAntMenuItems(items: MenuItemDto[]): AntMenuItem[] {
  const sorted = sortItems(items.filter((i) => !isMenuRetirado(i)))
  const parents = sorted.filter((i) => isPadre(i))

  if (parents.length === 0) {
    return buildByModulo(sorted)
  }

  const submenuParents: AntMenuItem[] = []

  for (const parent of parents) {
    const parentOrden = ordenKey(parent.orden)
    const children = sorted.filter((c) => {
      if (isPadre(c)) {
        return false
      }
      const ref = ordenKey(c.referencia)
      if (parentOrden == null || ref == null || ref !== parentOrden) {
        return false
      }
      // Sin ruta canónica no hay pantalla; no pintar placeholder en el menú.
      if (!menuItemRuta(c)) {
        return false
      }
      // El ítem fijo «Dashboard» ya apunta a /inicio; no duplicar bajo REPORTES.
      return !isInicioDashboardItem(c)
    })

    if (children.length === 0) {
      // Padre vacío o solo ítems sin pantalla / Dashboard: no listar como hoja.
      continue
    }

    const parentLabel =
      formatMenuLabel(parent.denominacion) || `Grupo ${parent.menuId}`
    submenuParents.push({
      key: `parent-${parent.menuId}`,
      icon: parentMenuIcon(parent.denominacion),
      label: (
        <span className="credix-menu-label" title={parentLabel}>
          {parentLabel}
        </span>
      ),
      children: children.map((c) => toMenuNode(c)),
    })
  }

  const dashboard: AntMenuItem = {
    key: 'dashboard',
    icon: dashboardMenuIcon,
    label: 'Dashboard',
  }

  return [dashboard, ...submenuParents]
}

/** Ítem del SP que abre el mismo tablero que el Dashboard fijo del chrome. */
function isInicioDashboardItem(item: MenuItemDto): boolean {
  return menuItemRuta(item) === '/inicio'
}

/** Solo si el SP no marca padres (datos atípicos). */
function buildByModulo(items: MenuItemDto[]): AntMenuItem[] {
  const groups = new Map<string, MenuItemDto[]>()
  for (const item of items.filter(
    (i) => !isPadre(i) && !isInicioDashboardItem(i) && menuItemRuta(i),
  )) {
    const mod = item.modulo?.trim() || 'General'
    const list = groups.get(mod) ?? []
    list.push(item)
    groups.set(mod, list)
  }
  const dashboard: AntMenuItem = {
    key: 'dashboard',
    icon: dashboardMenuIcon,
    label: 'Dashboard',
  }
  const grouped = [...groups.entries()].map(([modulo, groupItems]) => ({
    key: `mod-${modulo}`,
    icon: parentMenuIcon(modulo),
    label: formatMenuLabel(modulo),
    children: sortItems(groupItems).map((i) => toMenuNode(i)),
  }))
  return [dashboard, ...grouped]
}

export function findMenuItem(
  items: MenuItemDto[],
  menuId: number,
): MenuItemDto | undefined {
  return items.find((i) => i.menuId === menuId)
}

/**
 * Resalta el ítem del menú cuya ruta SPA coincide con la ubicación actual.
 * Prefiere la coincidencia más larga (p. ej. `/caja/diario` sobre `/caja`).
 */
export function findSelectedMenuKeys(
  pathname: string,
  items: MenuItemDto[],
): string[] {
  const path = pathname.replace(/\/+$/, '') || '/'
  if (path === '/inicio') {
    return ['dashboard']
  }

  let best: { key: string; len: number } | null = null
  for (const item of items) {
    if (isPadre(item)) {
      continue
    }
    const spa = menuItemRuta(item)
    if (!spa) {
      continue
    }
    const target = spa.split('?')[0].replace(/\/+$/, '') || '/'
    if (path === target || path.startsWith(`${target}/`)) {
      if (!best || target.length > best.len) {
        best = { key: String(item.menuId), len: target.length }
      }
    }
  }
  return best ? [best.key] : path.startsWith('/inicio') ? ['dashboard'] : []
}

/** Abrir solo el submenú del ítem activo (evita saturar el sidebar). */
export function defaultOpenMenuKeys(
  items: MenuItemDto[],
  pathname?: string,
): string[] {
  if (pathname) {
    const selected = findSelectedMenuKeys(pathname, items)
    const selectedId = Number(selected[0])
    if (!Number.isNaN(selectedId) && selectedId > 0) {
      const child = items.find((i) => i.menuId === selectedId)
      const ref = child ? ordenKey(child.referencia) : null
      if (ref != null) {
        const parent = items.find(
          (i) => isPadre(i) && ordenKey(i.orden) === ref,
        )
        if (parent) {
          return [`parent-${parent.menuId}`]
        }
      }
    }
    return []
  }

  const sorted = sortItems(items)
  const parents = sorted.filter((i) => isPadre(i))
  // Sin ruta: abrir solo el primer grupo (menos ruido que todos abiertos).
  return parents.length > 0 ? [`parent-${parents[0].menuId}`] : []
}

