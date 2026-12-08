import { CaretDownOutlined, CaretUpOutlined, MinusOutlined } from '@ant-design/icons'

/** Variación % con iconos Ant Design Outlined (tablero gerencial / analista). */
export function DashboardVariacion({ pct }: { pct: number | null }) {
  if (pct == null) {
    return <span className="dash-var is-new">Nuevo</span>
  }
  if (pct > 0) {
    return (
      <span className="dash-var is-up">
        <CaretUpOutlined aria-hidden /> {pct.toFixed(1)}%
      </span>
    )
  }
  if (pct < 0) {
    return (
      <span className="dash-var is-down">
        <CaretDownOutlined aria-hidden /> {Math.abs(pct).toFixed(1)}%
      </span>
    )
  }
  return (
    <span className="dash-var">
      <MinusOutlined aria-hidden /> 0.0%
    </span>
  )
}
