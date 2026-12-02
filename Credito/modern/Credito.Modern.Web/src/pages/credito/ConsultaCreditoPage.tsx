import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { PrinterOutlined } from '@ant-design/icons'
import { Alert, Button, Input, InputNumber, Space, Table, Tabs, Tag, Typography } from 'antd'
import { message } from '../../components/credix/credixMessage'
import type { ColumnsType } from 'antd/es/table'
import {
  anularCredito,
  fetchEstadoPlanPago,
  fetchMetricasVencimientoCredito,
  fetchMovimientosCredito,
  fetchRptEstadoCredito,
  prorrogarCredito,
  reprogramarCredito,
  validarAnularCredito,
} from '../../api/creditoPlanes'
import {
  downloadMovimientoCajaTicketPdf,
  fetchCreditoMoraResumen,
  fetchCuotasPendientes,
} from '../../api/cajaDiario'
import { ApiError } from '../../api/errors'
import { useAuth } from '../../auth/useAuth'
import type { EstadoPlanPagoCuota, RptMovimientoCreditoRow } from '../../types/api'
import {
  importePagadoPlanCuota,
  totalPagadoPlanCuotas,
} from '../../utils/estadoPlanPagoMontos'
import { formatMoney } from '../../utils/formatMoney'
import { sumMoney } from '../../utils/money'
import { isCuotaFilaResumen } from '../../components/caja/cuotaRowStyle'
import { actualizarDescuentoPlanPago } from '../../api/creditoGestion'
import { CreditoConsultaGestionPanel } from './CreditoConsultaGestionPanel'
import { CreditoConsultaClienteBar } from '../../components/credito/CreditoConsultaClienteBar'
import { CreditoConsultaAccionesCredito } from '../../components/credito/CreditoConsultaAccionesCredito'
import { CreditoConsultaImpresosBar } from '../../components/credito/CreditoConsultaImpresosBar'
import { CreditoConsultaResumenCredito } from '../../components/credito/CreditoConsultaResumenCredito'
import {
  tieneCreditoModoLectura,
} from '../../utils/creditoOperacionPermisos'
import { creditoStaleTime } from '../../utils/creditoQueryOptions'
import { getCreditoEstadoMeta, resolverCreditoAccionesUi } from '../../utils/creditoEstados'
import { CreditoMoraModal } from '../../components/caja/CreditoMoraModal'
import {
  CredixDataTable,
  CredixModal,
  CredixPage,
  CredixPanel,
  type CredixStatItem,
} from '../../components/credix'
import '../../styles/credito-consulta.css';

function DescuentoCuotaEditor({
  planPagoId,
  descuentoInicial,
  oficinaId,
  creditoId,
  onSaved,
  soloLectura,
}: {
  planPagoId: number
  descuentoInicial: number | null
  oficinaId: number
  creditoId: number
  onSaved: () => void
  soloLectura?: boolean
}) {
  const [valor, setValor] = useState(descuentoInicial ?? 0)
  const guardar = useMutation({
    mutationFn: () =>
      actualizarDescuentoPlanPago({
        oficinaId,
        creditoId,
        planPagoId,
        descuento: valor,
      }),
    onSuccess: () => {
      message.success('Descuento actualizado')
      onSaved()
    },
    onError: (e) => message.error(errMsg(e)),
  })

  if (soloLectura) {
    return <span>{formatMoney(descuentoInicial)}</span>
  }

  return (
    <Space size={4}>
      <InputNumber
        size="small"
        min={0}
        precision={2}
        value={valor}
        onChange={(v) => setValor(v ?? 0)}
        style={{ width: 76 }}
      />
      <Button
        type="link"
        size="small"
        loading={guardar.isPending}
        onClick={() => guardar.mutate()}
      >
        OK
      </Button>
    </Space>
  )
}
function errMsg(e: unknown): string {
  return e instanceof ApiError ? e.message : 'Error desconocido'
}

const { Paragraph, Text } = Typography

