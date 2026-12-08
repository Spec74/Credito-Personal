import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type AnimationEvent,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type RefObject,
} from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Spin } from 'antd'
import { fetchOficinas } from '../api/oficinas'
import { ApiError } from '../api/errors'
import { getAuthLoginErrorMessage } from '../auth/authLoginError'
import { useAuth } from '../auth/useAuth'
import {
  borrarHuellaLocal,
  ingresarConHuella,
  leerHuellaLocal,
  mensajeHuella,
  plataformaConHuella,
  registrarHuella,
  type HuellaLocal,
} from '../auth/huella'
import { saveLoginProfile } from '../auth/sessionProfile'
import { BrandLogo } from '../components/brand/BrandLogo'
import { CredixColorSchemeToggle } from '../components/layout/CredixColorSchemeToggle'
import { useCredixAppearance } from '../theme/CredixAppearanceProvider'
import { resolveStartupPath } from '../theme/credixAppearance'
import { useCredixColorScheme } from '../theme/CredixColorSchemeProvider'
import { fetchClientPublicIp } from '../utils/clientIp'
import {
  LOGIN_PASSWORD_MAX,
  LOGIN_USERNAME_MAX,
  loginCooldownMs,
  resolveLoginReturnTo,
  validateLoginForm,
  type LoginFieldErrors,
} from '../utils/loginFormValidation'
import { parseLoginOficinaId } from '../utils/sucursalRed'
import '../styles/credix-login.css'

/** Frases cortas bajo el logo (hero + móvil). */
const BUSINESS_QUOTES = Object.freeze([
  'Disciplina, visión y constancia cada día.',
  'El liderazgo empieza con una decisión firme.',
  'Convierte la idea en resultado.',
  'Enfoque y acción para alcanzar la cima.',
])

type OfficeOption = { oficinaId: number; label: string }

function useDismiss(ref: RefObject<HTMLElement | null>, isOpen: boolean, onClose: () => void) {
  useEffect(() => {
    if (!isOpen) return undefined

    const handlePointerDown = (event: PointerEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) {
        onClose()
      }
    }

    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }

    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [ref, isOpen, onClose])
}

const Icons = {
  User: memo(() => (
    <svg viewBox="0 0 24 24" fill="currentColor" width="22" height="22" aria-hidden="true">
      <path d="M12 12c2.76 0 5-2.24 5-5s-2.24-5-5-5-5 2.24-5 5 2.24 5 5 5zm0 2c-3.33 0-10 1.67-10 5v2h20v-2c0-3.33-6.67-5-10-5z" />
    </svg>
  )),
  Lock: memo(() => (
    <svg viewBox="0 0 24 24" fill="currentColor" width="22" height="22" aria-hidden="true">
      <path d="M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z" />
    </svg>
  )),
  Office: memo(() => (
    <svg viewBox="0 0 24 24" fill="currentColor" width="22" height="22" aria-hidden="true">
      <path d="M12 7V3H2v18h20V7H12zM6 19H4v-2h2v2zm0-4H4v-2h2v2zm0-4H4V9h2v2zm0-4H4V5h2v2zm4 12H8v-2h2v2zm0-4H8v-2h2v2zm0-4H8V9h2v2zm0-4H8V5h2v2zm10 12h-8v-2h2v-2h-2v-2h2v-2h-2V9h8v10zm-2-8h-2v2h2v-2zm0 4h-2v2h2v-2z" />
    </svg>
  )),
  EyeOpen: memo(() => (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      width="21"
      height="21"
      aria-hidden="true"
    >
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  )),
  EyeOff: memo(() => (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      width="21"
      height="21"
      aria-hidden="true"
    >
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
      <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
      <line x1="1" y1="1" x2="23" y2="23" />
    </svg>
  )),
  ChevronDown: memo(() => (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.3"
      strokeLinecap="round"
      strokeLinejoin="round"
      width="18"
      height="18"
      aria-hidden="true"
    >
      <polyline points="6 9 12 15 18 9" />
    </svg>
  )),
  Check: memo(({ size = 17, strokeWidth = 2.5 }: { size?: number; strokeWidth?: number }) => (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      width={size}
      height={size}
      aria-hidden="true"
    >
      <polyline points="20 6 9 17 4 12" />
    </svg>
  )),
}

