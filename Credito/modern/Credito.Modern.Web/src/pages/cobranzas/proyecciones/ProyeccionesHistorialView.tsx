import { Tag, Typography } from 'antd'
import type { ProyeccionHistorialItem } from '../../../api/proyecciones'
import { CredixPanel } from '../../../components/credix'
import { accionHistorialMeta } from './proyeccionesHelpers'

const { Text } = Typography

interface ProyeccionesHistorialViewProps {
  historial: ProyeccionHistorialItem[]
  mostrarColOficina: boolean
}

export function ProyeccionesHistorialView({
  historial,
  mostrarColOficina,
}: ProyeccionesHistorialViewProps) {
  return (
    <CredixPanel
      title="Auditoría de cambios"
      extra={<Text type="secondary">Altas, ediciones, copias de día anterior, cierres y reaperturas</Text>}
    >
      <div className="proy-table-wrap">
        <table className="proy-table">
          <thead>
            <tr>
              <th>Fecha y hora</th>
              {mostrarColOficina ? <th>Oficina</th> : null}
              <th className="proy-col-center">Acción</th>
              <th>Usuario</th>
              <th>Resumen</th>
            </tr>
          </thead>
          <tbody>
            {historial.length === 0 ? (
              <tr>
                <td colSpan={mostrarColOficina ? 5 : 4} className="proy-col-center">
                  <Text type="secondary">Sin eventos registrados para esta fecha.</Text>
                </td>
              </tr>
            ) : (
              historial.map((h) => {
                const meta = accionHistorialMeta(h.accion)
                return (
                  <tr key={h.proyeccionDiariaHistorialId}>
                    <td>{h.fechaReg}</td>
                    {mostrarColOficina ? <td>{h.oficina ?? `Oficina ${h.oficinaId}`}</td> : null}
                    <td className="proy-col-center">
                      <Tag color={meta.color}>{meta.label}</Tag>
                    </td>
                    <td>{h.usuario}</td>
                    <td>{h.resumen}</td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>
    </CredixPanel>
  )
}
