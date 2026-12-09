import { useState, type FormEvent } from 'react'
import { loginPortal, PortalApiError, type PortalLoginResponse } from '../api/portalApi'

interface LoginViewProps {
  onSuccess: (res: PortalLoginResponse) => void
}

export function LoginView({ onSuccess }: LoginViewProps) {
  const [dni, setDni] = useState('')
  const [clave, setClave] = useState('')
  const [verClave, setVerClave] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!dni.trim() || !clave) {
      setError('Ingresa tu DNI y contraseña.')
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
    <div className="pc-auth-wrap">
      <div className="pc-auth-card">
        <div className="pc-auth-head">
          <img src="/icon.svg" alt="CrediConfiable" />
          <h1>CrediConfiable</h1>
          <p>Portal de Clientes · Consulta tus créditos y cuotas</p>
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
            {loading ? 'Ingresando…' : 'Ingresar'}
          </button>
        </form>

        <p className="pc-helper">
          ¿Primera vez o olvidaste tu clave? Solicita tu clave temporal de 6 dígitos en tu agencia o
          con tu asesor de créditos.
        </p>
      </div>
    </div>
  )
}
