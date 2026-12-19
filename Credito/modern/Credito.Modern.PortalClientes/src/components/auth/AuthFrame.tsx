import type { ReactNode } from 'react'

interface AuthFrameProps {
  theme: 'light' | 'dark'
  onToggleTheme: () => void
  title: string
  subtitle: string
  children: ReactNode
  footer?: ReactNode
}

/** Marco común de las pantallas de acceso (login, activación): marca, tema y tarjeta. */
export function AuthFrame({ theme, onToggleTheme, title, subtitle, children, footer }: AuthFrameProps) {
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
            Revisa tus cuotas, fechas de pago y el historial completo de tus créditos desde tu celular.
          </p>
          <ul className="pc-auth-benefits">
            <li>
              <strong>Saldo al día:</strong> cuánto llevas pagado y cuánto te falta.
            </li>
            <li>
              <strong>Próxima cuota:</strong> monto exacto y fecha de vencimiento.
            </li>
            <li>
              <strong>Historial claro:</strong> tus pagos y créditos anteriores.
            </li>
          </ul>
        </aside>

        <section className="pc-auth-card" aria-labelledby="pc-auth-title">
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
            <h1 id="pc-auth-title">{title}</h1>
            <p>{subtitle}</p>
          </div>

          {children}
          {footer}
        </section>
      </div>
    </div>
  )
}
