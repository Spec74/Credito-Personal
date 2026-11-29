import { useState, type ReactNode } from 'react'
import { Button, Tooltip } from 'antd'
import { message } from '../../../components/credix/credixMessage'
import { MontoCobrarInput } from './MontoCobrarInput'
import {
  AimOutlined,
  EnvironmentOutlined,
  PhoneOutlined,
  WhatsAppOutlined,
} from '@ant-design/icons'
import type { CreditoGestorPendienteRow } from '../../../api/cajaDiario'
import { actualizarUbicacionCliente } from '../../../api/clientes'
import { ApiError } from '../../../api/errors'
import { cajaConfirm } from '../../../components/caja/cajaConfirm'
import { CobroMedioInstrucciones } from '../../../components/caja/CobroMedioInstrucciones'
import { formatMoney } from '../../../utils/formatMoney'
import { formatFecha } from '../../../utils/formatFecha'
import {
  clienteMapaHref,
  clienteMapaLabel,
  clienteMapaTitle,
  clienteTieneGps,
} from '../../../utils/clienteMapaNavegacion'
import { isBrowserOnline } from '../../../utils/cobroBloqueOffline'
import {
  DeviceGeolocationError,
  getCurrentDevicePosition,
} from '../../../utils/deviceGeolocation'
import { FechaHoraDigitalField } from './FechaHoraDigitalField'
import { ResumenCuentaBrandLogo } from '../../tesoreria/components/resumenCuentaBrandIcons'
import {
  medioEtiquetaUi,
  medioNombreMarca,
} from '../../tesoreria/components/bovedaResumenCuentaParse'
import { esTipoPagoDigital } from '../../../utils/tipoPago'

export type CobroBloqueFieldEdit = {
  montoPagar: number
  tipoPagoId: number
  fechaHoraTrans: string
  cuotasSeleccionadas: number[]
  /** 2+ medios = cobro mixto (mismo flujo que «Dividir» en escritorio). */
  medios?: Array<{ tipoPagoId: number; importe: number; fechaHoraTrans: string }>
}

type TipoPagoOpt = { value: number; label: string }

type Props = {
  row: CreditoGestorPendienteRow
  edit: CobroBloqueFieldEdit
  tipoPagoOptions: TipoPagoOpt[]
  onPatch: (patch: Partial<CobroBloqueFieldEdit>) => void
  onUbicacionGuardada?: (personaId: number, lat: number, lng: number) => void
  cuotasSlot: ReactNode
  /** Cobro ya persistido hoy en este dispositivo. */
  enviado?: boolean
  errorMsg?: string | null
  /** Abre el modal Dividir / editar mixto (móvil). */
  onDividir?: () => void
  /** Registra el cobro tipado en el servidor. */
  onCobrar?: () => void
  cobrando?: boolean
}

function digitsPhone(raw: string | null | undefined): string {
  return (raw ?? '').replace(/\D/g, '')
}

function waHref(digits: string): string {
  const n = digits.startsWith('51') ? digits : `51${digits}`
  return `https://wa.me/${n}`
}

/**
 * Tarjeta de cobro en campo: un cliente = una captura rápida
 * (monto con atajos, método táctil, contacto a un toque).
 */
