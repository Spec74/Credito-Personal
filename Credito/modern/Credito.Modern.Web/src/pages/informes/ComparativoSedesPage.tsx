import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Alert, Spin, Table } from 'antd'
import { fetchDashboardAdminRed } from '../../api/dashboard'
import { CredixInformePage } from '../../components/credix'
import { formatMoney } from '../../utils/formatMoney'

export function ComparativoSedesPage() {
  const consulta = useQuery({
    queryKey: ['comparativo-sedes'],
    queryFn: fetchDashboardAdminRed,
  })
  const sedes = [...(consulta.data?.sedes ?? [])].sort((a, b) => b.porcentajeMora - a.porcentajeMora)
  const max = sedes.reduce((m, s) => Math.max(m, s.porcentajeMora), 0)

  return (
    <CredixInformePage
      title="Comparativo de sedes"
      subtitle="Cobrado del día y mora de cada oficina"
      breadcrumb={[
        { title: <Link to="/inicio">Inicio</Link> },
        { title: <Link to="/reportes/credito">Reportes</Link> },
        { title: 'Comparativo de sedes' },
      ]}
      enableTableSearch={false}
    >
      {consulta.isLoading ? <Spin /> : null}
      {consulta.isError ? (
        <Alert type="error" showIcon message="No se pudo cargar el comparativo de la red." />
      ) : null}
      {consulta.data ? (
        <p style={{ marginTop: 0 }}>
          Red: cobrado hoy S/ {formatMoney(consulta.data.cobradoHoy)} · mora{' '}
          {consulta.data.porcentajeMoraRed.toFixed(1)} % · {consulta.data.totalSedes} sedes
        </p>
      ) : null}
      {sedes.map((s) => (
        <div
          key={s.oficinaId}
          style={{
            display: 'grid',
            gridTemplateColumns: '180px 1fr 56px',
            gap: 8,
            alignItems: 'center',
            marginBottom: 6,
          }}
        >
          <span>{s.nombreOficina}</span>
          <div style={{ background: '#EAF4FB', height: 8 }}>
            <div
              style={{
                width: `${max > 0 ? Math.max(3, (s.porcentajeMora / max) * 100) : 0}%`,
                background: s.semaforo === 'rojo' ? '#9B2C2C' : s.semaforo === 'ambar' ? '#C47B17' : '#2F6FAD',
                height: 8,
              }}
            />
          </div>
          <span style={{ textAlign: 'right' }}>{s.porcentajeMora.toFixed(1)} %</span>
        </div>
      ))}
      <Table
        style={{ marginTop: 12 }}
        size="small"
        pagination={false}
        rowKey="oficinaId"
        dataSource={sedes}
        columns={[
          { title: 'Sede', dataIndex: 'nombreOficina' },
          {
            title: 'Cobrado hoy',
            dataIndex: 'cobradoHoy',
            align: 'right',
            render: (v: number) => formatMoney(v),
          },
          {
            title: 'Desembolso hoy',
            dataIndex: 'desembolsoHoy',
            align: 'right',
            render: (v: number) => formatMoney(v),
          },
          {
            title: 'Cli. mora',
            dataIndex: 'clientesMora',
            align: 'right',
          },
          { title: 'Clientes', dataIndex: 'totalClientes', align: 'right' },
          { title: 'Estado', dataIndex: 'semaforo' },
        ]}
      />
    </CredixInformePage>
  )
}
