import type { ReactNode } from 'react'
import { Button } from 'antd'
import { CloseOutlined } from '@ant-design/icons'
import '../../styles/credix-ops-notice.css'

export type CredixOpsNoticeTone = 'brand' | 'warning' | 'info'

export type CredixOpsNoticeAction = {
  label: string
  onClick: () => void
  primary?: boolean
}

type CredixOpsNoticeProps = {
  tone?: CredixOpsNoticeTone
  kicker?: string
  title: string
  description?: ReactNode
  actions?: CredixOpsNoticeAction[]
  onDismiss?: () => void
  dismissLabel?: string
}

/**
 * Tarjeta de aviso operativo (mismo lenguaje visual que onboarding/campana).
 * Tamaño y color vía tokens --credix-*.
 */
export function CredixOpsNotice({
  tone = 'brand',
  kicker,
  title,
  description,
  actions,
  onDismiss,
  dismissLabel = 'Entendido',
}: CredixOpsNoticeProps) {
  return (
    <aside
      className={`credix-ops-notice credix-ops-notice--${tone}`}
      role="status"
      aria-live="polite"
    >
      <div className="credix-ops-notice__bar" aria-hidden />
      <div className="credix-ops-notice__body">
        <header className="credix-ops-notice__head">
          <div className="credix-ops-notice__titles">
            {kicker ? <span className="credix-ops-notice__kicker">{kicker}</span> : null}
            <strong className="credix-ops-notice__title">{title}</strong>
          </div>
          {onDismiss ? (
            <Button
              type="text"
              size="small"
              className="credix-ops-notice__close"
              icon={<CloseOutlined />}
              aria-label={dismissLabel}
              onClick={onDismiss}
            />
          ) : null}
        </header>
        {description ? <div className="credix-ops-notice__desc">{description}</div> : null}
        {actions && actions.length > 0 ? (
          <div className="credix-ops-notice__actions">
            {actions.map((a) => (
              <Button
                key={a.label}
                size="small"
                type={a.primary ? 'primary' : 'default'}
                onClick={a.onClick}
              >
                {a.label}
              </Button>
            ))}
          </div>
        ) : null}
      </div>
    </aside>
  )
}

type CredixOpsNoticeStackProps = {
  children: ReactNode
}

export function CredixOpsNoticeStack({ children }: CredixOpsNoticeStackProps) {
  return <div className="credix-ops-notice-stack">{children}</div>
}
