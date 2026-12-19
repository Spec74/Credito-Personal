import { useState, type FormEvent } from 'react'
import { cambiarClavePortal, PortalApiError } from '../api/portalApi'
import { validarPin } from '../auth/pinPolicy'
import { PinField } from './auth/PinField'

interface CambiarClaveViewProps {
  token: string
  dni: string
  obligatorio: boolean
  onDone: () => void
  onCancel?: () => void
}

/**
 * Cambio de PIN. Obligatorio solo para cuentas del esquema anterior con clave temporal;
 * las cuentas nuevas crean su PIN al activar y no pasan por aquí.
 */
export function CambiarClaveView({ token, dni, obligatorio, onDone, onCancel }: CambiarClaveViewProps) {
  const [actual, setActual] = useState('')
  const [nueva, setNueva] = useState('')
  const [confirmar, setConfirmar] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [okMsg, setOkMsg] = useState<string | null>(null)

  const errNueva = nueva ? validarPin(nueva, dni) : null
  const errConfirmar = confirmar && confirmar !== nueva ? 'Los dos PIN no coinciden.' : null

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setOkMsg(null)

    if (!actual) {
      setError(obligatorio ? 'Ingresa la clave que te dio tu agencia.' : 'Ingresa tu PIN actual.')
      return
    }
    const invalido = validarPin(nueva, dni)
    if (invalido) {
      setError(invalido)
      return
    }
    if (nueva !== confirmar) {
      setError('Los dos PIN no coinciden. Escríbelos de nuevo.')
      return
    }

    setLoading(true)
    try {
      const res = await cambiarClavePortal(token, actual, nueva)
      setOkMsg(res.mensaje)
      setTimeout(onDone, 700)
    } catch (err) {
      setError(err instanceof PortalApiError ? err.message : 'No se pudo actualizar el PIN.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="pc-card">
      <h2 style={{ margin: '0 0 6px', fontSize: 18 }}>
        {obligatorio ? 'Crea tu PIN personal' : 'Cambiar PIN'}
      </h2>
      <p style={{ margin: '0 0 14px', fontSize: 13.5, color: 'var(--muted)' }}>
        {obligatorio
          ? 'Por tu seguridad, reemplaza la clave que te dieron por un PIN de 6 números que solo tú conozcas.'
          : 'Elige un PIN de 6 números distinto al actual.'}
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

      <form onSubmit={(e) => void submit(e)} noValidate>
        <PinField
          label={obligatorio ? 'Clave que te dio tu agencia' : 'PIN actual'}
          value={actual}
          onChange={setActual}
          variant="libre"
          autoComplete="current-password"
        />
        <PinField
          label="PIN nuevo (6 números)"
          value={nueva}
          onChange={setNueva}
          autoComplete="new-password"
          error={errNueva}
        />
        <PinField
          label="Repite el PIN nuevo"
          value={confirmar}
          onChange={setConfirmar}
          autoComplete="new-password"
          error={errConfirmar}
        />

        <div className="pc-actions-row">
          <button className="pc-btn pc-btn-primary" type="submit" disabled={loading}>
            {loading ? 'Guardando…' : 'Guardar PIN'}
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
