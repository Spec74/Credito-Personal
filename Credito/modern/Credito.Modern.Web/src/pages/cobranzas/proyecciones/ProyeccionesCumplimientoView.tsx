import { useEffect, useMemo, useState } from 'react'
import { Alert, Button, Input, Pagination, Select, Tag, Tooltip, Typography } from 'antd'
import { EyeOutlined, LockOutlined, SearchOutlined } from '@ant-design/icons'
import type {
  ProyeccionAnalistaEvaluado,
  ProyeccionDiariaResponse,
} from '../../../api/proyecciones'
import { CredixDrawer, CredixPanel } from '../../../components/credix'
import { formatMoney } from '../../../utils/formatMoney'
import { formatPct, resultadoBadgeMeta } from './proyeccionesHelpers'

const { Text } = Typography

interface ProyeccionesCumplimientoViewProps {
  data: ProyeccionDiariaResponse
  mostrarColOficina: boolean
  onSelectOficina?: (oficinaId: number) => void
}

function BadgeResultado({ resultado }: { resultado: ProyeccionAnalistaEvaluado['resultado'] }) {
  const meta = resultadoBadgeMeta(resultado)
  return <span className={meta.className}>{meta.label}</span>
}

export function ProyeccionesCumplimientoView({
  data,
  mostrarColOficina,
  onSelectOficina,
}: ProyeccionesCumplimientoViewProps) {
  const [drawerAnalista, setDrawerAnalista] = useState<ProyeccionAnalistaEvaluado | null>(null)
  const [busqueda, setBusqueda] = useState('')
  const [filtroResultado, setFiltroResultado] = useState<string>('TODOS')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const { kpis } = data

  const filasFiltradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase()
    return data.filas.filter((row) => {
      if (filtroResultado !== 'TODOS' && row.resultado !== filtroResultado) return false
      if (!q) return true
      return (
        row.analista.toLowerCase().includes(q) ||
        row.nombreUsuario.toLowerCase().includes(q) ||
        row.oficina.toLowerCase().includes(q)
      )
    })
  }, [data.filas, busqueda, filtroResultado])

  useEffect(() => {
    setPage(1)
  }, [busqueda, filtroResultado, data.oficinaTitulo, data.fecha])

  const totalPages = Math.max(1, Math.ceil(filasFiltradas.length / pageSize))
  const currentPage = Math.min(page, totalPages)
  const filasPagina = useMemo(
    () => filasFiltradas.slice((currentPage - 1) * pageSize, currentPage * pageSize),
    [filasFiltradas, currentPage, pageSize],
  )

  return (
    <>
      <section className="proy-kpis" aria-label="Indicadores de proyección diaria">
        <div className="proy-kpi">
          <div className="proy-kpi-label">Meta diaria S/</div>
          <div className="proy-kpi-value">S/ {formatMoney(kpis.metaMonto)}</div>
          <div className="proy-kpi-sub">{kpis.metaOperaciones} operaciones proyectadas</div>
        </div>
        <div className="proy-kpi">
          <div className="proy-kpi-label">Aprobado real S/</div>
          <div className="proy-kpi-value">S/ {formatMoney(kpis.aprobadoMonto)}</div>
          <div className="proy-kpi-sub">{kpis.aprobadoOperaciones} operaciones aprobadas</div>
        </div>
        <div className="proy-kpi">
          <div className="proy-kpi-label">Cumplimiento monto</div>
          <div className="proy-kpi-value">{formatPct(kpis.porcentajeMonto)}</div>
          <div className="proy-kpi-sub">Operaciones: {formatPct(kpis.porcentajeOperaciones)}</div>
        </div>
        <div className="proy-kpi">
          <div className="proy-kpi-label">Resultado analistas</div>
          <div className="proy-kpi-value">
            {kpis.cumplen} / {kpis.totalAnalistas}
          </div>
          <div className="proy-kpi-sub">
            {kpis.parciales} parcial · {kpis.noCumplen} no cumple · {kpis.sinMeta} sin meta
          </div>
        </div>
      </section>

      {data.observacionBrechas ? (
        <Alert
          type="info"
          showIcon
          message="Observaciones / brechas del día"
          description={data.observacionBrechas}
        />
      ) : null}

      {mostrarColOficina && data.porOficina.length > 1 ? (
        <CredixPanel
          title="Comparativo por oficina"
          extra={<Text type="secondary">Haz clic en una sede para ver su detalle</Text>}
        >
          <div className="proy-table-wrap">
            <table className="proy-table">
              <thead>
                <tr>
                  <th>Oficina</th>
                  <th className="proy-col-center">Estado</th>
                  <th className="proy-col-num">Meta S/</th>
                  <th className="proy-col-num">Aprob. S/</th>
                  <th className="proy-col-num">% monto</th>
                  <th className="proy-col-num">Meta op.</th>
                  <th className="proy-col-num">Aprob. op.</th>
                  <th className="proy-col-num">% op.</th>
                  <th className="proy-col-center">Cumplen / Parc. / No</th>
                </tr>
              </thead>
              <tbody>
                {data.porOficina.map((of) => (
                  <tr
                    key={of.oficinaId}
                    className={onSelectOficina ? 'proy-row-clickable' : undefined}
                    onClick={() => onSelectOficina?.(of.oficinaId)}
                  >
                    <td>
                      <strong>{of.oficina}</strong>
                    </td>
                    <td className="proy-col-center">
                      <Tag color={of.estado === 'CERRADA' ? 'gold' : 'green'} icon={of.estado === 'CERRADA' ? <LockOutlined /> : undefined}>
                        {of.estado}
                      </Tag>
                    </td>
                    <td className="proy-col-num">{formatMoney(of.metaMonto)}</td>
                    <td className="proy-col-num">{formatMoney(of.aprobadoMonto)}</td>
                    <td className="proy-col-num">{formatPct(of.porcentajeMonto)}</td>
                    <td className="proy-col-num">{of.metaOperaciones}</td>
                    <td className="proy-col-num">{of.aprobadoOperaciones}</td>
                    <td className="proy-col-num">{formatPct(of.porcentajeOperaciones)}</td>
                    <td className="proy-col-center">
                      {of.cumplen} / {of.parciales} / {of.noCumplen}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CredixPanel>
      ) : null}

      <CredixPanel
        title={`Detalle por analista · ${data.oficinaTitulo}`}
        extra={<Text type="secondary">Meta diaria frente a créditos aprobados | {data.fecha}</Text>}
      >
        <div className="proy-search-bar">
          <Input
            allowClear
            prefix={<SearchOutlined />}
            placeholder="Buscar por analista, usuario u oficina…"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            className="proy-search-input"
          />
          <Select
            value={filtroResultado}
            onChange={setFiltroResultado}
            className="proy-result-select"
            options={[
              { value: 'TODOS', label: 'Todos los resultados' },
              { value: 'CUMPLE', label: 'Cumple' },
              { value: 'PARCIAL', label: 'Parcial' },
              { value: 'NO_CUMPLE', label: 'No cumple' },
              { value: 'SIN_META', label: 'Sin meta' },
            ]}
          />
          <Text type="secondary" className="proy-search-count">
            {filasFiltradas.length} de {data.filas.length} analista(s)
          </Text>
        </div>

        <div className="proy-table-wrap">
          <table className="proy-table">
            <thead>
              <tr>
                {mostrarColOficina ? <th>Oficina</th> : null}
                <th>Analista</th>
                <th className="proy-col-num">Meta S/</th>
                <th className="proy-col-num">Aprob. S/</th>
                <th className="proy-col-num">% monto</th>
                <th className="proy-col-num">Meta op.</th>
                <th className="proy-col-num">Aprob. op.</th>
                <th className="proy-col-num">% op.</th>
                <th className="proy-col-center">Resultado</th>
                <th className="proy-col-center">Detalle</th>
              </tr>
            </thead>
            <tbody>
              {filasPagina.length === 0 ? (
                <tr>
                  <td colSpan={mostrarColOficina ? 10 : 9} className="proy-col-center">
                    <Text type="secondary">
                      {data.filas.length === 0
                        ? 'No hay analistas ni aprobaciones registradas para este filtro.'
                        : 'Ningún analista coincide con la búsqueda.'}
                    </Text>
                  </td>
                </tr>
              ) : (
                filasPagina.map((row) => (
                  <tr key={`${row.oficinaId}-${row.usuarioId}`}>
                    {mostrarColOficina ? <td>{row.oficina}</td> : null}
                    <td>
                      <div className="proy-analista-cell">
                        <strong>{row.analista}</strong>
                        <Text type="secondary" className="proy-analista-login">
                          {row.nombreUsuario}
                        </Text>
                      </div>
                    </td>
                    <td className="proy-col-num">{formatMoney(row.metaMonto)}</td>
                    <td className="proy-col-num">{formatMoney(row.aprobadoMonto)}</td>
                    <td className="proy-col-num">{formatPct(row.porcentajeMonto)}</td>
                    <td className="proy-col-num">{row.metaOperaciones}</td>
                    <td className="proy-col-num">{row.aprobadoOperaciones}</td>
                    <td className="proy-col-num">{formatPct(row.porcentajeOperaciones)}</td>
                    <td className="proy-col-center">
                      <BadgeResultado resultado={row.resultado} />
                    </td>
                    <td className="proy-col-center">
                      <Tooltip title="Ver créditos aprobados del día">
                        <Button
                          size="small"
                          type="text"
                          icon={<EyeOutlined />}
                          disabled={row.creditos.length === 0}
                          onClick={() => setDrawerAnalista(row)}
                        >
                          {row.creditos.length}
                        </Button>
                      </Tooltip>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            <tfoot>
              <tr>
                {mostrarColOficina ? <td /> : null}
                <td>TOTAL</td>
                <td className="proy-col-num">{formatMoney(kpis.metaMonto)}</td>
                <td className="proy-col-num">{formatMoney(kpis.aprobadoMonto)}</td>
                <td className="proy-col-num">{formatPct(kpis.porcentajeMonto)}</td>
                <td className="proy-col-num">{kpis.metaOperaciones}</td>
                <td className="proy-col-num">{kpis.aprobadoOperaciones}</td>
                <td className="proy-col-num">{formatPct(kpis.porcentajeOperaciones)}</td>
                <td />
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
        {filasFiltradas.length > 0 ? (
          <div className="proy-pagination-bar">
            <Pagination
              size="small"
              current={currentPage}
              pageSize={pageSize}
              total={filasFiltradas.length}
              showSizeChanger
              pageSizeOptions={['10', '20', '50']}
              showTotal={(total, range) => `${range[0]}-${range[1]} de ${total} analistas`}
              onChange={(p, ps) => {
                setPage(p)
                setPageSize(ps)
              }}
            />
          </div>
        ) : null}
        <p className="proy-legend">
          <strong>CUMPLE:</strong> alcanza ambas metas. <strong>PARCIAL:</strong> alcanza una meta.{' '}
          <strong>NO CUMPLE:</strong> no alcanza ninguna. <strong>SIN META:</strong> no se calcula porcentaje.
          Fuente: proyecciones registradas y créditos aprobados reales ({data.fecha}, <code>MontoCredito</code>).
        </p>
      </CredixPanel>

      <CredixDrawer
        open={drawerAnalista !== null}
        onClose={() => setDrawerAnalista(null)}
        title={
          drawerAnalista
            ? `Créditos aprobados · ${drawerAnalista.analista}`
            : 'Créditos aprobados'
        }
        width={680}
        maskClosable
      >
        {drawerAnalista ? (
          <>
            <p className="proy-legend" style={{ marginTop: 0, marginBottom: 12 }}>
              {drawerAnalista.oficina} · {data.fecha} · {drawerAnalista.aprobadoOperaciones} op. · S/{' '}
              {formatMoney(drawerAnalista.aprobadoMonto)}
            </p>
            <div className="proy-table-wrap">
              <table className="proy-table">
                <thead>
                  <tr>
                    <th>Crédito</th>
                    <th>Cliente</th>
                    <th className="proy-col-center">Doc.</th>
                    <th className="proy-col-num">Monto S/</th>
                    <th className="proy-col-center">Estado</th>
                    <th className="proy-col-center">Aprobación</th>
                  </tr>
                </thead>
                <tbody>
                  {drawerAnalista.creditos.map((c) => (
                    <tr key={c.creditoId}>
                      <td>#{c.creditoId}</td>
                      <td>{c.cliente}</td>
                      <td className="proy-col-center">{c.documento ?? '—'}</td>
                      <td className="proy-col-num">{formatMoney(c.montoCredito)}</td>
                      <td className="proy-col-center">
                        <Tag color={c.estado === 'DES' ? 'green' : c.estado === 'PAG' ? 'blue' : 'gold'}>
                          {c.estado}
                        </Tag>
                      </td>
                      <td className="proy-col-center">{c.fechaAprobacion}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : null}
      </CredixDrawer>
    </>
  )
}
