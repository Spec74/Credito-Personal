import { useEffect, useMemo, useState } from 'react'
import { Alert, Button, Input, InputNumber, Pagination, Space, Switch, Tag, Tooltip, Typography } from 'antd'
import {
  CopyOutlined,
  InfoCircleOutlined,
  LockOutlined,
  SaveOutlined,
  SearchOutlined,
  UnlockOutlined,
} from '@ant-design/icons'
import type { ProyeccionDiariaResponse } from '../../../api/proyecciones'
import { CredixPanel } from '../../../components/credix'
import { formatMoney } from '../../../utils/formatMoney'
import { computeDraftTotals, type DraftRow } from './proyeccionesHelpers'

const { Text } = Typography

interface ProyeccionesRegistroViewProps {
  data: ProyeccionDiariaResponse
  alcanceRed: boolean
  oficinaEfectiva: number | undefined
  puedeReabrir: boolean
  draft: DraftRow[]
  obsBrechas: string
  dirty: boolean
  verOpcionales: boolean
  saving: boolean
  copying: boolean
  togglingState: boolean
  onToggleOpcionales: (checked: boolean) => void
  onUpdateRow: <K extends keyof DraftRow>(usuarioId: number, field: K, value: DraftRow[K]) => void
  onChangeObsBrechas: (value: string) => void
  onCopyPrevious: () => void
  onSave: () => void
  onConfirmToggleEstado: (destino: 'ABIERTA' | 'CERRADA') => void
}

