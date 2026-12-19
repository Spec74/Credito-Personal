import { useState, type FormEvent } from 'react'
import { activarPortal, PortalApiError, type PortalLoginResponse } from '../../api/portalApi'
import { CODIGO_LENGTH, validarCodigo, validarPin } from '../../auth/pinPolicy'
import { loadRememberedDni, saveRememberedDni } from '../../auth/storage'
import { AuthFrame } from './AuthFrame'
import { PinField } from './PinField'

interface ActivarAccesoViewProps {
  initialDni?: string
  initialCodigo?: string
  onSuccess: (res: PortalLoginResponse) => void
  onVolver: () => void
  theme: 'light' | 'dark'
  onToggleTheme: () => void
}

/**
 * Primer ingreso. El cliente recibe de su agencia un código (idealmente por un enlace de WhatsApp que ya lo trae
 * cargado), elige su PIN y entra directamente: un solo formulario, sin clave temporal ni segundo cambio de clave.
 */
export function ActivarAccesoView({
  initialDni = '',
  initialCodigo = '',
  onSuccess,
  onVolver,
  theme,
  onToggleTheme,
}: ActivarAccesoViewProps) {
  const [dni, setDni] = useState(initialDni || loadRememberedDni())
  const [codigo, setCodigo] = useState(initialCodigo)
  const [pin, setPin] = useState('')
  const [confirmar, setConfirmar] = useState('')
  const [tocado, setTocado] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const errCodigo = tocado ? validarCodigo(codigo) : null
  const errPin = tocado && pin ? validarPin(pin, dni) : null
  const errConfirmar = tocado && confirmar && confirmar !== pin ? 'Los dos PIN no coinciden.' : null

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setTocado(true)
    setError(null)

    if (!dni.trim()) {
      setError('Ingresa tu DNI.')
      return
    }
    // Los errores de campo ya se muestran junto a cada campo (aria-describedby); aquí solo se detiene el envío.
    if (validarCodigo(codigo) || validarPin(pin, dni) || pin !== confirmar) {
      if (!pin) setError('Crea tu PIN de 6 números.')
      else if (!confirmar) setError('Repite tu PIN para confirmarlo.')
      return
    }

    setLoading(true)
    try {
      const res = await activarPortal(dni, codigo, pin)
      saveRememberedDni(dni.trim())
      onSuccess(res)
    } catch (err) {
      setError(err instanceof PortalApiError ? err.message : 'No se pudo conectar con el servidor.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthFrame
      theme={theme}
      onToggleTheme={onToggleTheme}
      title="Activa tu acceso"
      subtitle="Usa el código que te dio tu agencia y crea tu PIN de 6 números."
      footer={
        <div className="pc-helper-box">
          <strong>¿No tienes código o ya venció?</strong>
          <p>Pídelo a tu asesor o en tu agencia. Es de un solo uso y dura 72 horas.</p>
          <button type="button" className="pc-link-btn" onClick={onVolver}>
            Ya tengo PIN · Ingresar
          </button>
        </div>
      }
    >
      {error ? (
        <div className="pc-alert pc-alert--error" role="alert" aria-live="polite">
          {error}
        </div>
      ) : null}

      <form onSubmit={(e) => void submit(e)} noValidate>
        <div className="pc-field">
          <label htmlFor="pc-act-dni">DNI / Documento</label>
          <input
            id="pc-act-dni"
            type="text"
            inputMode="numeric"
            autoComplete="username"
            maxLength={15}
            value={dni}
            onChange={(e) => setDni(e.target.value)}
          />
        </div>

        <PinField
          label={`Código de activación (${CODIGO_LENGTH} números)`}
          value={codigo}
          onChange={setCodigo}
          variant="codigo"
          autoComplete="one-time-code"
          error={errCodigo}
        />

        <PinField
          label="Crea tu PIN (6 números)"
          value={pin}
          onChange={setPin}
          autoComplete="new-password"
          hint="Fácil de recordar para ti, difícil de adivinar: evita 123456, tu DNI o fechas repetidas."
          error={errPin}
        />

        <PinField
          label="Repite tu PIN"
          value={confirmar}
          onChange={setConfirmar}
          autoComplete="new-password"
          error={errConfirmar}
        />

        <button className="pc-btn pc-btn-primary pc-btn-block" type="submit" disabled={loading}>
          {loading ? 'Activando…' : 'Activar y entrar'}
        </button>
      </form>
    </AuthFrame>
  )
}