const DecorativeBackground = memo(() => (
  <div aria-hidden="true">
    <div className="circle circle-main" />
    <div className="circle circle-bottom-left" />
    <div className="circle circle-bottom-center" />
    <div className="circle circle-bottom-right" />
  </div>
))

const WelcomeBrandStack = memo(({ phrase, className }: { phrase: string; className?: string }) => (
  <div className={['welcome-brand-stack', className].filter(Boolean).join(' ')}>
    <h1 className="welcome-title">BIENVENIDO A</h1>
    <div className="welcome-brand-stack__logo">
      <BrandLogo className="welcome-brand-logo" fluid priority />
    </div>
    <p className="welcome-phrase">{phrase}</p>
  </div>
))

const WelcomeHero = memo(({ phrase }: { phrase: string }) => (
  <section className="left-section" aria-label="Bienvenida corporativa">
    <WelcomeBrandStack phrase={phrase} />
  </section>
))

const OfficeSelect = memo(
  ({
    options,
    value,
    hasError,
    errorId,
    loading,
    disabled,
    onChange,
  }: {
    options: OfficeOption[]
    value: number | null
    hasError: boolean
    errorId?: string
    loading?: boolean
    disabled?: boolean
    onChange: (oficinaId: number) => void
  }) => {
    const [isOpen, setIsOpen] = useState(false)
    const [focusedIndex, setFocusedIndex] = useState(-1)
    const containerRef = useRef<HTMLDivElement>(null)

    const closeMenu = useCallback(() => {
      setIsOpen(false)
      setFocusedIndex(-1)
    }, [])

    useDismiss(containerRef, isOpen, closeMenu)

    const selected = options.find((o) => o.oficinaId === value) ?? null

    const handleSelect = useCallback(
      (option: OfficeOption) => {
        onChange(option.oficinaId)
        closeMenu()
      },
      [onChange, closeMenu],
    )

    const handleKeyDown = useCallback(
      (e: ReactKeyboardEvent) => {
        if (disabled || options.length === 0) return

        if (
          !isOpen &&
          (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ')
        ) {
          e.preventDefault()
          setIsOpen(true)
          const currentIdx = options.findIndex((o) => o.oficinaId === value)
          setFocusedIndex(currentIdx >= 0 ? currentIdx : 0)
          return
        }

        if (!isOpen) return

        switch (e.key) {
          case 'ArrowDown':
            e.preventDefault()
            setFocusedIndex((prev) => (prev + 1) % options.length)
            break
          case 'ArrowUp':
            e.preventDefault()
            setFocusedIndex((prev) => (prev - 1 + options.length) % options.length)
            break
          case 'Enter':
          case ' ':
            e.preventDefault()
            if (focusedIndex >= 0 && options[focusedIndex]) {
              handleSelect(options[focusedIndex])
            }
            break
          default:
            break
        }
      },
      [isOpen, options, value, focusedIndex, handleSelect, disabled],
    )

    let valueLabel: ReactNode = 'Seleccione oficina'
    if (loading) valueLabel = 'Cargando oficinas…'
    else if (selected) valueLabel = selected.label
    else if (options.length === 0) valueLabel = 'Sin oficinas'

    return (
      <div className="custom-select-wrapper" ref={containerRef}>
        <button
          type="button"
          role="combobox"
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          aria-controls="office-listbox"
          aria-label="Seleccionar oficina"
          aria-invalid={hasError || undefined}
          aria-describedby={hasError && errorId ? errorId : undefined}
          disabled={disabled || loading || options.length === 0}
          className={`custom-select-trigger ${isOpen ? 'is-open' : ''} ${hasError ? 'has-error' : ''}`}
          onClick={() => setIsOpen((prev) => !prev)}
          onKeyDown={handleKeyDown}
        >
          <span className="input-icon">
            <Icons.Office />
          </span>
          <span className={`custom-select-value ${!selected ? 'is-placeholder' : ''}`}>
            {valueLabel}
          </span>
          <span className={`select-arrow ${isOpen ? 'is-open' : ''}`}>
            <Icons.ChevronDown />
          </span>
        </button>

        {isOpen && options.length > 0 ? (
          <ul
            id="office-listbox"
            className="custom-select-menu"
            role="listbox"
            aria-label="Opciones de oficina"
          >
            {options.map((item, idx) => {
              const isSelected = value === item.oficinaId
              const isFocused = focusedIndex === idx
              return (
                <li
                  key={item.oficinaId}
                  role="option"
                  aria-selected={isSelected}
                  className={`custom-select-option ${isSelected ? 'is-selected' : ''} ${isFocused ? 'is-focused' : ''}`}
                  onMouseEnter={() => setFocusedIndex(idx)}
                  onClick={() => handleSelect(item)}
                >
                  <span>{item.label}</span>
                  {isSelected ? (
                    <span className="option-check">
                      <Icons.Check />
                    </span>
                  ) : null}
                </li>
              )
            })}
          </ul>
        ) : null}
      </div>
    )
  },
)

/** Chrome dispara la animación CSS al aplicar autofill; marcamos la clase al instante. */
function markLoginAutofill(e: AnimationEvent<HTMLInputElement>) {
  if (e.animationName !== 'credix-login-autofill') return
  e.currentTarget.classList.add('is-autofilled')
}

export function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { isAuthenticated, isLoading, login, loginWithTokens } = useAuth()
  const holdHuellaRef = useRef(false)
  const [huellaLista, setHuellaLista] = useState(false)
  const [huellaLocal, setHuellaLocal] = useState<HuellaLocal | null>(null)
  const [pasoHuella, setPasoHuella] = useState(false)
  const [huellaBusy, setHuellaBusy] = useState(false)
  const { resolved } = useCredixColorScheme()
  const { prefs: appearancePrefs } = useCredixAppearance()

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [oficinaId, setOficinaId] = useState<number | null>(null)
  const [rememberMe, setRememberMe] = useState(true)
  const [showPassword, setShowPassword] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<LoginFieldErrors>({})
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [clientIp, setClientIp] = useState<string | null>(null)
  const [ipResolved, setIpResolved] = useState(false)
  const [failureCount, setFailureCount] = useState(0)
  const [cooldownUntil, setCooldownUntil] = useState(0)
  const [nowTick, setNowTick] = useState(() => Date.now())

  const usernameRef = useRef<HTMLInputElement>(null)
  const passwordRef = useRef<HTMLInputElement>(null)

  // Chrome congela el inset de autofill al cambiar tema; re-dispara paint.
  useEffect(() => {
    for (const el of [usernameRef.current, passwordRef.current]) {
      if (!el) continue
      el.classList.remove('is-autofilled')
      void el.offsetHeight
      let autofilled = false
      try {
        autofilled = el.matches(':autofill')
      } catch {
        autofilled = false
      }
      if (!autofilled) {
        try {
          autofilled = el.matches(':-webkit-autofill')
        } catch {
          autofilled = false
        }
      }
      if (autofilled) el.classList.add('is-autofilled')
    }
  }, [resolved])

  const phrase = useMemo(
    () => BUSINESS_QUOTES[Math.floor(Math.random() * BUSINESS_QUOTES.length)]!,
    [],
  )

  const oficinasQuery = useQuery({
    queryKey: ['oficinas'],
    queryFn: fetchOficinas,
    retry: 2,
  })

  const from = useMemo(() => {
    const dest = resolveLoginReturnTo((location.state as { from?: unknown } | null)?.from)
    if (dest === '/inicio' || dest === '/') {
      return resolveStartupPath(appearancePrefs)
    }
    return dest
  }, [location.state, appearancePrefs])
  const oficinaPrefill = parseLoginOficinaId(location.search)

  const officeOptions: OfficeOption[] = useMemo(
    () =>
      (oficinasQuery.data ?? []).map((o) => ({
        oficinaId: o.oficinaId,
        label: o.denominacion?.trim() || `Oficina ${o.oficinaId}`,
      })),
    [oficinasQuery.data],
  )

  const officeIds = useMemo(() => officeOptions.map((o) => o.oficinaId), [officeOptions])

  const cooldownRemainingMs = Math.max(0, cooldownUntil - nowTick)
  const isCoolingDown = cooldownRemainingMs > 0
  const cooldownSeconds = Math.ceil(cooldownRemainingMs / 1000)

  useEffect(() => {
    if (!isCoolingDown) return undefined
    const id = window.setInterval(() => setNowTick(Date.now()), 250)
    return () => window.clearInterval(id)
  }, [isCoolingDown])

  useEffect(() => {
    let cancelled = false
    void fetchClientPublicIp().then((ip) => {
      if (!cancelled) {
        setClientIp(ip)
        setIpResolved(true)
      }
    })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    setHuellaLocal(leerHuellaLocal())
    void plataformaConHuella().then((ok) => {
      if (!cancelled) setHuellaLista(ok)
    })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!isLoading && isAuthenticated && !holdHuellaRef.current) {
      navigate(from, { replace: true })
    }
  }, [isLoading, isAuthenticated, from, navigate])

  useEffect(() => {
    const list = oficinasQuery.data
    if (!list?.length) return
    if (oficinaId != null && list.some((o) => o.oficinaId === oficinaId)) return
    if (oficinaPrefill > 0 && list.some((o) => o.oficinaId === oficinaPrefill)) {
      setOficinaId(oficinaPrefill)
      return
    }
    const principal = list.find((o) => o.indPrincipal) ?? list[0]
    setOficinaId(principal.oficinaId)
  }, [oficinasQuery.data, oficinaId, oficinaPrefill])

  useEffect(() => {
    return () => {
      setPassword('')
    }
  }, [])

  const oficinasError = oficinasQuery.isError
    ? oficinasQuery.error instanceof ApiError
      ? oficinasQuery.error.message
      : 'No se pudo cargar oficinas. Compruebe la conexión con la API o recargue la página.'
    : null

  const applyCooldown = useCallback((nextFailures: number, forceMs?: number) => {
    const ms = forceMs ?? loginCooldownMs(nextFailures)
    if (ms > 0) {
      setCooldownUntil(Date.now() + ms)
      setNowTick(Date.now())
    }
  }, [])

  const focusFirstInvalid = useCallback((errors: LoginFieldErrors) => {
    if (errors.username) {
      usernameRef.current?.focus()
      return
    }
    if (errors.password) {
      passwordRef.current?.focus()
    }
  }, [])

  const handleSubmit = useCallback(
    async (e: FormEvent) => {
      e.preventDefault()
      setError(null)

      if (submitting || isCoolingDown) return

      const validated = validateLoginForm({
        username,
        password,
        oficinaId,
        officeIds,
      })

      if (!validated.ok) {
        setFieldErrors(validated.errors)
        focusFirstInvalid(validated.errors)
        return
      }

      setFieldErrors({})
      setSubmitting(true)
      try {
        let ip = clientIp
        if (!ipResolved) {
          ip = await fetchClientPublicIp()
          setClientIp(ip)
          setIpResolved(true)
        }
        const huellaGuardada = leerHuellaLocal()
        const ofrecerHuella =
          huellaLista
          && (
            !huellaGuardada
            || huellaGuardada.usuario.toUpperCase() !== validated.username
            || huellaGuardada.oficinaId !== oficinaId
          )
        if (ofrecerHuella) {
          holdHuellaRef.current = true
          setPasoHuella(true)
        }
        await login({
          nombreUsuario: validated.username,
          clave: password,
          oficinaId: oficinaId!,
          clienteAcceso: ip ?? null,
          recordarSesion: rememberMe,
        })
        const oficinaLabel =
          officeOptions.find((o) => o.oficinaId === oficinaId)?.label ?? `Oficina ${oficinaId}`
        saveLoginProfile(validated.username, oficinaLabel)
        setPassword('')
        setFailureCount(0)
        setCooldownUntil(0)
        if (!ofrecerHuella) {
          navigate(from, { replace: true })
        }
      } catch (err) {
        holdHuellaRef.current = false
        setPasoHuella(false)
        const nextFailures = failureCount + 1
        setFailureCount(nextFailures)
        setError(getAuthLoginErrorMessage(err))
        if (err instanceof ApiError && err.status === 429) {
          applyCooldown(nextFailures, 30_000)
        } else {
          applyCooldown(nextFailures)
        }
        setPassword('')
        passwordRef.current?.focus()
      } finally {
        setSubmitting(false)
      }
    },
    [
      submitting,
      isCoolingDown,
      username,
      password,
      oficinaId,
      officeIds,
      focusFirstInvalid,
      clientIp,
      ipResolved,
      login,
      rememberMe,
      officeOptions,
      navigate,
      from,
      huellaLista,
      failureCount,
      applyCooldown,
    ],
  )

  const continuarSinHuella = useCallback(() => {
    holdHuellaRef.current = false
    setPasoHuella(false)
    navigate(from, { replace: true })
  }, [navigate, from])

  const activarHuella = useCallback(async () => {
    if (huellaBusy || oficinaId == null) return
    setHuellaBusy(true)
    setError(null)
    try {
      await registrarHuella(username.trim(), oficinaId)
      setHuellaLocal(leerHuellaLocal())
      continuarSinHuella()
    } catch (err) {
      setError(mensajeHuella(err))
    } finally {
      setHuellaBusy(false)
    }
  }, [huellaBusy, oficinaId, username, continuarSinHuella])

  const entrarConHuella = useCallback(async () => {
    if (!huellaLocal || huellaBusy || submitting || isCoolingDown) return
    setHuellaBusy(true)
    setError(null)
    try {
      const tokens = await ingresarConHuella(huellaLocal)
      const oficinaLabel =
        officeOptions.find((o) => o.oficinaId === huellaLocal.oficinaId)?.label
        ?? `Oficina ${huellaLocal.oficinaId}`
      await loginWithTokens(tokens, rememberMe)
      saveLoginProfile(huellaLocal.usuario, oficinaLabel)
      setFailureCount(0)
      setCooldownUntil(0)
      navigate(from, { replace: true })
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        borrarHuellaLocal()
        setHuellaLocal(null)
      }
      setError(mensajeHuella(err))
    } finally {
      setHuellaBusy(false)
    }
  }, [
    huellaLocal,
    huellaBusy,
    submitting,
    isCoolingDown,
    officeOptions,
    loginWithTokens,
    rememberMe,
    navigate,
    from,
  ])

  if (isLoading) {
    return (
      <div className="login-page is-boot" translate="no" data-scheme={resolved}>
        <Spin size="large" />
      </div>
    )
  }

  if (isAuthenticated && !pasoHuella) {
    return <Navigate to={from} replace />
  }

  const formLocked = submitting || isCoolingDown
  const submitDisabled =
    formLocked || (officeOptions.length === 0 && !oficinasQuery.isLoading)

  return (
    <main className="login-page" translate="no" data-scheme={resolved}>
      <DecorativeBackground />

      <div className="login-theme-toggle">
        <CredixColorSchemeToggle compact />
      </div>

      <div className="login-container">
        <WelcomeHero phrase={phrase} />

        <section className="right-section" aria-label="Formulario de acceso">
          <div className="form-wrapper">
            <header className="login-mobile-brand" aria-label="Marca CrediX">
              <WelcomeBrandStack phrase={phrase} className="welcome-brand-stack--mobile" />
            </header>

            <h2 className="signin-title">{pasoHuella ? 'Activar huella' : 'Iniciar sesión'}</h2>

            {oficinasError ? (
              <div className="login-alert login-alert--warn" role="alert">
                <span>{oficinasError}</span>
                <button type="button" onClick={() => void oficinasQuery.refetch()}>
                  Reintentar
                </button>
              </div>
            ) : null}
            {error ? (
              <div className="login-alert login-alert--error" role="alert" id="login-form-error">
                {error}
              </div>
            ) : null}
            {isCoolingDown ? (
              <div className="login-alert login-alert--warn" role="status" aria-live="polite">
                Espere {cooldownSeconds}s antes de reintentar.
              </div>
            ) : null}

            {pasoHuella ? (
              <div className="huella-offer">
                <p>
                  La huella o el rostro de este equipo confirman que es usted. El próximo ingreso es un toque, sin escribir la clave.
                </p>
                <button
                  type="button"
                  className="btn-primary"
                  disabled={huellaBusy}
                  onClick={() => void activarHuella()}
                >
                  {huellaBusy ? 'Esperando huella…' : 'Activar huella'}
                </button>
                <button
                  type="button"
                  className="btn-huella"
                  disabled={huellaBusy}
                  onClick={continuarSinHuella}
                >
                  Ahora no
                </button>
              </div>
            ) : null}

            <form
              hidden={pasoHuella}
              onSubmit={(e) => void handleSubmit(e)}
              className="signin-form"
              noValidate
              aria-busy={submitting || undefined}
            >
              <div className={`input-group ${fieldErrors.username ? 'has-error' : ''}`}>
                <span className="input-icon">
                  <Icons.User />
                </span>
                <input
                  ref={usernameRef}
                  id="login-username"
                  type="text"
                  name="username"
                  autoComplete="username"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  inputMode="text"
                  enterKeyHint="next"
                  placeholder="Usuario"
                  value={username}
                  maxLength={LOGIN_USERNAME_MAX}
                  aria-invalid={fieldErrors.username ? true : undefined}
                  aria-describedby={fieldErrors.username ? 'login-username-error' : undefined}
                  onAnimationStart={markLoginAutofill}
                  onChange={(e) => {
                    setUsername(e.target.value)
                    e.currentTarget.classList.remove('is-autofilled')
                    if (fieldErrors.username) {
                      setFieldErrors((prev) => ({ ...prev, username: undefined }))
                    }
                  }}
                  required
                  disabled={formLocked}
                />
              </div>
              {fieldErrors.username ? (
                <p className="field-error" id="login-username-error" role="alert">
                  {fieldErrors.username}
                </p>
              ) : null}

              <div className={`input-group ${fieldErrors.password ? 'has-error' : ''}`}>
                <span className="input-icon">
                  <Icons.Lock />
                </span>
                <input
                  ref={passwordRef}
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  autoComplete="current-password"
                  enterKeyHint="done"
                  placeholder="Contraseña"
                  value={password}
                  maxLength={LOGIN_PASSWORD_MAX}
                  aria-invalid={fieldErrors.password ? true : undefined}
                  aria-describedby={
                    fieldErrors.password
                      ? 'login-password-error'
                      : error
                        ? 'login-form-error'
                        : undefined
                  }
                  onAnimationStart={markLoginAutofill}
                  onChange={(e) => {
                    setPassword(e.target.value)
                    e.currentTarget.classList.remove('is-autofilled')
                    if (fieldErrors.password) {
                      setFieldErrors((prev) => ({ ...prev, password: undefined }))
                    }
                  }}
                  required
                  disabled={formLocked}
                />
                <button
                  type="button"
                  className="show-btn"
                  onClick={() => setShowPassword((p) => !p)}
                  aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  title={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  disabled={formLocked}
                >
                  {showPassword ? <Icons.EyeOff /> : <Icons.EyeOpen />}
                </button>
              </div>
              {fieldErrors.password ? (
                <p className="field-error" id="login-password-error" role="alert">
                  {fieldErrors.password}
                </p>
              ) : null}

              <OfficeSelect
                options={officeOptions}
                value={oficinaId}
                hasError={Boolean(fieldErrors.oficinaId)}
                errorId="login-oficina-error"
                loading={oficinasQuery.isLoading}
                disabled={formLocked}
                onChange={(id) => {
                  setOficinaId(id)
                  if (fieldErrors.oficinaId) {
                    setFieldErrors((prev) => ({ ...prev, oficinaId: undefined }))
                  }
                }}
              />
              {fieldErrors.oficinaId ? (
                <p className="field-error" id="login-oficina-error" role="alert">
                  {fieldErrors.oficinaId}
                </p>
              ) : null}

              <div className="options-row">
                <label className="remember-label">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    disabled={formLocked}
                  />
                  <span className="custom-checkbox">
                    {rememberMe ? <Icons.Check size={12} strokeWidth={3} /> : null}
                  </span>
                  <span>Recordarme</span>
                </label>
              </div>

              <button type="submit" className="btn-primary" disabled={submitDisabled}>
                {submitting
                  ? 'Ingresando…'
                  : isCoolingDown
                    ? `Espere ${cooldownSeconds}s`
                    : 'Iniciar sesión'}
              </button>
              {huellaLista && huellaLocal ? (
                <button
                  type="button"
                  className="btn-huella"
                  disabled={formLocked || huellaBusy}
                  onClick={() => void entrarConHuella()}
                >
                  {huellaBusy ? 'Esperando huella…' : 'Ingresar con huella'}
                  <span className="btn-huella-user">{huellaLocal.usuario}</span>
                </button>
              ) : null}
            </form>
          </div>
        </section>
      </div>
    </main>
  )
}