export function ProyeccionesRegistroView({
  data,
  alcanceRed,
  oficinaEfectiva,
  puedeReabrir,
  draft,
  obsBrechas,
  dirty,
  verOpcionales,
  saving,
  copying,
  togglingState,
  onToggleOpcionales,
  onUpdateRow,
  onChangeObsBrechas,
  onCopyPrevious,
  onSave,
  onConfirmToggleEstado,
}: ProyeccionesRegistroViewProps) {
  const [busqueda, setBusqueda] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)

  const filasFiltradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase()
    if (!q) return draft
    return draft.filter(
      (r) =>
        r.analista.toLowerCase().includes(q) ||
        r.nombreUsuario.toLowerCase().includes(q),
    )
  }, [draft, busqueda])

  useEffect(() => {
    setPage(1)
  }, [busqueda, data.oficinaTitulo, data.fecha])

  const totalPages = Math.max(1, Math.ceil(filasFiltradas.length / pageSize))
  const currentPage = Math.min(page, totalPages)
  const filasPagina = useMemo(
    () => filasFiltradas.slice((currentPage - 1) * pageSize, currentPage * pageSize),
    [filasFiltradas, currentPage, pageSize],
  )

  if (alcanceRed && !oficinaEfectiva) {
    return (
      <Alert
        type="info"
        showIcon
        message="Seleccione una oficina específica"
        description="Para registrar o modificar las metas diarias, elija primero una oficina en el selector superior."
      />
    )
  }

  const puedeEditar = data.puedeEditarEstaVista
  const totales = computeDraftTotals(draft)

  return (
    <CredixPanel
      title={`Registro de metas diarias · ${data.oficinaTitulo}`}
      extra={
        <Text type="secondary">
          {data.estado === 'CERRADA'
            ? `Cerrada${data.usuarioCierre ? ` por ${data.usuarioCierre} (${data.fechaCierre ?? ''})` : ''}`
            : 'Meta de desembolso (S/) y operaciones (op.) proyectadas'}
        </Text>
      }
    >
      <div className="proy-reg-toolbar">
        <Space wrap>
          <Tag color={data.estado === 'CERRADA' ? 'gold' : 'green'}>
            {data.estado === 'CERRADA' ? 'CERRADA (Congelada)' : 'ABIERTA'}
          </Tag>
          <Switch checked={verOpcionales} onChange={onToggleOpcionales} size="small" />
          <Text type="secondary">
            Campos adicionales (Recuperación vencidos · Retomantes inactivos · Clientes nuevos)
          </Text>
        </Space>

        <Space wrap>
          <Button
            icon={<CopyOutlined />}
            disabled={!puedeEditar}
            loading={copying}
            onClick={onCopyPrevious}
          >
            Copiar día anterior
          </Button>

          {data.estado === 'ABIERTA' ? (
            <Button
              icon={<LockOutlined />}
              disabled={!data.proyeccionDiariaId || dirty}
              loading={togglingState}
              onClick={() => onConfirmToggleEstado('CERRADA')}
            >
              Cerrar / Congelar
            </Button>
          ) : puedeReabrir ? (
            <Button
              icon={<UnlockOutlined />}
              loading={togglingState}
              onClick={() => onConfirmToggleEstado('ABIERTA')}
            >
              Reabrir (Admin)
            </Button>
          ) : null}

          <Button
            type="primary"
            icon={<SaveOutlined />}
            disabled={!puedeEditar || draft.length === 0}
            loading={saving}
            onClick={onSave}
          >
            Guardar metas
          </Button>
        </Space>
      </div>

      {!puedeEditar ? (
        <Alert
          type="warning"
          showIcon
          className="proy-mb"
          message="Proyección congelada"
          description="Esta proyección fue cerrada. Solo un Administrador puede modificarla o reabrirla."
        />
      ) : null}

      <div className="proy-search-bar">
        <Input
          allowClear
          prefix={<SearchOutlined />}
          placeholder="Buscar analista por nombre o usuario…"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          className="proy-search-input"
        />
        <Text type="secondary" className="proy-search-count">
          Mostrando {filasFiltradas.length} de {draft.length} analista(s)
        </Text>
      </div>

      <div className="proy-table-wrap">
        <table className={`proy-table${verOpcionales ? ' proy-table--wide' : ''}`}>
          <thead>
            {verOpcionales ? (
              <>
                <tr>
                  <th rowSpan={2} className="proy-col-sticky">
                    Analista
                  </th>
                  <th colSpan={2} className="proy-col-center proy-th-group">
                    Meta diaria
                  </th>
                  <th colSpan={2} className="proy-col-center proy-th-group">
                    <Tooltip title="Recuperación proyectada de clientes vencidos">
                      <span>
                        Vencidos <InfoCircleOutlined />
                      </span>
                    </Tooltip>
                  </th>
                  <th colSpan={2} className="proy-col-center proy-th-group">
                    <Tooltip title="Clientes inactivos (sin crédito vigente) que retoman">
                      <span>
                        Retomantes <InfoCircleOutlined />
                      </span>
                    </Tooltip>
                  </th>
                  <th colSpan={2} className="proy-col-center proy-th-group">
                    <Tooltip title="Clientes nuevos proyectados para el día">
                      <span>
                        Nuevos <InfoCircleOutlined />
                      </span>
                    </Tooltip>
                  </th>
                  <th rowSpan={2} className="proy-col-obs">
                    Observación
                  </th>
                </tr>
                <tr>
                  <th className="proy-col-num">Monto S/</th>
                  <th className="proy-col-num">Op.</th>
                  <th className="proy-col-num">Recup. S/</th>
                  <th className="proy-col-num">Clientes</th>
                  <th className="proy-col-num">Clientes</th>
                  <th className="proy-col-num">Solic. S/</th>
                  <th className="proy-col-num">Clientes</th>
                  <th className="proy-col-num">Solic. S/</th>
                </tr>
              </>
            ) : (
              <tr>
                <th className="proy-col-sticky">Analista</th>
                <th className="proy-col-num">Meta S/</th>
                <th className="proy-col-num">Meta op.</th>
              </tr>
            )}
          </thead>
          <tbody>
            {filasPagina.length === 0 ? (
              <tr>
                <td colSpan={verOpcionales ? 10 : 3} className="proy-col-center">
                  <Text type="secondary">
                    {draft.length === 0
                      ? 'No se encontraron analistas activos para esta sede.'
                      : 'Ningún analista coincide con la búsqueda.'}
                  </Text>
                </td>
              </tr>
            ) : (
              filasPagina.map((row) => (
                <tr key={row.usuarioId}>
                  <td className="proy-col-sticky">
                    <div className="proy-analista-cell">
                      <strong>{row.analista}</strong>
                      <Text type="secondary" className="proy-analista-login">
                        {row.nombreUsuario}
                      </Text>
                    </div>
                  </td>
                  <td className="proy-col-num">
                    <InputNumber
                      size="small"
                      min={0}
                      step={100}
                      precision={2}
                      disabled={!puedeEditar}
                      value={row.metaMonto}
                      onChange={(v) => onUpdateRow(row.usuarioId, 'metaMonto', Number(v ?? 0))}
                      className="proy-num-input"
                    />
                  </td>
                  <td className="proy-col-num">
                    <InputNumber
                      size="small"
                      min={0}
                      precision={0}
                      disabled={!puedeEditar}
                      value={row.metaOperaciones}
                      onChange={(v) => onUpdateRow(row.usuarioId, 'metaOperaciones', Number(v ?? 0))}
                      className="proy-num-input-sm"
                    />
                  </td>
                  {verOpcionales ? (
                    <>
                      <td className="proy-col-num">
                        <InputNumber
                          size="small"
                          min={0}
                          precision={2}
                          disabled={!puedeEditar}
                          value={row.vencidosMonto}
                          onChange={(v) =>
                            onUpdateRow(row.usuarioId, 'vencidosMonto', v == null ? null : Number(v))
                          }
                          className="proy-num-input"
                        />
                      </td>
                      <td className="proy-col-num">
                        <InputNumber
                          size="small"
                          min={0}
                          precision={0}
                          disabled={!puedeEditar}
                          value={row.vencidosClientes}
                          onChange={(v) =>
                            onUpdateRow(row.usuarioId, 'vencidosClientes', v == null ? null : Number(v))
                          }
                          className="proy-num-input-sm"
                        />
                      </td>
                      <td className="proy-col-num">
                        <InputNumber
                          size="small"
                          min={0}
                          precision={0}
                          disabled={!puedeEditar}
                          value={row.retomantesCantidad}
                          onChange={(v) =>
                            onUpdateRow(row.usuarioId, 'retomantesCantidad', v == null ? null : Number(v))
                          }
                          className="proy-num-input-sm"
                        />
                      </td>
                      <td className="proy-col-num">
                        <InputNumber
                          size="small"
                          min={0}
                          precision={2}
                          disabled={!puedeEditar}
                          value={row.retomantesMonto}
                          onChange={(v) =>
                            onUpdateRow(row.usuarioId, 'retomantesMonto', v == null ? null : Number(v))
                          }
                          className="proy-num-input"
                        />
                      </td>
                      <td className="proy-col-num">
                        <InputNumber
                          size="small"
                          min={0}
                          precision={0}
                          disabled={!puedeEditar}
                          value={row.nuevosCantidad}
                          onChange={(v) =>
                            onUpdateRow(row.usuarioId, 'nuevosCantidad', v == null ? null : Number(v))
                          }
                          className="proy-num-input-sm"
                        />
                      </td>
                      <td className="proy-col-num">
                        <InputNumber
                          size="small"
                          min={0}
                          precision={2}
                          disabled={!puedeEditar}
                          value={row.nuevosMonto}
                          onChange={(v) =>
                            onUpdateRow(row.usuarioId, 'nuevosMonto', v == null ? null : Number(v))
                          }
                          className="proy-num-input"
                        />
                      </td>
                      <td>
                        <Input
                          size="small"
                          maxLength={300}
                          disabled={!puedeEditar}
                          value={row.observacion}
                          placeholder="Opcional"
                          onChange={(e) => onUpdateRow(row.usuarioId, 'observacion', e.target.value)}
                        />
                      </td>
                    </>
                  ) : null}
                </tr>
              ))
            )}
          </tbody>
          <tfoot>
            <tr>
              <td className="proy-col-sticky">TOTAL SEDE</td>
              <td className="proy-col-num">{formatMoney(totales.metaMonto)}</td>
              <td className="proy-col-num">{totales.metaOperaciones}</td>
              {verOpcionales ? (
                <>
                  <td className="proy-col-num">{formatMoney(totales.vencidosMonto)}</td>
                  <td className="proy-col-num">{totales.vencidosClientes}</td>
                  <td className="proy-col-num">{totales.retomantesCantidad}</td>
                  <td className="proy-col-num">{formatMoney(totales.retomantesMonto)}</td>
                  <td className="proy-col-num">{totales.nuevosCantidad}</td>
                  <td className="proy-col-num">{formatMoney(totales.nuevosMonto)}</td>
                  <td />
                </>
              ) : null}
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

      <div className="proy-obs-box">
        <label htmlFor="proy-obs-brechas" className="proy-obs-label">
          Observaciones o brechas del día (opcional)
        </label>
        <Input.TextArea
          id="proy-obs-brechas"
          rows={2}
          maxLength={1000}
          disabled={!puedeEditar}
          value={obsBrechas}
          onChange={(e) => onChangeObsBrechas(e.target.value)}
          placeholder="Ej. Comentarios del encargado sobre analistas con permiso, brechas de colocación o contingencias..."
        />
      </div>
    </CredixPanel>
  )
}
