import { useMemo } from 'react'
import { formatMoney } from '../../utils/formatMoney'
import { sumMoney } from '../../utils/money'

type Segment = { key: string; label: string; value: number; color: string }

const W = 240
const H = 220
const CX = 120
const CY = 110
const R = 86
const R_INNER = 54

const MIX_COLORS = {
  sinMora: 'var(--credix-mix-ok, var(--credix-brand, #114885))',
  conMora: 'var(--credix-mix-mora, var(--credix-warning, #c47a00))',
  vencido: 'var(--credix-mix-vencido, var(--credix-danger, #b91c1c))',
} as const

export function CarteraMixChart({
  sinMora,
  conMora,
  vencido,
  ariaLabel = 'Composición de cartera',
}: {
  sinMora: number
  conMora: number
  vencido: number
  ariaLabel?: string
}) {
  const segments = useMemo<Segment[]>(
    () =>
      [
        {
          key: 'ok',
          label: 'Sin mora',
          value: Math.max(0, sinMora),
          color: MIX_COLORS.sinMora,
        },
        {
          key: 'mora',
          label: 'Con mora',
          value: Math.max(0, conMora),
          color: MIX_COLORS.conMora,
        },
        {
          key: 'venc',
          label: 'Vencido',
          value: Math.max(0, vencido),
          color: MIX_COLORS.vencido,
        },
      ].filter((s) => s.value > 0),
    [sinMora, conMora, vencido],
  )

  const total = sumMoney(segments.map((s) => s.value))

  const arcs = useMemo(() => {
    if (total <= 0 || segments.length === 0) {
      return []
    }
    let angle = -Math.PI / 2
    const gap = segments.length > 1 ? 0.035 : 0
    return segments.map((s) => {
      const sweep = Math.max(0, (s.value / total) * Math.PI * 2 - gap)
      const start = angle + gap / 2
      const end = start + sweep
      angle += (s.value / total) * Math.PI * 2
      return {
        ...s,
        d: donutPath(CX, CY, R, R_INNER, start, end),
        pct: (s.value / total) * 100,
      }
    })
  }, [segments, total])

  if (total <= 0) {
    return <p className="dash-chart-empty">Sin saldo de cartera para graficar.</p>
  }

  return (
    <div className="dash-chart dash-chart-mix">
      <div className="dash-chart-mix__visual">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label={ariaLabel}
          className="dash-chart-svg"
        >
          <circle
            cx={CX}
            cy={CY}
            r={(R + R_INNER) / 2}
            fill="none"
            stroke="var(--credix-border, #e3e6ea)"
            strokeWidth={R - R_INNER}
            opacity={0.35}
          />
          {arcs.map((a) => (
            <path
              key={a.key}
              d={a.d}
              fill={a.color}
              className="dash-chart-mix__arc"
              stroke="var(--credix-surface, #fff)"
              strokeWidth={2.5}
            >
              <title>
                {a.label}: {a.pct.toFixed(1)}% · S/ {formatMoney(a.value)}
              </title>
            </path>
          ))}
          <text
            x={CX}
            y={CY - 8}
            textAnchor="middle"
            className="dash-chart-mix__center-label"
          >
            Cartera
          </text>
          <text
            x={CX}
            y={CY + 14}
            textAnchor="middle"
            className="dash-chart-mix__center-value"
          >
            S/ {formatAxis(total)}
          </text>
        </svg>
      </div>
      <ul className="dash-chart-mix__legend">
        {arcs.map((a) => (
          <li key={a.key}>
            <span
              className="dash-chart-mix__swatch"
              style={{ background: a.color }}
              aria-hidden
            />
            <div className="dash-chart-mix__legend-copy">
              <strong>
                {a.label}
                <span className="dash-chart-mix__pct">{a.pct.toFixed(0)}%</span>
              </strong>
              <span>S/ {formatMoney(a.value)}</span>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}

function formatAxis(value: number): string {
  if (value >= 1000) {
    return `${(value / 1000).toFixed(value >= 10000 ? 0 : 1)}k`
  }
  return value.toFixed(0)
}

function donutPath(
  cx: number,
  cy: number,
  rOuter: number,
  rInner: number,
  start: number,
  end: number,
): string {
  const large = end - start > Math.PI ? 1 : 0
  const x0 = cx + Math.cos(start) * rOuter
  const y0 = cy + Math.sin(start) * rOuter
  const x1 = cx + Math.cos(end) * rOuter
  const y1 = cy + Math.sin(end) * rOuter
  const x2 = cx + Math.cos(end) * rInner
  const y2 = cy + Math.sin(end) * rInner
  const x3 = cx + Math.cos(start) * rInner
  const y3 = cy + Math.sin(start) * rInner
  return [
    `M ${x0} ${y0}`,
    `A ${rOuter} ${rOuter} 0 ${large} 1 ${x1} ${y1}`,
    `L ${x2} ${y2}`,
    `A ${rInner} ${rInner} 0 ${large} 0 ${x3} ${y3}`,
    'Z',
  ].join(' ')
}
