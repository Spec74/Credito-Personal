import { Alert, Spin, Typography } from 'antd'
import { formatMoney } from '../../../utils/formatMoney'
import { moneyGreater } from '../../../utils/money'
import {
  esTipoPagoInterbankFamilia,
  esTipoPagoYapeFamilia,
  medioNombrePorItemId,
} from '../../../utils/tipoPago'
import { TipoPagoOptionLabel } from './TipoPagoBrand'

const { Text } = Typography

type Props = {
  modo: 'remesa' | 'fondeo'
  tipoPagoDebitoId: number
  tipoPagoCreditoId: number
  disponibleBoveda: number | null
  pendienteCaja?: number | null
  disponibleFamiliaBoveda?: number | null
  disponibleLoading: boolean
  monto: number | null
}

export function BovedaRedTransferRuta({
  modo,
  tipoPagoDebitoId,
  tipoPagoCreditoId,
  disponibleBoveda,
  pendienteCaja = null,
  disponibleFamiliaBoveda = null,
  disponibleLoading,
  monto,
}: Props) {
  const nombreDebito =
    medioNombrePorItemId(tipoPagoDebitoId) ?? `Medio #${tipoPagoDebitoId}`
  const nombreCredito =
    medioNombrePorItemId(tipoPagoCreditoId) ?? `Medio #${tipoPagoCreditoId}`
  const montoNum = typeof monto === 'number' && Number.isFinite(monto) ? monto : null
  const insuficiente =
    disponibleBoveda != null &&
    montoNum != null &&
    montoNum > 0 &&
    moneyGreater(montoNum, disponibleBoveda)
  const mediosDistintos = tipoPagoDebitoId !== tipoPagoCreditoId
  const mismaFamiliaBilletera =
    mediosDistintos &&
    ((esTipoPagoYapeFamilia(tipoPagoDebitoId) && esTipoPagoYapeFamilia(tipoPagoCreditoId)) ||
      (esTipoPagoInterbankFamilia(tipoPagoDebitoId) &&
        esTipoPagoInterbankFamilia(tipoPagoCreditoId)))
  const hayCajaPendiente =
    pendienteCaja != null && Number.isFinite(pendienteCaja) && moneyGreater(pendienteCaja, 0)
  const hayLegadoFamilia =
    disponibleBoveda != null &&
    disponibleFamiliaBoveda != null &&
    moneyGreater(disponibleFamiliaBoveda, disponibleBoveda)

  const descripcionInsuficiente = (() => {
    if (disponibleBoveda == null) return undefined
    const partes = [
      `En bóveda solo hay S/ ${formatMoney(disponibleBoveda)} de ${nombreDebito} (lo que se puede remesar/fondear).`,
    ]
    if (hayCajaPendiente) {
      partes.push(
        `Además hay S/ ${formatMoney(pendienteCaja!)} en caja diaria pendiente de pasar a bóveda (cierre/TRE). Ese monto se ve en Medios, pero aún no está en el ledger de bóveda.`,
      )
    }
    if (hayLegadoFamilia) {
      partes.push(
        `Hay S/ ${formatMoney(disponibleFamiliaBoveda!)} en la familia en bóveda (incluye tipados). Unifique con «Entre medios» al genérico antes de remesar.`,
      )
    }
    partes.push('Reduzca el monto, elija otro medio con saldo en bóveda, o cierre cajas si el dinero sigue en caja.')
    return partes.join(' ')
  })()

  return (
    <div className="boveda-red-ruta" role="status" aria-live="polite">
      <div className="boveda-red-ruta__header">
        <Text strong className="boveda-red-ruta__title">
          {modo === 'remesa' ? 'Qué se descuenta aquí' : 'Qué sale de Central'}
        </Text>
        {disponibleLoading ? (
          <Spin size="small" />
        ) : disponibleBoveda != null ? (
          <Text
            className={
              insuficiente
                ? 'boveda-red-ruta__saldo boveda-red-ruta__saldo--warn'
                : 'boveda-red-ruta__saldo'
            }
            translate="no"
          >
            En bóveda S/ {formatMoney(disponibleBoveda)}
          </Text>
        ) : null}
      </div>

      <div className="boveda-red-ruta__flow">
        <div className="boveda-red-ruta__lado">
          <span className="boveda-red-ruta__lado-label">
            {modo === 'remesa' ? 'Origen (esta sede)' : 'Origen (Central)'}
          </span>
          <TipoPagoOptionLabel denominacion={nombreDebito} />
        </div>
        <span className="boveda-red-ruta__arrow" aria-hidden>
          →
        </span>
        <div className="boveda-red-ruta__lado">
          <span className="boveda-red-ruta__lado-label">
            {modo === 'remesa' ? 'Destino (Central)' : 'Destino (sucursal)'}
          </span>
          <TipoPagoOptionLabel denominacion={nombreCredito} />
        </div>
      </div>

      {mediosDistintos ? (
        <Text type="secondary" className="boveda-red-ruta__hint">
          {mismaFamiliaBilletera
            ? modo === 'remesa'
              ? 'Sede: genérico de familia → Central: billetera elegida.'
              : 'Central: billetera → sucursal: genérico de familia.'
            : `Cruce de medios: sale ${nombreDebito} y acredita ${nombreCredito}.`}
        </Text>
      ) : null}

      {hayCajaPendiente && !insuficiente ? (
        <Alert
          type="info"
          showIcon
          className="boveda-red-ruta__alert"
          message={`S/ ${formatMoney(pendienteCaja!)} de ${nombreDebito} pendiente de TRE en caja`}
        />
      ) : null}

      {hayCajaPendiente && insuficiente ? (
        <Alert
          type="warning"
          showIcon
          className="boveda-red-ruta__alert"
          message={`En bóveda S/ ${formatMoney(disponibleBoveda ?? 0)}; S/ ${formatMoney(pendienteCaja!)} aún en caja (TRE)`}
        />
      ) : null}

      {insuficiente ? (
        <Alert
          type="error"
          showIcon
          className="boveda-red-ruta__alert"
          message="Saldo insuficiente en bóveda"
          description={descripcionInsuficiente}
        />
      ) : null}
    </div>
  )
}
