import type { CSSProperties, ReactNode } from 'react'

export function CredixPanel({
  title,
  extra,
  children,
  className,
  style,
  guideId,
}: {
  title?: ReactNode
  extra?: ReactNode
  children: ReactNode
  className?: string
  style?: CSSProperties
  /** Ancla para guía contextual (`data-guide`). */
  guideId?: string
}) {
  return (
    <div
      className={['credix-box', className].filter(Boolean).join(' ')}
      style={style}
      data-guide={guideId}
    >
      {title != null && (
        <div className="credix-box-header credix-box-header--split">
          <h2>{title}</h2>
          {extra ? <div className="credix-box-header-extra">{extra}</div> : null}
        </div>
      )}
      <div className="credix-box-content">{children}</div>
    </div>
  )
}