function estadoPlanRowClass(row: EstadoPlanPagoCuota): string {
  const estado = row.estado?.trim().toUpperCase()
  if (estado === 'PAG') return 'credito-plan-row credito-plan-row--pagado'
  if ((row.diasAtrazo ?? 0) > 0 && estado !== 'PAG') {
    return 'credito-plan-row credito-plan-row--vencido'
  }
  if (estado === 'CRE') return 'credito-plan-row credito-plan-row--creado'
  if ((row.pagoLibre ?? 0) > 0) return 'credito-plan-row credito-plan-row--parcial'
  return 'credito-plan-row credito-plan-row--pendiente'
}

function planMoney(value: number | null | undefined) {
  return <span className="credito-plan-money">{formatMoney(value)}</span>
}

function planCuotaEstadoTag(row: EstadoPlanPagoCuota) {
  const estado = row.estado?.trim().toUpperCase()
  if (estado === 'PAG') {
    return <Tag className="credito-plan-estado-tag credito-plan-estado-tag--pagado">Pagada</Tag>
  }
  if ((row.diasAtrazo ?? 0) > 0) {
    return (
      <Tag className="credito-plan-estado-tag credito-plan-estado-tag--vencido">
        Vencida{row.diasAtrazo ? ` · ${row.diasAtrazo}d` : ''}
      </Tag>
    )
  }
  if (estado === 'CRE') {
    return <Tag className="credito-plan-estado-tag credito-plan-estado-tag--creado">Creada</Tag>
  }
  if ((row.pagoLibre ?? 0) > 0) {
    return <Tag className="credito-plan-estado-tag credito-plan-estado-tag--parcial">Parcial</Tag>
  }
  return <Tag className="credito-plan-estado-tag credito-plan-estado-tag--pendiente">Pendiente</Tag>
}

