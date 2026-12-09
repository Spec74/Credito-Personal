import { useDeferredValue, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Alert, Button, Input, Select, Skeleton, Space, Tooltip, Typography } from 'antd'
import { ReloadOutlined } from '@ant-design/icons'
import dayjs, { type Dayjs } from 'dayjs'
import {
  fetchControlCobranzaDiaria,
  fetchControlCobranzaPermisos,
  type ControlCobranzaCelda,
  type ControlCobranzaFiltroEstado,
  type ControlCobranzaFila,
} from '../../api/controlCobranzaDiaria'
import { ApiError } from '../../api/errors'
import {
  CredixDatePicker,
  CredixFilterBar,
  CredixPage,
  CredixPanel,
} from '../../components/credix'
import { GestorSelect } from '../../components/reportes/ReporteFiltrosMaestros'
import { useEsCentral } from '../../hooks/useEsCentral'
import { formatMoney } from '../../utils/formatMoney'
import { ControlCobranzaAlertasPanel } from './ControlCobranzaAlertasPanel'
import '../../styles/control-cobranza-diaria.css'

const { Text } = Typography

type VentanaDias = 7 | 15 | 26

function claseCelda(estado: string): string {
  const e = (estado || '').toUpperCase()
  if (e === 'VERDE') return 'ccd-cell ccd-cell--verde'
  if (e === 'AZUL') return 'ccd-cell ccd-cell--azul'
  if (e === 'AMARILLO') return 'ccd-cell ccd-cell--amarillo'
  if (e === 'ROJO') return 'ccd-cell ccd-cell--rojo'
  if (e === 'PENDIENTE') return 'ccd-cell ccd-cell--pendiente'
  return 'ccd-cell ccd-cell--gris'
}

function textoCelda(c: ControlCobranzaCelda): string {
  const e = (c.estado || '').toUpperCase()
  if (e === 'GRIS') return '·'
  if (c.aplicado != null && c.aplicado > 0) return String(Math.round(c.aplicado))
  if (e === 'ROJO' || e === 'PENDIENTE') return '0'
  return '—'
}

function tipCelda(c: ControlCobranzaCelda): string {
  const parts = [
    `Estado: ${c.estado}`,
    c.cuota != null ? `Cuota: ${formatMoney(c.cuota)}` : null,
    c.aplicado != null ? `Aplicado: ${formatMoney(c.aplicado)}` : null,
    c.pendiente != null ? `Pendiente: ${formatMoney(c.pendiente)}` : null,
    c.fechaPago ? `Pago: ${dayjs(c.fechaPago).format('DD/MM/YYYY')}${c.horaPago ? ` ${c.horaPago}` : ''}` : null,
  ]
  return parts.filter(Boolean).join(' · ')
}

function filaCoincideFiltro(f: ControlCobranzaFila, filtro: ControlCobranzaFiltroEstado, fechaCorte: string): boolean {
  if (filtro === 'TODOS') return true
  const celdaCorte = f.celdas.find((c) => c.fecha === fechaCorte)
  const est = (celdaCorte?.estado || '').toUpperCase()
  if (filtro === 'CUBIERTA') return est === 'VERDE' || est === 'AZUL'
  if (filtro === 'PARCIAL') return est === 'AMARILLO'
  if (filtro === 'SIN_PAGO') return est === 'ROJO' || est === 'PENDIENTE'
  if (filtro === 'RACHA_3') return f.rachaIncumplimiento >= 3
  if (filtro === 'ATRASO') return f.atrasoAcumulado > 0
  return true
}

