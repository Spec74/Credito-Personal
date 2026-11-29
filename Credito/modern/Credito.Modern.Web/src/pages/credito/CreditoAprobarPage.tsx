import { useCallback, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Alert, Button, Tag, Tooltip } from 'antd'
import { message } from '../../components/credix/credixMessage'
import type { ColumnsType, TablePaginationConfig } from 'antd/es/table'
import {
  CheckOutlined,
  CloseOutlined,
  FileSearchOutlined,
  PlayCircleOutlined,
  UserOutlined,
} from '@ant-design/icons'
import {
  aprobarCredito,
  fetchCreditosPorAprobar,
  rechazarCredito,
  type CreditoPorAprobarRow,
} from '../../api/creditoAprobar'
import { openRptClientePdfInTab } from '../../api/creditoPlanes'
import { ApiError } from '../../api/errors'
import { useAuth } from '../../auth/useAuth'
import {
  CredixCrudPage,
  CredixDataTable,
  CredixQueue,
  credixConfirm,
  type CredixStatItem,
} from '../../components/credix'
import { useDebouncedValue } from '../../hooks/useDebouncedValue'
import { resolveAprobarBuscar } from '../../utils/creditoAprobarSearch'
import { getCreditoEstadoMeta } from '../../utils/creditoEstados'
import { formatMoney } from '../../utils/formatMoney'
import { sumMoney } from '../../utils/money'
import { creditoStaleTime } from '../../utils/creditoQueryOptions'
import {
  esCreditoAdministrador,
  esCreditoAprobador,
} from '../../utils/creditoOperacionPermisos'
import { AprobarSearchToolbar } from './components/AprobarSearchToolbar'
import { AprobarTableEmpty } from './components/AprobarTableEmpty'
import '../../styles/credito-aprobacion-module.css';

const PAGE_SIZES = ['15', '30', '45'] as const

