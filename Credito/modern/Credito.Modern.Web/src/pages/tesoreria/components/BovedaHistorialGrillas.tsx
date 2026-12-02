import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Button, Input, Select, Tag, Tooltip } from 'antd'
import {
  DownloadOutlined,
  SearchOutlined,
} from '@ant-design/icons'
import type { ColumnsType } from 'antd/es/table'
import {
  downloadMovimientoBovedaTicketPdf,
  downloadRptMovimientoBovedaCsv,
  downloadRptMovimientoBovedaPdf,
  fetchRptMovimientoBoveda,
  listarBovedasHistorial,
  type BovedaListadoRow,
  type RptMovimientoBovedaRow,
} from '../../../api/boveda'
import {
  fetchSaldosCajaDiarioBoveda,
  type SaldoCajaSesionRow,
} from '../../../api/saldosCaja'
import { CredixDataTable } from '../../../components/credix'
import { OficinaSelect } from '../../../components/reportes/ReporteFiltrosMaestros'
import { useSecondaryDataReady } from '../../../hooks/useSecondaryDataReady'
import { formatFecha, formatFechaHora } from '../../../utils/formatFecha'
import { formatMoney } from '../../../utils/formatMoney'
import { matchesSearchText, normalizeSearchText } from '../../../utils/normalizeSearch'
import { TipoPagoCell } from './TipoPagoBrand'
import {
  cajasPendientesTre,
  etiquetaCodOperacion,
  etiquetaTipoBoveda,
  matchMovimientoBusqueda,
  netoSesion,
  nombreResponsableMov,
  responsablesUnicos,
  resumenMovimientos,
} from './bovedaHistorialModel'

type Props = {
  oficinaId: number
  oficinaSesionId: number
  bovedaAbiertaId?: number
  puedeElegirSede?: boolean
  onOficinaChange?: (oficinaId: number) => void
}

type HistorialSection = 'cierres' | 'movimientos' | 'cajas'

const CAJAS_PAGE_SIZE = 20
const CIERRES_PAGE_SIZE = 20

const SECTIONS: { key: HistorialSection; label: string }[] = [
  { key: 'cierres', label: 'Sesiones' },
  { key: 'movimientos', label: 'Movimientos' },
  { key: 'cajas', label: 'Cajas del día' },
]

function haystackCierre(row: BovedaListadoRow): string {
  return [
    row.bovedaId,
    row.tipo,
    etiquetaTipoBoveda(row.tipo),
    formatFecha(row.fechaIniOperacion),
    row.fechaFinOperacion ? formatFecha(row.fechaFinOperacion) : '',
    row.indCierre ? 'cerrada si' : 'abierta no',
    row.saldoInicial,
    row.saldoFinal,
  ]
    .filter((v) => v != null && v !== '')
    .join(' ')
}

function haystackCaja(row: SaldoCajaSesionRow): string {
  return [
    row.id,
    row.caja,
    row.usuario,
    row.indCierre ? 'cerrado si' : 'abierto no',
    row.transBoveda ? 'boveda si' : 'pendiente tre',
    formatFecha(row.fechaIniOperacion),
    row.fechaFinOperacion ? formatFecha(row.fechaFinOperacion) : '',
    row.saldoInicial,
    row.saldoFinal,
  ]
    .filter((v) => v != null && v !== '')
    .join(' ')
}

