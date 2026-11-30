import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ExclamationCircleOutlined } from '@ant-design/icons'
import { Alert, Button, Form, Input, InputNumber, Select, Space, Typography } from 'antd'
import { message } from '../../components/credix/credixMessage'
import {
  anularTransferenciaPendienteBoveda,
  asignarBovedaTemporal,
  buscarUsuariosBoveda,
  type UsuarioBovedaBuscarItem,
  cerrarBoveda,
  cerrarBovedaTemporal,
  fetchBovedaSaldoMedio,
  fetchBovedaTransferenciasPendientes,
  fetchBovedasDestinoTransferencia,
  fetchCajasAbiertasTransferenciaBoveda,
  fetchValidarCierreBoveda,
  fetchValidarCierreBovedaTemporal,
  ingresoEgresoBoveda,
  transferirBoveda,
  transferirBovedaBancos,
  transferirBovedaCaja,
  transferirBovedaAnalista,
  type BovedaAbiertaDto,
  type BovedaTransferenciaPendiente,
} from '../../api/boveda'
import { confirmMoney, credixConfirm, credixWarning } from '../../components/credix'
import { formatFechaHora, toLegacyFechaTransferencia } from '../../utils/formatFecha'
import { formatMoney } from '../../utils/formatMoney'
import { moneyGreater } from '../../utils/money'
import {
  TIPO_PAGO_YAPE,
  TIPO_PAGO_YAPE_GERENTE,
  esParInteroficinaCompatible,
  esTipoPagoDigital,
  medioNombrePorItemId,
  sugerirMedioDestinoInteroficina,
} from '../../utils/tipoPago'
import {
  FechaHoraDigitalField,
  nowDatetimeLocal,
} from '../caja/components/FechaHoraDigitalField'
import { fetchTipoOperaciones } from '../../api/cajaDiario'
import { ApiError } from '../../api/errors'
import { useDebouncedValue } from '../../hooks/useDebouncedValue'
import { useEsCentral } from '../../hooks/useEsCentral'
import { useMediosPagoOperativos } from '../../hooks/useMediosPagoOperativos'
import { useSecondaryDataReady } from '../../hooks/useSecondaryDataReady'
import type { TipoOperacionListItem } from '../../types/api'
import { FIELD_MAX, glosaRules, moneyRequired } from '../../validation/formRules'
import {
  TipoPagoOptionLabel,
  tipoPagoOptionRender,
  tipoPagoPopupRender,
} from './components/TipoPagoBrand'
import { BovedaRedTransferRuta } from './components/BovedaRedTransferRuta'

const { Paragraph } = Typography

function MedioRuta({ origen, destino }: { origen: string; destino: string }) {
  return (
    <p className="boveda-medio-ruta">
      <span className="boveda-medio-ruta__chip">{origen}</span>
      <span className="boveda-medio-ruta__arrow" aria-hidden>
        →
      </span>
      <span className="boveda-medio-ruta__chip">{destino}</span>
    </p>
  )
}

function MedioFijo({
  label,
  denominacion,
  hint,
}: {
  label: string
  denominacion: string
  hint: string
}) {
  return (
    <Form.Item label={label}>
      <div className="boveda-medio-fijo">
        <TipoPagoOptionLabel denominacion={denominacion} />
        <span className="boveda-medio-fijo__hint">{hint}</span>
      </div>
    </Form.Item>
  )
}

function opsGroups(esCentral: boolean): {
  title: string
  items: { key: string; label: string }[]
}[] {
  return [
    { title: 'Registrar', items: [{ key: 'ingreso', label: 'Movimiento' }] },
    {
      title: 'Transferir',
      items: [
        { key: 'caja', label: 'A caja' },
        { key: 'analista', label: 'A analista' },
        { key: 'bancos', label: 'Entre medios' },
        { key: 'temporal', label: 'Temporal' },
      ],
    },
    {
      title: 'Red',
      items: [
        { key: 'interoficina', label: esCentral ? 'Fondeo' : 'A Central' },
        { key: 'aceptar', label: 'Pendientes' },
      ],
    },
    { title: 'Cierre', items: [{ key: 'cierre', label: 'Cerrar bóveda' }] },
  ]
}

function opsCopy(esCentral: boolean): Record<string, { title: string; blurb: string }> {
  return {
    ingreso: {
      title: 'Registrar movimiento',
      blurb:
        'Ingreso o egreso tipado (efectivo, Yape, Plin, bancos). Digital exige fecha/hora del voucher.',
    },
    caja: {
      title: 'Transferir a caja',
      blurb:
        'Fondea una caja diaria abierta. Sale el medio elegido en bóveda y entra el mismo medio en la caja (sin conversión).',
    },
    analista: {
      title: 'Transferir a analista',
      blurb:
        'El analista ya tiene caja. Se descuenta Yape/banco en bóveda y se abona efectivo en esa caja (embudo legado).',
    },
    bancos: {
      title: 'Entre medios',
      blurb: 'Mueve saldo entre efectivo, Yape o bancos de esta misma bóveda.',
    },
    temporal: {
      title: 'Bóveda temporal',
      blurb: 'Asigna un encargado o transfiere saldo a la temporal ya abierta.',
    },
    interoficina: esCentral
      ? {
          title: 'Fondear sucursales',
          blurb:
            'Elija el medio que sale de Central. Se valida el saldo de ese medio; Yape/Interbank Gerente·René acreditan el genérico en la sucursal.',
        }
      : {
          title: 'Enviar a Central',
          blurb:
            'Elija el medio destino en Central. El origen en esta sede (familia o 1:1) se calcula automáticamente y se valida contra el saldo de bóveda.',
        },
    aceptar: {
      title: 'Pendientes',
      blurb: 'Anula transferencias pendientes antiguas.',
    },
    cierre: {
      title: 'Cerrar bóveda',
      blurb: 'La principal, cuando las cajas estén cerradas. La temporal, si aplica.',
    },
  }
}

function errMsg(e: unknown): string {
  return e instanceof ApiError ? e.message : 'Error desconocido'
}

function invalidateBoveda(
  queryClient: ReturnType<typeof useQueryClient>,
  oficinaId: number,
  bovedaId: number,
) {
  void queryClient.invalidateQueries({ queryKey: ['boveda-abierta', oficinaId] })
  void queryClient.invalidateQueries({ queryKey: ['boveda-estado-dinero', oficinaId] })
  void queryClient.invalidateQueries({ queryKey: ['boveda-listar', oficinaId] })
  void queryClient.invalidateQueries({ queryKey: ['existe-boveda-temporal', oficinaId] })
  void queryClient.invalidateQueries({ queryKey: ['resumen-cuenta-boveda', bovedaId] })
  void queryClient.invalidateQueries({ queryKey: ['boveda-medios-red', oficinaId] })
  void queryClient.invalidateQueries({ queryKey: ['boveda-saldo-medio'] })
  void queryClient.invalidateQueries({ queryKey: ['rpt-movimiento-boveda', bovedaId] })
  void queryClient.invalidateQueries({ queryKey: ['saldos-caja-diario-boveda', oficinaId] })
  void queryClient.invalidateQueries({ queryKey: ['validar-cierre-saldos', oficinaId] })
  void queryClient.invalidateQueries({ queryKey: ['cajas-transferencia-boveda', oficinaId] })
  void queryClient.invalidateQueries({ queryKey: ['bovedas-destino-transferencia', oficinaId] })
  void queryClient.invalidateQueries({ queryKey: ['boveda-transferencias-pendientes', bovedaId] })
  void queryClient.invalidateQueries({ queryKey: ['boveda-red-posicion'] })
  void queryClient.invalidateQueries({ queryKey: ['validar-cierre-boveda', oficinaId] })
  void queryClient.invalidateQueries({ queryKey: ['validar-cierre-boveda-temporal', oficinaId] })
}

