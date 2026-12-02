import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { ConfigProvider } from 'antd'
import {
  applyCredixDensity,
  type CredixDensity,
} from './credixDensity'
import { densityThemeTokens } from './credixDensityTheme'
import {
  applyContentWidth,
  CREDIX_APPEARANCE_KEY,
  DEFAULT_APPEARANCE,
  persistAppearancePrefs,
  readAppearancePrefs,
  resolveDensityFromPreference,
  type CredixAppearancePrefs,
  type CredixContentWidth,
  type CredixDensityPreference,
  type CredixMenuBehavior,
  type CredixStartupView,
} from './credixAppearance'

interface AppearanceContextValue {
  prefs: CredixAppearancePrefs
  densityResolved: CredixDensity
  setMenuBehavior: (value: CredixMenuBehavior) => void
  setDensityPreference: (value: CredixDensityPreference) => void
  setStartupView: (value: CredixStartupView) => void
  setContentWidth: (value: CredixContentWidth) => void
  patchPrefs: (patch: Partial<CredixAppearancePrefs>) => void
  resetPrefs: () => void
}

const AppearanceContext = createContext<AppearanceContextValue | null>(null)

function initialPrefs(): CredixAppearancePrefs {
  return typeof window === 'undefined'
    ? { ...DEFAULT_APPEARANCE }
    : readAppearancePrefs(window.localStorage)
}

export function CredixAppearanceProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState<CredixAppearancePrefs>(initialPrefs)
  const [densityResolved, setDensityResolved] = useState<CredixDensity>(() =>
    resolveDensityFromPreference(initialPrefs().density),
  )

  useEffect(() => {
    const sync = () => setDensityResolved(resolveDensityFromPreference(prefs.density))
    sync()
    if (prefs.density !== 'auto') return
    const mqCoarse = window.matchMedia('(pointer: coarse)')
    const mqNarrow = window.matchMedia('(max-width: 991px)')
    mqCoarse.addEventListener('change', sync)
    mqNarrow.addEventListener('change', sync)
    window.addEventListener('resize', sync)
    return () => {
      mqCoarse.removeEventListener('change', sync)
      mqNarrow.removeEventListener('change', sync)
      window.removeEventListener('resize', sync)
    }
  }, [prefs.density])

  useEffect(() => {
    applyCredixDensity(densityResolved)
  }, [densityResolved])

  useEffect(() => {
    applyContentWidth(prefs.contentWidth)
  }, [prefs.contentWidth])

  // Otras pestañas del mismo origen sincronizan menú / densidad / ancho.
  useEffect(() => {
    const onStorage = (ev: StorageEvent) => {
      if (ev.key !== CREDIX_APPEARANCE_KEY) return
      const next = readAppearancePrefs(window.localStorage)
      setPrefs(next)
      setDensityResolved(resolveDensityFromPreference(next.density))
      applyContentWidth(next.contentWidth)
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const commit = useCallback((next: CredixAppearancePrefs) => {
    setPrefs(next)
    persistAppearancePrefs(next, window.localStorage)
  }, [])

  const patchPrefs = useCallback((patch: Partial<CredixAppearancePrefs>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch }
      persistAppearancePrefs(next, window.localStorage)
      return next
    })
  }, [])

  const setMenuBehavior = useCallback(
    (menuBehavior: CredixMenuBehavior) => patchPrefs({ menuBehavior }),
    [patchPrefs],
  )
  const setDensityPreference = useCallback(
    (density: CredixDensityPreference) => patchPrefs({ density }),
    [patchPrefs],
  )
  const setStartupView = useCallback(
    (startupView: CredixStartupView) => patchPrefs({ startupView }),
    [patchPrefs],
  )
  const setContentWidth = useCallback(
    (contentWidth: CredixContentWidth) => patchPrefs({ contentWidth }),
    [patchPrefs],
  )
  const resetPrefs = useCallback(() => commit({ ...DEFAULT_APPEARANCE }), [commit])

  const value = useMemo(
    () => ({
      prefs,
      densityResolved,
      setMenuBehavior,
      setDensityPreference,
      setStartupView,
      setContentWidth,
      patchPrefs,
      resetPrefs,
    }),
    [
      prefs,
      densityResolved,
      setMenuBehavior,
      setDensityPreference,
      setStartupView,
      setContentWidth,
      patchPrefs,
      resetPrefs,
    ],
  )

  const densityTheme = useMemo(
    () => densityThemeTokens(densityResolved),
    [densityResolved],
  )

  return (
    <AppearanceContext.Provider value={value}>
      <ConfigProvider theme={densityTheme}>{children}</ConfigProvider>
    </AppearanceContext.Provider>
  )
}

export function useCredixAppearance(): AppearanceContextValue {
  const ctx = useContext(AppearanceContext)
  if (!ctx) {
    throw new Error('useCredixAppearance requiere CredixAppearanceProvider')
  }
  return ctx
}