export function BovedaHistorialGrillas({
  oficinaId,
  oficinaSesionId,
  bovedaAbiertaId,
  puedeElegirSede = false,
  onOficinaChange,
}: Props) {
  const vistaRed = puedeElegirSede
  const [section, setSection] = useState<HistorialSection>(() =>
    !vistaRed && bovedaAbiertaId ? 'movimientos' : 'cierres',
  )
  const [query, setQuery] = useState('')
  const [filtroCod, setFiltroCod] = useState<string | undefined>()
  const [filtroMedio, setFiltroMedio] = useState<string | undefined>()
  const [filtroResponsable, setFiltroResponsable] = useState<string | undefined>()
  const [page, setPage] = useState(1)
  const [cajasPage, setCajasPage] = useState(1)
  const mismaSede = oficinaId === oficinaSesionId
  const [selectedId, setSelectedId] = useState<number | undefined>(
    mismaSede ? bovedaAbiertaId : undefined,
  )
  const secondaryReady = useSecondaryDataReady(oficinaId > 0)

  useEffect(() => {
    setPage(1)
    setCajasPage(1)
    setQuery('')
    setFiltroCod(undefined)
    setFiltroMedio(undefined)
    setFiltroResponsable(undefined)
    const misma = oficinaId === oficinaSesionId
    setSelectedId(misma ? bovedaAbiertaId : undefined)
    setSection(!vistaRed && misma && bovedaAbiertaId ? 'movimientos' : 'cierres')
  }, [oficinaId, oficinaSesionId, bovedaAbiertaId, vistaRed])

  const historial = useQuery({
    queryKey: ['boveda-listar', oficinaId, page, CIERRES_PAGE_SIZE],
    queryFn: () => listarBovedasHistorial(oficinaId, page, CIERRES_PAGE_SIZE),
    enabled: oficinaId > 0 && secondaryReady,
  })

  const bovedaId = selectedId
  const sesionSeleccionada = useMemo(
    () =>
      bovedaId == null
        ? undefined
        : (historial.data?.rows ?? []).find((r) => r.bovedaId === bovedaId),
    [historial.data?.rows, bovedaId],
  )

  const movimientos = useQuery({
    queryKey: ['rpt-movimiento-boveda', bovedaId],
    queryFn: () => fetchRptMovimientoBoveda(bovedaId!),
    enabled: !!bovedaId && secondaryReady,
  })

  const cajas = useQuery({
    queryKey: ['saldos-caja-diario-boveda', oficinaId, bovedaId, cajasPage],
    queryFn: () =>
      fetchSaldosCajaDiarioBoveda(oficinaId, bovedaId!, {
        page: cajasPage,
        pageSize: CAJAS_PAGE_SIZE,
      }),
    enabled: oficinaId > 0 && !!bovedaId && secondaryReady,
    placeholderData: keepPreviousData,
  })

  const codOptions = useMemo(() => {
    const set = new Set<string>()
    for (const row of movimientos.data ?? []) {
      const c = (row.codOperacion ?? '').trim().toUpperCase()
      if (c) set.add(c)
    }
    return [...set].sort().map((c) => ({
      value: c,
      label: `${c} · ${etiquetaCodOperacion(c)}`,
    }))
  }, [movimientos.data])

  const medioOptions = useMemo(() => {
    const set = new Set<string>()
    for (const row of movimientos.data ?? []) {
      const m = (row.tipoPago ?? '').trim()
      if (m) set.add(m)
    }
    return [...set].sort().map((m) => ({ value: m, label: m }))
  }, [movimientos.data])

  const cierres = useMemo(() => {
    const rows = historial.data?.rows ?? []
    return rows.filter((row) => matchesSearchText(haystackCierre(row), query))
  }, [historial.data?.rows, query])

  const responsablesOpts = useMemo(
    () => responsablesUnicos(movimientos.data ?? []),
    [movimientos.data],
  )

  const movs = useMemo(() => {
    let rows = movimientos.data ?? []
    if (filtroCod) {
      rows = rows.filter(
        (r) => (r.codOperacion ?? '').trim().toUpperCase() === filtroCod,
      )
    }
    if (filtroMedio) {
      rows = rows.filter((r) => (r.tipoPago ?? '').trim() === filtroMedio)
    }
    if (filtroResponsable) {
      const key = normalizeSearchText(filtroResponsable)
      rows = rows.filter(
        (r) => normalizeSearchText(nombreResponsableMov(r)) === key,
      )
    }
    return rows.filter((row) => matchMovimientoBusqueda(row, query))
  }, [
    movimientos.data,
    query,
    filtroCod,
    filtroMedio,
    filtroResponsable,
  ])

  const kpisMov = useMemo(() => resumenMovimientos(movs), [movs])

  const cajasFiltradas = useMemo(() => {
    const rows = cajas.data?.rows ?? []
    return rows.filter((row) => matchesSearchText(haystackCaja(row), query))
  }, [cajas.data?.rows, query])

  const pendientesTre = cajasPendientesTre(cajas.data?.rows ?? [])

  const colsBoveda: ColumnsType<BovedaListadoRow> = [
    { title: 'Nº', dataIndex: 'bovedaId', width: 70 },
    {
      title: 'Sesión',
      dataIndex: 'tipo',
      width: 110,
      render: (v: string, row) => (
        <span className="boveda-historial-tipo">
          {etiquetaTipoBoveda(v)}
          {!row.indCierre ? (
            <Tag color="processing" style={{ marginInlineStart: 6 }}>
              Abierta
            </Tag>
          ) : (
            <Tag style={{ marginInlineStart: 6 }}>Cerrada</Tag>
          )}
        </span>
      ),
    },
    {
      title: 'Inicio',
      dataIndex: 'fechaIniOperacion',
      width: 110,
      render: (v: string) => formatFecha(v),
    },
    {
      title: 'Fin',
      dataIndex: 'fechaFinOperacion',
      width: 110,
      render: (v: string | null) => (v ? formatFecha(v) : '—'),
    },
    {
      title: 'Saldo ini.',
      dataIndex: 'saldoInicial',
      render: formatMoney,
      align: 'right',
    },
    {
      title: 'Entradas',
      dataIndex: 'entradas',
      render: formatMoney,
      align: 'right',
    },
    {
      title: 'Salidas',
      dataIndex: 'salidas',
      render: formatMoney,
      align: 'right',
    },
    {
      title: 'Neto',
      key: 'neto',
      align: 'right',
      width: 110,
      render: (_, row) => {
        const n = netoSesion(row)
        return (
          <span className={n < 0 ? 'boveda-historial-monto--out' : 'boveda-historial-monto--in'}>
            {formatMoney(n)}
          </span>
        )
      },
    },
    {
      title: 'Saldo final',
      dataIndex: 'saldoFinal',
      render: formatMoney,
      align: 'right',
    },
    {
      title: '',
      key: 'reporte',
      width: 96,
      fixed: 'right',
      render: (_, row) => (
        <Button
          size="small"
          type="link"
          onClick={(e) => {
            e.stopPropagation()
            void downloadRptMovimientoBovedaPdf(row.bovedaId)
          }}
        >
          PDF
        </Button>
      ),
    },
  ]

  const colsMov: ColumnsType<RptMovimientoBovedaRow> = [
    {
      title: 'Fecha',
      dataIndex: 'fechaReg',
      width: 128,
      render: (v: string) => formatFechaHora(v),
    },
    {
      title: 'Movimiento',
      dataIndex: 'codOperacion',
      width: 200,
      render: (v: string | null) => {
        const cod = (v ?? '').trim().toUpperCase()
        return (
          <Tooltip title={cod || undefined}>
            <span className="boveda-historial-op">
              {cod ? <span className="boveda-historial-op__cod">{cod}</span> : null}
              <span className="boveda-historial-op__label">
                {etiquetaCodOperacion(v)}
              </span>
            </span>
          </Tooltip>
        )
      },
    },
    {
      title: 'Medio',
      dataIndex: 'tipoPago',
      width: 160,
      render: (v: string) => <TipoPagoCell tipoPago={v} />,
    },
    { title: 'Detalle', dataIndex: 'glosa', ellipsis: true },
    {
      title: 'Registró',
      key: 'usuarioReg',
      width: 150,
      ellipsis: true,
      render: (_, row) => {
        const nombre = nombreResponsableMov(row)
        const caja = row.agenteCaja?.trim()
        const reg = row.usuarioReg?.trim()
        if (!nombre) return '—'
        return (
          <Tooltip
            title={
              caja && reg && caja !== reg
                ? `Registró: ${reg} · Caja: ${caja}`
                : undefined
            }
          >
            <span>{nombre}</span>
          </Tooltip>
        )
      },
    },
    {
      title: 'Entrada',
      dataIndex: 'entrada',
      align: 'right',
      width: 110,
      render: (v) =>
        v != null && Number(v) > 0 ? (
          <span className="boveda-historial-monto--in">{formatMoney(v)}</span>
        ) : (
          '—'
        ),
    },
    {
      title: 'Salida',
      dataIndex: 'salida',
      align: 'right',
      width: 110,
      render: (v) =>
        v != null && Number(v) > 0 ? (
          <span className="boveda-historial-monto--out">{formatMoney(v)}</span>
        ) : (
          '—'
        ),
    },
    {
      title: '',
      key: 'pdf',
      width: 72,
      render: (_, row) => (
        <Button
          size="small"
          onClick={(e) => {
            e.stopPropagation()
            void downloadMovimientoBovedaTicketPdf(row.movimientoBovedaId)
          }}
        >
          Ticket
        </Button>
      ),
    },
  ]

  const colsCaja: ColumnsType<SaldoCajaSesionRow> = [
    { title: 'Nro', dataIndex: 'id', width: 70 },
    { title: 'Caja', dataIndex: 'caja', ellipsis: true },
    { title: 'Responsable', dataIndex: 'usuario', ellipsis: true },
    {
      title: 'Inicio',
      dataIndex: 'fechaIniOperacion',
      width: 110,
      render: (v: string) => formatFecha(v),
    },
    {
      title: 'Fin',
      dataIndex: 'fechaFinOperacion',
      width: 110,
      render: (v: string | null) => (v ? formatFecha(v) : '—'),
    },
    {
      title: 'Saldo ini.',
      dataIndex: 'saldoInicial',
      render: formatMoney,
      align: 'right',
    },
    {
      title: 'Saldo final',
      dataIndex: 'saldoFinal',
      render: formatMoney,
      align: 'right',
    },
    {
      title: 'Estado',
      key: 'estado',
      width: 160,
      render: (_, row) => (
        <span className="boveda-historial-caja-tags">
          <Tag color={row.indCierre ? 'default' : 'processing'}>
            {row.indCierre ? 'Cerrada' : 'Abierta'}
          </Tag>
          <Tag color={row.transBoveda ? 'success' : 'warning'}>
            {row.transBoveda ? 'En bóveda' : 'Pendiente TRE'}
          </Tag>
        </span>
      ),
    },
  ]

  const placeholder =
    section === 'movimientos'
      ? 'Glosa, medio, quien registró…'
      : section === 'cierres'
        ? 'Nº sesión, principal/temporal…'
        : 'Caja o responsable…'

  return (
    <div className="boveda-historial">
      {(vistaRed || sesionSeleccionada || bovedaId) ? (
        <div className="boveda-historial-contexto">
          {vistaRed ? (
            <label className="boveda-historial-sede">
              <span>Sede</span>
              <OficinaSelect
                size="middle"
                value={oficinaId}
                onChange={(v) => {
                  if (v != null && v > 0) onOficinaChange?.(v)
                }}
              />
            </label>
          ) : null}
          {sesionSeleccionada ? (
            <p className="boveda-historial-sesion">
              #{sesionSeleccionada.bovedaId} · {etiquetaTipoBoveda(sesionSeleccionada.tipo)} ·{' '}
              {sesionSeleccionada.indCierre ? 'Cerrada' : 'Abierta'} ·{' '}
              {formatFecha(sesionSeleccionada.fechaIniOperacion)}
              {sesionSeleccionada.fechaFinOperacion
                ? ` → ${formatFecha(sesionSeleccionada.fechaFinOperacion)}`
                : ''}
            </p>
          ) : bovedaId ? (
            <p className="boveda-historial-sesion">Sesión #{bovedaId}</p>
          ) : null}
        </div>
      ) : null}

      <div className="boveda-historial-toolbar">
        <nav className="boveda-historial-tabs" aria-label="Historial de bóveda" translate="no">
          {SECTIONS.map((item) => (
            <button
              key={item.key}
              type="button"
              className={
                item.key === section
                  ? 'boveda-historial-tabs__btn is-active'
                  : 'boveda-historial-tabs__btn'
              }
              aria-current={item.key === section ? 'true' : undefined}
              onClick={() => setSection(item.key)}
            >
              {item.label}
            </button>
          ))}
        </nav>
        <div className="boveda-historial-search-pro">
          <Input
            allowClear
            size="middle"
            prefix={<SearchOutlined aria-hidden />}
            placeholder={placeholder}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="boveda-historial-search"
            aria-label="Buscar en el historial"
          />
          {query.trim() || filtroResponsable || filtroCod || filtroMedio ? (
            <span className="boveda-historial-count" aria-live="polite">
              {section === 'movimientos'
                ? `${movs.length} de ${movimientos.data?.length ?? 0}`
                : section === 'cierres'
                  ? `${cierres.length} de ${historial.data?.rows.length ?? 0}`
                  : `${cajasFiltradas.length} de ${cajas.data?.rows.length ?? 0}`}
            </span>
          ) : null}
        </div>
        {bovedaId ? (
          <div className="boveda-historial-exports">
            <Button
              size="small"
              icon={<DownloadOutlined />}
              onClick={() => void downloadRptMovimientoBovedaPdf(bovedaId)}
            >
              PDF
            </Button>
            <Button
              size="small"
              onClick={() => void downloadRptMovimientoBovedaCsv(bovedaId)}
            >
              CSV
            </Button>
            <Link
              to={`/tesoreria/movimiento-boveda?bovedaId=${bovedaId}`}
              className="boveda-historial-informe"
            >
              Informe
            </Link>
          </div>
        ) : null}
      </div>

      {section === 'movimientos' && bovedaId ? (
        <div className="boveda-historial-mov-tools">
          <div className="boveda-historial-filtros">
            <Select
              allowClear
              showSearch
              optionFilterProp="label"
              placeholder="Quien registró"
              options={responsablesOpts}
              value={filtroResponsable}
              onChange={(v) => setFiltroResponsable(v)}
              className="boveda-historial-filtro boveda-historial-filtro--responsable"
            />
            <Select
              allowClear
              placeholder="Tipo"
              options={codOptions}
              value={filtroCod}
              onChange={(v) => setFiltroCod(v)}
              className="boveda-historial-filtro"
            />
            <Select
              allowClear
              placeholder="Medio"
              options={medioOptions}
              value={filtroMedio}
              onChange={(v) => setFiltroMedio(v)}
              className="boveda-historial-filtro"
            />
          </div>
          {kpisMov.porCodigo.length > 1 ? (
            <div className="boveda-historial-chips" aria-label="Filtrar por tipo">
              {kpisMov.porCodigo.slice(0, 6).map((c) => (
                <button
                  key={c.codigo}
                  type="button"
                  className={
                    filtroCod === c.codigo
                      ? 'boveda-historial-chip is-active'
                      : 'boveda-historial-chip'
                  }
                  onClick={() =>
                    setFiltroCod((prev) => (prev === c.codigo ? undefined : c.codigo))
                  }
                >
                  {c.codigo} · {c.cantidad}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      {section === 'cajas' && pendientesTre > 0 ? (
        <p className="boveda-historial-alerta">
          {pendientesTre} caja(s) pendiente(s) de TRE.
        </p>
      ) : null}

      {section === 'cierres' ? (
        <CredixDataTable<BovedaListadoRow>
          mode="operacion"
          rowKey="bovedaId"
          size="small"
          columns={colsBoveda}
          dataSource={cierres}
          loading={historial.isLoading || !secondaryReady}
          rowSelection={{
            type: 'radio',
            selectedRowKeys: bovedaId ? [bovedaId] : [],
            onChange: (keys) => {
              setSelectedId(keys[0] as number)
              setSection('movimientos')
            },
          }}
          onRow={(row) => ({
            onClick: () => {
              setSelectedId(row.bovedaId)
              setSection('movimientos')
            },
          })}
          pagination={{
            current: page,
            pageSize: CIERRES_PAGE_SIZE,
            total: historial.data?.total ?? 0,
            showSizeChanger: false,
            onChange: setPage,
          }}
          locale={{ emptyText: 'Sin sesiones de bóveda en esta sede' }}
        />
      ) : null}

      {section === 'movimientos' ? (
        <CredixDataTable
          mode="operacion"
          rowKey="movimientoBovedaId"
          size="small"
          columns={colsMov}
          dataSource={movs}
          loading={movimientos.isLoading || !secondaryReady}
          pagination={{ pageSize: 12, showSizeChanger: true }}
          locale={{
            emptyText: bovedaId
              ? 'Sin movimientos en esta sesión'
              : 'Elija una sesión en Sesiones',
          }}
        />
      ) : null}

      {section === 'cajas' ? (
        <>
          <CredixDataTable
            mode="operacion"
            rowKey="id"
            size="small"
            columns={colsCaja}
            dataSource={cajasFiltradas}
            loading={cajas.isFetching || !secondaryReady}
            pagination={{
              current: cajasPage,
              pageSize: CAJAS_PAGE_SIZE,
              total: cajas.data?.totalRecords ?? 0,
              showSizeChanger: false,
              onChange: setCajasPage,
            }}
            locale={{ emptyText: 'Sin cajas vinculadas a esta sesión' }}
          />
        </>
      ) : null}
    </div>
  )
}
