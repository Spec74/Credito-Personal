import { useEffect, useMemo, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Alert,
  Button,
  Form,
  InputNumber,
  Select,
  Space,
  Typography,
} from 'antd'
import { DeleteOutlined, PlusOutlined } from '@ant-design/icons'
import { message } from '../../../components/credix/credixMessage'
import {
  asignarCaja,
  fetchCajasParaAsignar,
  fetchMontoBovedaAsignacion,
  type AsignarCajaResult,
  type CajaParaAsignarRow,
} from '../../../api/cajaAsignacion'
import { transferirBovedaCaja } from '../../../api/boveda'
import { fetchCajaGestores, guardarCaja } from '../../../api/cajaMaestro'
import { ApiError } from '../../../api/errors'
import { useAuth } from '../../../auth/useAuth'
import { esCreditoAdministrador } from '../../../utils/creditoOperacionPermisos'
import { formatMoney } from '../../../utils/formatMoney'
import {
  crearLineaDotacion,
  efectivoDisponible,
  etiquetaMedio,
  mediosDigitalesDotables,
  totalOtrosMedios,
  validarDotacionesDigitales,
  type DotacionLinea,
} from '../../../utils/asignarCajaDotacion'

const { Text } = Typography

type FormValues = { cajaId: number; cajeroId?: number; saldoInicial: number }

type Props = {
  oficinaId: number
  submitLabel?: string
  onCancel?: () => void
  onSuccess: (result: AsignarCajaResult) => void
  onError?: (message: string) => void
}

function cajeroLabel(c: CajaParaAsignarRow): string {
  if (c.cajeroNombre) {
    return c.cajeroNombre
  }
  if (c.cajeroId && c.cajeroId > 0) {
    return `Usuario #${c.cajeroId}`
  }
  return 'Sin cajero asignado'
}

function cajaOptionLabel(c: CajaParaAsignarRow): string {
  return `${c.denominacion} — ${cajeroLabel(c)}`
}

function cajaTieneCajero(c: CajaParaAsignarRow): boolean {
  return (c.cajeroId ?? 0) > 0
}

function esCajaChicaDenominacion(denominacion: string): boolean {
  return denominacion.toUpperCase().includes('CAJA CHICA')
}

function invalidateAfterAsignarCaja(
  queryClient: ReturnType<typeof useQueryClient>,
): void {
  void queryClient.invalidateQueries({ queryKey: ['cajas-asignadas'] })
  void queryClient.invalidateQueries({ queryKey: ['saldos-caja-diario'] })
  void queryClient.invalidateQueries({ queryKey: ['saldos-caja-diario-boveda'] })
  void queryClient.invalidateQueries({ queryKey: ['cajas-para-asignar'] })
  void queryClient.invalidateQueries({ queryKey: ['monto-boveda-asignacion'] })
  void queryClient.invalidateQueries({ queryKey: ['boveda-abierta'] })
  void queryClient.invalidateQueries({ queryKey: ['boveda-resumen-cuenta'] })
  void queryClient.invalidateQueries({ queryKey: ['validar-cierre-saldos'] })
  void queryClient.invalidateQueries({ queryKey: ['caja-diario-sesion'] })
  void queryClient.invalidateQueries({ queryKey: ['cajas-abiertas-boveda'] })
}

