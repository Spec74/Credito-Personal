import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Alert, Button, Segmented, Select, Skeleton, Space } from 'antd'
import { FileExcelOutlined, FilePdfOutlined, ReloadOutlined } from '@ant-design/icons'
import dayjs, { type Dayjs } from 'dayjs'
import {
  cambiarEstadoProyeccionDiaria,
  copiarProyeccionDiaAnterior,
  downloadProyeccionExcel,
  downloadProyeccionPdf,
  fetchProyeccionDiaria,
  fetchProyeccionPermisos,
  guardarProyeccionDiaria,
} from '../../api/proyecciones'
import {
  CredixDatePicker,
  CredixFilterBar,
  CredixPage,
  credixConfirm,
  message,
} from '../../components/credix'
import { useEsCentral } from '../../hooks/useEsCentral'
import {
  apiErrorText,
  buildDraftRows,
  toGuardarDetalles,
  type DraftRow,
  type VistaTab,
} from './proyecciones/proyeccionesHelpers'
import { ProyeccionesCumplimientoView } from './proyecciones/ProyeccionesCumplimientoView'
import { ProyeccionesRegistroView } from './proyecciones/ProyeccionesRegistroView'
import { ProyeccionesHistorialView } from './proyecciones/ProyeccionesHistorialView'
import '../../styles/proyecciones.css'