export function CobroBloqueFieldCard({
  row,
  edit,
  tipoPagoOptions,
  onPatch,
  onUbicacionGuardada,
  cuotasSlot,
  enviado = false,
  errorMsg = null,
  onDividir,
  onCobrar,
  cobrando = false,
}: Props) {
  const [gpsLoading, setGpsLoading] = useState(false)
  const enMora = row.diasAtrazo > 0
  const conCobro = edit.montoPagar > 0 && !enviado
  const sug = Math.max(0, row.cuotaSugerida || 0)
  const deuda = Math.max(0, row.deudaPendiente || 0)
  const phone = digitsPhone(row.celular)
  const esMixto = (edit.medios?.length ?? 0) >= 2
  const digital = !esMixto && esTipoPagoDigital(edit.tipoPagoId)
  const mapaPunto = {
    direccion: row.direccion,
    latitud: row.latitud,
    longitud: row.longitud,
  }
  const mapaHref = clienteMapaHref(mapaPunto)
  const mapaLabel = clienteMapaLabel(mapaPunto)
  const tieneGps = clienteTieneGps(mapaPunto)

  const setMonto = (montoPagar: number) => {
    const capped = Math.min(Math.max(0, montoPagar), deuda > 0 ? deuda : montoPagar)
    // Cambiar monto suelto cancela el mixto (mismo criterio que tipar un solo medio).
    onPatch({ montoPagar: capped, cuotasSeleccionadas: [], medios: undefined })
  }

  const registrarMiUbicacion = () => {
    if (row.personaId < 1) return
    if (!isBrowserOnline()) {
      message.warning('Sin conexión: el GPS se registra cuando haya red.')
      return
    }
    cajaConfirm({
      title: 'Registrar ubicación GPS',
      content: (
        <>
          ¿Está <strong>ahora</strong> en el negocio o domicilio de{' '}
          <strong>{row.personaNombre}</strong>? Se guardará la posición del celular
          para las próximas visitas (la etiqueta seguirá mostrando la dirección).
        </>
      ),
      okText: 'Sí, registrar GPS',
      onOk: async () => {
        setGpsLoading(true)
        try {
          const pos = await getCurrentDevicePosition()
          await actualizarUbicacionCliente(row.personaId, {
            latitud: pos.lat,
            longitud: pos.lng,
          })
          onUbicacionGuardada?.(row.personaId, pos.lat, pos.lng)
          if (pos.accuracyMeters != null && pos.accuracyMeters > 80) {
            message.warning(
              `GPS guardado (precisión ~${Math.round(pos.accuracyMeters)} m). Si quedó lejos del negocio, corríjalo en ficha cliente → Ubicación.`,
            )
          } else {
            message.success('Ubicación GPS del cliente registrada')
          }
        } catch (e) {
          if (e instanceof DeviceGeolocationError || e instanceof ApiError) {
            message.error(e.message)
          } else {
            message.error('No se pudo registrar la ubicación')
          }
          throw e
        } finally {
          setGpsLoading(false)
        }
      },
    })
  }

  return (
    <article
      className={[
        'cobro-bloque-card',
        enMora ? 'cobro-bloque-card--mora' : '',
        conCobro ? 'cobro-bloque-card--cobro' : '',
        enviado ? 'cobro-bloque-card--enviado' : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <header className="cobro-bloque-card__head">
        <div className="cobro-bloque-card__identity">
          <div className="cobro-bloque-card__badges">
            {enMora ? (
              <span className="cobro-bloque-card__badge cobro-bloque-card__badge--mora">
                Mora {row.diasAtrazo}d
              </span>
            ) : (
              <span className="cobro-bloque-card__badge">Al día</span>
            )}
            {enviado ? (
              <span className="cobro-bloque-card__badge cobro-bloque-card__badge--ok">
                Enviado
              </span>
            ) : conCobro ? (
              <span className="cobro-bloque-card__badge cobro-bloque-card__badge--tipado">
                En cola
              </span>
            ) : null}
          </div>
          <h3 className="cobro-bloque-card__name">{row.personaNombre}</h3>
          <p className="cobro-bloque-card__sub">
            Crédito {row.creditoId} · venc. {formatFecha(row.fechaVencimiento)}
          </p>
        </div>
        <div className="cobro-bloque-card__deuda">
          <span>Deuda</span>
          <strong>S/ {formatMoney(deuda)}</strong>
        </div>
      </header>

      {(() => {
        // Solo móvil (esta tarjeta ya vive en fieldMode). Captura GPS solo si falta.
        const mostrarRegistrarGps = !tieneGps && row.personaId > 0
        if (!phone && !mapaHref && !mostrarRegistrarGps) return null
        return (
          <div className="cobro-bloque-card__contacts" role="group" aria-label="Contacto">
            {phone ? (
              <>
                <a className="cobro-bloque-card__contact" href={`tel:${phone}`}>
                  <PhoneOutlined />
                  <span>{phone}</span>
                </a>
                <a
                  className="cobro-bloque-card__contact cobro-bloque-card__contact--wa"
                  href={waHref(phone)}
                  target="_blank"
                  rel="noreferrer"
                >
                  <WhatsAppOutlined />
                  <span>WhatsApp</span>
                </a>
              </>
            ) : null}
            {mapaHref && mapaLabel ? (
              <a
                className={[
                  'cobro-bloque-card__contact',
                  'cobro-bloque-card__contact--dir',
                  tieneGps ? 'cobro-bloque-card__contact--gps' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                href={mapaHref}
                target="_blank"
                rel="noreferrer"
                title={clienteMapaTitle(mapaPunto)}
              >
                <EnvironmentOutlined />
                <span>{mapaLabel}</span>
                {tieneGps ? <em className="cobro-bloque-card__gps-pill">GPS</em> : null}
              </a>
            ) : null}
            {mostrarRegistrarGps ? (
              <button
                type="button"
                className="cobro-bloque-card__contact cobro-bloque-card__contact--gps-btn"
                disabled={gpsLoading}
                onClick={registrarMiUbicacion}
                title="Solo si aún no hay GPS. Confirme que está en el negocio del cliente"
              >
                <AimOutlined />
                <span>{gpsLoading ? 'Obteniendo GPS…' : 'Registrar mi ubicación'}</span>
              </button>
            ) : null}
          </div>
        )
      })()}

      <div className="cobro-bloque-card__pay">
        <div className="cobro-bloque-card__chips" role="group" aria-label="Montos rápidos">
          {/* Cuota solo si es menor que la deuda (si no, es lo mismo y sobra). */}
          {sug > 0 && sug < deuda - 0.005 ? (
            <Button
              type={
                edit.montoPagar > 0 && Math.abs(edit.montoPagar - sug) < 0.005
                  ? 'primary'
                  : 'default'
              }
              onClick={() => setMonto(sug)}
            >
              Cuota S/ {formatMoney(sug)}
            </Button>
          ) : null}
          <Button
            type={
              edit.montoPagar > 0 && deuda > 0 && Math.abs(edit.montoPagar - deuda) < 0.005
                ? 'primary'
                : 'default'
            }
            disabled={deuda <= 0}
            onClick={() => setMonto(deuda)}
          >
            Deuda{deuda > 0 ? ` S/ ${formatMoney(deuda)}` : ''}
          </Button>
          <Tooltip title="Quitar monto">
            <Button
              className="cobro-bloque-card__chip-clear"
              disabled={edit.montoPagar <= 0}
              onClick={() => setMonto(0)}
              aria-label="Limpiar monto"
            >
              0
            </Button>
          </Tooltip>
        </div>

        <label className="cobro-bloque-card__monto-label">
          <span>Monto a cobrar</span>
          <MontoCobrarInput
            className="cobro-bloque-card__monto"
            min={0}
            max={deuda > 0 ? deuda : undefined}
            step={0.01}
            value={edit.montoPagar}
            size="large"
            controls={false}
            inputMode="decimal"
            prefix="S/"
            onChange={setMonto}
            disabled={esMixto}
          />
        </label>

        {esMixto ? (
          <div className="cobro-bloque-card__mixto" aria-label="Cobro mixto">
            <p className="cobro-bloque-card__mixto-title">
              Mixto · {edit.medios!.length} medios · S/ {formatMoney(edit.montoPagar)}
            </p>
            <ul className="cobro-bloque-card__mixto-list">
              {edit.medios!.map((m, i) => {
                const label =
                  tipoPagoOptions.find((o) => o.value === m.tipoPagoId)?.label ??
                  `Tipo ${m.tipoPagoId}`
                const nombre = medioNombreMarca(label)
                return (
                  <li key={`${m.tipoPagoId}-${i}`}>
                    <span translate="no">{nombre}</span>
                    <strong>S/ {formatMoney(m.importe)}</strong>
                  </li>
                )
              })}
            </ul>
          </div>
        ) : (
          <div
            className="cobro-bloque-card__metodos"
            role="radiogroup"
            aria-label="Forma de pago"
            translate="no"
          >
            {tipoPagoOptions.map((opt) => {
              const active = edit.tipoPagoId === opt.value
              const { variant, aria } = medioEtiquetaUi(opt.label)
              const nombre = medioNombreMarca(opt.label)
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  aria-label={aria}
                  title={aria}
                  className={[
                    'cobro-bloque-card__metodo',
                    active ? 'cobro-bloque-card__metodo--active' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  onClick={() => onPatch({ tipoPagoId: opt.value, medios: undefined })}
                >
                  <ResumenCuentaBrandLogo variant={variant} etiqueta={nombre} size="sm" />
                  <span translate="no">{nombre}</span>
                </button>
              )
            })}
          </div>
        )}

        {digital ? (
          <div className="cobro-bloque-card__voucher">
            <span className="cobro-bloque-card__voucher-label">Hora del voucher</span>
            <FechaHoraDigitalField
              value={edit.fechaHoraTrans}
              status={!edit.fechaHoraTrans ? 'error' : undefined}
              onChange={(fechaHoraTrans) => onPatch({ fechaHoraTrans })}
            />
          </div>
        ) : null}

        {digital && edit.montoPagar > 0 ? (
          <div className="cobro-bloque-card__medio-instrucciones">
            <CobroMedioInstrucciones
              tipoPagoId={edit.tipoPagoId}
              monto={edit.montoPagar}
              onVoucherValidated={(v) => {
                onPatch({ fechaHoraTrans: v.fechaOperacionLocal })
                if (!v.coincideMonto) {
                  message.warning(
                    'Monto del voucher no coincide con el cobro; revise antes de confirmar',
                  )
                }
              }}
            />
          </div>
        ) : null}

        {esMixto
          ? edit.medios!
              .map((m, i) => ({ m, i }))
              .filter(({ m }) => esTipoPagoDigital(m.tipoPagoId) && m.importe > 0)
              .map(({ m, i }) => (
                <div
                  key={`mixto-medio-${m.tipoPagoId}-${i}`}
                  className="cobro-bloque-card__medio-instrucciones"
                >
                  <CobroMedioInstrucciones
                    tipoPagoId={m.tipoPagoId}
                    monto={m.importe}
                    onVoucherValidated={(v) => {
                      const next = edit.medios!.map((row, idx) =>
                        idx === i
                          ? { ...row, fechaHoraTrans: v.fechaOperacionLocal }
                          : row,
                      )
                      onPatch({ medios: next, fechaHoraTrans: v.fechaOperacionLocal })
                      if (!v.coincideMonto) {
                        message.warning(
                          'Monto del voucher no coincide; revise antes de confirmar',
                        )
                      }
                    }}
                  />
                </div>
              ))
          : null}

        {errorMsg ? (
          <p className="cobro-bloque-card__error" role="alert">
            {errorMsg}
          </p>
        ) : null}

        {!enviado && (onDividir || onCobrar) ? (
          <div
            className={[
              'cobro-bloque-card__acciones',
              onDividir && onCobrar ? '' : 'cobro-bloque-card__acciones--solo',
            ]
              .filter(Boolean)
              .join(' ')}
          >
            {onDividir ? (
              <Button
                size="large"
                className="cobro-bloque-card__dividir"
                disabled={deuda <= 0}
                onClick={onDividir}
              >
                {esMixto ? 'Editar mixto' : 'Dividir'}
              </Button>
            ) : null}
            {onCobrar ? (
              <Button
                type="primary"
                size="large"
                className="cobro-bloque-card__cobrar-ya"
                disabled={edit.montoPagar <= 0}
                loading={cobrando}
                onClick={onCobrar}
              >
                Cobrar
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>

      <details className="cobro-bloque-card__cuotas">
        <summary>Seleccionar cuotas (opcional)</summary>
        {cuotasSlot}
      </details>
    </article>
  )
}