export function AsignarCajaForm({
  oficinaId,
  submitLabel = 'Guardar',
  onCancel,
  onSuccess,
  onError,
}: Props) {
  const queryClient = useQueryClient()
  const { session } = useAuth()
  const esAdmin = esCreditoAdministrador(session?.roles ?? [])
  const [form] = Form.useForm<FormValues>()
  const [guardando, setGuardando] = useState(false)
  const [dotaciones, setDotaciones] = useState<DotacionLinea[]>([])

  const cajasQuery = useQuery({
    queryKey: ['cajas-para-asignar', oficinaId],
    queryFn: () => fetchCajasParaAsignar(oficinaId),
    enabled: oficinaId > 0,
  })

  const bovedaQuery = useQuery({
    queryKey: ['monto-boveda-asignacion', oficinaId],
    queryFn: () => fetchMontoBovedaAsignacion(oficinaId),
    enabled: oficinaId > 0,
  })

  const gestoresQuery = useQuery({
    queryKey: ['caja-gestores'],
    queryFn: fetchCajaGestores,
    enabled: esAdmin,
  })

  const cajaIdSeleccionada = Form.useWatch('cajaId', form)
  const cajas = cajasQuery.data ?? []
  const medios = bovedaQuery.data?.medios ?? []
  const montoEfectivo = efectivoDisponible(medios, bovedaQuery.data?.monto)
  const otrosMedios = totalOtrosMedios(medios)
  const digitales = useMemo(() => mediosDigitalesDotables(medios), [medios])
  const esBovedaTemporal = bovedaQuery.data?.esBovedaTemporal === true
  const fuenteBoveda = esBovedaTemporal ? 'bóveda temporal' : 'bóveda principal'
  const cajaSeleccionada = cajas.find((c) => c.cajaId === cajaIdSeleccionada)
  const esChica = cajaSeleccionada
    ? esCajaChicaDenominacion(cajaSeleccionada.denominacion)
    : false
  const hayCajasAsignables = esAdmin
    ? cajas.length > 0
    : cajas.some(cajaTieneCajero)

  const cajaConCajeroPropuesto = useRef<number | null>(null)
  useEffect(() => {
    if (cajaIdSeleccionada == null || cajaSeleccionada == null) {
      cajaConCajeroPropuesto.current = null
      return
    }
    if (cajaConCajeroPropuesto.current === cajaIdSeleccionada) {
      return
    }
    cajaConCajeroPropuesto.current = cajaIdSeleccionada
    form.setFieldValue('cajeroId', cajaSeleccionada.cajeroId ?? undefined)
  }, [cajaIdSeleccionada, cajaSeleccionada, form])

  useEffect(() => {
    if (esChica && dotaciones.length > 0) {
      setDotaciones([])
    }
  }, [esChica, dotaciones.length])

  const reportError = (msg: string) => {
    if (onError) {
      onError(msg)
    } else {
      message.error(msg)
    }
  }

  const handleFinish = async (values: FormValues) => {
    const caja = cajas.find((c) => c.cajaId === values.cajaId)
    const chica = caja ? esCajaChicaDenominacion(caja.denominacion) : false
    const lineasActivas = chica
      ? []
      : dotaciones.filter((d) => d.tipoPagoId != null || (d.monto != null && d.monto > 0))

    if (lineasActivas.length > 0) {
      const errDot = validarDotacionesDigitales(lineasActivas, medios)
      if (errDot) {
        reportError(errDot)
        return
      }
    }

    setGuardando(true)
    try {
      if (esAdmin && caja && (values.cajeroId ?? 0) !== (caja.cajeroId ?? 0)) {
        const guardado = await guardarCaja({
          cajaId: caja.cajaId,
          oficinaId,
          denominacion: caja.denominacion,
          cajeroId: values.cajeroId ?? null,
          estado: true,
        })
        if (!guardado.success) {
          throw new ApiError(
            guardado.mensaje ?? 'No se pudo actualizar el cajero de la caja.',
            400,
          )
        }
        void queryClient.invalidateQueries({ queryKey: ['cajas-gestion'] })
      }

      const result = await asignarCaja({
        oficinaId,
        cajaId: values.cajaId,
        saldoInicial: values.saldoInicial,
      })

      const cajaIdAbierta = result.cajaId > 0 ? result.cajaId : values.cajaId
      const dotacionesOk: string[] = []
      const dotacionesFail: string[] = []

      if (!result.esCajaChica && lineasActivas.length > 0) {
        for (const linea of lineasActivas) {
          const tipo = Number(linea.tipoPagoId)
          const monto = Number(linea.monto)
          const nombre = etiquetaMedio({
            tipoPagoId: tipo,
            nombre: '',
            monto,
          })
          try {
            await transferirBovedaCaja({
              oficinaId,
              cajaId: cajaIdAbierta,
              importe: monto,
              descripcion: `DOTACION APERTURA ${nombre}`,
              tipoPagoOrigenId: tipo,
              tipoPagoDestinoId: tipo,
            })
            dotacionesOk.push(`${nombre} ${formatMoney(monto)}`)
          } catch (err) {
            const msg =
              err instanceof ApiError
                ? err.message
                : `No se pudo transferir ${nombre}.`
            dotacionesFail.push(`${nombre}: ${msg}`)
          }
        }
      }

      invalidateAfterAsignarCaja(queryClient)
      form.resetFields()
      setDotaciones([])

      if (dotacionesFail.length > 0) {
        message.warning(
          `Caja abierta. Dotación parcial: ${dotacionesOk.join(', ') || 'ninguna'}. Falló: ${dotacionesFail.join(' · ')}. Complete en Bóveda → A caja.`,
          8,
        )
      } else if (dotacionesOk.length > 0) {
        message.success(
          `Caja abierta con dotación: ${dotacionesOk.join(', ')}.`,
        )
      }

      onSuccess(result)
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'No se pudo asignar la caja.'
      reportError(msg)
    } finally {
      setGuardando(false)
    }
  }

  if (oficinaId < 1) {
    return <Alert type="warning" showIcon message="Sesión sin oficina activa." />
  }

  const desgloseTexto =
    medios.length === 0
      ? undefined
      : medios
          .map((m) => `${etiquetaMedio(m)} ${formatMoney(m.monto)}`)
          .join(' · ')

  return (
    <>
      {cajasQuery.isError ? (
        <Alert
          type="error"
          showIcon
          style={{ marginBottom: 12 }}
          message={
            cajasQuery.error instanceof ApiError
              ? cajasQuery.error.message
              : 'No se pudieron cargar las cajas disponibles.'
          }
        />
      ) : null}

      {bovedaQuery.isError ? (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 12 }}
          message="No se pudo leer el saldo de bóveda. El servidor validará el importe al guardar."
        />
      ) : (
        <Alert
          type={
            montoEfectivo <= 0 && otrosMedios > 0
              ? 'warning'
              : esBovedaTemporal
                ? 'success'
                : 'info'
          }
          showIcon
          style={{ marginBottom: 12 }}
          message={
            bovedaQuery.isLoading
              ? 'Consultando saldo de bóveda…'
              : `Efectivo en ${fuenteBoveda}: ${formatMoney(montoEfectivo)}` +
                (otrosMedios > 0
                  ? ` · Otros medios: ${formatMoney(otrosMedios)}`
                  : '')
          }
          description={
            bovedaQuery.isLoading ? undefined : (
              <>
                <div>
                  El <strong>saldo inicial</strong> solo debita <strong>efectivo</strong>.
                  Puede abrir con S/ 0.00 si el fondeo llegó en BCP/Yape/etc.
                </div>
                {desgloseTexto ? (
                  <div style={{ marginTop: 6 }}>
                    <Text type="secondary">Desglose: {desgloseTexto}</Text>
                  </div>
                ) : null}
                {montoEfectivo <= 0 && otrosMedios > 0 ? (
                  <div style={{ marginTop: 6 }}>
                    Agregue una <strong>dotación digital</strong> abajo (elige medio) o, tras
                    abrir, use Bóveda → A caja (mismo medio, sin convertir a efectivo).
                  </div>
                ) : (
                  <div style={{ marginTop: 6 }}>
                    Fuente: {fuenteBoveda}
                    {esBovedaTemporal
                      ? ' (temporal abierta).'
                      : ' (sin temporal abierta).'}
                  </div>
                )}
              </>
            )
          }
        />
      )}

      {!cajasQuery.isLoading && cajas.length === 0 ? (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 12 }}
          message="No hay cajas cerradas disponibles en esta oficina."
        />
      ) : null}

      {cajas.length > 0 && !hayCajasAsignables ? (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 12 }}
          message="Las cajas disponibles no tienen cajero. Un administrador debe asignarlo en el maestro de cajas."
        />
      ) : null}

      {esAdmin && cajaSeleccionada && !cajaTieneCajero(cajaSeleccionada) ? (
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 12 }}
          message="Esta caja no tiene cajero. Elíjalo abajo: se guardará en el maestro antes de abrir la caja."
        />
      ) : null}

      <Form
        form={form}
        layout="vertical"
        initialValues={{ saldoInicial: 0 }}
        onFinish={(v) => void handleFinish(v)}
      >
        <Form.Item
          name="cajaId"
          label="Caja"
          rules={[{ required: true, message: 'Seleccione una caja' }]}
        >
          <Select
            loading={cajasQuery.isLoading}
            placeholder="Caja cerrada de la oficina"
            options={cajas.map((c) => ({
              value: c.cajaId,
              label: cajaOptionLabel(c),
              disabled: !esAdmin && !cajaTieneCajero(c),
            }))}
            showSearch
            optionFilterProp="label"
            notFoundContent={cajasQuery.isLoading ? 'Cargando…' : 'Sin cajas'}
          />
        </Form.Item>
        {esAdmin ? (
          <Form.Item
            name="cajeroId"
            label="Cajero de la caja"
            extra={
              <Text type="secondary">
                La caja se abre a nombre de este cajero. Si lo cambia, se actualiza el
                maestro de cajas.
              </Text>
            }
            rules={[{ required: true, message: 'Seleccione el cajero' }]}
          >
            <Select
              loading={gestoresQuery.isLoading}
              disabled={!cajaSeleccionada}
              placeholder={
                cajaSeleccionada ? 'Cajero de la caja' : 'Seleccione primero la caja'
              }
              options={(gestoresQuery.data ?? []).map((g) => ({
                value: g.usuarioId,
                label: g.nombreCompleto,
              }))}
              showSearch
              optionFilterProp="label"
            />
          </Form.Item>
        ) : (
          <Form.Item label="Cajero de la caja">
            {cajaSeleccionada ? (
              <Text strong>{cajeroLabel(cajaSeleccionada)}</Text>
            ) : (
              <Text type="secondary">Seleccione una caja.</Text>
            )}
            <div>
              <Text type="secondary" style={{ fontSize: 12 }}>
                Se toma del maestro de cajas; lo cambia un administrador.
              </Text>
            </div>
          </Form.Item>
        )}
        <Form.Item
          name="saldoInicial"
          label="Saldo inicial (efectivo)"
          extra={
            <Text type="secondary">
              Máximo efectivo: {formatMoney(montoEfectivo)} ({fuenteBoveda}). Use 0 si solo
              hay medios digitales.
            </Text>
          }
          rules={[
            { required: true, type: 'number', min: 0, message: 'Indique el saldo inicial' },
            {
              validator: async (_, value: number | null) => {
                if (value == null || bovedaQuery.isLoading) {
                  return
                }
                if (value > montoEfectivo) {
                  throw new Error(
                    `Saldo insuficiente de efectivo. Disponible ${formatMoney(montoEfectivo)}.`,
                  )
                }
              },
            },
          ]}
        >
          <InputNumber
            style={{ width: '100%' }}
            min={0}
            max={montoEfectivo}
            step={0.01}
            precision={2}
          />
        </Form.Item>

        {!esChica ? (
          <div style={{ marginBottom: 16 }}>
            <Text strong>Dotación digital (opcional)</Text>
            <div>
              <Text type="secondary" style={{ fontSize: 12 }}>
                Tras abrir la caja, se transfiere el medio elegido 1:1 (BCP→BCP, Yape→Yape).
                No convierte a efectivo.
              </Text>
            </div>
            {digitales.length === 0 ? (
              <Alert
                type="info"
                showIcon
                style={{ marginTop: 8 }}
                message="No hay medios digitales con saldo en la bóveda fuente."
              />
            ) : (
              <Space direction="vertical" style={{ width: '100%', marginTop: 8 }} size="small">
                {dotaciones.map((linea) => (
                  <Space key={linea.key} wrap align="start" style={{ width: '100%' }}>
                    <Select
                      style={{ minWidth: 160 }}
                      placeholder="Medio"
                      value={linea.tipoPagoId ?? undefined}
                      options={digitales.map((m) => ({
                        value: m.tipoPagoId,
                        label: `${etiquetaMedio(m)} (${formatMoney(m.monto)})`,
                      }))}
                      onChange={(v: number) => {
                        setDotaciones((prev) =>
                          prev.map((d) =>
                            d.key === linea.key ? { ...d, tipoPagoId: v } : d,
                          ),
                        )
                      }}
                    />
                    <InputNumber
                      style={{ width: 140 }}
                      min={0.01}
                      step={0.01}
                      precision={2}
                      placeholder="Monto"
                      value={linea.monto ?? undefined}
                      onChange={(v) => {
                        setDotaciones((prev) =>
                          prev.map((d) =>
                            d.key === linea.key
                              ? { ...d, monto: typeof v === 'number' ? v : null }
                              : d,
                          ),
                        )
                      }}
                    />
                    <Button
                      type="text"
                      danger
                      icon={<DeleteOutlined />}
                      aria-label="Quitar dotación"
                      onClick={() =>
                        setDotaciones((prev) => prev.filter((d) => d.key !== linea.key))
                      }
                    />
                  </Space>
                ))}
                <Button
                  type="dashed"
                  icon={<PlusOutlined />}
                  onClick={() =>
                    setDotaciones((prev) => [
                      ...prev,
                      {
                        ...crearLineaDotacion(),
                        tipoPagoId:
                          digitales.length === 1 ? digitales[0].tipoPagoId : null,
                      },
                    ])
                  }
                >
                  Agregar medio
                </Button>
              </Space>
            )}
          </div>
        ) : (
          <Alert
            type="info"
            showIcon
            style={{ marginBottom: 12 }}
            message="Caja chica: solo saldo inicial en efectivo. Sin dotación digital en apertura."
          />
        )}

        <Form.Item style={{ marginBottom: 0 }}>
          <Space>
            <Button
              type="primary"
              htmlType="submit"
              loading={guardando}
              disabled={!hayCajasAsignables}
            >
              {submitLabel}
            </Button>
            {onCancel ? <Button onClick={onCancel}>Cancelar</Button> : null}
          </Space>
        </Form.Item>
      </Form>
    </>
  )
}
