import { useState, type FormEvent } from 'react'
import { cambiarClavePortal, PortalApiError } from '../api/portalApi'

interface CambiarClaveViewProps {
  token: string
  obligatorio: boolean
  onDone: () => void
  onCancel?: () => void
}

export function CambiarClaveView({
  token,
  obligatorio,
  onDone,
  onCancel,
}: CambiarClaveViewProps) {
  const [actual, setActual] = useState('')
  const [nueva, setNueva] = useState('')
  const [confirmar, setConfirmar] = useState('')
  const [verClaves, setVerClaves] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [okMsg, setOkMsg] = useState<string | null>(null)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setOkMsg(null)

    if (nueva.trim().length < 6) {
      setError('Tu nueva contraseña debe tener al menos 6 caracteres.')
      return
    }
    if (nueva !== confirmar) {
      setError('La confirmación no coincide con la nueva contraseña.')
      return
    }

    setLoading(true)
    try {
      const res = await cambiarClavePortal(token, actual, nueva)
      setOkMsg(res.mensaje)
      setTimeout(onDone, 700)
    } catch (err) {
      setError(err instanceof PortalApiError ? err.message : 'No se pudo actualizar la contraseña.')
    } finally {
      setLoading(false)
    }
  }

  const inputType = verClaves ? 'text' : 'password'

  return (
    <div className="pc-card">
      <div className="pc-row-between" style={{ marginBottom: 6 }}>
        <h2 style={{ margin: 0, fontSize: 18 }}>
          {obligatorio ? 'Crea tu contraseña personal' : 'Cambiar contraseña'}
        </h2>
        <button
          type="button"
          className="pc-pass-toggle pc-pass-toggle--inline"
          onClick={() => setVerClaves((v) => !v)}
        >
          {verClaves ? 'Ocultar' : 'Mostrar'}
        </button>
      </div>
      <p style={{ margin: '0 0 14px', fontSize: 13.5, color: 'var(--muted)' }}>
        {obligatorio
          ? 'Por tu seguridad, cambia la clave temporal antes de consultar tus créditos.'
          : 'Elige una contraseña de al menos 6 caracteres distinta a tu DNI.'}
      </p>

      {error ? (
        <div className="pc-alert pc-alert--error" role="alert" aria-live="polite">
          {error}
        </div>
      ) : null}
      {okMsg ? (
        <div className="pc-alert pc-alert--ok" role="status" aria-live="polite">
          {okMsg}
        </div>
      ) : null}

      <form onSubmit={(e) => void submit(e)}>
        <div className="pc-field">
          <label htmlFor="pc-cl-act">
            {obligatorio ? 'Clave temporal recibida' : 'Contraseña actual'}
          </label>
          <input
            id="pc-cl-act"
            type={inputType}
            autoComplete="current-password"
            value={actual}
            onChange={(e) => setActual(e.target.value)}
          />
        </div>

        <div className="pc-field">
          <label htmlFor="pc-cl-new">Nueva contraseña (mín. 6 caracteres)</label>
          <input
            id="pc-cl-new"
            type={inputType}
            autoComplete="new-password"
            value={nueva}
            onChange={(e) => setNueva(e.target.value)}
          />
        </div>

        <div className="pc-field">
          <label htmlFor="pc-cl-rep">Repetir nueva contraseña</label>
          <input
            id="pc-cl-rep"
            type={inputType}
            autoComplete="new-password"
            value={confirmar}
            onChange={(e) => setConfirmar(e.target.value)}
          />
        </div>

        <div className="pc-actions-row">
          <button className="pc-btn pc-btn-primary" type="submit" disabled={loading}>
            {loading ? 'Guardando…' : 'Guardar contraseña'}
          </button>
          {!obligatorio && onCancel ? (
            <button className="pc-btn pc-btn-outline" type="button" onClick={onCancel}>
              Cancelar
            </button>
          ) : null}
        </div>
      </form>
    </div>
  )
}
