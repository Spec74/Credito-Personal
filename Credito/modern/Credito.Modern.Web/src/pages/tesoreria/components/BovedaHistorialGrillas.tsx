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
import { matchesSearchText } from '../../../utils/normalizeSearch'
import { TipoPagoCell } from './TipoPagoBrand'
import {
  cajasPendientesTre,
  etiquetaCodOperacion,
  etiquetaTipoBoveda,
  netoSesion,
  resumenMovimientos,
} from './bovedaHistorialModel'

type Props = {
  oficinaId: number
  /** Oficina del JWT (para no pasar bovedaAbiertaId al consultar otra sede). */
  oficinaSesionId: number
  bovedaAbiertaId?: number
  /** Central + Administrador: selector de sede. */
  puedeElegirSede?: boolean
  onOficinaChange?: (oficinaId: number) => void
  sedeNombre?: string
}

type HistorialSection = 'cierres' | 'movimientos' | 'cajas'

const CAJAS_PAGE_SIZE = 20
const CIERRES_PAGE_SIZE = 20

const SECTIONS: { key: HistorialSection; label: string }[] = [
  { key: 'cierres', label: 'Sesiones' },
  { key: 'movimientos', label: 'Movimientos' },
  { key: 'cajas', label: 'Cajas del día' },
]

function haystackMov(row: RptMovimientoBovedaRow): string {
  return [
    row.movimientoBovedaId,
    formatFecha(row.fechaReg),
    row.codOperacion,
    etiquetaCodOperacion(row.codOperacion),
    row.glosa,
    row.tipoPago,
    row.agente,
    row.entrada,
    row.salida,
  ]
    .filter((v) => v != null && v !== '')
    .join(' ')
}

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
  sedeNombre,
}: Props) {
  const [section, setSection] = useState<HistorialSection>('cierres')
  const [query, setQuery] = useState('')
  const [filtroCod, setFiltroCod] = useState<string | undefined>()
  const [filtroMedio, setFiltroMedio] = useState<string | undefined>()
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
    setSelectedId(oficinaId === oficinaSesionId ? bovedaAbiertaId : undefined)
    setSection('cierres')
  }, [oficinaId, oficinaSesionId, bovedaAbiertaId])

  const historial = useQuery({
    queryKey: ['boveda-listar', oficinaId, page, CIERRES_PAGE_SIZE],
    queryFn: () => listarBovedasHistorial(oficinaId, page, CIERRES_PAGE_SIZE),
    enabled: oficinaId > 0 && secondaryReady,
  })

  const bovedaId = selectedId ?? historial.data?.rows[0]?.bovedaId
  const sesionSeleccionada = useMemo(
    () => (historial.data?.rows ?? []).find((r) => r.bovedaId === bovedaId),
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
    return rows.filter((row) => matchesSearchText(haystackMov(row), query))
  }, [movimientos.data, query, filtroCod, filtroMedio])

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
      title: 'Responsable',
      dataIndex: 'agente',
      width: 140,
      ellipsis: true,
      render: (v: string | null) => v?.trim() || '—',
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
      ? 'Buscar glosa, medio, responsable…'
      : section === 'cierres'
        ? 'Nº de bóveda, principal/temporal…'
        : 'Caja o responsable…'

  return (
    <div className="boveda-historial">
      <div className="boveda-historial-contexto">
        <div className="boveda-historial-contexto__main">
          {puedeElegirSede ? (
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
          ) : sedeNombre ? (
            <p className="boveda-historial-sede-fija">
              Sede: <strong>{sedeNombre}</strong>
            </p>
          ) : null}

          {sesionSeleccionada ? (
            <p className="boveda-historial-sesion">
              Sesión #{sesionSeleccionada.bovedaId} ·{' '}
              {etiquetaTipoBoveda(sesionSeleccionada.tipo)} ·{' '}
              {sesionSeleccionada.indCierre ? 'Cerrada' : 'Abierta'} ·{' '}
              {formatFecha(sesionSeleccionada.fechaIniOperacion)}
              {sesionSeleccionada.fechaFinOperacion
                ? ` → ${formatFecha(sesionSeleccionada.fechaFinOperacion)}`
                : ' → hoy'}
            </p>
          ) : (
            <p className="boveda-historial-sesion boveda-historial-sesion--hint">
              Elija una sesión en la pestaña Sesiones para ver movimientos y cajas.
            </p>
          )}
        </div>

        {sesionSeleccionada ? (
          <ul className="boveda-historial-kpis" aria-label="Resumen de la sesión">
            <li>
              <span>Saldo ini.</span>
              <strong translate="no">{formatMoney(sesionSeleccionada.saldoInicial)}</strong>
            </li>
            <li>
              <span>Entradas</span>
              <strong className="boveda-historial-monto--in" translate="no">
                {formatMoney(sesionSeleccionada.entradas)}
              </strong>
            </li>
            <li>
              <span>Salidas</span>
              <strong className="boveda-historial-monto--out" translate="no">
                {formatMoney(sesionSeleccionada.salidas)}
              </strong>
            </li>
            <li>
              <span>Neto</span>
              <strong
                className={
                  netoSesion(sesionSeleccionada) < 0
                    ? 'boveda-historial-monto--out'
                    : 'boveda-historial-monto--in'
                }
                translate="no"
              >
                {formatMoney(netoSesion(sesionSeleccionada))}
              </strong>
            </li>
            <li>
              <span>Saldo final</span>
              <strong translate="no">{formatMoney(sesionSeleccionada.saldoFinal)}</strong>
            </li>
          </ul>
        ) : null}
      </div>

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
        <Input
          allowClear
          prefix={<SearchOutlined aria-hidden />}
          placeholder={placeholder}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="boveda-historial-search"
          aria-label="Buscar en el historial"
        />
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
          <ul className="boveda-historial-kpis boveda-historial-kpis--compact" aria-label="Totales filtrados">
            <li>
              <span>Movs.</span>
              <strong>{kpisMov.cantidad}</strong>
            </li>
            <li>
              <span>Σ entradas</span>
              <strong className="boveda-historial-monto--in" translate="no">
                {formatMoney(kpisMov.entradas)}
              </strong>
            </li>
            <li>
              <span>Σ salidas</span>
              <strong className="boveda-historial-monto--out" translate="no">
                {formatMoney(kpisMov.salidas)}
              </strong>
            </li>
            <li>
              <span>Neto</span>
              <strong
                className={
                  kpisMov.neto < 0
                    ? 'boveda-historial-monto--out'
                    : 'boveda-historial-monto--in'
                }
                translate="no"
              >
                {formatMoney(kpisMov.neto)}
              </strong>
            </li>
          </ul>
          <div className="boveda-historial-filtros">
            <Select
              allowClear
              placeholder="Tipo de movimiento"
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
          {kpisMov.porCodigo.length > 0 ? (
            <div className="boveda-historial-chips" aria-label="Desglose por tipo">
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
          {pendientesTre} caja(s) aún no retornaron saldo a bóveda (pendiente TRE).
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
          {cajas.data && (cajas.data.totalSaldoInicial != null || cajas.data.totalSaldoFinal != null) ? (
            <p className="boveda-historial-totales-caja" translate="no">
              Totales página: ini. {formatMoney(cajas.data.totalSaldoInicial ?? 0)} · final{' '}
              {formatMoney(cajas.data.totalSaldoFinal ?? 0)}
            </p>
          ) : null}
        </>
      ) : null}
    </div>
  )
}
