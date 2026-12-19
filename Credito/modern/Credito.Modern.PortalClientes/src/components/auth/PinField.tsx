import { useId, useState } from 'react'
import { CODIGO_LENGTH, PIN_LENGTH, soloDigitos } from '../../auth/pinPolicy'

interface PinFieldProps {
  label: string
  value: string
  onChange: (value: string) => void
  /** `pin` = oculto con "Ver"; `codigo` = visible (viene del enlace/WhatsApp); `libre` = teclado completo. */
  variant?: 'pin' | 'codigo' | 'libre'
  autoComplete?: 'current-password' | 'new-password' | 'one-time-code' | 'off'
  hint?: string
  error?: string | null
  autoFocus?: boolean
}

/**
 * Campo numérico accesible para PIN y código. Móvil: teclado numérico; filtra caracteres no numéricos;
 * la etiqueta, la ayuda y el error se asocian por ARIA (WCAG 2.2 · 1.3.1, 3.3.1, 3.3.2).
 */
export function PinField({
  label,
  value,
  onChange,
  variant = 'pin',
  autoComplete = 'current-password',
  hint,
  error,
  autoFocus,
}: PinFieldProps) {
  const id = useId()
  const [visible, setVisible] = useState(false)
  const masked = variant !== 'codigo' && !visible
  const max = variant === 'codigo' ? CODIGO_LENGTH : variant === 'libre' ? 64 : PIN_LENGTH
  const describedBy = [hint ? `${id}-hint` : null, error ? `${id}-err` : null].filter(Boolean).join(' ') || undefined

  return (
    <div className="pc-field">
      <label htmlFor={id}>{label}</label>
      <div className="pc-pass-wrap">
        <input
          id={id}
          className={variant === 'libre' ? undefined : 'pc-pin-input'}
          type={masked ? 'password' : 'text'}
          inputMode={variant === 'libre' ? 'text' : 'numeric'}
          pattern={variant === 'libre' ? undefined : '[0-9]*'}
          autoComplete={autoComplete}
          maxLength={max}
          value={value}
          autoFocus={autoFocus}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          placeholder={variant === 'libre' ? '' : '••••••'.slice(0, max)}
          onChange={(e) => onChange(variant === 'libre' ? e.target.value : soloDigitos(e.target.value, max))}
        />
        {variant !== 'codigo' ? (
          <button
            type="button"
            className="pc-pass-toggle"
            onClick={() => setVisible((v) => !v)}
            aria-pressed={visible}
            aria-label={visible ? `Ocultar ${label}` : `Mostrar ${label}`}
          >
            {visible ? 'Ocultar' : 'Ver'}
          </button>
        ) : null}
      </div>
      {hint ? (
        <p id={`${id}-hint`} className="pc-field-hint">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-err`} className="pc-field-error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  )
}