export function CreditoAprobarPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { session } = useAuth()
  const oficinaId = session?.oficinaId ?? 0
  const roles = useMemo(() => session?.roles ?? [], [session?.roles])
  const puedeAprobar = esCreditoAprobador(roles) || esCreditoAdministrador(roles)

  const [buscar, setBuscar] = useState('')
  const buscarResuelto = useMemo(() => resolveAprobarBuscar(buscar), [buscar])
  const buscarAplicado = useDebouncedValue(buscarResuelto.aplicado, 350)
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(15)
  const [sortField, setSortField] = useState('agente')
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc')

  const listQuery = useQuery({
    queryKey: [
      'creditos-por-aprobar',
      oficinaId,
      buscarAplicado,
      page,
      pageSize,
      sortField,
      sortOrder,
    ],
    queryFn: () =>
      fetchCreditosPorAprobar({
        oficinaId,
        buscar: buscarAplicado || undefined,
        page,
        pageSize,
        sortField,
        sortOrder,
      }),
    enabled: oficinaId > 0,
    staleTime: creditoStaleTime.listado,
    placeholderData: (prev) => prev,
  })

  const invalidar = () => {
    void queryClient.invalidateQueries({ queryKey: ['creditos-por-aprobar'] })
  }

  const aprobar = useMutation({
    mutationFn: ({
      creditoId,
      opcion,
    }: {
      creditoId: number
      opcion: 0 | 1
    }) => aprobarCredito(oficinaId, creditoId, opcion),
    onSuccess: (_data, vars) => {
      const listoDesembolso = vars.opcion === 1
      message.success({
        content: listoDesembolso ? (
          <span>
            2ª aprobación lista (APR).{' '}
            <Button
              type="link"
              size="small"
              style={{ padding: 0, height: 'auto' }}
              onClick={() => navigate('/caja/diario?tab=desembolsos')}
            >
              Ir a desembolso
            </Button>
          </span>
        ) : (
          '1ª aprobación registrada (AP1). Falta la 2ª aprobación para desembolsar.'
        ),
        duration: 8,
      })
      invalidar()
    },
    onError: (e) =>
      message.error(e instanceof ApiError ? e.message : 'No se pudo aprobar'),
  })

  const rechazar = useMutation({
    mutationFn: (creditoId: number) => rechazarCredito(oficinaId, creditoId),
    onSuccess: (_data, creditoId) => {
      if (selectedId === creditoId) {
        setSelectedId(null)
      }
      message.success('Crédito rechazado. Ya no aparece en la bandeja.')
      invalidar()
    },
    onError: (e) =>
      message.error({
        content: e instanceof ApiError ? e.message : 'No se pudo rechazar el crédito.',
        duration: 8,
      }),
  })

  const confirmarAprobar = useCallback((row: CreditoPorAprobarRow) => {
    const esSegunda = row.estado === 'AP1'
    const opcion: 0 | 1 = esSegunda ? 1 : 0
    credixConfirm({
      title: esSegunda ? '2ª aprobación (APR)' : '1ª aprobación (AP1)',
      content: esSegunda
        ? `¿Confirmar 2ª aprobación del crédito ${row.creditoId} (${row.cliente ?? 'cliente'})? Quedará APR y listo para desembolso.`
        : `¿Registrar 1ª aprobación del crédito ${row.creditoId} (${row.cliente ?? 'cliente'})? Pasará a AP1; luego hace falta la 2ª aprobación.`,
      okText: esSegunda ? 'Aprobar definitivo' : '1ª aprobación',
      cancelText: 'Cancelar',
      onOk: () => aprobar.mutateAsync({ creditoId: row.creditoId, opcion }),
    })
  }, [aprobar])

  const confirmarRechazar = useCallback((row: CreditoPorAprobarRow) => {
    credixConfirm({
      title: 'Rechazar solicitud',
      content: `¿Rechazar crédito ${row.creditoId}? Se registrará el rechazo según el flujo de solicitud vigente.`,
      okText: 'Rechazar',
      okButtonProps: { danger: true },
      cancelText: 'Cancelar',
      onOk: () => rechazar.mutateAsync(row.creditoId),
    })
  }, [rechazar])

  const columns: ColumnsType<CreditoPorAprobarRow> = useMemo(
    () => [
      {
        title: 'Crédito',
        dataIndex: 'creditoId',
        width: 96,
        sorter: true,
        render: (id: number) => <span className="credix-id">{id}</span>,
      },
      { title: 'Código', dataIndex: 'codigo', width: 110, sorter: true },
      {
        title: 'Cliente',
        dataIndex: 'cliente',
        ellipsis: true,
        minWidth: 180,
        sorter: true,
        render: (nombre: string | null) => (
          <span className="credito-aprobacion-table__cliente">{nombre ?? '—'}</span>
        ),
      },
      {
        title: 'Documento',
        dataIndex: 'documento',
        width: 132,
        ellipsis: true,
        sorter: true,
        render: (doc: string | null) => (
          <span className="credito-aprobacion-table__doc">{doc?.trim() || '—'}</span>
        ),
      },
      {
        title: 'Monto',
        dataIndex: 'monto',
        width: 118,
        align: 'right',
        sorter: true,
        render: (v: number) => (
          <span className="credito-aprobacion-table__monto">{formatMoney(v)}</span>
        ),
      },
      {
        title: 'Interés',
        dataIndex: 'interes',
        width: 108,
        align: 'right',
        render: formatMoney,
        sorter: true,
      },
      { title: 'Gestor', dataIndex: 'agente', width: 150, ellipsis: true, sorter: true },
      {
        title: 'Estado',
        dataIndex: 'estado',
        width: 120,
        align: 'center',
        render: (estado: string) => {
          const meta = getCreditoEstadoMeta(estado)
          return <Tag color={meta?.color ?? 'default'}>{meta?.label ?? estado}</Tag>
        },
      },
      {
        title: 'Acciones',
        key: 'acciones',
        width: puedeAprobar ? 300 : 190,
        fixed: 'right',
        className: 'credix-col-acciones',
        render: (_, row) => (
          <div className="credito-aprobacion-actions">
            <Tooltip title="Consulta de crédito">
              <Button
                size="small"
                className="credito-aprobacion-actions__btn credito-aprobacion-actions__btn--consulta"
                icon={<FileSearchOutlined />}
                onClick={(e) => {
                  e.stopPropagation()
                  navigate(`/credito/consulta?creditoId=${row.creditoId}`)
                }}
              >
                Consulta
              </Button>
            </Tooltip>
            <Tooltip title="Ficha cliente (PDF)">
              <Button
                size="small"
                className="credito-aprobacion-actions__btn"
                icon={<UserOutlined />}
                onClick={(e) => {
                  e.stopPropagation()
                  void openRptClientePdfInTab(row.personaId)
                    .then(() => message.success('Ficha cliente abierta'))
                    .catch((err: unknown) =>
                      message.error(err instanceof ApiError ? err.message : 'No se pudo abrir la ficha'),
                    )
                }}
              >
                Ficha
              </Button>
            </Tooltip>
            {row.estado === 'CRE' ? (
              <Tooltip title="Completar solicitud y generar para aprobación">
                <Button
                  size="small"
                  type="primary"
                  className="credito-aprobacion-actions__btn credito-aprobacion-actions__btn--aprobar"
                  icon={<PlayCircleOutlined />}
                  onClick={(e) => {
                    e.stopPropagation()
                    navigate(
                      `/credito/nuevo?personaId=${row.personaId}&solicitudCreditoId=${row.creditoId}`,
                    )
                  }}
                >
                  Continuar
                </Button>
              </Tooltip>
            ) : null}
            {puedeAprobar && (row.estado === 'PEN' || row.estado === 'AP1') ? (
              <>
                <Tooltip
                  title={
                    row.estado === 'AP1'
                      ? '2ª aprobación: deja el crédito en APR para desembolso'
                      : '1ª aprobación: deja el crédito en AP1'
                  }
                >
                  <Button
                    size="small"
                    type="primary"
                    className="credito-aprobacion-actions__btn credito-aprobacion-actions__btn--aprobar"
                    icon={<CheckOutlined />}
                    loading={aprobar.isPending}
                    onClick={(e) => {
                      e.stopPropagation()
                      confirmarAprobar(row)
                    }}
                  >
                    {row.estado === 'AP1' ? '2ª aprobación' : '1ª aprobación'}
                  </Button>
                </Tooltip>
                <Tooltip title="Rechazar solicitud">
                  <Button
                    size="small"
                    danger
                    className="credito-aprobacion-actions__btn credito-aprobacion-actions__btn--rechazar"
                    icon={<CloseOutlined />}
                    loading={rechazar.isPending}
                    disabled={row.estado !== 'PEN'}
                    onClick={(e) => {
                      e.stopPropagation()
                      confirmarRechazar(row)
                    }}
                  >
                    Rechazar
                  </Button>
                </Tooltip>
              </>
            ) : null}
          </div>
        ),
      },
    ],
    [navigate, aprobar.isPending, rechazar.isPending, puedeAprobar, confirmarAprobar, confirmarRechazar],
  )

  const onTableChange = (
    pagination: TablePaginationConfig,
    _filters: unknown,
    sorter: unknown,
  ) => {
    setPage(pagination.current ?? 1)
    setPageSize(pagination.pageSize ?? 15)
    const s = sorter as { field?: string; order?: 'ascend' | 'descend' | null }
    if (s.field) {
      setSortField(String(s.field))
      setSortOrder(s.order === 'descend' ? 'desc' : 'asc')
    }
  }

  const total = listQuery.data?.total ?? 0
  const filtrado = buscarAplicado.length > 0
  const haySolicitudesCre = (listQuery.data?.items ?? []).some((r) => r.estado === 'CRE')

  const aprobarStats: CredixStatItem[] = useMemo(() => {
    const rows = listQuery.data?.items ?? []
    const monto = sumMoney(rows.map((r) => r.monto ?? 0))
    return [
      {
        value: total,
        label: filtrado ? 'Coincidencias' : 'Pendientes (total)',
        tone: 'green',
      },
      { value: formatMoney(monto), label: 'Monto en página' },
      { value: page, label: 'Página' },
    ]
  }, [listQuery.data, page, total, filtrado])

  const selected = useMemo(
    () => listQuery.data?.items.find((r) => r.creditoId === selectedId) ?? null,
    [listQuery.data, selectedId],
  )

  const aplicarBusqueda = () => {
    setPage(1)
    if (!buscarResuelto.terminoCorto) {
      void listQuery.refetch()
    }
  }

  return (
    <CredixCrudPage
      className="credito-aprobacion-page credix-page--stats-3"
      title="Créditos por aprobar"
      subtitle={undefined}
      panelTitle="CREDITOS POR APROBAR"
      breadcrumb={[
        { title: <Link to="/inicio">Inicio</Link> },
        { title: <Link to="/credito">Crédito</Link> },
        { title: 'Aprobar créditos' },
      ]}
      stats={aprobarStats}
      toolbar={
        <AprobarSearchToolbar
          value={buscar}
          onChange={(v) => {
            setBuscar(v)
            setPage(1)
          }}
          onSearch={aplicarBusqueda}
          loading={listQuery.isFetching}
          terminos={buscarResuelto.terminos}
          terminoCorto={buscarResuelto.terminoCorto}
          filtrado={filtrado}
          totalFiltrado={filtrado ? total : undefined}
          onRefresh={() => void listQuery.refetch()}
        />
      }
    >
      {listQuery.isError ? (
        <Alert
          type="error"
          showIcon
          style={{ marginBottom: 16 }}
          message={
            listQuery.error instanceof ApiError
              ? listQuery.error.message
              : 'Error al cargar el listado'
          }
        />
      ) : null}

      {!puedeAprobar ? (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 16 }}
          message="Tu usuario puede consultar esta bandeja, pero solo APROBADOR o ADMINISTRADOR puede aprobar o rechazar."
        />
      ) : null}

      {haySolicitudesCre ? (
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 16 }}
          message="Hay solicitudes CRE: use Continuar para pasarlas a PEN."
        />
      ) : null}

      <CredixQueue
        emptyDetail="Seleccione un crédito"
        detail={
          selected ? (
            <div>
              <p style={{ margin: '0 0 8px', fontWeight: 700 }}>{selected.cliente ?? selected.codigo}</p>
              <p style={{ margin: '0 0 4px' }}>S/ {formatMoney(selected.monto)}</p>
              <p style={{ margin: '0 0 12px', color: 'var(--credix-text-muted)' }}>
                {selected.agente ?? 'Sin gestor'} · {selected.estado}
              </p>
              <Button
                type="primary"
                onClick={() => navigate(`/credito/consulta?creditoId=${selected.creditoId}`)}
              >
                Abrir consulta
              </Button>
            </div>
          ) : undefined
        }
        list={(
      <CredixDataTable<CreditoPorAprobarRow>
        mode="operacion"
        className="credito-aprobacion-table"
        rowKey="creditoId"
        columns={columns}
        dataSource={listQuery.data?.items ?? []}
        loading={listQuery.isLoading}
        scroll={{ x: 1180 }}
        pagination={{
          current: page,
          pageSize,
          total,
          showSizeChanger: true,
          pageSizeOptions: [...PAGE_SIZES],
          showTotal: (t) =>
            filtrado ? `${t} coincidencia(s)` : `${t} crédito(s) pendiente(s)`,
        }}
        onChange={onTableChange}
        onRow={(row) => ({
          onClick: () => setSelectedId(row.creditoId),
          onDoubleClick: () =>
            navigate(`/credito/consulta?creditoId=${row.creditoId}`),
        })}
        locale={{
          emptyText: listQuery.isLoading ? (
            'Cargando créditos…'
          ) : (
            <AprobarTableEmpty
              buscando={filtrado || buscarResuelto.terminoCorto}
              terminoCorto={buscarResuelto.terminoCorto}
            />
          ),
        }}
      />
        )}
      />
    </CredixCrudPage>
  )
}
