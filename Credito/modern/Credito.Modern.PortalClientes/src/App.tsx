import { useCallback, useEffect, useState } from 'react'
import {
  fetchDetalleCredito,
  fetchMisCreditos,
  PortalApiError,
  type PortalClientePerfil,
  type PortalCreditoDetalle,
  type PortalLoginResponse,
  type PortalMisCreditosResponse,
} from './api/portalApi'
import { parseActivationLink } from './auth/activationLink'
import { ActivarAccesoView } from './components/auth/ActivarAccesoView'
import { LoginView } from './components/auth/LoginView'
import { InstallBar } from './components/InstallBar'
import { CambiarClaveView } from './components/CambiarClaveView'
import { MisCreditosView } from './components/MisCreditosView'
import { CreditoDetalleView } from './components/CreditoDetalleView'

const STORAGE_KEY = 'crediconfiable_portal_session'
const THEME_KEY = 'crediconfiable_portal_theme'

function loadTheme(): 'light' | 'dark' {
  try {
    const saved = localStorage.getItem(THEME_KEY)
    if (saved === 'dark' || saved === 'light') return saved
  } catch {
    // ignore storage errors
  }
  return 'light'
}

interface StoredSession {
  token: string
  cliente: PortalClientePerfil
}

function loadSession(): StoredSession | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as StoredSession) : null
  } catch {
    return null
  }
}

export function App() {
  const [session, setSession] = useState<StoredSession | null>(() => loadSession())
  const [theme, setTheme] = useState<'light' | 'dark'>(() => loadTheme())
  const [showChangePwd, setShowChangePwd] = useState(false)
  const [creditosData, setCreditosData] = useState<PortalMisCreditosResponse | null>(null)
  const [detalle, setDetalle] = useState<PortalCreditoDetalle | null>(null)
  const [loading, setLoading] = useState(false)
  const [loadingDetalle, setLoadingDetalle] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [activation, setActivation] = useState(() => parseActivationLink(window.location.hash))
  const [activarVisible, setActivarVisible] = useState(() => activation !== null)
  const [dniParaActivar, setDniParaActivar] = useState('')

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    try {
      localStorage.setItem(THEME_KEY, theme)
    } catch {
      // ignore
    }
  }, [theme])

  // El código del enlace no debe quedar en la barra de direcciones ni en el historial.
  useEffect(() => {
    if (parseActivationLink(window.location.hash)) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search)
    }
  }, [])

  const toggleTheme = () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))

  const logout = useCallback(() => {
    sessionStorage.removeItem(STORAGE_KEY)
    setSession(null)
    setCreditosData(null)
    setDetalle(null)
    setShowChangePwd(false)
    setError(null)
  }, [])

  const cargarCreditos = useCallback(
    async (tok: string) => {
      setLoading(true)
      setError(null)
      try {
        const res = await fetchMisCreditos(tok)
        setCreditosData(res)
      } catch (err) {
        if (err instanceof PortalApiError && err.status === 401) {
          logout()
          return
        }
        setError(err instanceof PortalApiError ? err.message : 'No se pudieron cargar tus créditos.')
      } finally {
        setLoading(false)
      }
    },
    [logout],
  )

  useEffect(() => {
    if (!session || session.cliente.debeCambiarClave) return
    void cargarCreditos(session.token)
  }, [session, cargarCreditos])

  const handleLogin = (res: PortalLoginResponse) => {
    const next: StoredSession = { token: res.accessToken, cliente: res.cliente }
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    setSession(next)
  }

  const handlePasswordChanged = () => {
    if (!session) return
    const updated: StoredSession = {
      ...session,
      cliente: { ...session.cliente, debeCambiarClave: false },
    }
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
    setSession(updated)
    setShowChangePwd(false)
  }

  const abrirDetalle = async (creditoId: number) => {
    if (!session) return
    setLoadingDetalle(true)
    setError(null)
    try {
      const det = await fetchDetalleCredito(session.token, creditoId)
      setDetalle(det)
    } catch (err) {
      if (err instanceof PortalApiError && err.status === 401) {
        logout()
        return
      }
      setError(err instanceof PortalApiError ? err.message : 'No se pudo cargar el detalle.')
    } finally {
      setLoadingDetalle(false)
    }
  }

  if (!session) {
    return (
      <>
        {activarVisible ? (
          <ActivarAccesoView
            initialDni={activation?.dni || dniParaActivar}
            initialCodigo={activation?.codigo ?? ''}
            onSuccess={handleLogin}
            onVolver={() => {
              setActivation(null)
              setActivarVisible(false)
            }}
            theme={theme}
            onToggleTheme={toggleTheme}
          />
        ) : (
          <LoginView
            onSuccess={handleLogin}
            onActivar={(dni) => {
              setDniParaActivar(dni)
              setActivarVisible(true)
            }}
            theme={theme}
            onToggleTheme={toggleTheme}
          />
        )}
        <InstallBar />
      </>
    )
  }

  const obligatorio = session.cliente.debeCambiarClave

  return (
    <div className="pc-shell">
      <header className="pc-topbar">
        <div className="pc-topbar-inner">
          <div className="pc-brand">
            <div className="pc-topbar-logo-plate">
              <img
                src="/brand/credix.png"
                srcSet="/brand/credix.png 1x, /brand/credix-3x.png 3x"
                alt="Inversiones CrediConfiable"
                className="pc-topbar-logo-img"
                width={108}
                height={43}
              />
            </div>
            <div className="pc-brand-meta">
              <div className="pc-brand-sub">Portal de Clientes</div>
            </div>
          </div>
          <div className="pc-topbar-actions">
            <button
              type="button"
              className="pc-btn-ghost"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
            >
              {theme === 'dark' ? 'Claro' : 'Oscuro'}
            </button>
            {!obligatorio ? (
              <button
                type="button"
                className="pc-btn-ghost"
                onClick={() => setShowChangePwd((v) => !v)}
              >
                PIN
              </button>
            ) : null}
            <button type="button" className="pc-btn-ghost" onClick={logout}>
              Salir
            </button>
          </div>
        </div>
      </header>

      <main className="pc-main">
        <InstallBar />

        {error ? (
          <div className="pc-alert pc-alert--error" role="alert" aria-live="polite">
            {error}
          </div>
        ) : null}

        {obligatorio || showChangePwd ? (
          <CambiarClaveView
            token={session.token}
            dni={session.cliente.dni}
            obligatorio={obligatorio}
            onDone={handlePasswordChanged}
            onCancel={() => setShowChangePwd(false)}
          />
        ) : loadingDetalle ? (
          <div className="pc-card pc-empty">Cargando cronograma y pagos…</div>
        ) : detalle ? (
          <CreditoDetalleView
            detalle={detalle}
            onBack={() => setDetalle(null)}
          />
        ) : loading && !creditosData ? (
          <div className="pc-card pc-empty">Cargando tus créditos…</div>
        ) : creditosData ? (
          <MisCreditosView
            data={creditosData}
            onSelectCredito={(id) => void abrirDetalle(id)}
            onRefresh={() => void cargarCreditos(session.token)}
            refreshing={loading}
          />
        ) : null}
      </main>
    </div>
  )
}
