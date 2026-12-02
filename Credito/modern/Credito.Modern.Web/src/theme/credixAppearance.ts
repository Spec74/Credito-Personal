import { resolveCredixDensity, type CredixDensity } from './credixDensity'

export type CredixMenuBehavior = 'collapsed' | 'expanded'
export type CredixDensityPreference = 'auto' | 'compact' | 'comfortable'
export type CredixStartupView = 'inicio' | 'last'
export type CredixContentWidth = 'standard' | 'wide'

export interface CredixAppearancePrefs {
  menuBehavior: CredixMenuBehavior
  density: CredixDensityPreference
  startupView: CredixStartupView
  contentWidth: CredixContentWidth
}

export const CREDIX_APPEARANCE_KEY = 'credix-appearance'
export const CREDIX_LAST_ROUTE_KEY = 'credix-last-route'

export const DEFAULT_APPEARANCE: CredixAppearancePrefs = {
  menuBehavior: 'expanded',
  density: 'auto',
  startupView: 'inicio',
  contentWidth: 'standard',
}

const STARTUP_BLOCKLIST = new Set([
  '/login',
  '/reportes/visor',
  '/configuracion/apariencia',
])

function isMenuBehavior(v: unknown): v is CredixMenuBehavior {
  return v === 'collapsed' || v === 'expanded'
}

function isDensityPref(v: unknown): v is CredixDensityPreference {
  return v === 'auto' || v === 'compact' || v === 'comfortable'
}

function isStartupView(v: unknown): v is CredixStartupView {
  return v === 'inicio' || v === 'last'
}

function isContentWidth(v: unknown): v is CredixContentWidth {
  return v === 'standard' || v === 'wide'
}

export function readAppearancePrefs(
  storage?: Pick<Storage, 'getItem'> | null,
): CredixAppearancePrefs {
  try {
    const raw = storage?.getItem(CREDIX_APPEARANCE_KEY)
    if (!raw) return { ...DEFAULT_APPEARANCE }
    const parsed = JSON.parse(raw) as Partial<CredixAppearancePrefs>
    return {
      menuBehavior: isMenuBehavior(parsed.menuBehavior)
        ? parsed.menuBehavior
        : DEFAULT_APPEARANCE.menuBehavior,
      density: isDensityPref(parsed.density) ? parsed.density : DEFAULT_APPEARANCE.density,
      startupView: isStartupView(parsed.startupView)
        ? parsed.startupView
        : DEFAULT_APPEARANCE.startupView,
      contentWidth: isContentWidth(parsed.contentWidth)
        ? parsed.contentWidth
        : DEFAULT_APPEARANCE.contentWidth,
    }
  } catch {
    return { ...DEFAULT_APPEARANCE }
  }
}

export function persistAppearancePrefs(
  prefs: CredixAppearancePrefs,
  storage?: Pick<Storage, 'setItem'> | null,
): void {
  try {
    storage?.setItem(CREDIX_APPEARANCE_KEY, JSON.stringify(prefs))
  } catch {
    /* private mode */
  }
}

export function resolveDensityFromPreference(
  preference: CredixDensityPreference,
): CredixDensity {
  if (preference === 'auto') return resolveCredixDensity()
  return preference
}

export function applyContentWidth(width: CredixContentWidth): void {
  if (typeof document === 'undefined') return
  document.documentElement.setAttribute('data-content-width', width)
}

export function isRememberableRoute(path: string): boolean {
  const clean = (path.split('?')[0] ?? '/').replace(/\/+$/, '') || '/'
  if (clean === '/' || clean === '/inicio') return false
  if (STARTUP_BLOCKLIST.has(clean)) return false
  if (clean.startsWith('/login')) return false
  return true
}

export function rememberLastRoute(
  path: string,
  storage?: Pick<Storage, 'setItem'> | null,
): void {
  if (!isRememberableRoute(path)) return
  try {
    const clean = (path.split('?')[0] ?? '/').replace(/\/+$/, '') || '/'
    storage?.setItem(CREDIX_LAST_ROUTE_KEY, clean)
  } catch {
    /* private mode */
  }
}

export function readLastRoute(storage?: Pick<Storage, 'getItem'> | null): string | null {
  try {
    const raw = storage?.getItem(CREDIX_LAST_ROUTE_KEY)?.trim()
    if (!raw || !isRememberableRoute(raw)) return null
    return raw
  } catch {
    return null
  }
}

export function resolveStartupPath(
  prefs: CredixAppearancePrefs,
  storage?: Pick<Storage, 'getItem'> | null,
): string {
  if (prefs.startupView === 'last') {
    const store =
      storage ?? (typeof window !== 'undefined' ? window.localStorage : null)
    return readLastRoute(store) ?? '/inicio'
  }
  return '/inicio'
}
