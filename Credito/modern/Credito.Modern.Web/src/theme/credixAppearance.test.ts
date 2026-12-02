import { beforeEach, describe, expect, it } from 'vitest'
import {
  DEFAULT_APPEARANCE,
  isRememberableRoute,
  readAppearancePrefs,
  rememberLastRoute,
  resolveStartupPath,
  persistAppearancePrefs,
  readLastRoute,
  resolveDensityFromPreference,
  CREDIX_APPEARANCE_KEY,
  CREDIX_LAST_ROUTE_KEY,
} from './credixAppearance'

function memoryStorage(): Storage {
  const map = new Map<string, string>()
  return {
    get length() {
      return map.size
    },
    clear: () => map.clear(),
    getItem: (k: string) => map.get(k) ?? null,
    key: (i: number) => [...map.keys()][i] ?? null,
    removeItem: (k: string) => {
      map.delete(k)
    },
    setItem: (k: string, v: string) => {
      map.set(k, String(v))
    },
  }
}

describe('credixAppearance', () => {
  let storage: Storage

  beforeEach(() => {
    storage = memoryStorage()
  })

  it('lee defaults si no hay preferencias', () => {
    expect(readAppearancePrefs(storage)).toEqual(DEFAULT_APPEARANCE)
  })

  it('persiste y relee menú / densidad / inicio / ancho', () => {
    persistAppearancePrefs(
      {
        menuBehavior: 'collapsed',
        density: 'comfortable',
        startupView: 'last',
        contentWidth: 'wide',
      },
      storage,
    )
    expect(storage.getItem(CREDIX_APPEARANCE_KEY)).toBeTruthy()
    expect(readAppearancePrefs(storage)).toEqual({
      menuBehavior: 'collapsed',
      density: 'comfortable',
      startupView: 'last',
      contentWidth: 'wide',
    })
  })

  it('recuerda última ruta operativa y resuelve startup', () => {
    expect(isRememberableRoute('/login')).toBe(false)
    expect(isRememberableRoute('/inicio')).toBe(false)
    expect(isRememberableRoute('/configuracion/apariencia')).toBe(false)
    rememberLastRoute('/caja/diario', storage)
    expect(storage.getItem(CREDIX_LAST_ROUTE_KEY)).toBe('/caja/diario')
    expect(readLastRoute(storage)).toBe('/caja/diario')
    expect(
      resolveStartupPath({ ...DEFAULT_APPEARANCE, startupView: 'last' }, storage),
    ).toBe('/caja/diario')
    expect(resolveStartupPath(DEFAULT_APPEARANCE, storage)).toBe('/inicio')
  })

  it('ignora JSON corrupto o valores inválidos', () => {
    storage.setItem(CREDIX_APPEARANCE_KEY, '{no-json')
    expect(readAppearancePrefs(storage)).toEqual(DEFAULT_APPEARANCE)
    persistAppearancePrefs(
      {
        menuBehavior: 'collapsed',
        density: 'compact',
        startupView: 'last',
        contentWidth: 'wide',
      },
      storage,
    )
    const raw = JSON.parse(storage.getItem(CREDIX_APPEARANCE_KEY)!)
    raw.menuBehavior = 'weird'
    raw.contentWidth = 'ultra'
    storage.setItem(CREDIX_APPEARANCE_KEY, JSON.stringify(raw))
    expect(readAppearancePrefs(storage)).toEqual({
      menuBehavior: DEFAULT_APPEARANCE.menuBehavior,
      density: 'compact',
      startupView: 'last',
      contentWidth: DEFAULT_APPEARANCE.contentWidth,
    })
  })

  it('resuelve densidad fija sin mirar viewport', () => {
    expect(resolveDensityFromPreference('compact')).toBe('compact')
    expect(resolveDensityFromPreference('comfortable')).toBe('comfortable')
  })

  it('no recuerda login ni apariencia como última ruta', () => {
    rememberLastRoute('/login', storage)
    rememberLastRoute('/configuracion/apariencia', storage)
    expect(readLastRoute(storage)).toBeNull()
  })
})
