import { useState, type FormEvent } from 'react'
import { loginPortal, PortalApiError, type PortalLoginResponse } from '../../api/portalApi'
import { loadRememberedDni, saveRememberedDni } from '../../auth/storage'
import { AuthFrame } from './AuthFrame'
import { PinField } from './PinField'

interface LoginViewProps {
  onSuccess: (res: PortalLoginResponse) => void
  onActivar: (dni: string) => void
  theme: 'light' | 'dark'
  onToggleTheme: () => void
}

export function LoginView({ onSuccess, onActivar, theme, onToggleTheme }: LoginViewProps) {
  const recordado = loadRememberedDni()
  const [dni, setDni] = useState(recordado)
  const [recordar, setRecordar] = useState(recordado !== '')
  const [pin, setPin] = useState('')
  // Clientes con contraseña de letras (esquema anterior): teclado completo.
  const [tecladoCompleto, setTecladoCompleto] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!dni.trim() || !pin) {
      setError('Ingresa tu DNI y tu PIN.')
      return
    }

    setLoading(true)
    setError(null)
    try {
      const res = await loginPortal(dni, pin)
      saveRememberedDni(recordar ? dni.trim() : null)
      onSuccess(res)
    } catch (err) {
      setPin('')
      setError(err instanceof PortalApiError ? err.message : 'No se pudo conectar con el servidor.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthFrame
      theme={theme}
      onToggleTheme={onToggleTheme}
      title="Bienvenido"
      subtitle="Ingresa con tu DNI y tu PIN de 6 números."
      footer={
        <div className="pc-helper-box">
          <strong>¿Primera vez?</strong>
          <p>
            Pide en tu agencia tu código de activación y{' '}
            <button type="button" className="pc-link-btn" onClick={() => onActivar(dni.trim())}>
              activa tu acceso
            </button>
            .
          </p>
          <strong>¿Olvidaste tu PIN?</strong>
          <p>Pide a tu asesor o en tu agencia que restablezca tu acceso. Te darán un código nuevo.</p>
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

        <PinField
          label="PIN"
          value={pin}
          onChange={setPin}
          variant={tecladoCompleto ? 'libre' : 'pin'}
          autoComplete="current-password"
          autoFocus={recordado !== ''}
        />

        <label className="pc-check">
          <input type="checkbox" checked={recordar} onChange={(e) => setRecordar(e.target.checked)} />
          Recordar mi DNI en este equipo
        </label>

        <button className="pc-btn pc-btn-primary pc-btn-block" type="submit" disabled={loading}>
          {loading ? 'Ingresando…' : 'Ingresar a mi cuenta'}
        </button>

        <button
          type="button"
          className="pc-link-btn pc-link-btn--center"
          onClick={() => {
            setTecladoCompleto((v) => !v)
            setPin('')
          }}
        >
          {tecladoCompleto ? 'Usar teclado numérico' : 'Mi clave tiene letras'}
        </button>
      </form>
    </AuthFrame>
  )
}