export function ProyeccionesPage() {
  const queryClient = useQueryClient()
  const { esCentral, oficinas } = useEsCentral()

  const [fecha, setFecha] = useState<Dayjs>(() => dayjs())
  const [oficinaId, setOficinaId] = useState<number | undefined>(undefined)
  const [tab, setTab] = useState<VistaTab>('CUMPLIMIENTO')
  const [verOpcionales, setVerOpcionales] = useState(false)
  const [draft, setDraft] = useState<DraftRow[]>([])
  const [obsBrechas, setObsBrechas] = useState('')
  const [dirty, setDirty] = useState(false)

  const permisos = useQuery({
    queryKey: ['proyecciones-permisos'],
    queryFn: fetchProyeccionPermisos,
    staleTime: 5 * 60_000,
  })

  const fechaIso = fecha.format('YYYY-MM-DD')
  const alcanceRed = permisos.data?.alcanceRed === true && esCentral
  const oficinaEfectiva = alcanceRed ? oficinaId : permisos.data?.oficinaId

  const dataQuery = useQuery({
    queryKey: ['proyecciones-diaria', fechaIso, oficinaEfectiva ?? 'red'],
    queryFn: () => fetchProyeccionDiaria({ fecha: fechaIso, oficinaId: oficinaEfectiva }),
    enabled: permisos.data?.puedeConsultar === true,
  })

  useEffect(() => {
    const res = dataQuery.data
    if (!res) return
    setDraft(buildDraftRows(res.filas))
    setObsBrechas(res.observacionBrechas ?? '')
    setDirty(false)
  }, [dataQuery.data])

  const invalidar = () => {
    void queryClient.invalidateQueries({ queryKey: ['proyecciones-diaria'] })
  }

  const guardarMut = useMutation({
    mutationFn: () =>
      guardarProyeccionDiaria({
        fecha: fechaIso,
        oficinaId: oficinaEfectiva,
        observacionBrechas: obsBrechas.trim() || null,
        detalles: toGuardarDetalles(draft),
      }),
    onSuccess: (res) => {
      message.success(res.mensaje)
      setDirty(false)
      invalidar()
    },
    onError: (e) => message.error(apiErrorText(e, 'No se pudo guardar la proyección.')),
  })

  const estadoMut = useMutation({
    mutationFn: (nuevoEstado: 'ABIERTA' | 'CERRADA') =>
      cambiarEstadoProyeccionDiaria(nuevoEstado, {
        fecha: fechaIso,
        oficinaId: oficinaEfectiva,
      }),
    onSuccess: (res) => {
      message.success(res.mensaje)
      invalidar()
    },
    onError: (e) => message.error(apiErrorText(e, 'No se pudo cambiar el estado.')),
  })

  const copiarMut = useMutation({
    mutationFn: () =>
      copiarProyeccionDiaAnterior({
        fechaDestino: fechaIso,
        oficinaId: oficinaEfectiva,
      }),
    onSuccess: (res) => {
      message.success(res.mensaje)
      invalidar()
    },
    onError: (e) => message.error(apiErrorText(e, 'No se pudo copiar el día anterior.')),
  })

  const pdfMut = useMutation({
    mutationFn: () => downloadProyeccionPdf(fechaIso, oficinaEfectiva),
    onError: (e) => message.error(apiErrorText(e, 'No se pudo descargar el PDF.')),
  })

  const excelMut = useMutation({
    mutationFn: () => downloadProyeccionExcel(fechaIso, oficinaEfectiva),
    onError: (e) => message.error(apiErrorText(e, 'No se pudo descargar el Excel.')),
  })

  const updateRow = <K extends keyof DraftRow>(
    usuarioId: number,
    field: K,
    value: DraftRow[K],
  ) => {
    setDraft((prev) => prev.map((r) => (r.usuarioId === usuarioId ? { ...r, [field]: value } : r)))
    setDirty(true)
  }

  const confirmarCambioEstado = (destino: 'ABIERTA' | 'CERRADA') => {
    credixConfirm({
      title: destino === 'CERRADA' ? '¿Cerrar y congelar la proyección?' : '¿Reabrir proyección?',
      content:
        destino === 'CERRADA'
          ? 'Una vez cerrada, solo un Administrador podrá modificarla o reabrirla. Quedará registrada en auditoría.'
          : 'La proyección volverá a estado ABIERTA para permitir edición del encargado.',
      okText: destino === 'CERRADA' ? 'Sí, cerrar' : 'Sí, reabrir',
      onOk: () => estadoMut.mutateAsync(destino),
    })
  }

  if (permisos.isLoading) {
    return (
      <CredixPage
        title="Proyecciones diarias"
        breadcrumb={[
          { title: <Link to="/inicio">Inicio</Link> },
          { title: 'Cobranzas' },
          { title: 'Proyecciones' },
        ]}
      >
        <Skeleton active paragraph={{ rows: 6 }} />
      </CredixPage>
    )
  }

  if (permisos.isError || permisos.data?.puedeConsultar === false) {
    return (
      <CredixPage
        title="Proyecciones diarias"
        breadcrumb={[
          { title: <Link to="/inicio">Inicio</Link> },
          { title: 'Cobranzas' },
          { title: 'Proyecciones' },
        ]}
      >
        <Alert
          type="warning"
          showIcon
          message="Acceso restringido"
          description="El módulo de Proyecciones diarias está disponible solo para Administrador y Encargado de sucursal."
        />
      </CredixPage>
    )
  }

  const data = dataQuery.data
  const mostrarColOficina = alcanceRed && data?.oficinaFiltroId == null

  return (
    <CredixPage
      className="proyecciones-page"
      title="Proyecciones diarias"
      subtitle="Meta diaria por analista (mañana) frente a créditos aprobados reales (tarde)"
      breadcrumb={[
        { title: <Link to="/inicio">Inicio</Link> },
        { title: 'Cobranzas' },
        { title: 'Proyecciones' },
      ]}
      actions={
        <Space wrap>
          <Button
            icon={<FilePdfOutlined />}
            loading={pdfMut.isPending}
            disabled={!data}
            onClick={() => pdfMut.mutate()}
          >
            PDF
          </Button>
          <Button
            icon={<FileExcelOutlined />}
            loading={excelMut.isPending}
            disabled={!data}
            onClick={() => excelMut.mutate()}
          >
            Excel
          </Button>
          <Button
            icon={<ReloadOutlined />}
            loading={dataQuery.isFetching}
            onClick={() => void dataQuery.refetch()}
          >
            Actualizar
          </Button>
        </Space>
      }
    >
      <CredixFilterBar>
        <div className="proy-filter-field">
          <CredixDatePicker
            value={fecha}
            onChange={(d) => d && setFecha(d)}
            allowClear={false}
            format="DD/MM/YYYY"
          />
        </div>
        {alcanceRed ? (
          <div className="proy-filter-field">
            <Select
              allowClear
              placeholder="Todas las sedes (consolidado)"
              value={oficinaId}
              options={oficinas.map((o) => ({
                value: o.oficinaId,
                label: o.denominacion ?? `Oficina ${o.oficinaId}`,
              }))}
              onChange={(v) => setOficinaId(v)}
            />
          </div>
        ) : null}
        <div>
          <Segmented<VistaTab>
            value={tab}
            onChange={setTab}
            options={[
              { label: 'Cumplimiento', value: 'CUMPLIMIENTO' },
              { label: 'Registrar metas', value: 'REGISTRO' },
              { label: `Auditoría (${data?.historial.length ?? 0})`, value: 'HISTORIAL' },
            ]}
          />
        </div>
      </CredixFilterBar>

      {dataQuery.isError ? (
        <Alert
          type="error"
          showIcon
          message="No se pudo cargar la proyección diaria"
          description={apiErrorText(dataQuery.error, 'Error de conexión con el servidor.')}
        />
      ) : null}

      {dataQuery.isLoading || !data ? (
        <Skeleton active paragraph={{ rows: 8 }} />
      ) : tab === 'CUMPLIMIENTO' ? (
        <ProyeccionesCumplimientoView
          data={data}
          mostrarColOficina={mostrarColOficina}
          onSelectOficina={alcanceRed ? (id) => setOficinaId(id) : undefined}
        />
      ) : tab === 'REGISTRO' ? (
        <ProyeccionesRegistroView
          data={data}
          alcanceRed={alcanceRed}
          oficinaEfectiva={oficinaEfectiva}
          puedeReabrir={permisos.data?.puedeReabrir === true}
          draft={draft}
          obsBrechas={obsBrechas}
          dirty={dirty}
          verOpcionales={verOpcionales}
          saving={guardarMut.isPending}
          copying={copiarMut.isPending}
          togglingState={estadoMut.isPending}
          onToggleOpcionales={setVerOpcionales}
          onUpdateRow={updateRow}
          onChangeObsBrechas={(v) => {
            setObsBrechas(v)
            setDirty(true)
          }}
          onCopyPrevious={() => copiarMut.mutate()}
          onSave={() => guardarMut.mutate()}
          onConfirmToggleEstado={confirmarCambioEstado}
        />
      ) : (
        <ProyeccionesHistorialView
          historial={data.historial}
          mostrarColOficina={mostrarColOficina}
        />
      )}
    </CredixPage>
  )
}
