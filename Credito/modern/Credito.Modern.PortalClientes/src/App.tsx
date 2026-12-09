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
import { LoginView } from './components/LoginView'
import { CambiarClaveView } from './components/CambiarClaveView'
import { MisCreditosView } from './components/MisCreditosView'
import { CreditoDetalleView } from './components/CreditoDetalleView'

const STORAGE_KEY = 'crediconfiable_portal_session'

interface StoredSession {
  token: string
  cliente: PortalClientePerfil
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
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
  const [showChangePwd, setShowChangePwd] = useState(false)
  const [creditosData, setCreditosData] = useState<PortalMisCreditosResponse | null>(null)
  const [detalle, setDetalle] = useState<PortalCreditoDetalle | null>(null)
  const [loading, setLoading] = useState(false)
  const [loadingDetalle, setLoadingDetalle] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null)

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault()
      setInstallPrompt(e as BeforeInstallPromptEvent)
    }
    window.addEventListener('beforeinstallprompt', onPrompt)
    return () => window.removeEventListener('beforeinstallprompt', onPrompt)
  }, [])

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

  const instalarApp = async () => {
    if (!installPrompt) return
    await installPrompt.prompt()
    await installPrompt.userChoice
    setInstallPrompt(null)
  }

  if (!session) {
    return <LoginView onSuccess={handleLogin} />
  }

  const obligatorio = session.cliente.debeCambiarClave

  return (
    <div className="pc-shell">
      <header className="pc-topbar">
        <div className="pc-topbar-inner">
          <div className="pc-brand">
            <img src="/icon.svg" alt="CrediConfiable" className="pc-brand-logo" />
            <div>
              <div className="pc-brand-title">CrediConfiable</div>
              <div className="pc-brand-sub">Portal de Clientes</div>
            </div>
          </div>
          <div className="pc-topbar-actions">
            {!obligatorio ? (
              <button
                type="button"
                className="pc-btn-ghost"
                onClick={() => setShowChangePwd((v) => !v)}
              >
                Clave
              </button>
            ) : null}
            <button type="button" className="pc-btn-ghost" onClick={logout}>
              Salir
            </button>
          </div>
        </div>
      </header>

      <main className="pc-main">
        {installPrompt ? (
          <div className="pc-install-bar">
            <span>Instala Mi Crédito en tu celular para ingresar más rápido.</span>
            <button type="button" className="pc-btn pc-btn-primary" onClick={() => void instalarApp()}>
              Instalar
            </button>
          </div>
        ) : null}

        {error ? (
          <div className="pc-alert pc-alert--error" role="alert" aria-live="polite">
            {error}
          </div>
        ) : null}

        {obligatorio || showChangePwd ? (
          <CambiarClaveView
            token={session.token}
            obligatorio={obligatorio}
            onDone={handlePasswordChanged}
            onCancel={() => setShowChangePwd(false)}
          />
        ) : loadingDetalle ? (
          <div className="pc-card pc-empty">Cargando cronograma y pagos…</div>
        ) : detalle ? (
          <CreditoDetalleView
            token={session.token}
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
