import { useState, type FormEvent } from 'react'
import { loginPortal, PortalApiError, type PortalLoginResponse } from '../api/portalApi'

interface LoginViewProps {
  onSuccess: (res: PortalLoginResponse) => void
  theme: 'light' | 'dark'
  onToggleTheme: () => void
}

export function LoginView({ onSuccess, theme, onToggleTheme }: LoginViewProps) {
  const [dni, setDni] = useState('')
  const [clave, setClave] = useState('')
  const [verClave, setVerClave] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!dni.trim() || !clave) {
      setError('Ingresa tu número de DNI y tu contraseña.')
      return
    }

    setLoading(true)
    setError(null)
    try {
      const res = await loginPortal(dni, clave)
      onSuccess(res)
    } catch (err) {
      setError(err instanceof PortalApiError ? err.message : 'No se pudo conectar con el servidor.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="pc-auth-page">
      <div className="pc-auth-topbar">
        <span className="pc-auth-badge">Portal de Clientes</span>
        <button
          type="button"
          className="pc-theme-btn"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
        >
          {theme === 'dark' ? 'Modo claro' : 'Modo oscuro'}
        </button>
      </div>

      <div className="pc-auth-shell">
        <aside className="pc-auth-brand-panel" aria-label="Información del portal">
          <div className="pc-logo-plate">
            <img
              src="/brand/credix.png"
              srcSet="/brand/credix.png 1x, /brand/credix-3x.png 3x"
              alt="Inversiones CrediConfiable"
              className="pc-logo-img"
              width={220}
              height={87}
            />
          </div>
          <h2>Consulta tu crédito cuando quieras</h2>
          <p className="pc-auth-lead">
            Revisa tus cuotas, fechas de pago y el historial completo de tus créditos desde tu
            celular o computadora.
          </p>
          <ul className="pc-auth-benefits">
            <li>
              <strong>Saldo al día:</strong> conoce cuánto llevas pagado y cuánto te falta.
            </li>
            <li>
              <strong>Próxima cuota:</strong> revisa el monto exacto y la fecha de vencimiento.
            </li>
            <li>
              <strong>Historial claro:</strong> consulta tus pagos realizados y créditos anteriores.
            </li>
          </ul>
        </aside>

        <section className="pc-auth-card" aria-label="Iniciar sesión">
          <div className="pc-auth-mobile-logo">
            <div className="pc-logo-plate pc-logo-plate--sm">
              <img
                src="/brand/credix.png"
                srcSet="/brand/credix.png 1x, /brand/credix-3x.png 3x"
                alt="Inversiones CrediConfiable"
                className="pc-logo-img"
                width={176}
                height={70}
              />
            </div>
          </div>

          <div className="pc-auth-head">
            <h1>Bienvenido</h1>
            <p>Ingresa con tu DNI y contraseña para ver tus créditos.</p>
          </div>

          {error ? (
            <div className="pc-alert pc-alert--error" role="alert" aria-live="polite">
              {error}
            </div>
          ) : null}

          <form onSubmit={(e) => void submit(e)}>
            <div className="pc-field">
              <label htmlFor="pc-dni">DNI / Documento</label>
              <input
                id="pc-dni"
                type="text"
                inputMode="numeric"
                autoComplete="username"
                maxLength={15}
                placeholder="Ej. 45871234"
                value={dni}
                onChange={(e) => setDni(e.target.value)}
              />
            </div>

            <div className="pc-field">
              <label htmlFor="pc-clave">Contraseña</label>
              <div className="pc-pass-wrap">
                <input
                  id="pc-clave"
                  type={verClave ? 'text' : 'password'}
                  autoComplete="current-password"
                  maxLength={64}
                  placeholder="Ingresa tu contraseña"
                  value={clave}
                  onChange={(e) => setClave(e.target.value)}
                />
                <button
                  type="button"
                  className="pc-pass-toggle"
                  onClick={() => setVerClave((v) => !v)}
                  aria-label={verClave ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                >
                  {verClave ? 'Ocultar' : 'Ver'}
                </button>
              </div>
            </div>

            <button className="pc-btn pc-btn-primary pc-btn-block" type="submit" disabled={loading}>
              {loading ? 'Ingresando…' : 'Ingresar a mi cuenta'}
            </button>
          </form>

          <div className="pc-helper-box">
            <strong>¿Primera vez o olvidaste tu clave?</strong>
            <p>
              Solicita tu clave temporal de 6 dígitos en tu agencia o con tu asesor de créditos.
            </p>
          </div>
        </section>
      </div>
    </div>
  )
}
