import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Alert, AutoComplete, Button, Checkbox, Col, Form, Input, InputNumber, Radio, Row, Select, Space, Skeleton, Tabs, Tag, Typography, Dropdown, type FormProps } from 'antd'
import { message } from '../../components/credix/credixMessage'
import {
  AimOutlined,
  EditOutlined,
  EnvironmentOutlined,
  FileSearchOutlined,
  DownOutlined,
  LockOutlined,
  PlusOutlined,
  SaveOutlined,
  UnlockOutlined,
} from '@ant-design/icons'
import dayjs, { type Dayjs } from 'dayjs'
import { consultarDniApiPeru, consultarRucApiPeru } from '../../api/apiperu'
import {
  actualizarUbicacionCliente,
  documentoYaEsCliente,
  guardarCliente,
  habilitarClienteDepurado,
  obtenerCliente,
  obtenerPersonaPorDocumento,
  buscarDistritosCliente,
  toggleClienteActivo,
  toggleClienteBloqueado,
  type GuardarClienteRequest,
} from '../../api/clientes'
import {
  DeviceGeolocationError,
  getCurrentDevicePosition,
} from '../../utils/deviceGeolocation'
import { fetchOcupaciones } from '../../api/ocupaciones'
import { fetchValoresTabla } from '../../api/maestros'
import { ApiError } from '../../api/errors'
import { useAuth } from '../../auth/useAuth'
import { GoogleMapLocationPicker } from '../../components/maps/GoogleMapLocationPicker'
import {
  CredixPage,
  CredixPanel,
  CredixDatePicker,
  CredixModal,
  credixConfirm,
  type CredixStatItem,
} from '../../components/credix'
import {
  esCreditoAdministrador,
  esCreditoAnalista,
  esCreditoAprobador1,
  puedeEditarTopeCreditoUi,
  puedeHabilitarDepuradoCliente,
  puedeOperarCreditoCompleto,
} from '../../utils/creditoOperacionPermisos'
import { geocodeUbicacion } from '../../utils/googleGeocode'
import { coincideBusquedaGeo } from '../../utils/geoMatch'
import {
  formatCoordinates,
  hasValidCoordinates,
  type MapLatLng,
  toMapLatLng,
} from '../../config/googleMaps'
import { useDebouncedValue } from '../../hooks/useDebouncedValue'
import { ConyugueAutoComplete } from './components/ConyugueAutoComplete'
import { CrearPersonaRapidaModal } from './components/CrearPersonaRapidaModal'
import { buildPrendarioNuevoHref, parseInternalPath, withSearchParam } from '../../utils/internalReturnTo'
import {
  CALIFICACIONES,
  ESTADO_CIVIL_CONYUGE,
  TABLA_ESTADO_CIVIL,
  TABLA_RIESGO_SBS,
  TABLA_TIPO_VIVIENDA,
} from './clienteMantenerConstants'
import {
  FIELD_MAX,
  celularPeRequired,
  direccionRealistaRule,
  disabledFechaNacimiento,
  dniRule,
  fechaNacimientoRule,
  maxLen,
  required,
  requiredText,
  rucRule,
} from '../../validation/formRules'
import '../../styles/clientes-module.css'

const { Text } = Typography

interface FormValues {
  tipoPersona: 'N' | 'J'
  nombre: string
  apePaterno?: string
  apeMaterno?: string
  numeroDocumento: string
  sexoMasculino: boolean
  email?: string
  celular1?: string
  nota?: string
  fechaNacimiento?: Dayjs | null
  direccion?: string
  direccionRef?: string
  distritoLabel?: string
  direccionNegocio?: string
  direccionNegocioRef?: string
  ocupacionId?: number
  ocupacionOtros?: string
  calificacion: string
  activo: boolean
  topeCredito?: number | null
  estadoCivilId?: number
  tipoViviendaId?: number
  conyugueLabel?: string
  clasificacionRiesgoSbsId?: number
  clasificacionRiesgoSbsObs?: string
}

function errMsg(e: unknown): string {
  return e instanceof ApiError ? e.message : 'Error desconocido'
}

/** Campos por pestaña — para saltar a la pestaña con el primer error de validación. */
const CAMPOS_POR_PESTANA: Record<string, string[]> = {
  identidad: [
    'tipoPersona',
    'numeroDocumento',
    'nombre',
    'apePaterno',
    'apeMaterno',
    'sexoMasculino',
    'fechaNacimiento',
    'celular1',
    'email',
  ],
  ubicacion: [
    'direccion',
    'direccionRef',
    'distritoLabel',
    'direccionNegocio',
    'direccionNegocioRef',
  ],
  calificacion: [
    'ocupacionId',
    'ocupacionOtros',
    'estadoCivilId',
    'conyugueLabel',
    'tipoViviendaId',
    'calificacion',
    'topeCredito',
    'clasificacionRiesgoSbsId',
    'clasificacionRiesgoSbsObs',
    'activo',
  ],
}

function pestanaDeCampo(fieldName: string): string {
  for (const [tab, fields] of Object.entries(CAMPOS_POR_PESTANA)) {
    if (fields.includes(fieldName)) return tab
  }
  return 'identidad'
}

type Props = {
  esEdicion: boolean
  personaId: number
}

