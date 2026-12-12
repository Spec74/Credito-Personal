import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Alert,
  Button,
  Card,
  Col,
  DatePicker,
  Input,
  Modal,
  Row,
  Select,
  Space,
  Statistic,
  Table,
  Tabs,
  Tag,
  Typography,
  message,
} from 'antd'
import {
  CheckCircleOutlined,
  DownloadOutlined,
  LockOutlined,
  PlayCircleOutlined,
  ReloadOutlined,
  UnlockOutlined,
} from '@ant-design/icons'
import {
  AsientosTab,
  ConciliacionTab,
  EstadosFinancierosTab,
  GastosTab,
  ReporteTributarioTab,
} from './ContabilidadFase2Tabs'
import dayjs, { type Dayjs } from 'dayjs'
import {
  cerrarContabilidadPeriodo,
  downloadContabilidadDevengadosCsv,
  ejecutarContabilidadPeriodo,
  fetchContabilidadBitacora,
  fetchContabilidadCierres,
  fetchContabilidadCobrados,
  fetchContabilidadDevengados,
  fetchContabilidadResumen,
  reabrirContabilidadPeriodo,
  type ContabilidadBitacoraRow,
  type ContabilidadCierreMensual,
  type ContabilidadCreditoDetalleRow,
  type ContabilidadPagoDesgloseRow,
} from '../../api/contabilidad'
import { fetchProductos } from '../../api/productos'
import { useAuth } from '../../auth/useAuth'
import { useEsCentral } from '../../hooks/useEsCentral'
import {
  PRODUCTOS_CREDITO_CATALOGO,
  labelProductoConTem,
  metaProductoCredito,
} from '../../utils/productosCreditoCatalogo'