export function ControlCobranzaDiariaPage() {
  const { esCentral, oficinas } = useEsCentral()
  const [fechaCorte, setFechaCorte] = useState<Dayjs>(() => dayjs())
  const [ventana, setVentana] = useState<VentanaDias>(7)
  const [oficinaId, setOficinaId] = useState<number | undefined>(undefined)
  const [gestorId, setGestorId] = useState<number | undefined>(undefined)
  const [filtroEstado, setFiltroEstado] = useState<ControlCobranzaFiltroEstado>('TODOS')
  const [buscar, setBuscar] = useState('')
  const buscarDeferred = useDeferredValue(buscar.trim().toLowerCase())

  const permisos = useQuery({
    queryKey: ['control-cobranza-permisos'],
    queryFn: fetchControlCobranzaPermisos,
    staleTime: 5 * 60_000,
  })

  const fechaCorteIso = fechaCorte.format('YYYY-MM-DD')
  const fechaIniIso = fechaCorte.subtract(ventana - 1, 'day').format('YYYY-MM-DD')
  const alcanceRed = permisos.data?.alcanceRed === true && esCentral
  // Encargado: siempre su sede. Central: sede elegida o toda la red (sin filtro).
  const oficinaGestoresId = alcanceRed
    ? oficinaId
    : permisos.data?.oficinaId != null && permisos.data.oficinaId >= 1
      ? permisos.data.oficinaId
      : undefined

  const dataQuery = useQuery({
    queryKey: [
      'control-cobranza-diaria',
      fechaCorteIso,
      fechaIniIso,
      ventana,
      oficinaId ?? 0,
      gestorId ?? 0,
    ],
    queryFn: () =>
      fetchControlCobranzaDiaria({
        fechaCorte: fechaCorteIso,
        fechaIni: fechaIniIso,
        fechaFin: fechaCorteIso,
        dias: ventana,
        oficinaId,
        gestorId,
      }),
    enabled: permisos.data?.puedeConsultar === true,
  })

  const filasFiltradas = useMemo(() => {
    const rows = dataQuery.data?.filas ?? []
    const corte = dataQuery.data?.fechaCorte ?? fechaCorteIso
    return rows.filter((f) => {
      if (!filaCoincideFiltro(f, filtroEstado, corte)) return false
      if (!buscarDeferred) return true
      const blob = `${f.cliente} ${f.documento ?? ''} ${f.creditoId} ${f.gestor ?? ''}`.toLowerCase()
      return blob.includes(buscarDeferred)
    })
  }, [dataQuery.data, filtroEstado, buscarDeferred, fechaCorteIso])

  const kpis = dataQuery.data?.kpis

  if (permisos.isLoading) {
    return (
      <CredixPage title="Control cobranza diaria" breadcrumb={[{ title: <Link to="/inicio">Inicio</Link> }, { title: 'Cobranzas' }, { title: 'Control diario' }]}>
        <Skeleton active paragraph={{ rows: 6 }} />
      </CredixPage>
    )
  }

  if (permisos.isError || permisos.data?.puedeConsultar === false) {
    return (
      <CredixPage title="Control cobranza diaria" breadcrumb={[{ title: <Link to="/inicio">Inicio</Link> }, { title: 'Cobranzas' }, { title: 'Control diario' }]}>
        <Alert
          type="warning"
          showIcon
          message="Sin acceso"
          description="Este módulo es para ADMINISTRADOR (toda la red en Central) o ENCARGADO (su sede)."
        />
      </CredixPage>
    )
  }

  return (
    <CredixPage
      className="control-cobranza-diaria-page"
      title="Control cobranza diaria"
      subtitle="Créditos diarios · cobertura al corte · sin alterar pagos"
      breadcrumb={[
        { title: <Link to="/inicio">Inicio</Link> },
        { title: 'Cobranzas' },
        { title: 'Control diario' },
      ]}
      actions={
        <Space wrap className="ccd-panel-tools">
          <Text type="secondary" style={{ fontSize: 12 }}>
            Actualizado{' '}
            {dataQuery.data?.generadoEn
              ? dayjs(dataQuery.data.generadoEn).format('DD/MM/YYYY HH:mm:ss')
              : '—'}
          </Text>
          <Button
            icon={<ReloadOutlined />}
            onClick={() => void dataQuery.refetch()}
            loading={dataQuery.isFetching}
          >
            Actualizar
          </Button>
        </Space>
      }
    >
      <CredixFilterBar>
        <div className="ccd-filter-field">
          <CredixDatePicker
            value={fechaCorte}
            onChange={(d) => d && setFechaCorte(d)}
            allowClear={false}
            format="DD/MM/YYYY"
          />
        </div>
        <div className="ccd-filter-field">
          <Select
            value={ventana}
            options={[
              { value: 7, label: '7 días' },
              { value: 15, label: '15 días' },
              { value: 26, label: '26 días' },
            ]}
            onChange={(v) => setVentana(v)}
          />
        </div>
        {alcanceRed ? (
          <div className="ccd-filter-field">
            <Select
              allowClear
              placeholder="Todas las sedes"
              value={oficinaId}
              options={oficinas.map((o) => ({
                value: o.oficinaId,
                label: o.denominacion ?? `Oficina ${o.oficinaId}`,
              }))}
              onChange={(v) => {
                setOficinaId(v)
                setGestorId(undefined)
              }}
            />
          </div>
        ) : null}
        <div className="ccd-filter-field">
          <GestorSelect
            allowAll
            oficinaId={oficinaGestoresId}
            value={gestorId}
            onChange={setGestorId}
            placeholder="Todos los analistas"
            size="middle"
            disabled={permisos.data?.puedeConsultar !== true}
          />
        </div>
        <div className="ccd-filter-field">
          <Input.Search
            allowClear
            placeholder="Cliente, DNI o crédito"
            value={buscar}
            onChange={(e) => setBuscar(e.target.value)}
          />
        </div>
      </CredixFilterBar>

      {dataQuery.isError ? (
        <Alert
          type="error"
          showIcon
          style={{ marginBottom: 12 }}
          message="No se pudo cargar el control"
          description={
            dataQuery.error instanceof ApiError
              ? dataQuery.error.message
              : 'Error al consultar créditos diarios.'
          }
        />
      ) : null}

      {!dataQuery.isLoading && !dataQuery.isError && (dataQuery.data?.kpis.creditos ?? 0) < 1 ? (
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 12 }}
          message="Sin créditos diarios en el rango"
          description="Este módulo solo incluye créditos DES con forma de pago diaria (FormaPago=D) y cuotas con vencimiento en la ventana. Los analistas del filtro ya se cargan desde usuarios de la sede; los KPIs en cero indican que no hay cartera diaria en esas fechas."
        />
      ) : null}

      <div className="ccd-legend">
        <span><i className="ccd-cell ccd-cell--verde" style={{ width: 18, height: 18 }} /> Completa</span>
        <span><i className="ccd-cell ccd-cell--azul" style={{ width: 18, height: 18 }} /> Adelantada</span>
        <span><i className="ccd-cell ccd-cell--amarillo" style={{ width: 18, height: 18 }} /> Parcial</span>
        <span><i className="ccd-cell ccd-cell--rojo" style={{ width: 18, height: 18 }} /> Sin pago</span>
        <span><i className="ccd-cell ccd-cell--pendiente" style={{ width: 18, height: 18 }} /> En curso</span>
        <span><i className="ccd-cell ccd-cell--gris" style={{ width: 18, height: 18 }} /> No prog.</span>
      </div>

      <div className="ccd-kpis">
        {(
          [
            ['TODOS', 'Programados', kpis?.programados, kpis ? formatMoney(kpis.programadoMonto) : '—'],
            ['CUBIERTA', 'Cuota cubierta', kpis?.cubiertos, kpis ? formatMoney(kpis.cubiertoMonto) : '—'],
            ['PARCIAL', 'Parcial', kpis?.parciales, '—'],
            ['SIN_PAGO', 'Sin pago', kpis?.sinPago, kpis ? formatMoney(kpis.pendienteMonto) : '—'],
            ['TODOS', 'Efectividad', kpis?.efectividadPct != null ? `${kpis.efectividadPct}%` : 'N/A', `${kpis?.creditos ?? 0} créditos`],
          ] as const
        ).map(([filtro, label, value, sub], idx) => (
          <button
            key={`${filtro}-${idx}`}
            type="button"
            className={`ccd-kpi${filtroEstado === filtro && idx < 4 ? ' is-active' : ''}`}
            onClick={() => setFiltroEstado(filtro)}
          >
            <span className="ccd-kpi__label">{label}</span>
            <span className="ccd-kpi__value">{dataQuery.isLoading ? '…' : (value ?? '—')}</span>
            <span className="ccd-kpi__sub">{sub}</span>
          </button>
        ))}
        <button
          type="button"
          className={`ccd-kpi${filtroEstado === 'RACHA_3' ? ' is-active' : ''}`}
          onClick={() => setFiltroEstado('RACHA_3')}
        >
          <span className="ccd-kpi__label">Incumpl. 3+ días</span>
          <span className="ccd-kpi__value">
            {(dataQuery.data?.filas ?? []).filter((f) => f.rachaIncumplimiento >= 3).length}
          </span>
          <span className="ccd-kpi__sub">Filtro rápido</span>
        </button>
      </div>

      {(dataQuery.data?.porAnalista?.length ?? 0) > 0 ? (
        <CredixPanel title="Resumen por analista" style={{ marginBottom: 12 }}>
          <div className="ccd-matrix-wrap">
            <table className="ccd-matrix">
              <thead>
                <tr>
                  <th>Analista</th>
                  <th>Program.</th>
                  <th>Cubiertos</th>
                  <th>Parciales</th>
                  <th>Sin pago</th>
                  <th>Efectividad</th>
                </tr>
              </thead>
              <tbody>
                {dataQuery.data!.porAnalista.map((a) => (
                  <tr key={a.gestorId}>
                    <td>
                      <button
                        type="button"
                        className="ant-btn ant-btn-link"
                        style={{ padding: 0 }}
                        onClick={() => setGestorId(a.gestorId)}
                      >
                        {a.gestor || `Usuario ${a.gestorId}`}
                      </button>
                    </td>
                    <td>{a.programados}</td>
                    <td>{a.cubiertos}</td>
                    <td>{a.parciales}</td>
                    <td>{a.sinPago}</td>
                    <td>{a.efectividadPct != null ? `${a.efectividadPct}%` : 'N/A'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CredixPanel>
      ) : null}

      <div style={{ marginBottom: 12 }}>
        <ControlCobranzaAlertasPanel
          fechaCorte={fechaCorteIso}
          fechaIni={fechaIniIso}
          ventana={ventana}
          oficinaId={oficinaId}
          gestorId={gestorId}
          enabled={permisos.data?.puedeConsultar === true}
        />
      </div>

      <CredixPanel
        title="Matriz de cartera"
        extra={
          <Text type="secondary">
            {filasFiltradas.length} crédito(s) · orden riesgo (racha / atraso)
          </Text>
        }
      >
        {dataQuery.isLoading ? (
          <Skeleton active paragraph={{ rows: 8 }} />
        ) : filasFiltradas.length < 1 ? (
          <Alert type="info" showIcon message="Sin créditos diarios DES en el periodo con los filtros actuales." />
        ) : (
          <>
          <p className="ccd-scroll-hint">Deslice horizontalmente para ver todos los días.</p>
          <div className="ccd-matrix-wrap">
            <table className="ccd-matrix">
              <thead>
                <tr>
                  <th className="ccd-sticky-left">Cliente / crédito</th>
                  <th>Cuota</th>
                  {(dataQuery.data?.columnas ?? []).map((col) => (
                    <th key={col.fecha} title={col.fecha}>
                      {col.diaSemana}
                      <div style={{ fontWeight: 400, opacity: 0.7 }}>
                        {dayjs(col.fecha).format('DD/MM')}
                      </div>
                    </th>
                  ))}
                  <th>Atraso</th>
                  <th>Racha</th>
                </tr>
              </thead>
              <tbody>
                {filasFiltradas.map((f) => (
                  <tr key={f.creditoId}>
                    <td className="ccd-sticky-left">
                      <div>
                        <Link to={`/credito/consulta?creditoId=${f.creditoId}&personaId=${f.personaId}`}>
                          {f.cliente}
                        </Link>
                      </div>
                      <Text type="secondary" style={{ fontSize: 11 }}>
                        #{f.creditoId}
                        {f.documento ? ` · ${f.documento}` : ''}
                        {f.gestor ? ` · ${f.gestor}` : ''}
                      </Text>
                    </td>
                    <td>{formatMoney(f.cuotaReferencia)}</td>
                    {f.celdas.map((c) => (
                      <td key={`${f.creditoId}-${c.fecha}`}>
                        <Tooltip title={tipCelda(c)}>
                          <span className={claseCelda(c.estado)}>{textoCelda(c)}</span>
                        </Tooltip>
                      </td>
                    ))}
                    <td>{formatMoney(f.atrasoAcumulado)}</td>
                    <td>
                      {f.rachaSinPago}/{f.rachaIncumplimiento}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        )}
      </CredixPanel>
    </CredixPage>
  )
}
