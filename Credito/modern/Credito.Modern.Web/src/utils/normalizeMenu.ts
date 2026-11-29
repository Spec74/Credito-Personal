import type { MenuItemDto } from '../types/api'
import { isMenuItemRetirado, resolveSpaPathFromMenuItem } from './resolveSpaPathFromMenuItem'

function readNumber(value: unknown): number | null {
  if (value == null || value === '') {
    return null
  }
  const n = Number(value)
  return Number.isFinite(n) ? n : null
}

/** SQL bit / JSON pueden llegar como boolean, 0/1 o PascalCase. */
export function readMenuIndPadre(value: unknown): boolean {
  if (value === true || value === 1 || value === '1') {
    return true
  }
  if (typeof value === 'string') {
    return value === 'true' || value === 'True'
  }
  return false
}

function readBool(value: unknown): boolean {
  if (value === true || value === 1 || value === '1') {
    return true
  }
  if (typeof value === 'string') {
    return value === 'true' || value === 'True'
  }
  return false
}

/**
 * Acepta camelCase y PascalCase del API.
 * `ruta` es canónica; si la API aún no la envía, se rellena una vez aquí (compat deploy).
 */
export function normalizeMenuItem(raw: Record<string, unknown>): MenuItemDto {
  const url = (raw.url ?? raw.Url ?? null) as string | null
  const denominacion = (raw.denominacion ?? raw.Denominacion ?? null) as string | null
  const modulo = (raw.modulo ?? raw.Modulo ?? null) as string | null
  const retirado =
    readBool(raw.retirado ?? raw.Retirado) || isMenuItemRetirado(url, denominacion)
  const rutaApi = (raw.ruta ?? raw.Ruta ?? null) as string | null
  const ruta =
    retirado
      ? null
      : (rutaApi?.trim() || resolveSpaPathFromMenuItem(url, denominacion, modulo))

  return {
    menuId: readNumber(raw.menuId ?? raw.MenuId) ?? 0,
    denominacion,
    modulo,
    url,
    icono: (raw.icono ?? raw.Icono ?? null) as string | null,
    indPadre: readMenuIndPadre(raw.indPadre ?? raw.IndPadre),
    orden: readNumber(raw.orden ?? raw.Orden),
    referencia: readNumber(raw.referencia ?? raw.Referencia),
    ruta,
    retirado,
  }
}

export function normalizeMenuItems(
  rows: Record<string, unknown>[] | MenuItemDto[],
): MenuItemDto[] {
  return rows
    .map((row): MenuItemDto => {
      if ('menuId' in row && typeof (row as MenuItemDto).menuId === 'number') {
        const item = row as MenuItemDto
        const retirado = item.retirado === true || isMenuItemRetirado(item.url, item.denominacion)
        const ruta =
          retirado
            ? null
            : (item.ruta?.trim() ||
                resolveSpaPathFromMenuItem(item.url, item.denominacion, item.modulo))
        return {
          ...item,
          indPadre: readMenuIndPadre(item.indPadre),
          orden: readNumber(item.orden),
          referencia: readNumber(item.referencia),
          ruta,
          retirado,
        }
      }
      return normalizeMenuItem(row as Record<string, unknown>)
    })
    .filter((i) => i.menuId > 0)
}