export function ConsultaCreditoPage() {
  const queryClient = useQueryClient()
  const { session } = useAuth()
  const oficinaId = session?.oficinaId ?? 0
  const roles = useMemo(() => session?.roles ?? [], [session?.roles])
  const soloLectura = tieneCreditoModoLectura(roles)
  const [searchParams, setSearchParams] = useSearchParams()
  const { personaId: personaIdPath } = useParams()
  const navigate = useNavigate()
  const [modalAnular, setModalAnular] = useState(false)
  const [modalProrrogar, setModalProrrogar] = useState(false)
  const [modalReprogramar, setModalReprogramar] = useState(false)
  const [moraModalOpen, setMoraModalOpen] = useState(false)
  const [observacionAnular, setObservacionAnular] = useState('')
  const [claveAnular, setClaveAnular] = useState('')
  const [diasProrroga, setDiasProrroga] = useState(1)
  const [puedeAnular, setPuedeAnular] = useState<boolean | null>(null)
  const creditoIdParam = searchParams.get('creditoId')
  const personaIdParam =
    searchParams.get('personaId') ??
    searchParams.get('pPersonaId') ??
    searchParams.get('personalId') ??
    personaIdPath ??
    null
  const personaIdFromUrl = useMemo(() => {
    if (!personaIdParam) return null
    const id = Number(personaIdParam)
    return !Number.isNaN(id) && id > 0 ? id : null
  }, [personaIdParam])

  const creditoIdFromUrl = useMemo(() => {
    if (!creditoIdParam) return null
    const id = Number(creditoIdParam)
    return !Number.isNaN(id) && id > 0 ? id : null
  }, [creditoIdParam])

  const [activeId, setActiveId] = useState<number | null>(creditoIdFromUrl)
  const [tabActiva, setTabActiva] = useState('plan')

  useEffect(() => {
    if (creditoIdFromUrl !== null && creditoIdFromUrl !== activeId) {
      setActiveId(creditoIdFromUrl)
    }
  }, [creditoIdFromUrl, activeId])

  const planQuery = useQuery({
    queryKey: ['estado-plan-pago', activeId],
    queryFn: () => fetchEstadoPlanPago(activeId!),
    enabled: activeId != null,
    staleTime: creditoStaleTime.operacion,
  })

  const movQuery = useQuery({
    queryKey: ['movimiento-credito', activeId],
    queryFn: () => fetchMovimientosCredito(activeId!),
    enabled: activeId != null && tabActiva === 'mov',
    staleTime: creditoStaleTime.operacion,
  })

  const vencimientoQuery = useQuery({
    queryKey: ['metricas-vencimiento-credito', activeId],
    queryFn: () => fetchMetricasVencimientoCredito(activeId!),
    enabled: activeId != null && planQuery.isSuccess,
    staleTime: creditoStaleTime.operacion,
  })

  const estadoCreditoQuery = useQuery({
    queryKey: ['rpt-estado-credito-resumen', activeId],
    queryFn: () => fetchRptEstadoCredito(activeId!),
    enabled: activeId != null,
    staleTime: creditoStaleTime.operacion,
  })

  const accionesCredito = useMemo(
    () => resolverCreditoAccionesUi(roles, estadoCreditoQuery.data?.cabecera?.estado),
    [roles, estadoCreditoQuery.data?.cabecera?.estado],
  )
  const personaIdActiva =
    personaIdFromUrl ?? estadoCreditoQuery.data?.cabecera?.personaId ?? null

  const aplicarCredito = useCallback(
    (id: number, personaId?: number) => {
      setActiveId(id)
      setTabActiva('plan')
      const next = new URLSearchParams()
      next.set('creditoId', String(id))
      if (personaId != null && personaId > 0) {
        next.set('personaId', String(personaId))
      }
      setSearchParams(next)
    },
    [setSearchParams],
  )

  const aplicarPersona = useCallback(
    (personaId: number) => {
      setActiveId(null)
      setTabActiva('plan')
      setSearchParams(new URLSearchParams({ personaId: String(personaId) }))
    },
    [setSearchParams],
  )

  const limpiarConsulta = useCallback(() => {
    setActiveId(null)
    setTabActiva('plan')
    if (personaIdPath) {
      navigate('/credito/consulta', { replace: true })
      return
    }
    setSearchParams(new URLSearchParams(), { replace: true })
  }, [navigate, personaIdPath, setSearchParams])

  const invalidarConsulta = () => {
    void queryClient.invalidateQueries({ queryKey: ['estado-plan-pago', activeId] })
    void queryClient.invalidateQueries({ queryKey: ['movimiento-credito', activeId] })
    void queryClient.invalidateQueries({ queryKey: ['mora-pendiente', activeId] })
    void queryClient.invalidateQueries({ queryKey: ['credito-mora-resumen', activeId] })
    void queryClient.invalidateQueries({ queryKey: ['credito-mora-historial', activeId] })
    void queryClient.invalidateQueries({
      queryKey: ['metricas-vencimiento-credito', activeId],
    })
  }

  const abrirAnular = async () => {
    if (!activeId || oficinaId < 1) return
    try {
      const v = await validarAnularCredito(oficinaId, activeId)
      setPuedeAnular(v.puedeAnular)
      setObservacionAnular('')
      setClaveAnular('')
      setModalAnular(true)
    } catch (e) {
      message.error(errMsg(e))
    }
  }

  const anular = useMutation({
    mutationFn: () =>
      anularCredito({
        oficinaId,
        creditoId: activeId!,
        observacion: observacionAnular.trim(),
        claveAutorizacion: claveAnular,
      }),
    onSuccess: () => {
      message.success('Crédito anulado')
      setModalAnular(false)
      setObservacionAnular('')
      setClaveAnular('')
      invalidarConsulta()
    },
    onError: (e) => message.error(errMsg(e)),
  })

  const prorrogar = useMutation({
    mutationFn: () =>
      prorrogarCredito({
        oficinaId,
        creditoId: activeId!,
        dias: diasProrroga,
      }),
    onSuccess: () => {
      message.success('Crédito prorrogado')
      setModalProrrogar(false)
      invalidarConsulta()
    },
    onError: (e) => message.error(errMsg(e)),
  })

  const reprogramar = useMutation({
    mutationFn: () =>
      reprogramarCredito({
        oficinaId,
        creditoId: activeId!,
      }),
    onSuccess: (res) => {
      message.success(
        `Crédito reprogramado: se creó la solicitud #${res.nuevoCreditoId} con deuda ${formatMoney(res.deuda)}.`,
      )
      setModalReprogramar(false)
      invalidarConsulta()
      const personaId = personaIdActiva
      if (res.nuevoCreditoId > 0 && personaId != null && personaId > 0) {
        navigate(
          `/credito/nuevo?personaId=${personaId}&solicitudCreditoId=${res.nuevoCreditoId}`,
        )
      }
    },
    onError: (e) => message.error(errMsg(e)),
  })

  const cuotasReprogQuery = useQuery({
    queryKey: ['cuotas-pendientes-reprogramar', activeId],
    queryFn: () => fetchCuotasPendientes(activeId!),
    enabled: modalReprogramar && activeId != null && activeId > 0,
    staleTime: 15_000,
  })

  const reprogPreview = useMemo(() => {
    const rows = (cuotasReprogQuery.data ?? []).filter((r) => !isCuotaFilaResumen(r))
    const deuda = sumMoney(rows.map((r) => Number(r.pagoCuota ?? 0)))
    const mora = sumMoney(rows.map((r) => Number(r.importeMora ?? 0)))
    return {
      nCuotas: rows.length,
      deuda,
      mora,
      loading: cuotasReprogQuery.isLoading,
      error: cuotasReprogQuery.isError,
    }
  }, [cuotasReprogQuery.data, cuotasReprogQuery.isLoading, cuotasReprogQuery.isError])

  const ticketMovimiento = useMutation({
    mutationFn: (movimientoCajaId: number) =>
      downloadMovimientoCajaTicketPdf(oficinaId, movimientoCajaId),
    onSuccess: () => message.success('Ticket de pago generado'),
    onError: (e) => message.error(errMsg(e)),
  })

  const planCols: ColumnsType<EstadoPlanPagoCuota> = [
    { title: 'Nro', dataIndex: 'numero', width: 52, align: 'center' },
    {
      title: 'Vence',
      dataIndex: 'fechaVencimiento',
      width: 108,
      render: (v: string) => <span className="credito-plan-date">{v?.slice(0, 10)}</span>,
    },
    {
      title: 'Estado',
      dataIndex: 'estado',
      width: 128,
      render: (_estado: string | null, row) => {
        const tag = planCuotaEstadoTag(row)
        if (row.estado?.trim().toUpperCase() !== 'PAG' || !row.movimientoCajaId) {
          return tag
        }

        return (
          <Button
            type="link"
            size="small"
            className="credito-plan-ticket-link"
            icon={<PrinterOutlined />}
            loading={ticketMovimiento.isPending}
            onClick={() => ticketMovimiento.mutate(row.movimientoCajaId!)}
          >
            {tag}
          </Button>
        )
      },
    },
    {
      title: 'Capital',
      dataIndex: 'capital',
      align: 'right',
      width: 100,
      render: planMoney,
    },
    {
      title: 'Amort.',
      dataIndex: 'amortizacion',
      align: 'right',
      width: 100,
      render: planMoney,
    },
    {
      title: 'Interés',
      dataIndex: 'interes',
      align: 'right',
      width: 92,
      render: planMoney,
    },
    {
      title: 'G.A.',
      dataIndex: 'gastosAdm',
      align: 'right',
      width: 84,
      render: planMoney,
    },
    {
      title: 'Cuota',
      dataIndex: 'cuota',
      align: 'right',
      width: 100,
      render: planMoney,
    },
    {
      title: 'Mora',
      dataIndex: 'importeMora',
      align: 'right',
      width: 84,
      render: planMoney,
    },
    {
      title: 'Desc.',
      dataIndex: 'descuento',
      align: 'right',
      width: 120,
      render: (v: number | null, row) =>
        activeId != null && oficinaId > 0 ? (
          <DescuentoCuotaEditor
            planPagoId={row.planPagoId}
            descuentoInicial={v}
            oficinaId={oficinaId}
            creditoId={activeId}
            soloLectura={soloLectura}
            onSaved={() => void queryClient.invalidateQueries({ queryKey: ['estado-plan-pago', activeId] })}
          />
        ) : (
          planMoney(v)
        ),
    },
    {
      title: 'Cargo',
      dataIndex: 'cargo',
      align: 'right',
      width: 84,
      render: (v: number | null) => planMoney(v),
    },
    {
      title: 'P. libre',
      dataIndex: 'pagoLibre',
      align: 'right',
      width: 92,
      render: planMoney,
    },
    {
      title: 'F. pago',
      dataIndex: 'fechaPagoCuota',
      width: 108,
      render: (v: string | null) => (
        <span className="credito-plan-date">{v?.slice(0, 10) ?? '—'}</span>
      ),
    },
    {
      title: 'Pagado',
      dataIndex: 'pagoCuota',
      align: 'right',
      width: 100,
      render: (_v: number | null, row) => planMoney(importePagadoPlanCuota(row)),
    },
    {
      title: 'Atraso',
      dataIndex: 'diasAtrazo',
      width: 72,
      align: 'center',
      render: (v: number | null | undefined) =>
        v && v > 0 ? <span className="credito-plan-atraso">{v}</span> : '—',
    },
    {
      title: 'Mov.',
      dataIndex: 'movimientoCajaId',
      width: 72,
      responsive: ['lg'],
      render: (v: number | null | undefined) => v ?? '—',
    },
  ]

  const movCols: ColumnsType<RptMovimientoCreditoRow> = [
    { title: 'Mov.', dataIndex: 'movimientoCajaId' },
    {
      title: 'Fecha',
      dataIndex: 'fecha',
      render: (v: string | null) => v?.slice(0, 10) ?? '—',
    },
    { title: 'Operación', dataIndex: 'operacion', ellipsis: true, minWidth: 120 },
    { title: 'Glosa', dataIndex: 'glosa', ellipsis: true, minWidth: 160 },
    {
      title: 'Importe',
      dataIndex: 'importePago',
      align: 'right',
      render: formatMoney,
    },
    {
      title: 'Saldo',
      dataIndex: 'saldo',
      align: 'right',
      render: formatMoney,
    },
  ]
  const moraResumenQuery = useQuery({
    queryKey: ['credito-mora-resumen', activeId],
    queryFn: () => fetchCreditoMoraResumen(activeId!),
    enabled: activeId != null && activeId > 0,
    staleTime: creditoStaleTime.operacion,
  })

  const pendientes =
    planQuery.data?.filter((c) => c.estado !== 'PAG').length ?? 0

  const planResumen = useMemo(() => {
    const rows = planQuery.data ?? []
    return {
      // Capital = saldo residual por cuota; no se suma en el Total (confunde con el monto del crédito).
      amortizacion: sumMoney(rows.map((r) => r.amortizacion ?? 0)),
      interes: sumMoney(rows.map((r) => r.interes ?? 0)),
      gastosAdm: sumMoney(rows.map((r) => r.gastosAdm ?? 0)),
      cuota: sumMoney(rows.map((r) => r.cuota ?? 0)),
      mora: sumMoney(rows.map((r) => r.importeMora ?? 0)),
      descuento: sumMoney(rows.map((r) => r.descuento ?? 0)),
      cargo: sumMoney(rows.map((r) => r.cargo ?? 0)),
      pagoLibre: sumMoney(rows.map((r) => r.pagoLibre ?? 0)),
      pagado: totalPagadoPlanCuotas(rows),
      pagadas: rows.filter((r) => r.estado?.trim().toUpperCase() === 'PAG').length,
    }
  }, [planQuery.data])

  /** Mora operativa = suma ImporteMora de cuotas PEN (misma base que cobro / grilla). */
  const moraEnCuotas = useMemo(
    () =>
      sumMoney(
        (planQuery.data ?? [])
          .filter((c) => c.estado?.trim().toUpperCase() !== 'PAG')
          .map((c) => c.importeMora ?? 0),
      ),
    [planQuery.data],
  )
  const moraPostergada = moraResumenQuery.data?.saldoPostergado ?? 0
  const moraTotal =
    moraResumenQuery.data?.indMoraProducto === true
      ? sumMoney([moraEnCuotas, moraPostergada])
      : moraEnCuotas

  const estadoActivoMeta = getCreditoEstadoMeta(estadoCreditoQuery.data?.cabecera?.estado)

  const creditoStats: CredixStatItem[] =
    activeId != null
      ? [
          { value: activeId, label: 'Crédito N°' },
          {
            value:
              planQuery.isLoading || moraResumenQuery.isLoading
                ? '…'
                : formatMoney(moraTotal),
            label: 'Mora total',
            tone: moraTotal > 0 ? 'red' : undefined,
          },
          {
            value: planQuery.isLoading ? '…' : pendientes,
            label: 'Cuotas pendientes',
          },
          {
            value: vencimientoQuery.isLoading
              ? '…'
              : formatMoney(vencimientoQuery.data?.creditoVencido),
            label: 'Vencido',
            tone: (vencimientoQuery.data?.creditoVencido ?? 0) > 0 ? 'red' : undefined,
          },
        ]
      : []

  return (
    <CredixPage
      className="credito-consulta-page"
      title="Créditos"
      subtitle={undefined}
      breadcrumb={[
        { title: <Link to="/inicio">Inicio</Link> },
        { title: <Link to="/credito">Crédito</Link> },
        { title: 'Créditos' },
      ]}
      stats={creditoStats}
    >
      <CreditoConsultaClienteBar
        oficinaId={oficinaId}
        creditoActivoId={activeId}
        personaIdInicial={personaIdFromUrl}
        onSeleccionarCredito={(id, pid) => aplicarCredito(id, pid)}
        onPersonaSeleccionada={(pid) => aplicarPersona(pid)}
        onLimpiarConsulta={limpiarConsulta}
      />

      {moraResumenQuery.data?.indMoraProducto &&
      (moraResumenQuery.data.saldoPostergado ?? 0) > 0 ? (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 12 }}
          message={`Mora postergada acumulada: ${formatMoney(moraResumenQuery.data.saldoPostergado)}`}
          description="Se liquidará al cobrar la última cuota pendiente."
          action={
            <Button size="small" onClick={() => setMoraModalOpen(true)}>
              Ver historial
            </Button>
          }
        />
      ) : null}

      {soloLectura && activeId != null ? (
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 12 }}
          message="Consulta en modo solo lectura"
        />
      ) : null}

      {activeId != null && (
        <CredixPanel
          title={`Crédito ${activeId}`}
          className="credito-consulta-panel-credito"
          guideId="credito-panel"
          extra={
            estadoActivoMeta ? (
              <Tag>{`${estadoActivoMeta.codigo} · ${estadoActivoMeta.label}`}</Tag>
            ) : estadoCreditoQuery.data?.cabecera?.estado ? (
              <Tag>{estadoCreditoQuery.data.cabecera.estado}</Tag>
            ) : null
          }
        >
          <div className="credito-consulta-toolbar">
            <CreditoConsultaAccionesCredito
              creditoId={activeId}
              oficinaId={oficinaId}
              puedeCobrar={accionesCredito.cobrar}
              puedeMora={accionesCredito.mora}
              puedeAnular={accionesCredito.anular}
              puedeProrrogar={accionesCredito.prorrogar}
              puedeReprogramar={accionesCredito.reprogramar}
              onAnular={() => void abrirAnular()}
              onProrrogar={() => setModalProrrogar(true)}
              onReprogramar={() => setModalReprogramar(true)}
              onMora={() => setMoraModalOpen(true)}
            />
            <CreditoConsultaImpresosBar
              creditoId={activeId}
              personaId={personaIdActiva}
            />
          </div>
          <CreditoConsultaResumenCredito creditoId={activeId} />
          {estadoCreditoQuery.data?.cabecera?.estado === 'PEN' ? (
            <Alert
              type="warning"
              showIcon
              style={{ marginBottom: 12 }}
              message="Crédito pendiente de aprobación"
              action={
                <Link to="/credito/aprobar">
                  <Button size="small" type="primary">
                    Ir a aprobación
                  </Button>
                </Link>
              }
            />
          ) : null}
          <Tabs
            className="credix-tabs credito-consulta-tabs"
            size="small"
            destroyInactiveTabPane
            activeKey={tabActiva}
            onChange={setTabActiva}
            items={[
              {
                key: 'plan',
                label: 'Plan de pago',
                children: (
                  <CredixDataTable<EstadoPlanPagoCuota>
                    mode="operacion"
                    bordered={false}
                    rowKey="planPagoId"
                    className="credito-plan-table"
                    columns={planCols}
                    dataSource={planQuery.data ?? []}
                    loading={planQuery.isLoading}
                    pagination={{ pageSize: 12, showSizeChanger: false }}
                    scroll={{ x: 1480 }}
                    rowClassName={estadoPlanRowClass}
                    summary={() => (
                      <Table.Summary fixed>
                        <Table.Summary.Row className="credito-plan-summary-row">
                          <Table.Summary.Cell index={0} colSpan={3}>
                            <Text strong>
                              Total ({planResumen.pagadas}/{planQuery.data?.length ?? 0} pagadas)
                            </Text>
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={3} align="right">
                            —
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={4} align="right">
                            {planMoney(planResumen.amortizacion)}
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={5} align="right">
                            {planMoney(planResumen.interes)}
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={6} align="right">
                            {planMoney(planResumen.gastosAdm)}
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={7} align="right">
                            {planMoney(planResumen.cuota)}
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={8} align="right">
                            {planMoney(planResumen.mora)}
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={9} align="right">
                            {planMoney(planResumen.descuento)}
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={10} align="right">
                            {planMoney(planResumen.cargo)}
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={11} align="right">
                            {planMoney(planResumen.pagoLibre)}
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={12}>—</Table.Summary.Cell>
                          <Table.Summary.Cell index={13} align="right">
                            {planMoney(planResumen.pagado)}
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={14}>—</Table.Summary.Cell>
                          <Table.Summary.Cell index={15}>—</Table.Summary.Cell>
                        </Table.Summary.Row>
                      </Table.Summary>
                    )}
                  />
                ),
              },
              {
                key: 'gestion',
                label: 'Gestión',
                children: (
                  <CreditoConsultaGestionPanel
                    creditoId={activeId}
                    oficinaId={oficinaId}
                    roles={roles}
                    activo={tabActiva === 'gestion'}
                  />
                ),
              },
              {
                key: 'mov',
                label: 'Movimientos',
                children: (
                  <CredixDataTable<RptMovimientoCreditoRow>
                    mode="operacion"
                    rowKey={(r, i) => String(r.movimientoCajaId ?? `m-${i}`)}
                    columns={movCols}
                    dataSource={movQuery.data ?? []}
                    loading={movQuery.isLoading}
                    pagination={{ pageSize: 12, showSizeChanger: false }}
                    scroll={{ x: 720 }}
                    locale={{ emptyText: 'Sin movimientos para este crédito' }}
                  />
                ),
              },
            ]}
          />
        </CredixPanel>
      )}

      <CredixModal
        title={`Anular crédito ${activeId ?? ''}`}
        open={modalAnular}
        onCancel={() => {
          setModalAnular(false)
          setClaveAnular('')
        }}
        onOk={async () => {
          if (!observacionAnular.trim()) {
            message.warning('La observación es obligatoria')
            return
          }
          if (!claveAnular.trim()) {
            message.warning('Ingrese la clave de autorización')
            return
          }
          if (puedeAnular === false) {
            message.error('Este crédito no cumple las condiciones para anular')
            return
          }
          try {
            await anular.mutateAsync()
          } catch (e) {
            message.error(errMsg(e))
          }
        }}
        confirmLoading={anular.isPending}
        okText="Anular"
        okButtonProps={{ danger: true }}
      >
        {puedeAnular === false && (
          <Alert
            type="error"
            showIcon
            style={{ marginBottom: 12 }}
            message="Anulación no permitida según validación del sistema."
          />
        )}
        <Paragraph type="secondary">
          Todas las cuentas por cobrar deben estar en estado anulable y se requiere
          clave de autorización.
        </Paragraph>
        <Input.Password
          style={{ marginBottom: 12 }}
          placeholder="Clave de autorización"
          value={claveAnular}
          onChange={(e) => setClaveAnular(e.target.value)}
        />
        <Input.TextArea
          rows={3}
          placeholder="Observación (obligatoria)"
          value={observacionAnular}
          onChange={(e) => setObservacionAnular(e.target.value)}
        />
      </CredixModal>

      <CredixModal
        title={`Prorrogar crédito ${activeId ?? ''}`}
        open={modalProrrogar}
        onCancel={() => setModalProrrogar(false)}
        onOk={() => {
          if (diasProrroga < 1) {
            message.warning('Indique al menos 1 día')
            return
          }
          prorrogar.mutate()
        }}
        confirmLoading={prorrogar.isPending}
        okText="Prorrogar"
      >
        <Space direction="vertical">
          <label htmlFor="dias-prorroga-consulta">Días</label>
          <InputNumber
            id="dias-prorroga-consulta"
            min={1}
            value={diasProrroga}
            onChange={(v) => setDiasProrroga(v ?? 1)}
          />
        </Space>
      </CredixModal>

      <CredixModal
        title={`Reprogramar crédito ${activeId ?? ''}`}
        open={modalReprogramar}
        onCancel={() => setModalReprogramar(false)}
        onOk={() => {
          if (reprogPreview.error) {
            message.error('No se pudo calcular la deuda pendiente.')
            return
          }
          if (!reprogPreview.loading && reprogPreview.deuda <= 0) {
            message.warning('No hay deuda pendiente para reprogramar.')
            return
          }
          reprogramar.mutate()
        }}
        confirmLoading={reprogramar.isPending || reprogPreview.loading}
        okText="Reprogramar"
        okButtonProps={{
          disabled: reprogPreview.loading || reprogPreview.error || reprogPreview.deuda <= 0,
        }}
      >
        <Space direction="vertical" size="middle" style={{ width: '100%' }}>
          <Alert
            type="info"
            showIcon
            message="Qué ocurre al confirmar"
            description={
              <>
                El crédito actual pasa a estado <Tag>REP</Tag> y se crea uno nuevo en{' '}
                <Tag>CRE</Tag> por el saldo pendiente (misma forma de pago y cuotas). Luego
                debe continuar el flujo de aprobación del crédito nuevo.
              </>
            }
          />
          {reprogPreview.loading ? (
            <Paragraph type="secondary">Calculando deuda pendiente…</Paragraph>
          ) : reprogPreview.error ? (
            <Alert type="error" showIcon message="No se pudieron cargar las cuotas pendientes." />
          ) : (
            <ul className="credito-reprogramar-preview" style={{ margin: 0, paddingLeft: 18 }}>
              <li>
                Cuotas pendientes: <strong>{reprogPreview.nCuotas}</strong>
              </li>
              <li>
                Deuda a reprogramar (pago cuota):{' '}
                <strong>S/ {formatMoney(reprogPreview.deuda)}</strong>
              </li>
              {reprogPreview.mora > 0 ? (
                <li>
                  Mora vigente informativa:{' '}
                  <strong>S/ {formatMoney(reprogPreview.mora)}</strong>
                </li>
              ) : null}
            </ul>
          )}
        </Space>
      </CredixModal>

      <CreditoMoraModal
        open={moraModalOpen}
        creditoId={activeId}
        cuotas={[]}
        onClose={() => setMoraModalOpen(false)}
      />
    </CredixPage>
  )
}
