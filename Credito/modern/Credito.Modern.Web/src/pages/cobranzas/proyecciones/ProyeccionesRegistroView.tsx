import { Alert, Button, Input, InputNumber, Space, Switch, Tag, Tooltip, Typography } from 'antd'
import {
  CopyOutlined,
  InfoCircleOutlined,
  LockOutlined,
  SaveOutlined,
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

      <div className="proy-table-wrap">
        <table className="proy-table">
          <thead>
            <tr>
              <th>Analista</th>
              <th className="proy-col-num">Meta S/</th>
              <th className="proy-col-num">Meta op.</th>
              {verOpcionales ? (
                <>
                  <th className="proy-col-num">
                    <Tooltip title="Monto proyectado de recuperación de clientes vencidos">
                      <span>
                        Vencidos Recup. S/ <InfoCircleOutlined />
                      </span>
                    </Tooltip>
                  </th>
                  <th className="proy-col-num">
                    <Tooltip title="Cantidad de clientes vencidos a recuperar">
                      <span>Vencidos # cli.</span>
                    </Tooltip>
                  </th>
                  <th className="proy-col-num">
                    <Tooltip title="Clientes inactivos (sin crédito vigente) que retoman">
                      <span>
                        Retomantes # cli. <InfoCircleOutlined />
                      </span>
                    </Tooltip>
                  </th>
                  <th className="proy-col-num">
                    <Tooltip title="Monto de crédito que solicitan los clientes retomantes">
                      <span>Retomantes Solic. S/</span>
                    </Tooltip>
                  </th>
                  <th className="proy-col-num">
                    <Tooltip title="Cantidad de clientes nuevos proyectados">
                      <span>
                        Nuevos # cli. <InfoCircleOutlined />
                      </span>
                    </Tooltip>
                  </th>
                  <th className="proy-col-num">
                    <Tooltip title="Monto de crédito que solicitan los clientes nuevos">
                      <span>Nuevos Solic. S/</span>
                    </Tooltip>
                  </th>
                  <th>Observación</th>
                </>
              ) : null}
            </tr>
          </thead>
          <tbody>
            {draft.length === 0 ? (
              <tr>
                <td colSpan={verOpcionales ? 10 : 3} className="proy-col-center">
                  <Text type="secondary">No se encontraron analistas activos para esta sede.</Text>
                </td>
              </tr>
            ) : (
              draft.map((row) => (
                <tr key={row.usuarioId}>
                  <td>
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
              <td>TOTAL SEDE</td>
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