type Props = {
  oficinaId: number
  boveda: BovedaAbiertaDto
  /** Solo true cuando la API confirmó temporal abierta (nunca coerce loading → false). */
  existeTemporal: boolean
  /** false mientras `existe-boveda-temporal` aún no resolvió. */
  temporalListo: boolean
}

export function BovedaOperacionesPanel({
  oficinaId,
  boveda,
  existeTemporal,
  temporalListo,
}: Props) {
  const { esCentral } = useEsCentral()
  const navGroups = useMemo(() => opsGroups(esCentral), [esCentral])
  const stageCopy = useMemo(() => opsCopy(esCentral), [esCentral])
  const queryClient = useQueryClient()
  const [usuarioTerm, setUsuarioTerm] = useState('')
  /** Último responsable elegido: el select borra la búsqueda al elegir y si no, pierde la etiqueta. */
  const [usuarioElegido, setUsuarioElegido] = useState<UsuarioBovedaBuscarItem | null>(null)
  const [usuarioHits, setUsuarioHits] = useState<UsuarioBovedaBuscarItem[]>([])
  const [activeTab, setActiveTab] = useState('ingreso')
  const [ingresoForm] = Form.useForm()
  const [fondeoForm] = Form.useForm()
  const [temporalForm] = Form.useForm()
  const [analistaForm] = Form.useForm()
  const medioIngresoId = Form.useWatch('tipoPagoId', ingresoForm) as number | undefined
  const ingresoEsDigital = esTipoPagoDigital(medioIngresoId ?? 1)
  const bovedaId = boveda.bovedaId
  const operacionesDeshabilitadas = boveda.indCierre || oficinaId < 1
  const usuarioTermDebounced = useDebouncedValue(usuarioTerm.trim(), 350)
  const secondaryReady = useSecondaryDataReady(oficinaId >= 1)

  const onOk = (msg: string) => {
    message.success(msg)
    invalidateBoveda(queryClient, oficinaId, bovedaId)
  }

  // Tras crear temporal, el form pasa a modo “solo transferir”: fijar valores sin remount agresivo.
  useEffect(() => {
    if (!temporalListo || !existeTemporal) return
    temporalForm.setFieldsValue({ usuarioId: 0 })
  }, [existeTemporal, temporalListo, temporalForm])

  const oficinaOk = oficinaId >= 1

  /** Catálogo del tab por defecto: tras paint para no competir con LCP del shell. */
  const tiposQuery = useQuery({
    queryKey: ['tipo-operaciones'],
    queryFn: fetchTipoOperaciones,
    enabled: oficinaOk && secondaryReady,
    staleTime: 5 * 60_000,
  })
  const tiposBoveda = (tiposQuery.data ?? []).filter((t) => t.indBoveda)

  const mediosEnabled = oficinaOk && secondaryReady
  const { options: tipoPagoOptions, isLoading: mediosLoading } =
    useMediosPagoOperativos(oficinaId, {
      esCentral,
      enabled: mediosEnabled,
    })
  /** Analista: no efectivo. Central tipa billeteras 10–13; sucursal tipa genéricos 2/3…. */
  const tipoPagoOptionsAnalista = useMemo(
    () => tipoPagoOptions.filter((o) => o.value !== 1),
    [tipoPagoOptions],
  )
  const analistaMedioDefault = useMemo(() => {
    const preferred = esCentral ? TIPO_PAGO_YAPE_GERENTE : TIPO_PAGO_YAPE
    if (tipoPagoOptionsAnalista.some((o) => o.value === preferred)) return preferred
    return tipoPagoOptionsAnalista[0]?.value
  }, [esCentral, tipoPagoOptionsAnalista])

  // Evita Select huérfano (value 2 en Central) cuando el catálogo sede aún no filtró.
  useEffect(() => {
    if (analistaMedioDefault == null) return
    const actual = analistaForm.getFieldValue('tipoPagoOrigenId') as number | undefined
    const allowed = new Set(tipoPagoOptionsAnalista.map((o) => o.value))
    if (actual == null || !allowed.has(actual)) {
      analistaForm.setFieldsValue({ tipoPagoOrigenId: analistaMedioDefault })
    }
  }, [analistaForm, analistaMedioDefault, tipoPagoOptionsAnalista])

  const tipoPagoSelectProps = {
    className: 'boveda-ops-select',
    showSearch: true,
    optionFilterProp: 'label' as const,
    popupMatchSelectWidth: true as const,
    optionRender: tipoPagoOptionRender,
    popupRender: tipoPagoPopupRender,
    popupClassName: 'medio-marca-dropdown',
    labelRender: (props: { label?: ReactNode; value?: string | number }) =>
      tipoPagoOptionRender({
        label: typeof props.label === 'string' ? props.label : undefined,
        value: props.value,
        data: {
          label: typeof props.label === 'string' ? props.label : undefined,
          value: props.value,
        },
      }),
  }

  const needsCajas =
    activeTab === 'caja' || activeTab === 'analista'
  const needsDestinos = activeTab === 'interoficina'
  const needsCierre = activeTab === 'cierre'

  const medioOrigenWatch = Form.useWatch('tipoPagoOrigenId', fondeoForm)
  const medioDestinoWatch = Form.useWatch('tipoPagoDestinoId', fondeoForm)
  const bovedaDestinoWatch = Form.useWatch('bovedaDestinoId', fondeoForm)
  const montoRedWatch = Form.useWatch('monto', fondeoForm)

  const cajasQuery = useQuery({
    queryKey: ['cajas-transferencia-boveda', oficinaId],
    queryFn: () => fetchCajasAbiertasTransferenciaBoveda(oficinaId),
    enabled: oficinaOk && needsCajas,
  })

  const bovedasDestinoQuery = useQuery({
    queryKey: ['bovedas-destino-transferencia', oficinaId],
    queryFn: () => fetchBovedasDestinoTransferencia(oficinaId),
    enabled: oficinaOk && needsDestinos,
  })

  const destinoSeleccionado = useMemo(() => {
    const id = Number(bovedaDestinoWatch)
    if (!Number.isFinite(id) || id < 1) return undefined
    return (bovedasDestinoQuery.data ?? []).find((d) => d.bovedaId === id)
  }, [bovedaDestinoWatch, bovedasDestinoQuery.data])

  const destinoOficinaId = destinoSeleccionado?.oficinaId ?? 0
  const destinoEsCentral = destinoSeleccionado?.indPrincipal === true

  /** Origen: catálogo de esta sede. Destino: catálogo de la oficina destino. */
  const { options: tipoPagoOptionsOrigenRed, isLoading: mediosOrigenRedLoading } =
    useMediosPagoOperativos(oficinaId, {
      esCentral,
      enabled: mediosEnabled && needsDestinos,
    })
  const { options: tipoPagoOptionsDestinoRed, isLoading: mediosDestinoRedLoading } =
    useMediosPagoOperativos(destinoOficinaId, {
      esCentral: destinoEsCentral,
      enabled:
        mediosEnabled &&
        needsDestinos &&
        destinoOficinaId > 0,
    })

  const tipoPagoDebitoId =
    typeof medioOrigenWatch === 'number' && medioOrigenWatch > 0
      ? medioOrigenWatch
      : 0
  const tipoPagoCreditoId =
    typeof medioDestinoWatch === 'number' && medioDestinoWatch > 0
      ? medioDestinoWatch
      : 0

  const saldoMedioOrigenQuery = useQuery({
    queryKey: ['boveda-saldo-medio', bovedaId, tipoPagoDebitoId],
    queryFn: () => fetchBovedaSaldoMedio(bovedaId, tipoPagoDebitoId),
    enabled: oficinaOk && needsDestinos && bovedaId > 0 && tipoPagoDebitoId > 0,
    staleTime: 10_000,
  })
  const saldoOrigen = saldoMedioOrigenQuery.data
  const saldoOrigenDisponible =
    saldoOrigen?.disponibleBoveda ?? saldoOrigen?.disponible ?? null
  const saldoOrigenPendienteCaja = saldoOrigen?.pendienteCaja ?? null
  const saldoOrigenFamilia = saldoOrigen?.disponibleFamiliaBoveda ?? null
  const montoRedNum =
    typeof montoRedWatch === 'number' && Number.isFinite(montoRedWatch)
      ? montoRedWatch
      : null
  const saldoOrigenInsuficiente =
    saldoOrigenDisponible != null &&
    montoRedNum != null &&
    montoRedNum > 0 &&
    moneyGreater(montoRedNum, saldoOrigenDisponible)
  const saldoOrigenBloqueaSubmit =
    tipoPagoDebitoId > 0 &&
    (saldoMedioOrigenQuery.isLoading ||
      saldoMedioOrigenQuery.isFetching ||
      saldoMedioOrigenQuery.isError ||
      saldoOrigenInsuficiente)

  // Sucursal: preselecciona Central cuando hay un solo destino de red.
  useEffect(() => {
    if (esCentral || !needsDestinos) return
    const destinos = bovedasDestinoQuery.data
    if (!destinos || destinos.length !== 1) return
    const actual = fondeoForm.getFieldValue('bovedaDestinoId')
    if (actual == null) {
      fondeoForm.setFieldsValue({ bovedaDestinoId: destinos[0].bovedaId })
    }
  }, [esCentral, needsDestinos, bovedasDestinoQuery.data, fondeoForm])

  // Default origen: efectivo si está; si no, primer medio de la sede.
  useEffect(() => {
    if (!needsDestinos || tipoPagoOptionsOrigenRed.length === 0) return
    const actual = fondeoForm.getFieldValue('tipoPagoOrigenId') as number | undefined
    const allowed = new Set(tipoPagoOptionsOrigenRed.map((o) => o.value))
    if (actual != null && allowed.has(actual)) return
    const preferred =
      tipoPagoOptionsOrigenRed.find((o) => o.value === 1)?.value ??
      tipoPagoOptionsOrigenRed[0]?.value
    if (preferred != null) {
      fondeoForm.setFieldsValue({ tipoPagoOrigenId: preferred })
    }
  }, [needsDestinos, tipoPagoOptionsOrigenRed, fondeoForm])

  // Al cambiar origen o catálogo destino: sugerir par compatible (editable).
  useEffect(() => {
    if (!needsDestinos || tipoPagoOptionsDestinoRed.length === 0) return
    const origen = Number(fondeoForm.getFieldValue('tipoPagoOrigenId'))
    if (!Number.isFinite(origen) || origen < 1) return
    const actual = Number(fondeoForm.getFieldValue('tipoPagoDestinoId'))
    const allowed = tipoPagoOptionsDestinoRed.map((o) => o.value)
    if (
      Number.isFinite(actual) &&
      actual > 0 &&
      allowed.includes(actual) &&
      esParInteroficinaCompatible(origen, actual)
    ) {
      return
    }
    const sugerido = sugerirMedioDestinoInteroficina(
      origen,
      destinoEsCentral,
      allowed,
    )
    if (sugerido != null) {
      fondeoForm.setFieldsValue({ tipoPagoDestinoId: sugerido })
    }
  }, [
    needsDestinos,
    medioOrigenWatch,
    tipoPagoOptionsDestinoRed,
    destinoEsCentral,
    destinoOficinaId,
    fondeoForm,
  ])

  const transferenciasPendientesQuery = useQuery({
    queryKey: ['boveda-transferencias-pendientes', bovedaId],
    queryFn: () => fetchBovedaTransferenciasPendientes(bovedaId),
    enabled: oficinaOk && bovedaId > 0 && secondaryReady,
    staleTime: 15_000,
  })
  const pendientes = transferenciasPendientesQuery.data ?? []
  const pendientesCount = pendientes.length

  const usuariosQuery = useQuery({
    queryKey: ['buscar-usuarios-boveda-temporal', usuarioTermDebounced],
    queryFn: () => buscarUsuariosBoveda(usuarioTermDebounced),
    enabled:
      oficinaOk &&
      activeTab === 'temporal' &&
      !existeTemporal &&
      usuarioTermDebounced.length >= 2,
  })

  // Solo reemplazar hits con resultados de una búsqueda válida (≥2). Al elegir,
  // Ant Design limpia el término y la query se deshabilita: no debemos vaciar opciones.
  useEffect(() => {
    if (usuarioTermDebounced.length < 2) return
    if (usuariosQuery.data) setUsuarioHits(usuariosQuery.data)
  }, [usuarioTermDebounced, usuariosQuery.data])

  const usuarioOptions = useMemo(() => {
    const byId = new Map<number, { value: number; label: string; personaId: number }>()
    if (usuarioElegido && usuarioElegido.usuarioId > 0) {
      byId.set(usuarioElegido.usuarioId, {
        value: usuarioElegido.usuarioId,
        label: usuarioElegido.label,
        personaId: usuarioElegido.personaId,
      })
    }
    for (const u of usuarioHits) {
      if (u.usuarioId > 0 && !byId.has(u.usuarioId)) {
        byId.set(u.usuarioId, {
          value: u.usuarioId,
          label: u.label,
          personaId: u.personaId,
        })
      }
    }
    return [...byId.values()]
  }, [usuarioElegido, usuarioHits])

  const validacionCierre = useQuery({
    queryKey: ['validar-cierre-boveda', oficinaId],
    queryFn: () => fetchValidarCierreBoveda(oficinaId),
    enabled: oficinaOk && needsCierre,
  })
  const validacionCierreTemporal = useQuery({
    queryKey: ['validar-cierre-boveda-temporal', oficinaId],
    queryFn: () => fetchValidarCierreBovedaTemporal(oficinaId),
    enabled: oficinaOk && needsCierre && temporalListo && existeTemporal,
  })
  const cierrePrincipalBloqueado =
    boveda.indTemporal ||
    (needsCierre &&
      (validacionCierre.isLoading ||
        validacionCierre.isError ||
        validacionCierre.data?.puedeCerrar === false))
  const cierreTemporalBloqueado =
    needsCierre &&
    (!temporalListo ||
      (existeTemporal &&
        (validacionCierreTemporal.isLoading ||
          validacionCierreTemporal.isError ||
          validacionCierreTemporal.data?.puedeCerrar === false)))

  const ingresoEgreso = useMutation({
    mutationFn: ingresoEgresoBoveda,
    onSuccess: (r) => {
      ingresoForm.resetFields()
      ingresoForm.setFieldsValue({
        tipoPagoId: 1,
        fechaPagoTransferencia: nowDatetimeLocal(),
      })
      onOk(`Movimiento bóveda #${r.movimientoBovedaId}`)
    },
    onError: (e) => message.error(errMsg(e)),
  })

  const aCaja = useMutation({
    mutationFn: transferirBovedaCaja,
    onSuccess: (r) =>
      onOk(
        `Transferido a caja (mov. bóveda #${r.movimientoBovedaId}${r.movimientoCajaId ? `, caja #${r.movimientoCajaId}` : ''})`,
      ),
    onError: (e) => message.error(errMsg(e)),
  })

  const aAnalista = useMutation({
    mutationFn: transferirBovedaAnalista,
    onSuccess: (r) =>
      onOk(
        `Transferido a analista (embudo efectivo · mov. #${r.movimientoBovedaId}${r.movimientoCajaId ? `, caja #${r.movimientoCajaId}` : ''})`,
      ),
    onError: (e) => message.error(errMsg(e)),
  })

  const entreBancos = useMutation({
    mutationFn: transferirBovedaBancos,
    onSuccess: (r) => onOk(r.mensaje || 'Transferencia realizada con éxito.'),
    onError: (e) => message.error(errMsg(e)),
  })

  const temporal = useMutation({
    mutationFn: asignarBovedaTemporal,
    onSuccess: (r) => {
      const asignoNueva = (r.bovedaTemporalId ?? 0) > 0 && !existeTemporal
      temporalForm.resetFields()
      temporalForm.setFieldsValue({
        usuarioId: 0,
        tipoPagoId: 1,
        importe: undefined,
        descripcion: undefined,
      })
      setUsuarioTerm('')
      setUsuarioElegido(null)
      setUsuarioHits([])
      onOk(
        asignoNueva
          ? `Bóveda temporal #${r.bovedaTemporalId}. Si el responsable no era ENCARGADO, se le otorgó el rol (re-login). Con temporal abierta, asignar caja debita la temporal.`
          : r.bovedaTemporalId
            ? `Transferencia a temporal #${r.bovedaTemporalId}`
            : 'Transferencia a temporal registrada',
      )
    },
    onError: (e) => message.error(errMsg(e)),
  })

  const transferir = useMutation({
    mutationFn: transferirBoveda,
    onSuccess: (r) => {
      fondeoForm.resetFields()
      fondeoForm.setFieldsValue({ tipoPagoOrigenId: 1 })
      onOk(`Transferencia (código ${r.resultCode})`)
    },
    onError: (e) => message.error(errMsg(e)),
  })

  const anularPendiente = useMutation({
    mutationFn: (bovedaMovTempId: number) =>
      anularTransferenciaPendienteBoveda({ oficinaId, bovedaMovTempId }),
    onSuccess: (r) => onOk(`Pendiente anulada (código ${r.resultCode})`),
    onError: (e) => message.error(errMsg(e)),
  })

  const pedirFondeo = (v: {
    bovedaDestinoId: number
    monto: number
    glosa: string
    tipoPagoOrigenId?: number
    tipoPagoDestinoId?: number
  }) => {
    const dest = bovedasDestinoQuery.data?.find((d) => d.bovedaId === v.bovedaDestinoId)
    const debitoId =
      v.tipoPagoOrigenId && v.tipoPagoOrigenId > 0 ? v.tipoPagoOrigenId : 0
    const creditoId =
      v.tipoPagoDestinoId && v.tipoPagoDestinoId > 0 ? v.tipoPagoDestinoId : 0
    if (debitoId < 1 || creditoId < 1) {
      message.error('Seleccione medio de origen y de destino.')
      return
    }
    if (!esParInteroficinaCompatible(debitoId, creditoId)) {
      message.error(
        'Origen y destino deben ser el mismo medio o de la misma familia (Yape/Interbank).',
      )
      return
    }
    if (saldoMedioOrigenQuery.isLoading || saldoMedioOrigenQuery.isFetching) {
      message.warning('Espere: aún se consulta el saldo disponible del medio de origen.')
      return
    }
    if (saldoMedioOrigenQuery.isError || saldoOrigenDisponible == null) {
      message.error(
        'No se pudo verificar el saldo del medio de origen. Actualice e intente de nuevo.',
      )
      return
    }
    const haciaCentral = !esCentral
    const nombreDebito =
      medioNombrePorItemId(debitoId) ??
      tipoPagoOptionsOrigenRed.find((o) => o.value === debitoId)?.label ??
      `Medio #${debitoId}`
    const nombreCredito =
      medioNombrePorItemId(creditoId) ??
      tipoPagoOptionsDestinoRed.find((o) => o.value === creditoId)?.label ??
      `Medio #${creditoId}`
    if (moneyGreater(v.monto, saldoOrigenDisponible)) {
      const cajaHint =
        saldoOrigenPendienteCaja != null && moneyGreater(saldoOrigenPendienteCaja, 0)
          ? ` Hay S/ ${formatMoney(saldoOrigenPendienteCaja)} en caja pendiente de TRE (visible en Medios, no remesable aún).`
          : ''
      message.error(
        `Saldo insuficiente en bóveda (${nombreDebito}): S/ ${formatMoney(saldoOrigenDisponible)}.${cajaHint}`,
      )
      return
    }
    const consecuencia = haciaCentral
      ? `Se descuenta ${nombreDebito} en esta sede y llega a Central como ${nombreCredito}.`
      : `Sale ${nombreDebito} desde Central y la sucursal acredita ${nombreCredito}.`
    confirmMoney({
      title: dest
        ? haciaCentral
          ? `Enviar a ${dest.oficina}`
          : `Fondear ${dest.oficina}`
        : haciaCentral
          ? 'Enviar a Central'
          : 'Fondear ahora',
      amount: v.monto,
      officeLabel: dest
        ? `Bóveda #${bovedaId} → ${dest.oficina} · #${dest.bovedaId}`
        : `Bóveda #${bovedaId}`,
      consequence: consecuencia,
      okText: haciaCentral ? 'Enviar' : 'Fondear',
      onOk: async () => {
        await transferir.mutateAsync({
          oficinaId,
          bovedaInicioId: bovedaId,
          bovedaDestinoId: v.bovedaDestinoId,
          glosa: v.glosa,
          monto: v.monto,
          tipoPagoOrigenId: debitoId,
          tipoPagoDestinoId: creditoId,
        })
      },
    })
  }

  const efectivoLabel =
    tipoPagoOptions.find((o) => o.value === 1)?.label ?? 'Efectivo'
  const cajasAbiertas = cajasQuery.data ?? []
  const cajasConAnalista = cajasAbiertas.filter((c) => c.usuarioAsignadoId > 0)

  const pedirCaja = (v: {
    cajaId: number
    importe: number
    descripcion: string
    tipoPagoOrigenId?: number
  }) => {
    const caja = cajasAbiertas.find((c) => c.cajaId === v.cajaId)
    const origenId = v.tipoPagoOrigenId && v.tipoPagoOrigenId > 0 ? v.tipoPagoOrigenId : 1
    const medioOrigen =
      tipoPagoOptions.find((o) => o.value === origenId)?.label ?? efectivoLabel
    confirmMoney({
      title: 'Transferir a caja',
      amount: v.importe,
      officeLabel: caja?.etiqueta,
      consequence: `Sale ${medioOrigen} de la bóveda y entra ${medioOrigen} en la caja diaria (mismo medio).`,
      okText: 'Transferir',
      onOk: () =>
        aCaja.mutateAsync({
          oficinaId,
          cajaId: v.cajaId,
          importe: v.importe,
          descripcion: v.descripcion,
          tipoPagoOrigenId: origenId,
          tipoPagoDestinoId: origenId,
        }),
    })
  }

  const pedirAnalista = (v: {
    usuarioAnalistaId: number
    tipoPagoOrigenId: number
    importe: number
    descripcion: string
  }) => {
    const caja = cajasConAnalista.find((c) => c.usuarioAsignadoId === v.usuarioAnalistaId)
    const medio =
      tipoPagoOptions.find((o) => o.value === v.tipoPagoOrigenId)?.label ?? 'el medio'
    confirmMoney({
      title: 'Transferir a analista',
      amount: v.importe,
      officeLabel: caja?.etiqueta,
      consequence: `Sale ${medio} de la bóveda y entra ${efectivoLabel} en la caja del analista (embudo).`,
      okText: 'Transferir',
      onOk: () =>
        aAnalista.mutateAsync({
          oficinaId,
          usuarioAnalistaId: v.usuarioAnalistaId,
          tipoPagoOrigenId: v.tipoPagoOrigenId,
          importe: v.importe,
          descripcion: v.descripcion,
        }),
    })
  }

  const pedirAnularPendiente = (t: BovedaTransferenciaPendiente) => {
    confirmMoney({
      title: 'Anular pendiente',
      amount: t.monto,
      officeLabel: t.oficinaOrigen,
      consequence:
        'Borra la fila temporal y el movimiento de origen. No acredita en esta bóveda.',
      okText: 'Anular',
      onOk: async () => {
        await anularPendiente.mutateAsync(t.bovedaMovTempId)
      },
    })
  }

  const cerrar = useMutation({
    mutationFn: () => cerrarBoveda(oficinaId),
    onSuccess: (r) => onOk(`Bóveda cerrada (código ${r.resultCode})`),
    onError: (e) => message.error(errMsg(e)),
  })

  const cerrarTemp = useMutation({
    mutationFn: () => cerrarBovedaTemporal(oficinaId),
    onSuccess: (r) => onOk(`Bóveda temporal cerrada (código ${r.resultCode})`),
    onError: (e) => message.error(errMsg(e)),
  })

  if (!oficinaOk) {
    return <Alert type="warning" showIcon message="Sesión sin oficina válida." />
  }

  const confirmarCierre = (temporalOnly: boolean) => {
    const validacion = temporalOnly
      ? validacionCierreTemporal.data
      : validacionCierre.data
    if (validacion?.puedeCerrar === false) {
      credixWarning({
        title: 'Cierre bloqueado',
        content:
          validacion.mensaje ||
          (temporalOnly
            ? 'Debe completar el cierre de cajas y el cuadre de la temporal.'
            : 'Debe completar el cierre de cajas antes de cerrar la bóveda.'),
      })
      return
    }

    credixConfirm({
      title: temporalOnly ? 'Cerrar bóveda temporal' : 'Cerrar bóveda principal',
      icon: <ExclamationCircleOutlined />,
      content: (
        <Paragraph style={{ marginBottom: 0 }}>
          {temporalOnly
            ? 'Se devolverá el saldo de la temporal a la principal. Solo se revoca ENCARGADO si se otorgó al crear esta temporal (el gerente permanente se conserva).'
            : 'Se cerrará la bóveda principal de esta oficina. Confirme solo si las cajas están en orden.'}
        </Paragraph>
      ),
      okText: 'Cerrar',
      okButtonProps: { danger: true },
      cancelText: 'Cancelar',
      onOk: () =>
        temporalOnly ? cerrarTemp.mutateAsync() : cerrar.mutateAsync(),
    })
  }

  const formActions = (
    submitLabel: string,
    loading: boolean,
    disabledExtra = false,
  ) => (
    <div className="boveda-operaciones-form__actions">
      <Button
        type="primary"
        htmlType="submit"
        size="large"
        loading={loading}
        disabled={operacionesDeshabilitadas || disabledExtra}
      >
        {submitLabel}
      </Button>
    </div>
  )

  const importeField = (
    <Form.Item name="importe" label="Importe" rules={moneyRequired()}>
      <InputNumber min={0.01} step={0.01} precision={2} style={{ width: '100%' }} />
    </Form.Item>
  )
  const descripcionField = (
    <Form.Item name="descripcion" label="Descripción / glosa" rules={glosaRules}>
      <Input.TextArea rows={2} maxLength={FIELD_MAX.glosa} showCount />
    </Form.Item>
  )

  const panes: Record<string, ReactNode> = {
    ingreso: (
        <Form
          form={ingresoForm}
          className="boveda-operaciones-form"
          layout="vertical"
          initialValues={{ tipoPagoId: 1, fechaPagoTransferencia: nowDatetimeLocal() }}
          onValuesChange={(changed) => {
            if (!('tipoPagoId' in changed)) return
            const id = Number(changed.tipoPagoId)
            if (esTipoPagoDigital(id)) {
              const actual = ingresoForm.getFieldValue('fechaPagoTransferencia') as string | undefined
              if (!actual?.trim()) {
                ingresoForm.setFieldsValue({ fechaPagoTransferencia: nowDatetimeLocal() })
              }
            }
          }}
          onFinish={(v) => {
            const medioId = v.tipoPagoId && v.tipoPagoId > 0 ? v.tipoPagoId : 1
            const digital = esTipoPagoDigital(medioId)
            ingresoEgreso.mutate({
              oficinaId,
              importe: v.importe,
              descripcion: v.descripcion,
              tipoOperacionId: v.tipoOperacionId,
              tipoPagoId: medioId,
              fechaPagoTransferencia: digital
                ? toLegacyFechaTransferencia(v.fechaPagoTransferencia) ??
                  v.fechaPagoTransferencia ??
                  null
                : null,
            })
          }}
        >
          {tipoPagoOptions.length <= 1 ? (
            <Alert
              type="info"
              showIcon
              style={{ marginBottom: 14 }}
              message="Solo aparece efectivo en el combo"
              description="Active Yape, Plin o bancos en Mantenimiento → Medios de pago de esta oficina. El motor ya acepta medios digitales."
            />
          ) : null}
          <Form.Item
            name="tipoOperacionId"
            label="Tipo de operación"
            rules={[{ required: true }]}
          >
            <Select
              className="boveda-ops-select"
              loading={tiposQuery.isLoading}
              showSearch
              optionFilterProp="label"
              popupMatchSelectWidth
              options={tiposBoveda.map((t: TipoOperacionListItem) => ({
                value: t.tipoOperacionId,
                label: `${t.codigo} — ${t.denominacion} (${t.indEntrada ? 'Ingreso' : 'Egreso'})`,
              }))}
            />
          </Form.Item>
          <div className="boveda-operaciones-form__row">
            {importeField}
            <Form.Item name="tipoPagoId" label="Tipo de pago" rules={[{ required: true }]}>
              <Select
                loading={mediosLoading}
                placeholder="Efectivo, Yape, banco…"
                options={tipoPagoOptions}
                {...tipoPagoSelectProps}
              />
            </Form.Item>
          </div>
          {ingresoEsDigital ? (
            <Form.Item
              name="fechaPagoTransferencia"
              label="Fecha/hora del voucher"
              rules={[
                {
                  required: true,
                  message: 'Los medios digitales requieren fecha/hora del voucher.',
                },
              ]}
              extra="Misma regla que cobros: trazabilidad del movimiento digital."
            >
              <FechaHoraDigitalField value="" onChange={() => undefined} />
            </Form.Item>
          ) : null}
          {descripcionField}
          {formActions('Registrar movimiento', ingresoEgreso.isPending)}
        </Form>
    ),
    caja: (
        <Form
          className="boveda-operaciones-form"
          layout="vertical"
          initialValues={{ tipoPagoOrigenId: 1 }}
          onFinish={(v) =>
            pedirCaja({
              cajaId: v.cajaId,
              importe: v.importe,
              descripcion: v.descripcion,
              tipoPagoOrigenId: v.tipoPagoOrigenId,
            })
          }
        >
          <MedioRuta
            origen="Bóveda · medio elegido"
            destino="Caja diaria · mismo medio"
          />
          {!cajasQuery.isLoading && cajasAbiertas.length === 0 ? (
            <Alert
              type="warning"
              showIcon
              style={{ marginBottom: 14 }}
              message="No hay cajas diarias abiertas en esta oficina."
            />
          ) : (
            <Alert
              type="info"
              showIcon
              style={{ marginBottom: 14 }}
              message="Elija el medio con saldo en bóveda. Entra el mismo medio en la caja (sin convertir a efectivo). Requiere caja diaria ya abierta (Asignar caja puede abrir con SI 0 y dotar digitales)."
            />
          )}
          <div className="boveda-operaciones-form__row">
          <Form.Item name="cajaId" label="Caja diaria abierta" rules={[{ required: true }]}>
            <Select
              loading={cajasQuery.isLoading}
              showSearch
              optionFilterProp="label"
              placeholder="Seleccione caja"
              options={cajasAbiertas.map((c) => ({
                value: c.cajaId,
                label: c.etiqueta,
              }))}
            />
          </Form.Item>
          <Form.Item
            name="tipoPagoOrigenId"
            label="Medio de origen (bóveda)"
            rules={[{ required: true, message: 'Elija el medio' }]}
          >
            <Select options={tipoPagoOptions} {...tipoPagoSelectProps} />
          </Form.Item>
          </div>
          {importeField}
          {descripcionField}
          {formActions('Transferir a caja', aCaja.isPending)}
        </Form>
    ),
    analista: (
        <Form
            form={analistaForm}
            className="boveda-operaciones-form"
            layout="vertical"
            initialValues={{
              tipoPagoOrigenId: analistaMedioDefault ?? (esCentral ? TIPO_PAGO_YAPE_GERENTE : TIPO_PAGO_YAPE),
            }}
            onFinish={(v) =>
              pedirAnalista({
                usuarioAnalistaId: v.usuarioAnalistaId,
                tipoPagoOrigenId: v.tipoPagoOrigenId,
                importe: v.importe,
                descripcion: v.descripcion,
              })
            }
          >
            <MedioRuta
              origen="Bóveda · Yape o banco"
              destino={`Caja del analista · ${efectivoLabel}`}
            />
            {!cajasQuery.isLoading && cajasAbiertas.length > 0 && cajasConAnalista.length === 0 ? (
              <Alert
                type="warning"
                showIcon
                style={{ marginBottom: 14 }}
                message="Hay cajas abiertas, pero ninguna tiene analista asignado. Use Transferir a caja."
              />
            ) : null}
            {!cajasQuery.isLoading && cajasAbiertas.length === 0 ? (
              <Alert
                type="warning"
                showIcon
                style={{ marginBottom: 14 }}
                message="No hay cajas diarias abiertas. El analista necesita una caja asignada."
              />
            ) : null}
            <div className="boveda-operaciones-form__row">
            <Form.Item
              name="tipoPagoOrigenId"
              label="Medio de origen"
              rules={[{ required: true }]}
            >
              <Select
                loading={mediosLoading}
                options={tipoPagoOptionsAnalista}
                placeholder={
                  esCentral
                    ? 'Yape Gerente/René, Interbank Gerente/René…'
                    : 'Yape, Plin, BCP, Interbank, Nación…'
                }
                {...tipoPagoSelectProps}
              />
            </Form.Item>
            <MedioFijo
              label="Destino"
              denominacion={efectivoLabel}
              hint="Efectivo en la caja del analista."
            />
            </div>
            <div className="boveda-operaciones-form__row">
            <Form.Item
              name="usuarioAnalistaId"
              label="Analista (caja abierta)"
              rules={[{ required: true }]}
            >
              <Select
                loading={cajasQuery.isLoading}
                showSearch
                optionFilterProp="label"
                placeholder="Seleccione analista"
                options={cajasConAnalista.map((c) => ({
                  value: c.usuarioAsignadoId,
                  label: c.etiqueta,
                }))}
              />
            </Form.Item>
            {importeField}
            </div>
            {descripcionField}
            {formActions('Transferir a analista', aAnalista.isPending)}
          </Form>
    ),
    bancos: (
        <Form
            className="boveda-operaciones-form"
            layout="vertical"
            onFinish={(v) =>
              entreBancos.mutate({
                oficinaId,
                tipoPagoOrigenId: v.tipoPagoOrigenId,
                tipoPagoDestinoId: v.tipoPagoDestinoId,
                importe: v.importe,
                glosa: v.glosa,
              })
            }
          >
            <div className="boveda-operaciones-form__row">
            <Form.Item
              name="tipoPagoOrigenId"
              label="Origen"
              rules={[{ required: true, message: 'Seleccione el origen' }]}
            >
              <Select
                loading={mediosLoading}
                placeholder="Medio de pago origen"
                options={tipoPagoOptions}
                {...tipoPagoSelectProps}
              />
            </Form.Item>
            <Form.Item
              name="tipoPagoDestinoId"
              label="Destino"
              dependencies={['tipoPagoOrigenId']}
              rules={[
                { required: true, message: 'Seleccione el destino' },
                ({ getFieldValue }) => ({
                  validator(_, value) {
                    if (value != null && value === getFieldValue('tipoPagoOrigenId')) {
                      return Promise.reject(
                        new Error(
                          'El banco de origen y el de destino no pueden ser iguales.',
                        ),
                      )
                    }
                    return Promise.resolve()
                  },
                }),
              ]}
            >
              <Select
                loading={mediosLoading}
                placeholder="Medio de pago destino"
                options={tipoPagoOptions}
                {...tipoPagoSelectProps}
              />
            </Form.Item>
            </div>
            <Form.Item name="importe" label="Importe" rules={moneyRequired()}>
              <InputNumber min={0.01} step={0.01} precision={2} style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="glosa" label="Glosa" rules={glosaRules}>
              <Input.TextArea rows={2} maxLength={FIELD_MAX.glosa} showCount />
            </Form.Item>
            {formActions('Transferir entre bancos', entreBancos.isPending)}
          </Form>
    ),
    temporal: !temporalListo ? (
          <Alert
            type="info"
            showIcon
            message="Comprobando si hay bóveda temporal abierta…"
          />
    ) : (
          <Form
            form={temporalForm}
            className="boveda-operaciones-form"
            layout="vertical"
            initialValues={{
              usuarioId: existeTemporal ? 0 : undefined,
              tipoPagoId: 1,
            }}
            onFinish={(v) =>
              temporal.mutate({
                oficinaId,
                importe: v.importe,
                descripcion: v.descripcion,
                usuarioId: existeTemporal ? 0 : Number(v.usuarioId),
                tipoPagoId: v.tipoPagoId && v.tipoPagoId > 0 ? v.tipoPagoId : 1,
              })
            }
          >
            {existeTemporal ? (
              <Alert
                type="info"
                showIcon
                style={{ marginBottom: 12 }}
                message="Ya existe una bóveda temporal abierta. Solo se transferirá saldo adicional a esa temporal."
                description="Con temporal abierta, asignar caja debita la temporal (no depende del rol). Al cerrar, solo se revoca ENCARGADO si se otorgó al crear esta temporal."
              />
            ) : (
              <>
                <Alert
                  type="info"
                  showIcon
                  style={{ marginBottom: 12 }}
                  message="Asignar bóveda temporal"
                  description="Elija al responsable del turno. Si aún no es ENCARGADO, se le otorga (re-login). Mientras la temporal esté abierta, el SI de caja sale de la temporal; sin temporal, de la principal. El gerente permanente no pierde el rol al cerrar."
                />
                <Form.Item
                  name="usuarioId"
                  label="Responsable de bóveda temporal"
                  rules={[{ required: true, message: 'Seleccione el responsable' }]}
                  extra="Se guarda el UsuarioId (no PersonaId). Busque por documento o nombre."
                  getValueFromEvent={(v) => {
                    if (v == null || v === '') return undefined
                    const raw =
                      typeof v === 'object' && v !== null && 'value' in v
                        ? (v as { value: unknown }).value
                        : v
                    const n = Number(raw)
                    return Number.isFinite(n) && n > 0 ? n : undefined
                  }}
                  getValueProps={(id) => {
                    if (id == null || Number(id) < 1) return { value: undefined }
                    const n = Number(id)
                    const label =
                      (usuarioElegido?.usuarioId === n ? usuarioElegido.label : undefined) ??
                      usuarioHits.find((u) => u.usuarioId === n)?.label ??
                      String(n)
                    // Select is labelInValue: keep { value, label } so the closed
                    // control still shows the name if remote options drop the row.
                    return { value: { value: n, label } }
                  }}
                >
                  <Select
                    allowClear
                    labelInValue
                    loading={usuariosQuery.isFetching}
                    placeholder="Buscar usuario responsable"
                    options={usuarioOptions}
                    showSearch={{
                      filterOption: false,
                      // No vaciar el término al elegir: si se limpia, las opciones
                      // desaparecen antes del clic y la selección no queda.
                      autoClearSearchValue: false,
                      searchValue: usuarioTerm,
                      onSearch: setUsuarioTerm,
                    }}
                    onClear={() => {
                      setUsuarioElegido(null)
                      setUsuarioTerm('')
                    }}
                    onChange={(v, option) => {
                      if (v == null || v === '') {
                        setUsuarioElegido(null)
                        return
                      }
                      const raw =
                        typeof v === 'object' && v !== null && 'value' in v
                          ? (v as { value: unknown }).value
                          : v
                      const usuarioId = Number(raw)
                      if (!Number.isFinite(usuarioId) || usuarioId < 1) {
                        setUsuarioElegido(null)
                        return
                      }
                      const opt = Array.isArray(option) ? option[0] : option
                      const fromOpt =
                        typeof opt?.label === 'string'
                          ? opt.label
                          : opt?.label != null
                            ? String(opt.label)
                            : undefined
                      const fromLabeled =
                        typeof v === 'object' &&
                        v !== null &&
                        'label' in v &&
                        (v as { label?: unknown }).label != null
                          ? String((v as { label: unknown }).label)
                          : undefined
                      const hit = usuarioHits.find((u) => u.usuarioId === usuarioId)
                      const label = fromOpt ?? fromLabeled ?? hit?.label ?? String(usuarioId)
                      const personaId =
                        typeof opt?.personaId === 'number' ? opt.personaId : (hit?.personaId ?? 0)
                      setUsuarioElegido({ usuarioId, personaId, label })
                    }}
                    notFoundContent={
                      usuarioTermDebounced.length < 2 && usuarioOptions.length === 0
                        ? 'Escriba al menos 2 caracteres'
                        : 'Sin usuarios encontrados'
                    }
                  />
                </Form.Item>
              </>
            )}
            <Form.Item
              name="tipoPagoId"
              label="Medio"
              rules={[{ required: true, message: 'Seleccione el medio' }]}
            >
              <Select
                loading={mediosLoading && tipoPagoOptions.length === 0}
                placeholder="Efectivo, Yape, banco…"
                options={tipoPagoOptions}
                {...tipoPagoSelectProps}
              />
            </Form.Item>
            <Form.Item name="importe" label="Importe" rules={moneyRequired()}>
              <InputNumber min={0.01} step={0.01} precision={2} style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="descripcion" label="Descripción / glosa" rules={glosaRules}>
              <Input.TextArea rows={2} maxLength={FIELD_MAX.glosa} showCount />
            </Form.Item>
            {formActions(
              existeTemporal ? 'Transferir a temporal' : 'Asignar temporal',
              temporal.isPending,
            )}
          </Form>
    ),
    interoficina: (
        <>
          {bovedasDestinoQuery.data?.length === 0 ? (
            <Alert
              type="warning"
              showIcon
              style={{ marginBottom: 12 }}
              message={
                esCentral
                  ? 'No hay bóvedas de sucursal abiertas para fondear.'
                  : 'La bóveda Central no está abierta. No se puede remesar ahora.'
              }
            />
          ) : null}
          <Form
            form={fondeoForm}
            className="boveda-operaciones-form"
            layout="vertical"
            initialValues={{ tipoPagoOrigenId: 1 }}
            onFinish={pedirFondeo}
          >
            <Form.Item
              name="bovedaDestinoId"
              label={esCentral ? 'Sucursal destino' : 'Central (destino)'}
              rules={[{ required: true, message: 'Seleccione una bóveda destino' }]}
            >
              <Select
                className="boveda-ops-select"
                loading={bovedasDestinoQuery.isLoading}
                showSearch
                optionFilterProp="searchText"
                popupMatchSelectWidth
                placeholder={esCentral ? 'Seleccione sucursal' : 'Bóveda Central'}
                options={(bovedasDestinoQuery.data ?? []).map((d) => {
                  const sede = d.indPrincipal ? `Central · ${d.oficina}` : d.oficina
                  const saldo = `S/ ${formatMoney(d.saldoFinal)}`
                  return {
                    value: d.bovedaId,
                    label: sede,
                    searchText: `${sede} ${d.bovedaId} ${saldo}`,
                    saldo,
                    bovedaId: d.bovedaId,
                  }
                })}
                optionRender={(opt) => {
                  const data = opt.data as {
                    label?: string
                    saldo?: string
                    bovedaId?: number
                  }
                  return (
                    <div className="boveda-destino-opt">
                      <span className="boveda-destino-opt__sede">
                        {data.label ?? opt.label}
                      </span>
                      <span className="boveda-destino-opt__meta">
                        #{data.bovedaId ?? opt.value}
                        {data.saldo ? ` · ${data.saldo}` : ''}
                      </span>
                    </div>
                  )
                }}
                labelRender={(props) => {
                  const raw = bovedasDestinoQuery.data?.find(
                    (d) => d.bovedaId === Number(props.value),
                  )
                  if (!raw) return props.label
                  const sede = raw.indPrincipal
                    ? `Central · ${raw.oficina}`
                    : raw.oficina
                  return (
                    <span className="boveda-destino-selected" title={sede}>
                      {sede}
                    </span>
                  )
                }}
              />
            </Form.Item>
            <div className="boveda-operaciones-form__row">
              <Form.Item
                name="tipoPagoOrigenId"
                label={esCentral ? 'Medio origen (Central)' : 'Medio origen (esta sede)'}
                extra="Medios activos de esta oficina."
                rules={[{ required: true, message: 'Seleccione el medio de origen' }]}
              >
                <Select
                  loading={mediosOrigenRedLoading}
                  placeholder="Efectivo, Yape, BCP…"
                  options={tipoPagoOptionsOrigenRed}
                  {...tipoPagoSelectProps}
                />
              </Form.Item>
              <Form.Item
                name="tipoPagoDestinoId"
                label={
                  esCentral
                    ? 'Medio destino (sucursal)'
                    : 'Medio destino (Central)'
                }
                extra={
                  destinoOficinaId > 0
                    ? 'Medios activos de la oficina destino. Mismo medio o familia Yape/Interbank.'
                    : 'Elija primero la bóveda destino.'
                }
                rules={[{ required: true, message: 'Seleccione el medio de destino' }]}
              >
                <Select
                  loading={mediosDestinoRedLoading}
                  disabled={destinoOficinaId < 1}
                  placeholder={
                    destinoOficinaId < 1
                      ? 'Elija destino primero'
                      : 'Medio en destino…'
                  }
                  options={tipoPagoOptionsDestinoRed}
                  {...tipoPagoSelectProps}
                />
              </Form.Item>
            </div>
            <BovedaRedTransferRuta
              modo={esCentral ? 'fondeo' : 'remesa'}
              tipoPagoDebitoId={tipoPagoDebitoId > 0 ? tipoPagoDebitoId : 1}
              tipoPagoCreditoId={tipoPagoCreditoId > 0 ? tipoPagoCreditoId : 1}
              disponibleBoveda={saldoOrigenDisponible}
              pendienteCaja={saldoOrigenPendienteCaja}
              disponibleFamiliaBoveda={saldoOrigenFamilia}
              disponibleLoading={saldoMedioOrigenQuery.isLoading}
              monto={montoRedNum}
            />
            <Form.Item name="monto" label="Monto" rules={moneyRequired('Monto mayor a cero')}>
              <InputNumber min={0.01} step={0.01} precision={2} style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="glosa" label="Glosa" rules={glosaRules}>
              <Input.TextArea rows={2} maxLength={FIELD_MAX.glosa} showCount />
            </Form.Item>
            {formActions(
              esCentral ? 'Fondear ahora' : 'Enviar a Central',
              transferir.isPending,
              saldoOrigenBloqueaSubmit,
            )}
          </Form>
        </>
    ),
    aceptar: (
        <>
          {transferenciasPendientesQuery.isLoading ? (
            <Alert type="info" showIcon message="Buscando filas en espera…" />
          ) : pendientesCount === 0 ? (
            <Alert
              type="success"
              showIcon
              message="Nada en espera hacia esta bóveda."
              description={
                esCentral
                  ? 'Para enviar saldo a una sucursal use Fondeo. Queda acreditado de inmediato.'
                  : 'Para remesar saldo a Central use «A Central». Queda acreditado de inmediato.'
              }
            />
          ) : (
            <ul className="boveda-pendientes">
              {pendientes.map((t) => (
                <li key={t.bovedaMovTempId} className="boveda-pendientes__item">
                  <div className="boveda-pendientes__meta">
                    <strong>{t.oficinaOrigen}</strong>
                    <span className="boveda-pendientes__monto">S/ {formatMoney(t.monto)}</span>
                    <span>
                      {t.descripcion?.trim() || 'Sin glosa'} · {t.usuarioReg} ·{' '}
                      {formatFechaHora(t.fechaReg)}
                    </span>
                  </div>
                  <Button
                    danger
                    disabled={operacionesDeshabilitadas}
                    loading={anularPendiente.isPending}
                    onClick={() => pedirAnularPendiente(t)}
                  >
                    Anular
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </>
    ),
    cierre: (
        <div className="boveda-operaciones-form boveda-operaciones-form--cierre">
        <Space direction="vertical" style={{ width: '100%' }}>
          {validacionCierre.data && !validacionCierre.data.puedeCerrar ? (
            <Alert type="warning" showIcon message={validacionCierre.data.mensaje} />
          ) : validacionCierre.data?.puedeCerrar ? (
            <Alert
              type="success"
              showIcon
              message="Cajas en orden y Σ medios = saldo. Puede cerrar la principal."
            />
          ) : validacionCierre.isError ? (
            <Alert
              type="error"
              showIcon
              message="No se pudo validar el cierre. Actualice la página antes de cerrar."
            />
          ) : null}
          <Space wrap>
            <Button
              danger
              size="large"
              loading={cerrar.isPending}
              disabled={cierrePrincipalBloqueado}
              onClick={() => confirmarCierre(false)}
            >
              Cerrar bóveda principal
            </Button>
            <Button
              size="large"
              loading={cerrarTemp.isPending || (needsCierre && !temporalListo)}
              disabled={
                !temporalListo ||
                (!boveda.indTemporal && !existeTemporal) ||
                cierreTemporalBloqueado
              }
              onClick={() => confirmarCierre(true)}
            >
              Cerrar bóveda temporal
            </Button>
          </Space>
        </Space>
        </div>
    ),
  }

  return (
    <>
      {operacionesDeshabilitadas ? (
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 16 }}
          message="La bóveda está cerrada; no se pueden registrar movimientos."
        />
      ) : null}
      {tiposBoveda.length === 0 && !tiposQuery.isLoading ? (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 16 }}
          message="No hay tipos de operación de bóveda activos. Revise el catálogo de operaciones."
        />
      ) : null}
      <div className="boveda-ops" translate="no">
        <nav className="boveda-ops-nav" aria-label="Operaciones de bóveda">
          {navGroups.map((group) => (
            <div key={group.title} className="boveda-ops-nav__group">
              <p className="boveda-ops-nav__title">{group.title}</p>
              {group.items.map((item) => {
                const label =
                  item.key === 'aceptar' && pendientesCount > 0
                    ? `${item.label} (${pendientesCount})`
                    : item.label
                return (
                <button
                  key={item.key}
                  type="button"
                  className={
                    item.key === activeTab
                      ? 'boveda-ops-nav__btn is-active'
                      : 'boveda-ops-nav__btn'
                  }
                  aria-current={item.key === activeTab ? 'true' : undefined}
                  onClick={() => setActiveTab(item.key)}
                >
                  {label}
                </button>
                )
              })}
            </div>
          ))}
        </nav>
        <div className="boveda-ops-stage">
          {stageCopy[activeTab] ? (
            <header className="boveda-ops-stage__head">
              <h3>{stageCopy[activeTab].title}</h3>
              <p>{stageCopy[activeTab].blurb}</p>
            </header>
          ) : null}
          {panes[activeTab]}
        </div>
      </div>
    </>
  )
}