export function ClienteMantenerForm({ esEdicion, personaId }: Props) {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const returnTo = parseInternalPath(searchParams.get('returnTo'))
  const celularObligatorio =
    Boolean(returnTo) && returnTo!.toLowerCase().includes('/credito/prendario')
  const dniPrefill = (searchParams.get('dni') ?? '').replace(/\D/g, '')
  const dniPrefillDone = useRef(false)
  const queryClient = useQueryClient()
  const { session } = useAuth()
  const roles = session?.roles ?? []
  const puedeAprobador = esCreditoAprobador1(roles) || esCreditoAdministrador(roles)
  const puedeTope = puedeEditarTopeCreditoUi(roles)
  const puedeRiesgo = puedeAprobador

  const [form] = Form.useForm<FormValues>()
  const [bloqueado, setBloqueado] = useState(false)
  const [distritoId, setDistritoId] = useState<number | null>(null)
  const [conyuguePersonaId, setConyuguePersonaId] = useState<number | null>(null)
  const [mapLocation, setMapLocation] = useState<MapLatLng | null>(null)
  /** Auto-geocode de distrito: solo vista previa; no se persiste como GPS hasta Ubicar/GPS/arrastre. */
  const [mapPinPreviewOnly, setMapPinPreviewOnly] = useState(false)
  const [gpsLoading, setGpsLoading] = useState(false)

  const commitMapLocation = useCallback((pos: MapLatLng | null) => {
    setMapLocation(pos)
    setMapPinPreviewOnly(false)
  }, [])
  const [clienteTab, setClienteTab] = useState('identidad')
  /** Editable de entrada; ApiPerú rellena al validar (no bloquea alta manual). */
  const [nombresBloqueados, setNombresBloqueados] = useState(false)
  const [avalOpen, setAvalOpen] = useState(false)
  const [distritoTerm, setDistritoTerm] = useState('')
  const [guardarDestino, setGuardarDestino] = useState<'listado' | 'credito' | 'prendario'>('listado')
  /** Solo lectura en editar hasta pulsar Editar; en alta siempre editable. */
  const [editando, setEditando] = useState(!esEdicion)
  const guardarDestinoRef = useRef(guardarDestino)
  /** Mismo criterio que CreditoOperacionRoute (simulador / originación). */
  const puedeContinuarCredito = puedeOperarCreditoCompleto(roles)
  /** Prendario: originación operativa de analista o administrador. */
  const puedeContinuarPrendario = esCreditoAdministrador(roles) || esCreditoAnalista(roles)
  const debouncedDistrito = useDebouncedValue(distritoTerm.trim(), 300)
  const direccionWatch = Form.useWatch('direccion', form)
  const debouncedDireccion = useDebouncedValue(String(direccionWatch ?? '').trim(), 750)
  const debouncedDistritoMapa = useDebouncedValue(distritoTerm.trim(), 750)
  const documentoOriginalRef = useRef('')
  const ubicacionAplicadaRef = useRef('')
  const pinManualRef = useRef(false)
  const soloConsulta = esEdicion && !editando
  const opcionesContinuarAlta = useMemo(() => {
    const items: { key: 'credito' | 'prendario'; label: string }[] = []
    if (puedeContinuarCredito) {
      items.push({ key: 'credito', label: 'Guardar y solicitar crédito' })
    }
    if (puedeContinuarPrendario) {
      items.push({ key: 'prendario', label: 'Guardar y crédito prendario' })
    }
    return items
  }, [puedeContinuarCredito, puedeContinuarPrendario])

  const marcarDestino = (destino: 'listado' | 'credito' | 'prendario') => {
    guardarDestinoRef.current = destino
    setGuardarDestino(destino)
  }

  const guardarYContinuar = (destino: 'credito' | 'prendario') => {
    marcarDestino(destino)
    form.submit()
  }

  // Al cambiar de ruta (nuevo ↔ editar / otro cliente), reiniciar modo.
  useEffect(() => {
    setEditando(!esEdicion)
  }, [esEdicion, personaId])

  const tipoPersona = Form.useWatch('tipoPersona', form) ?? 'N'
  const estadoCivilId = Form.useWatch('estadoCivilId', form)
  const ocupacionId = Form.useWatch('ocupacionId', form)

  const detalle = useQuery({
    queryKey: ['cliente-detalle', personaId],
    queryFn: () => obtenerCliente(personaId),
    enabled: esEdicion && personaId > 0,
    retry: false,
  })

  const ocupaciones = useQuery({ queryKey: ['ocupaciones'], queryFn: fetchOcupaciones })
  const estadoCivil = useQuery({
    queryKey: ['valores-tabla', TABLA_ESTADO_CIVIL],
    queryFn: () => fetchValoresTabla(TABLA_ESTADO_CIVIL),
  })
  const tipoVivienda = useQuery({
    queryKey: ['valores-tabla', TABLA_TIPO_VIVIENDA],
    queryFn: () => fetchValoresTabla(TABLA_TIPO_VIVIENDA),
  })
  const riesgoSbs = useQuery({
    queryKey: ['valores-tabla', TABLA_RIESGO_SBS],
    queryFn: () => fetchValoresTabla(TABLA_RIESGO_SBS),
  })

  const distritosQuery = useQuery({
    queryKey: ['distritos-buscar', debouncedDistrito],
    queryFn: async () => {
      const directos = await buscarDistritosCliente(debouncedDistrito)
      if (directos.length > 0 || debouncedDistrito.length < 4) return directos
      const amplios = await buscarDistritosCliente(debouncedDistrito.slice(0, 3))
      return amplios.filter((d) => coincideBusquedaGeo(debouncedDistrito, d.label)).slice(0, 15)
    },
    enabled: debouncedDistrito.length >= 2,
  })

  const ocupacionOtrosVisible = useMemo(() => {
    const occ = ocupaciones.data?.find((o) => o.ocupacionId === ocupacionId)
    return occ?.denominacion?.toUpperCase().includes('OTROS') ?? false
  }, [ocupaciones.data, ocupacionId])

  const clienteId = detalle.data?.clienteId ?? 0

  useEffect(() => {
    if (!detalle.data) return
    const c = detalle.data
    setBloqueado(c.bloqueado)
    setDistritoId(c.distritoId ?? null)
    setConyuguePersonaId(c.conyuguePersonaId ?? null)
    const gps = toMapLatLng(c.latitud, c.longitud)
    setMapLocation(gps)
    setMapPinPreviewOnly(false)
    pinManualRef.current = gps != null
    ubicacionAplicadaRef.current = gps
      ? `${(c.direccion ?? '').trim()}|${(c.distritoLabel ?? '').trim()}`
      : ''
    setDistritoTerm(c.distritoLabel ?? '')
    form.setFieldsValue({
      tipoPersona: c.tipoPersona === 'J' ? 'J' : 'N',
      nombre: c.nombre,
      apePaterno: c.apePaterno ?? undefined,
      apeMaterno: c.apeMaterno ?? undefined,
      numeroDocumento: c.numeroDocumento,
      sexoMasculino: c.sexo !== 'F',
      email: c.email ?? undefined,
      celular1: c.celular1 ?? undefined,
      nota: c.nota ?? undefined,
      fechaNacimiento: c.fechaNacimiento ? dayjs(c.fechaNacimiento) : null,
      direccion: c.direccion ?? undefined,
      direccionRef: c.direccionRef ?? undefined,
      distritoLabel: c.distritoLabel ?? undefined,
      direccionNegocio: c.direccionNegocio ?? undefined,
      direccionNegocioRef: c.direccionNegocioRef ?? undefined,
      ocupacionId: c.actividadEconId ?? undefined,
      calificacion: c.calificacion || 'A',
      activo: c.clienteEstado,
      topeCredito: c.topeCredito ?? undefined,
      estadoCivilId: c.estadoCivilId ?? undefined,
      tipoViviendaId: c.tipoViviendaId ?? undefined,
      conyugueLabel: c.conyugueLabel ?? undefined,
      clasificacionRiesgoSbsId: c.clasificacionRiesgoSbsId ?? undefined,
      clasificacionRiesgoSbsObs: c.clasificacionRiesgoSbsObs ?? undefined,
    })
    setNombresBloqueados(!puedeAprobador)
    documentoOriginalRef.current = c.numeroDocumento.trim()
  }, [detalle.data, form, puedeAprobador])

  useEffect(() => {
    if (soloConsulta) return
    if (esEdicion && !detalle.data) return
    const distritoMapa = distritoId != null ? debouncedDistritoMapa : ''
    const key = `${debouncedDireccion}|${distritoMapa}`
    if (!debouncedDireccion && !distritoMapa) return
    if (key === ubicacionAplicadaRef.current) return
    if (pinManualRef.current) pinManualRef.current = false

    let cancelado = false
    void geocodeUbicacion(debouncedDireccion, distritoMapa).then((hit) => {
      if (cancelado || !hit || pinManualRef.current) return
      setMapLocation({ lat: hit.lat, lng: hit.lng })
      setMapPinPreviewOnly(hit.precision === 'distrito')
      ubicacionAplicadaRef.current = key
    })
    return () => {
      cancelado = true
    }
  }, [
    debouncedDireccion,
    debouncedDistritoMapa,
    distritoId,
    soloConsulta,
    esEdicion,
    detalle.data,
  ])

  const buildPayload = (values: FormValues): GuardarClienteRequest => {
    // Preview de distrito no cuenta como GPS registrado (no oculta el botón en cobro-bloque).
    const persistPin =
      mapLocation && !mapPinPreviewOnly
        ? mapLocation
        : toMapLatLng(detalle.data?.latitud, detalle.data?.longitud)
    return {
    clienteId,
    tipoPersona: values.tipoPersona,
    nombre: values.nombre.trim().toUpperCase(),
    apePaterno: values.tipoPersona === 'N' ? values.apePaterno?.trim().toUpperCase() : null,
    apeMaterno: values.tipoPersona === 'N' ? values.apeMaterno?.trim().toUpperCase() : null,
    numeroDocumento: values.numeroDocumento.trim(),
    sexoMasculino: values.sexoMasculino,
    email: values.email?.trim() || null,
    celular1: values.celular1?.trim() || null,
    nota: values.nota?.trim() || null,
    fechaNacimiento: values.fechaNacimiento
      ? values.fechaNacimiento.format('YYYY-MM-DD')
      : null,
    direccion: values.direccion?.trim() || null,
    direccionRef: values.direccionRef?.trim() || null,
    distritoId,
    direccionNegocio: values.direccionNegocio?.trim() || null,
    direccionNegocioRef: values.direccionNegocioRef?.trim() || null,
    latitud: persistPin?.lat ?? null,
    longitud: persistPin?.lng ?? null,
    ocupacionId: ocupacionOtrosVisible ? null : values.ocupacionId ?? null,
    ocupacionOtros: ocupacionOtrosVisible ? values.ocupacionOtros?.trim() : null,
    calificacion: values.calificacion,
    activo: esEdicion ? values.activo !== false : true,
    topeCredito: values.topeCredito ?? null,
    estadoCivilId: values.estadoCivilId ?? null,
    tipoViviendaId: values.tipoViviendaId ?? null,
    conyuguePersonaId: ESTADO_CIVIL_CONYUGE.has(values.estadoCivilId ?? 0)
      ? conyuguePersonaId
      : null,
    clasificacionRiesgoSbsId: values.clasificacionRiesgoSbsId ?? null,
    clasificacionRiesgoSbsObs: values.clasificacionRiesgoSbsObs?.trim() || null,
  }
  }

  const guardar = useMutation({
    mutationFn: (values: FormValues) => guardarCliente(buildPayload(values)),
    onSuccess: (r) => {
      message.success('Cliente guardado')
      void queryClient.invalidateQueries({ queryKey: ['cliente-detalle'] })
      void queryClient.invalidateQueries({ queryKey: ['clientes-listar'] })
      void queryClient.invalidateQueries({ queryKey: ['credito-clientes-buscar'] })
      if (returnTo) {
        navigate(
          withSearchParam(withSearchParam(returnTo, 'personaId', String(r.personaId)), 'origen', 'alta'),
          { replace: true },
        )
        return
      }
      const destino = guardarDestinoRef.current
      if (destino === 'prendario') {
        navigate(buildPrendarioNuevoHref(r.personaId, 'alta'), { replace: true })
        return
      }
      if (destino === 'credito') {
        navigate(`/credito/nuevo?personaId=${r.personaId}`, { replace: true })
        return
      }
      // Tras alta o actualización: quedar en consulta (no re-guardar como nuevo).
      setEditando(false)
      navigate(`/clientes/editar/${r.personaId}`, { replace: true })
    },
    onError: (e) => message.error(errMsg(e)),
  })

  const handleFinish = async (values: FormValues) => {
    if (guardar.isPending || soloConsulta) return
    const doc = values.numeroDocumento.trim()
    if (doc !== documentoOriginalRef.current) {
      const yaCliente = await documentoYaEsCliente(doc, esEdicion ? personaId : undefined)
      if (yaCliente) {
        message.error('Ya existe un cliente con este documento')
        return
      }
    }
    guardar.mutate(values)
  }

  const handleFinishFailed: FormProps<FormValues>['onFinishFailed'] = (info) => {
    const first = info.errorFields?.[0]
    const name = first?.name?.[0]
    const field = typeof name === 'string' ? name : String(name ?? '')
    const tab = pestanaDeCampo(field)
    if (tab !== clienteTab) setClienteTab(tab)
    const msg =
      (Array.isArray(first?.errors) && first.errors[0]) ||
      'Complete los campos obligatorios para guardar (p. ej. fecha de nacimiento).'
    message.warning(msg)
  }

  const validarReniec = useCallback(async () => {
    const doc = form.getFieldValue('numeroDocumento')?.trim() ?? ''
    if (!doc) return
    try {
      const yaCliente = await documentoYaEsCliente(doc, esEdicion ? personaId : undefined)
      if (yaCliente) {
        message.error('Ya existe un cliente con este documento')
        form.setFieldsValue({ numeroDocumento: '', nombre: '', apePaterno: '', apeMaterno: '' })
        return
      }
      if (tipoPersona === 'N') {
        const r = await consultarDniApiPeru(doc)
        const tieneDatos = Boolean(
          r.success && (r.nombres?.trim() || r.apellidoPaterno?.trim() || r.apellidoMaterno?.trim()),
        )
        if (!tieneDatos) {
          setNombresBloqueados(false)
          message.info(
            r.mensaje?.trim() ||
              'No se encontraron datos para este DNI. Puede completar los nombres manualmente.',
          )
          return
        }
        form.setFieldsValue({
          nombre: r.nombres ?? '',
          apePaterno: r.apellidoPaterno ?? '',
          apeMaterno: r.apellidoMaterno ?? '',
        })
      } else {
        const r = await consultarRucApiPeru(doc)
        const tieneDatos = Boolean(r.success && r.razonSocial?.trim())
        if (!tieneDatos) {
          setNombresBloqueados(false)
          message.info(
            r.mensaje?.trim() ||
              'No se encontraron datos para este RUC. Puede completar los datos manualmente.',
          )
          return
        }
        form.setFieldsValue({
          nombre: r.razonSocial ?? '',
          direccion: r.direccion ?? form.getFieldValue('direccion'),
        })
      }
      setNombresBloqueados(false)
      message.success('Datos validados correctamente')
    } catch (e) {
      setNombresBloqueados(false)
      message.info(
        `${errMsg(e)}. Puede completar nombre y apellidos manualmente.`,
      )
    }
  }, [esEdicion, form, personaId, tipoPersona])

  useEffect(() => {
    if (esEdicion || dniPrefillDone.current || dniPrefill.length !== 8) return
    dniPrefillDone.current = true
    form.setFieldValue('numeroDocumento', dniPrefill)
    void (async () => {
      try {
        const p = await obtenerPersonaPorDocumento(dniPrefill)
        if (p?.tieneCliente) {
          message.info('Este DNI ya está registrado como cliente')
          if (returnTo) {
            navigate(withSearchParam(returnTo, 'personaId', String(p.personaId)), { replace: true })
            return
          }
          navigate(`/clientes/editar/${p.personaId}`, { replace: true })
          return
        }
        if (p) {
          form.setFieldsValue({
            nombre: p.nombre,
            apePaterno: p.apePaterno ?? undefined,
            apeMaterno: p.apeMaterno ?? undefined,
            sexoMasculino: p.sexo !== 'F',
          })
          setNombresBloqueados(false)
          return
        }
        await validarReniec()
      } catch (e) {
        message.error(errMsg(e))
      }
    })()
  }, [dniPrefill, esEdicion, form, navigate, returnTo, validarReniec])

  const ubicarMapa = async () => {
    const distrito = form.getFieldValue('distritoLabel')?.trim() ?? distritoTerm.trim()
    if (!distrito) {
      message.warning('Seleccione o ingrese el distrito antes de ubicar en el mapa.')
      return
    }
    const hit = await geocodeUbicacion(
      form.getFieldValue('direccion')?.trim() ?? '',
      distrito,
    )
    if (!hit) {
      message.warning('No se encontró la ubicación. Marque el punto en el mapa.')
      return
    }
    pinManualRef.current = hit.precision === 'domicilio'
    ubicacionAplicadaRef.current = `${form.getFieldValue('direccion')?.trim() ?? ''}|${distrito}`
    setMapLocation({ lat: hit.lat, lng: hit.lng })
    setMapPinPreviewOnly(hit.precision === 'distrito')
  }

  const registrarMiUbicacion = async () => {
    if (soloConsulta) return
    setGpsLoading(true)
    try {
      const pos = await getCurrentDevicePosition()
      commitMapLocation(pos)
      const coords = formatCoordinates(pos.lat, pos.lng)
      const precision =
        pos.accuracyMeters != null && pos.accuracyMeters > 80
          ? ` Precisión ~${Math.round(pos.accuracyMeters)} m (mejor al aire libre).`
          : ''
      if (esEdicion && personaId > 0) {
        await actualizarUbicacionCliente(personaId, {
          latitud: pos.lat,
          longitud: pos.lng,
        })
        queryClient.setQueryData(
          ['cliente-detalle', personaId],
          (prev: { latitud?: number | null; longitud?: number | null } | undefined) =>
            prev ? { ...prev, latitud: pos.lat, longitud: pos.lng } : prev,
        )
        void queryClient.invalidateQueries({ queryKey: ['cliente-detalle', personaId] })
        message.success(`GPS registrado (${coords}). Ya puede usarse en cobro.${precision}`)
      } else {
        message.success(
          `GPS capturado (${coords}). Pulse Guardar para persistirlo.${precision}`,
        )
      }
    } catch (e) {
      if (e instanceof DeviceGeolocationError || e instanceof ApiError) {
        message.error(e.message)
      } else {
        message.error('No se pudo leer la ubicación del dispositivo')
      }
    } finally {
      setGpsLoading(false)
    }
  }

  const stats: CredixStatItem[] = useMemo(
    () => [
      {
        value: !esEdicion ? 'Alta' : editando ? 'Edición' : 'Consulta',
        label: 'Modo',
      },
      {
        value: detalle.data?.numeroDocumento ?? '—',
        label: detalle.data?.tipoPersona === 'J' ? 'RUC' : 'DNI',
      },
      { value: detalle.data?.calificacion ?? 'A', label: 'Calificación' },
      { value: bloqueado ? 'Sí' : 'No', label: 'Bloqueado', tone: bloqueado ? 'red' : undefined },
    ],
    [esEdicion, editando, detalle.data, bloqueado],
  )

  if (esEdicion && detalle.isLoading) {
    return (
      <CredixPage
        className="cliente-mantener-page"
        title="Mantener cliente"
        subtitle="Cargando ficha…"
        breadcrumb={[
          { title: <Link to="/inicio">Inicio</Link> },
          { title: <Link to="/clientes">Clientes</Link> },
          { title: '…' },
        ]}
      >
        <div className="cliente-mantener__loading">
          <Skeleton active paragraph={{ rows: 10 }} />
          <span className="cliente-mantener__loading-text">Cargando datos del cliente…</span>
        </div>
      </CredixPage>
    )
  }

  if (esEdicion && detalle.isError) {
    return (
      <CredixPage
        className="cliente-mantener-page"
        title="Mantener cliente"
        breadcrumb={[
          { title: <Link to="/inicio">Inicio</Link> },
          { title: <Link to="/clientes">Clientes</Link> },
        ]}
      >
        <Alert
          type="error"
          showIcon
          message={errMsg(detalle.error)}
          action={
            <Link to="/clientes">
              <Button size="small">Volver al listado</Button>
            </Link>
          }
        />
      </CredixPage>
    )
  }

  const distritosOptions =
    distritosQuery.data?.map((d) => ({
      value: d.label,
      label: d.label,
      id: d.personaId,
    })) ?? []

  return (
    <CredixPage
      className="cliente-mantener-page"
      title={esEdicion ? 'Mantener cliente' : 'Nuevo cliente'}
      subtitle={
        soloConsulta
          ? 'Consulta. Pulse Editar para modificar.'
          : returnTo
            ? 'Tras guardar vuelve a la solicitud.'
            : undefined
      }
      stats={stats}
      breadcrumb={[
        { title: <Link to="/inicio">Inicio</Link> },
        { title: <Link to="/clientes">Clientes</Link> },
        ...(returnTo ? [{ title: <Link to={returnTo}>Volver</Link> }] : []),
        { title: esEdicion ? `Cliente #${personaId}` : 'Nuevo' },
      ]}
    >
      {detalle.data?.depuradoDescripcion ? (
        <Alert
          className="cliente-mantener__depurado"
          type="error"
          showIcon
          message="Cliente depurado"
          description={detalle.data.depuradoDescripcion}
          action={
            puedeHabilitarDepuradoCliente(roles, true) ? (
              <Button
                size="small"
                type="primary"
                onClick={() => {
                  credixConfirm({
                    title: 'Rehabilitar cliente',
                    content:
                      '¿Quitar la depuración? El cliente podrá volver a crear solicitudes de crédito.',
                    okText: 'Rehabilitar',
                    onOk: () =>
                      habilitarClienteDepurado(personaId).then((ok) => {
                        if (!ok) {
                          message.warning('No había depuración activa.')
                          return
                        }
                        message.success('Cliente rehabilitado')
                        void detalle.refetch()
                      }),
                  })
                }}
              >
                Rehabilitar
              </Button>
            ) : undefined
          }
        />
      ) : null}

      <Form<FormValues>
        form={form}
        layout="vertical"
        disabled={soloConsulta}
        scrollToFirstError={{ behavior: 'smooth', block: 'center' }}
        initialValues={{
          tipoPersona: 'N',
          sexoMasculino: true,
          calificacion: 'A',
          activo: true,
        }}
        onFinish={(v) => void handleFinish(v)}
        onFinishFailed={handleFinishFailed}
      >
        <Tabs
          className="cliente-mantener-tabs"
          type="card"
          activeKey={clienteTab}
          onChange={setClienteTab}
          // No destruir pestañas: si no, al guardar desde Ubicación fallan validaciones
          // de Identificación (p. ej. fecha nacimiento) sin mostrar el error.
          items={[
            {
              key: 'identidad',
              label: 'Identificación',
              children: (
                <CredixPanel>
                  <Row gutter={16}>
                    <Col xs={24} md={8}>
                      <Form.Item name="tipoPersona" label="Tipo persona">
                        <Radio.Group
                          disabled={esEdicion}
                          optionType="button"
                          buttonStyle="solid"
                          options={[
                            { value: 'N', label: 'Natural' },
                            { value: 'J', label: 'Jurídica' },
                          ]}
                        />
                      </Form.Item>
                    </Col>
                    <Col xs={24} md={10}>
                      <Form.Item
                        name="numeroDocumento"
                        label={tipoPersona === 'N' ? 'DNI' : 'RUC'}
                        rules={[
                          required(tipoPersona === 'N' ? 'DNI obligatorio' : 'RUC obligatorio'),
                          tipoPersona === 'N' ? dniRule : rucRule,
                        ]}
                      >
                        <Input
                          maxLength={tipoPersona === 'N' ? 8 : 11}
                          disabled={esEdicion && !puedeAprobador}
                          onBlur={async (e) => {
                            if (esEdicion) return
                            const doc = e.target.value.trim()
                            if (doc.length < 8) return
                            const p = await obtenerPersonaPorDocumento(doc)
                            if (!p) return
                            if (p.tieneCliente) {
                              navigate(`/clientes/editar/${p.personaId}`)
                              return
                            }
                            form.setFieldsValue({
                              nombre: p.nombre,
                              apePaterno: p.apePaterno ?? undefined,
                              apeMaterno: p.apeMaterno ?? undefined,
                              sexoMasculino: p.sexo !== 'F',
                            })
                          }}
                        />
                      </Form.Item>
                    </Col>
                    <Col xs={24} md={6}>
                      <Form.Item label=" ">
                        <Button
                          block
                          icon={<FileSearchOutlined />}
                          onClick={() => void validarReniec()}
                          disabled={esEdicion && !puedeAprobador}
                        >
                          Validar (ApiPeru)
                        </Button>
                      </Form.Item>
                    </Col>
                  </Row>
                  <Row gutter={16}>
                    <Col xs={24} md={tipoPersona === 'N' ? 8 : 16}>
                      <Form.Item
                        name="nombre"
                        label={tipoPersona === 'N' ? 'Nombres' : 'Razón social'}
                        rules={requiredText(FIELD_MAX.nombre)}
                      >
                        <Input
                          maxLength={FIELD_MAX.nombre}
                          readOnly={nombresBloqueados}
                          placeholder={nombresBloqueados ? 'Valide con ApiPerú o edite' : undefined}
                        />
                      </Form.Item>
                    </Col>
                    {tipoPersona === 'N' && (
                      <>
                        <Col xs={24} md={8}>
                          <Form.Item
                            name="apePaterno"
                            label="Apellido paterno"
                            rules={requiredText(FIELD_MAX.nombre)}
                          >
                            <Input maxLength={FIELD_MAX.nombre} readOnly={nombresBloqueados} />
                          </Form.Item>
                        </Col>
                        <Col xs={24} md={8}>
                          <Form.Item
                            name="apeMaterno"
                            label="Apellido materno"
                            rules={requiredText(FIELD_MAX.nombre)}
                          >
                            <Input maxLength={FIELD_MAX.nombre} readOnly={nombresBloqueados} />
                          </Form.Item>
                        </Col>
                      </>
                    )}
                  </Row>
                  {tipoPersona === 'N' && (
                    <Row gutter={16}>
                      <Col xs={24} md={10}>
                        <Form.Item name="sexoMasculino" label="Sexo">
                          <Radio.Group
                            options={[
                              { value: true, label: 'Masculino' },
                              { value: false, label: 'Femenino' },
                            ]}
                          />
                        </Form.Item>
                      </Col>
                      <Col xs={24} md={9}>
                        <Form.Item
                          name="fechaNacimiento"
                          label="Fecha nacimiento"
                          rules={[
                            { required: true, message: 'Fecha de nacimiento obligatoria' },
                            fechaNacimientoRule(18),
                          ]}
                          extra="Obligatoria (persona natural). Mínimo 18 años; no se admiten fechas futuras."
                        >
                          <CredixDatePicker disabledDate={(d) => disabledFechaNacimiento(d, 18)} />
                        </Form.Item>
                      </Col>
                    </Row>
                  )}
                  <Row gutter={16}>
                    <Col xs={24} md={8}>
                      <Form.Item
                        name="celular1"
                        label="Celular"
                        rules={
                          celularObligatorio
                            ? celularPeRequired
                            : [
                                {
                                  validator: async (_, value: string | null | undefined) => {
                                    const v = (value ?? '').trim()
                                    if (!v) return
                                    if (!/^9\d{8}$/.test(v)) {
                                      throw new Error('Celular: 9 dígitos que empiezan con 9')
                                    }
                                  },
                                },
                              ]
                        }
                        extra={
                          celularObligatorio
                            ? 'Obligatorio para crédito prendario (avisos WhatsApp).'
                            : 'Opcional. Si indica, debe ser móvil PE (9XXXXXXXX).'
                        }
                      >
                        <Input maxLength={FIELD_MAX.celular} inputMode="numeric" placeholder="9XXXXXXXX" />
                      </Form.Item>
                    </Col>
                    <Col xs={24} md={8}>
                      <Form.Item
                        name="email"
                        label="Correo"
                        rules={[
                          {
                            validator: async (_, value: string | null | undefined) => {
                              const v = (value ?? '').trim()
                              if (!v) return
                              if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) {
                                throw new Error('Correo no válido')
                              }
                              if (v.length > FIELD_MAX.email) {
                                throw new Error(`Máximo ${FIELD_MAX.email} caracteres`)
                              }
                            },
                          },
                          maxLen(FIELD_MAX.email),
                        ]}
                      >
                        <Input type="email" maxLength={FIELD_MAX.email} />
                      </Form.Item>
                    </Col>
                  </Row>
                </CredixPanel>
              ),
            },
            {
              key: 'ubicacion',
              label: 'Ubicación',
              children: (
                <CredixPanel>
                  <p className="cliente-mantener__section-title">Domicilio y negocio</p>
                  <Form.Item
                    name="direccion"
                    label="Domicilio"
                    rules={[direccionRealistaRule('domicilio')]}
                    extra="Ej. Jr. Lima 245"
                  >
                    <Input.TextArea rows={2} maxLength={250} placeholder="Jr. / Av. / Calle + número + referencia corta" />
                  </Form.Item>
                  <Form.Item name="direccionRef" label="Referencia domicilio">
                    <Input maxLength={250} />
                  </Form.Item>
                  <Form.Item name="distritoLabel" label="Distrito (Ayacucho)">
                    <AutoComplete
                      value={distritoTerm}
                      options={distritosOptions}
                      onSearch={setDistritoTerm}
                      onSelect={(_, opt) => {
                        const id = (opt as { id?: number }).id
                        const label = String(opt.value ?? '')
                        setDistritoId(id ?? null)
                        setDistritoTerm(label)
                        form.setFieldValue('distritoLabel', label)
                      }}
                      placeholder="Buscar distrito…"
                    />
                  </Form.Item>
                  <Form.Item
                    name="direccionNegocio"
                    label="Dirección negocio"
                    rules={[direccionRealistaRule('dirección de negocio')]}
                    extra="Si la informa, debe ser una dirección legible (no solo «123»)."
                  >
                    <Input maxLength={250} placeholder="Av. / Jr. + número" />
                  </Form.Item>
                  <Form.Item name="direccionNegocioRef" label="Referencia negocio">
                    <Input maxLength={250} />
                  </Form.Item>
                  <div className="cliente-mantener__map-block">
                    <div className="cliente-mantener__map-actions">
                      <Button
                        type="primary"
                        icon={<AimOutlined />}
                        loading={gpsLoading}
                        disabled={soloConsulta}
                        onClick={() => void registrarMiUbicacion()}
                      >
                        {hasValidCoordinates(mapLocation?.lat, mapLocation?.lng) &&
                        !mapPinPreviewOnly
                          ? 'Actualizar GPS del dispositivo'
                          : 'Registrar mi ubicación'}
                      </Button>
                      <Button
                        icon={<EnvironmentOutlined />}
                        disabled={soloConsulta}
                        onClick={() => void ubicarMapa()}
                      >
                        Ubicar domicilio en el mapa
                      </Button>
                      {hasValidCoordinates(mapLocation?.lat, mapLocation?.lng) ? (
                        <Tag color={mapPinPreviewOnly ? 'default' : 'processing'}>
                          {mapPinPreviewOnly ? 'Vista aproximada' : 'GPS'}{' '}
                          {formatCoordinates(mapLocation!.lat, mapLocation!.lng)}
                        </Tag>
                      ) : (
                        <Tag>Sin GPS — solo dirección textual</Tag>
                      )}
                    </div>
                    <GoogleMapLocationPicker
                      layoutKey={`cliente-${personaId}-${esEdicion}-${clienteTab}`}
                      active={clienteTab === 'ubicacion'}
                      value={mapLocation}
                      onChange={(pos) => {
                        pinManualRef.current = true
                        ubicacionAplicadaRef.current = `${String(form.getFieldValue('direccion') ?? '').trim()}|${distritoTerm.trim()}`
                        commitMapLocation(pos)
                      }}
                      disabled={soloConsulta}
                      height={320}
                      searchPlaceholder="Buscar dirección…"
                      hintText="El marcador se ubica con el distrito y el domicilio. Puede ajustarlo en el mapa."
                    />
                  </div>
                </CredixPanel>
              ),
            },
            {
              key: 'calificacion',
              forceRender: true,
              label: (
                <span>
                  Calificación
                  <span className="cliente-mantener__calificacion-badge">
                    {form.getFieldValue('calificacion') ?? detalle.data?.calificacion ?? 'A'}
                  </span>
                </span>
              ),
              children: (
                <CredixPanel>
                  <Row gutter={16}>
                    <Col xs={24} md={8}>
                      <Form.Item name="topeCredito" label="Tope crédito">
                        <InputNumber
                          style={{ width: '100%' }}
                          min={0}
                          disabled={!puedeTope}
                          addonBefore="S/."
                          precision={2}
                        />
                      </Form.Item>
                    </Col>
                    <Col xs={24} md={8}>
                      <Form.Item name="ocupacionId" label="Giro / ocupación">
                        <Select
                          allowClear
                          showSearch
                          optionFilterProp="label"
                          loading={ocupaciones.isLoading}
                          options={(ocupaciones.data ?? []).map((o) => ({
                            value: o.ocupacionId,
                            label: o.denominacion,
                          }))}
                        />
                      </Form.Item>
                    </Col>
                    {ocupacionOtrosVisible && (
                      <Col xs={24} md={8}>
                        <Form.Item name="ocupacionOtros" label="Otro giro" rules={[{ required: true }]}>
                          <Input placeholder="Denominación nueva" />
                        </Form.Item>
                      </Col>
                    )}
                    <Col xs={24} md={4}>
                      <Form.Item name="calificacion" label="Calificación">
                        <Select
                          options={[...CALIFICACIONES]}
                          disabled={esEdicion}
                          title={esEdicion ? 'La calificación no se modifica en edición; se conserva la del registro.' : undefined}
                        />
                      </Form.Item>
                    </Col>
                  </Row>
                  <Row gutter={16}>
                    <Col xs={24} md={8}>
                      <Form.Item name="estadoCivilId" label="Estado civil">
                        <Select
                          allowClear
                          options={(estadoCivil.data ?? []).map((v) => ({
                            value: v.itemId,
                            label: v.denominacion,
                          }))}
                        />
                      </Form.Item>
                    </Col>
                    <Col xs={24} md={8}>
                      <Form.Item name="tipoViviendaId" label="Tipo vivienda">
                        <Select
                          allowClear
                          options={(tipoVivienda.data ?? []).map((v) => ({
                            value: v.itemId,
                            label: v.denominacion,
                          }))}
                        />
                      </Form.Item>
                    </Col>
                  </Row>
                  {ESTADO_CIVIL_CONYUGE.has(estadoCivilId ?? 0) && (
                    <div className="cliente-mantener__conyuge-row">
                      <Form.Item
                        name="conyugueLabel"
                        label="Cónyuge"
                        rules={[{ required: true, message: 'Busque y seleccione cónyuge' }]}
                        style={{ flex: 1, minWidth: 220 }}
                      >
                        <ConyugueAutoComplete
                          onPick={(id, label) => {
                            setConyuguePersonaId(id)
                            form.setFieldValue('conyugueLabel', label)
                          }}
                        />
                      </Form.Item>
                      {conyuguePersonaId ? (
                        <Link
                          to={`/informes/reporte-cliente?personaId=${conyuguePersonaId}`}
                          target="_blank"
                        >
                          <Button icon={<FileSearchOutlined />}>Ficha cónyuge</Button>
                        </Link>
                      ) : null}
                      <Button icon={<PlusOutlined />} onClick={() => setAvalOpen(true)}>
                        Nueva persona
                      </Button>
                    </div>
                  )}
                  <Row gutter={16}>
                    <Col xs={24} md={8}>
                      <Form.Item name="clasificacionRiesgoSbsId" label="Riesgo SBS">
                        <Select
                          allowClear
                          disabled={!puedeRiesgo}
                          options={(riesgoSbs.data ?? []).map((v) => ({
                            value: v.itemId,
                            label: v.denominacion,
                          }))}
                        />
                      </Form.Item>
                    </Col>
                    <Col xs={24} md={16}>
                      <Form.Item name="clasificacionRiesgoSbsObs" label="Obs. riesgo">
                        <Input disabled={!puedeRiesgo} />
                      </Form.Item>
                    </Col>
                  </Row>
                  <Form.Item name="nota" label="Observación">
                    <Input.TextArea rows={3} />
                  </Form.Item>
                  <Space wrap>
                    <Form.Item name="activo" valuePropName="checked" style={{ marginBottom: 0 }}>
                      <Checkbox disabled={!esEdicion}>Activo</Checkbox>
                    </Form.Item>
                    {bloqueado ? (
                      <Text type="danger">
                        <LockOutlined /> Bloqueado
                      </Text>
                    ) : null}
                  </Space>
                </CredixPanel>
              ),
            },
          ]}
        />

        <div className="cliente-mantener__footer">
          {soloConsulta ? (
            <>
              <div className="cliente-mantener__footer-primary">
                <Button
                  type="primary"
                  icon={<EditOutlined />}
                  disabled={false}
                  onClick={() => setEditando(true)}
                >
                  Editar
                </Button>
                {puedeContinuarCredito ? (
                  <Button
                    disabled={false}
                    onClick={() =>
                      navigate(`/credito/nuevo?personaId=${personaId}`, { replace: false })
                    }
                  >
                    Solicitar crédito
                  </Button>
                ) : null}
                {puedeContinuarPrendario ? (
                  <Button
                    disabled={false}
                    onClick={() => navigate(buildPrendarioNuevoHref(personaId), { replace: false })}
                  >
                    Crédito prendario
                  </Button>
                ) : null}
              </div>
            </>
          ) : (
            <div className="cliente-mantener__footer-primary">
              <Button
                type="primary"
                htmlType="submit"
                icon={<SaveOutlined />}
                loading={guardar.isPending && (returnTo != null || guardarDestino === 'listado')}
                disabled={guardar.isPending}
                onClick={() => marcarDestino('listado')}
              >
                {returnTo ? 'Guardar y continuar' : 'Guardar cliente'}
              </Button>
              {!returnTo && !esEdicion && opcionesContinuarAlta.length > 0 ? (
                <Dropdown
                  menu={{
                    items: opcionesContinuarAlta.map((o) => ({
                      key: o.key,
                      label: o.label,
                    })),
                    onClick: ({ key }) => {
                      if (key === 'credito' || key === 'prendario') {
                        guardarYContinuar(key)
                      }
                    },
                  }}
                  placement="topLeft"
                  trigger={['click']}
                >
                  <Button
                    disabled={guardar.isPending}
                    loading={
                      guardar.isPending &&
                      (guardarDestino === 'credito' || guardarDestino === 'prendario')
                    }
                  >
                    Guardar y seguir
                    <DownOutlined />
                  </Button>
                </Dropdown>
              ) : null}
              {esEdicion ? (
                <Button onClick={() => setEditando(false)} disabled={guardar.isPending}>
                  Cancelar edición
                </Button>
              ) : null}
            </div>
          )}
          <div className="cliente-mantener__footer-secondary">
            <Button disabled={false} onClick={() => navigate(returnTo ?? '/clientes')}>
              {returnTo ? 'Cancelar y volver' : 'Volver al listado'}
            </Button>
            {esEdicion && (
              <>
                <Button
                  disabled={false}
                  onClick={() =>
                    toggleClienteActivo(personaId).then((st) => {
                      form.setFieldValue('activo', st)
                      message.success(st ? 'Activado' : 'Desactivado')
                    })
                  }
                >
                  Activar / desactivar
                </Button>
                {puedeAprobador && (
                  <Button
                    danger={!bloqueado}
                    icon={bloqueado ? <UnlockOutlined /> : <LockOutlined />}
                    disabled={false}
                    onClick={() =>
                      toggleClienteBloqueado(personaId).then((n) => {
                        setBloqueado(n)
                        message.success(n ? 'Bloqueado' : 'Desbloqueado')
                      })
                    }
                  >
                    {bloqueado ? 'Desbloquear' : 'Bloquear'}
                  </Button>
                )}
              </>
            )}
          </div>
        </div>
      </Form>

      <CredixModal
        title="Crear persona (cónyuge / aval)"
        open={avalOpen}
        onCancel={() => setAvalOpen(false)}
        footer={null}
      >
        <CrearPersonaRapidaModal
          onCreated={(id, label) => {
            setConyuguePersonaId(id)
            form.setFieldValue('conyugueLabel', label)
            setAvalOpen(false)
          }}
        />
      </CredixModal>
    </CredixPage>
  )
}