const fmtSoles = (v: number | null | undefined) =>
  `S/ ${Number(v ?? 0).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

export function ContabilidadPage() {
  const { session } = useAuth()
  const { esCentral, oficinaSesionId, oficinas } = useEsCentral()
  const queryClient = useQueryClient()

  const roles = (session?.roles ?? []).map((r) => r.trim().toUpperCase())
  const esAdmin = roles.includes('ADMINISTRADOR') || roles.includes('ADMIN')
  const puedeOperar = esAdmin || roles.includes('CONTADOR')
  const puedeRed = esCentral && (esAdmin || roles.includes('CONTADOR') || roles.includes('AUDITOR'))

  const [mes, setMes] = useState<Dayjs>(() => dayjs())
  const [sedeSeleccionada, setSedeSeleccionada] = useState<number | undefined>(() =>
    puedeRed ? undefined : oficinaSesionId,
  )
  const [productoId, setProductoId] = useState<number | undefined>(undefined)

  const productosQuery = useQuery({
    queryKey: ['productos-activos-conta'],
    queryFn: fetchProductos,
    staleTime: 10 * 60_000,
  })
  const [buscar, setBuscar] = useState('')
  const [pageDev, setPageDev] = useState(1)
  const [pageCob, setPageCob] = useState(1)
  const [reabrirOpen, setReabrirOpen] = useState(false)
  const [motivoReapertura, setMotivoReapertura] = useState('')

  const periodo = mes.format('YYYYMM')
  const sedeEfectiva = puedeRed ? sedeSeleccionada : oficinaSesionId

  const resumenQuery = useQuery({
    queryKey: ['conta-resumen', periodo, sedeEfectiva ?? 'red', productoId ?? 'all'],
    queryFn: () => fetchContabilidadResumen({ periodo, sedeId: sedeEfectiva, productoId }),
  })

  const devengadosQuery = useQuery({
    queryKey: ['conta-devengados', periodo, sedeEfectiva ?? 'red', productoId ?? 'all', buscar, pageDev],
    queryFn: () =>
      fetchContabilidadDevengados({
        periodo,
        sedeId: sedeEfectiva,
        productoId,
        buscar,
        page: pageDev,
        pageSize: 20,
      }),
  })

  const cobradosQuery = useQuery({
    queryKey: ['conta-cobrados', periodo, sedeEfectiva ?? 'red', pageCob],
    queryFn: () => fetchContabilidadCobrados({ periodo, sedeId: sedeEfectiva, page: pageCob, pageSize: 20 }),
  })

  const cierresQuery = useQuery({
    queryKey: ['conta-cierres', sedeEfectiva ?? 'red'],
    queryFn: () => fetchContabilidadCierres(sedeEfectiva),
  })

  const bitacoraQuery = useQuery({
    queryKey: ['conta-bitacora'],
    queryFn: () => fetchContabilidadBitacora(50),
  })

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: ['conta-resumen'] })
    void queryClient.invalidateQueries({ queryKey: ['conta-devengados'] })
    void queryClient.invalidateQueries({ queryKey: ['conta-cobrados'] })
    void queryClient.invalidateQueries({ queryKey: ['conta-cierres'] })
    void queryClient.invalidateQueries({ queryKey: ['conta-bitacora'] })
  }

  const ejecutarMut = useMutation({
    mutationFn: () => ejecutarContabilidadPeriodo({ periodo, oficinaId: sedeEfectiva }),
    onSuccess: (res) => {
      message.success(res.mensaje)
      invalidateAll()
    },
    onError: (err: unknown) => {
      message.error(err instanceof Error ? err.message : 'No se pudo ejecutar el proceso contable.')
    },
  })

  const cerrarMut = useMutation({
    mutationFn: () => cerrarContabilidadPeriodo({ periodo, oficinaId: sedeEfectiva }),
    onSuccess: (res) => {
      message.success(`Periodo ${res.periodo} cerrado (versión ${res.version}).`)
      invalidateAll()
    },
    onError: (err: unknown) => {
      message.error(err instanceof Error ? err.message : 'No se pudo cerrar el periodo.')
    },
  })

  const reabrirMut = useMutation({
    mutationFn: () =>
      reabrirContabilidadPeriodo({ periodo, oficinaId: sedeEfectiva, motivo: motivoReapertura.trim() }),
    onSuccess: () => {
      message.success(`Periodo ${periodo} reabierto con trazabilidad.`)
      setReabrirOpen(false)
      setMotivoReapertura('')
      invalidateAll()
    },
    onError: (err: unknown) => {
      message.error(err instanceof Error ? err.message : 'No se pudo reabrir el periodo.')
    },
  })

  const r = resumenQuery.data
  const estaCerrado = r?.estadoCierre === 'CERRADO'

  const columnasDevengados = [
    { title: 'Crédito', dataIndex: 'creditoId', width: 90 },
    { title: 'Cliente', dataIndex: 'cliente', ellipsis: true },
    { title: 'Agencia', dataIndex: 'agencia', width: 140 },
    { title: 'Producto', dataIndex: 'producto', width: 130 },
    { title: 'Analista', dataIndex: 'analista', width: 110 },
    { title: 'Capital', dataIndex: 'capitalInicial', align: 'right' as const, render: fmtSoles },
    { title: 'Saldo cap.', dataIndex: 'capitalSaldo', align: 'right' as const, render: fmtSoles },
    { title: 'Int. contract.', dataIndex: 'interesContractual', align: 'right' as const, render: fmtSoles },
    { title: 'Dev. ant.', dataIndex: 'devengoAnterior', align: 'right' as const, render: fmtSoles },
    { title: 'Dev. mes', dataIndex: 'devengoPeriodo', align: 'right' as const, render: fmtSoles },
    { title: 'Cobrado mes', dataIndex: 'interesCobradoPeriodo', align: 'right' as const, render: fmtSoles },
    { title: 'Int. x cobrar', dataIndex: 'interesPorCobrarCierre', align: 'right' as const, render: fmtSoles },
    { title: 'Int. futuro', dataIndex: 'interesFuturo', align: 'right' as const, render: fmtSoles },
    { title: 'Mora', dataIndex: 'mora', align: 'right' as const, render: fmtSoles },
    {
      title: 'Estado',
      dataIndex: 'estado',
      width: 85,
      render: (val: string) => <Tag color={val === 'DES' ? 'blue' : val === 'PAG' ? 'green' : 'default'}>{val}</Tag>,
    },
  ]

  const columnasCobrados = [
    { title: 'Mov. Caja', dataIndex: 'movimientoCajaId', width: 100 },
    { title: 'Crédito', dataIndex: 'creditoId', width: 90 },
    { title: 'Cliente', dataIndex: 'cliente', ellipsis: true },
    { title: 'Agencia', dataIndex: 'agencia', width: 140 },
    {
      title: 'Fecha',
      dataIndex: 'fechaEfectiva',
      width: 110,
      render: (v: string) => dayjs(v).format('DD/MM/YYYY'),
    },
    { title: 'Capital', dataIndex: 'capital', align: 'right' as const, render: fmtSoles },
    { title: 'Int. devengado', dataIndex: 'interesDevengado', align: 'right' as const, render: fmtSoles },
    { title: 'Mora', dataIndex: 'mora', align: 'right' as const, render: fmtSoles },
    { title: 'IGV', dataIndex: 'igv', align: 'right' as const, render: fmtSoles },
    { title: 'Saldo favor', dataIndex: 'saldoAFavor', align: 'right' as const, render: fmtSoles },
    { title: 'Total', dataIndex: 'totalRecibido', align: 'right' as const, render: fmtSoles },
  ]

  const columnasCierres = [
    { title: 'Periodo', dataIndex: 'periodo', width: 90 },
    { title: 'Agencia', dataIndex: 'agencia', width: 180 },
    { title: 'Ver.', dataIndex: 'version', width: 65 },
    {
      title: 'Estado',
      dataIndex: 'estado',
      width: 110,
      render: (e: string) => (
        <Tag color={e === 'CERRADO' ? 'green' : e === 'REABIERTO' ? 'orange' : 'blue'}>{e}</Tag>
      ),
    },
    { title: 'Cap. desembolsado', dataIndex: 'capitalDesembolsado', align: 'right' as const, render: fmtSoles },
    { title: 'Cap. recuperado', dataIndex: 'capitalRecuperado', align: 'right' as const, render: fmtSoles },
    { title: 'Int. devengado', dataIndex: 'interesDevengadoMes', align: 'right' as const, render: fmtSoles },
    { title: 'Int. cobrado', dataIndex: 'interesCobradoMes', align: 'right' as const, render: fmtSoles },
    { title: 'Int. x cobrar', dataIndex: 'interesPorCobrarCierre', align: 'right' as const, render: fmtSoles },
    { title: 'Int. futuro', dataIndex: 'interesFuturoCierre', align: 'right' as const, render: fmtSoles },
    { title: 'Motivo reapertura', dataIndex: 'motivoReapertura', ellipsis: true },
  ]

  const columnasBitacora = [
    { title: 'Proceso', dataIndex: 'proceso', width: 170 },
    {
      title: 'Fecha objetivo',
      dataIndex: 'fechaObjetivo',
      width: 120,
      render: (v: string) => dayjs(v).format('DD/MM/YYYY'),
    },
    { title: 'Registros', dataIndex: 'registrosProcesados', width: 100, align: 'right' as const },
    { title: 'Incidencias', dataIndex: 'incidencias', width: 100, align: 'right' as const },
    {
      title: 'Estado',
      dataIndex: 'estado',
      width: 120,
      render: (v: string) => <Tag color={v === 'COMPLETADO' ? 'green' : 'red'}>{v}</Tag>,
    },
    { title: 'Detalle', dataIndex: 'detalle', ellipsis: true },
  ]

  return (
    <div style={{ padding: 16 }}>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 12,
          marginBottom: 16,
        }}
      >
        <div>
          <Typography.Title level={3} style={{ margin: 0 }}>
            Módulo Contable y Tributario
          </Typography.Title>
          <Typography.Text type="secondary">
            Devengamiento diario de intereses, descomposición de cobranzas y cierre mensual multisucursal
          </Typography.Text>
        </div>
        <Space wrap>
          <DatePicker
            picker="month"
            value={mes}
            onChange={(d) => {
              if (d) {
                setMes(d)
                setPageDev(1)
                setPageCob(1)
              }
            }}
            format="YYYY-MM"
            allowClear={false}
          />
          {puedeRed ? (
            <Select
              style={{ width: 210 }}
              value={sedeSeleccionada ?? 0}
              onChange={(v) => {
                setSedeSeleccionada(v === 0 ? undefined : v)
                setPageDev(1)
                setPageCob(1)
              }}
              options={[
                { value: 0, label: 'Toda la red (Consolidado)' },
                ...oficinas.map((o) => ({ value: o.oficinaId, label: o.denominacion })),
              ]}
            />
          ) : null}
          <Select
            allowClear
            placeholder="Todos los productos"
            style={{ minWidth: 260 }}
            loading={productosQuery.isLoading}
            value={productoId}
            onChange={(v) => {
              setProductoId(v)
              setPageDev(1)
            }}
            options={(productosQuery.data ?? []).map((p) => ({
              value: p.productoId,
              label: labelProductoConTem(p.denominacion, p.interesMinima, p.interesMaxima),
            }))}
          />
          {puedeOperar ? (
            <Button
              type="primary"
              icon={<PlayCircleOutlined />}
              loading={ejecutarMut.isPending}
              disabled={estaCerrado}
              onClick={() => ejecutarMut.mutate()}
            >
              Ejecutar devengo y desglose
            </Button>
          ) : null}
          <Button icon={<ReloadOutlined />} onClick={invalidateAll}>
            Actualizar
          </Button>
        </Space>
      </div>

      <Alert
        style={{ marginBottom: 12 }}
        type="info"
        showIcon
        message="Productos de crédito (TEM = tasa efectiva mensual en CREDITO.Credito.Interes)"
        description={
          <ul style={{ margin: '8px 0 0', paddingLeft: 18 }}>
            {PRODUCTOS_CREDITO_CATALOGO.map((p) => {
              const live = productosQuery.data?.find((x) => x.productoId === p.productoId)
              const banda = live
                ? `TEM catálogo ${Number(live.interesMinima).toFixed(0)}–${Number(live.interesMaxima).toFixed(0)}%`
                : p.temTipica
              return (
                <li key={p.productoId} style={{ marginBottom: 6 }}>
                  <Typography.Text strong>
                    {p.nombre}
                    {productoId === p.productoId ? ' (filtro activo)' : ''}
                  </Typography.Text>
                  {' — '}
                  {p.definicion} <Typography.Text type="secondary">({banda})</Typography.Text>
                </li>
              )
            })}
          </ul>
        }
      />

      {productoId != null && metaProductoCredito(productoId) ? (
        <Alert
          style={{ marginBottom: 12 }}
          type="warning"
          showIcon
          message={`Filtro: ${metaProductoCredito(productoId)!.nombre}`}
          description={metaProductoCredito(productoId)!.operacion}
        />
      ) : null}

      {r ? (
        <Alert
          style={{ marginBottom: 16 }}
          type={estaCerrado ? 'success' : 'info'}
          showIcon
          icon={estaCerrado ? <CheckCircleOutlined /> : undefined}
          message={
            <Space wrap>
              <Typography.Text strong>Alcance:</Typography.Text>
              <span>{r.alcanceLabel}</span>
              <Tag color={estaCerrado ? 'green' : 'blue'}>
                Estado: {r.estadoCierre} {r.versionCierre > 0 ? `(v${r.versionCierre})` : ''}
              </Tag>
              <span>Créditos devengados: {r.creditosConDevengo}</span>
            </Space>
          }
          action={
            esAdmin ? (
              estaCerrado ? (
                <Button size="small" icon={<UnlockOutlined />} onClick={() => setReabrirOpen(true)}>
                  Reabrir periodo
                </Button>
              ) : (
                <Button
                  size="small"
                  type="primary"
                  icon={<LockOutlined />}
                  loading={cerrarMut.isPending}
                  onClick={() => cerrarMut.mutate()}
                >
                  Autorizar cierre {periodo}
                </Button>
              )
            ) : undefined
          }
        />
      ) : null}

      <Row gutter={[12, 12]} style={{ marginBottom: 16 }}>
        <Col xs={12} md={6}>
          <Card size="small">
            <Statistic title="Capital desembolsado" value={r?.capitalDesembolsado ?? 0} precision={2} prefix="S/" />
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card size="small">
            <Statistic title="Capital recuperado" value={r?.capitalRecuperado ?? 0} precision={2} prefix="S/" />
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card size="small">
            <Statistic
              title="Intereses devengados (mes)"
              value={r?.interesDevengadoMes ?? 0}
              precision={2}
              prefix="S/"
            />
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card size="small">
            <Statistic title="Intereses cobrados (mes)" value={r?.interesCobradoMes ?? 0} precision={2} prefix="S/" />
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card size="small">
            <Statistic
              title="Intereses por cobrar (cierre)"
              value={r?.interesPorCobrarCierre ?? 0}
              precision={2}
              prefix="S/"
            />
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card size="small">
            <Statistic
              title="Intereses futuros (por devengar)"
              value={r?.interesFuturoCierre ?? 0}
              precision={2}
              prefix="S/"
            />
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card size="small">
            <Statistic title="Mora cobrada (mes)" value={r?.moraCobradaMes ?? 0} precision={2} prefix="S/" />
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card size="small">
            <Statistic title="Gastos registrados (mes)" value={r?.totalGastosMes ?? 0} precision={2} prefix="S/" />
          </Card>
        </Col>
      </Row>

      <Card size="small">
        <Tabs
          items={[
            {
              key: 'devengados',
              label: 'Devengados y Por devengar (por crédito)',
              children: (
                <>
                  <Space wrap style={{ marginBottom: 12 }}>
                    <Input.Search
                      placeholder="Buscar por ID crédito, cliente o agencia..."
                      style={{ width: 340 }}
                      allowClear
                      onSearch={(v) => {
                        setBuscar(v)
                        setPageDev(1)
                      }}
                    />
                    <Button
                      icon={<DownloadOutlined />}
                      onClick={() => {
                        void downloadContabilidadDevengadosCsv({
                          periodo,
                          sedeId: sedeEfectiva,
                          productoId,
                        }).catch((err: unknown) => {
                          message.error(err instanceof Error ? err.message : 'No se pudo exportar el CSV.')
                        })
                      }}
                    >
                      Exportar CSV
                    </Button>
                  </Space>
                  <Table<ContabilidadCreditoDetalleRow>
                    rowKey="creditoId"
                    size="small"
                    scroll={{ x: 1400 }}
                    loading={devengadosQuery.isLoading}
                    columns={columnasDevengados}
                    dataSource={devengadosQuery.data?.items ?? []}
                    pagination={{
                      current: pageDev,
                      pageSize: 20,
                      total: devengadosQuery.data?.totalCount ?? 0,
                      onChange: (p) => setPageDev(p),
                    }}
                  />
                </>
              ),
            },
            {
              key: 'cobrados',
              label: 'Cobrados (Desglose de pagos)',
              children: (
                <Table<ContabilidadPagoDesgloseRow>
                  rowKey="pagoDesgloseId"
                  size="small"
                  scroll={{ x: 1100 }}
                  loading={cobradosQuery.isLoading}
                  columns={columnasCobrados}
                  dataSource={cobradosQuery.data?.items ?? []}
                  pagination={{
                    current: pageCob,
                    pageSize: 20,
                    total: cobradosQuery.data?.totalCount ?? 0,
                    onChange: (p) => setPageCob(p),
                  }}
                />
              ),
            },
            {
              key: 'asientos',
              label: 'Asientos PCGE',
              children: (
                <AsientosTab
                  periodo={periodo}
                  sedeEfectiva={sedeEfectiva}
                  oficinaSesionId={oficinaSesionId}
                  puedeOperar={puedeOperar}
                  estaCerrado={estaCerrado}
                />
              ),
            },
            {
              key: 'conciliacion',
              label: 'Conciliación',
              children: <ConciliacionTab periodo={periodo} sedeEfectiva={sedeEfectiva} />,
            },
            {
              key: 'gastos',
              label: 'Gastos',
              children: (
                <GastosTab
                  periodo={periodo}
                  sedeEfectiva={sedeEfectiva}
                  oficinaSesionId={oficinaSesionId}
                  puedeOperar={puedeOperar}
                  estaCerrado={estaCerrado}
                />
              ),
            },
            {
              key: 'tributario',
              label: 'Reporte tributario',
              children: <ReporteTributarioTab periodo={periodo} sedeEfectiva={sedeEfectiva} />,
            },
            {
              key: 'estados-financieros',
              label: 'Estados financieros',
              children: <EstadosFinancierosTab periodo={periodo} sedeEfectiva={sedeEfectiva} />,
            },
            {
              key: 'cierres',
              label: 'Cierres mensuales',
              children: (
                <Table<ContabilidadCierreMensual>
                  rowKey="cierreMensualId"
                  size="small"
                  scroll={{ x: 1200 }}
                  loading={cierresQuery.isLoading}
                  columns={columnasCierres}
                  dataSource={cierresQuery.data ?? []}
                  pagination={{ pageSize: 15 }}
                />
              ),
            },
            {
              key: 'bitacora',
              label: 'Bitácora de procesos',
              children: (
                <Table<ContabilidadBitacoraRow>
                  rowKey="bitacoraProcesoId"
                  size="small"
                  loading={bitacoraQuery.isLoading}
                  columns={columnasBitacora}
                  dataSource={bitacoraQuery.data ?? []}
                  pagination={{ pageSize: 15 }}
                />
              ),
            },
          ]}
        />
      </Card>

      <Modal
        title={`Reabrir periodo ${periodo}`}
        open={reabrirOpen}
        onCancel={() => setReabrirOpen(false)}
        onOk={() => reabrirMut.mutate()}
        okText="Confirmar reapertura"
        confirmLoading={reabrirMut.isPending}
        okButtonProps={{ disabled: motivoReapertura.trim().length < 5 }}
      >
        <Typography.Paragraph>
          La reapertura conserva el cierre anterior como historial y exige un motivo auditable.
        </Typography.Paragraph>
        <Input.TextArea
          rows={3}
          placeholder="Indique el motivo de reapertura (mín. 5 caracteres)..."
          value={motivoReapertura}
          onChange={(e) => setMotivoReapertura(e.target.value)}
        />
      </Modal>
    </div>
  )
}
