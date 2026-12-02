import { useQuery } from '@tanstack/react-query'
import { Alert, Spin, Table } from 'antd'
import { CarteraMixChart } from '../dashboard/CarteraMixChart'
import { DualMetricChart } from '../dashboard/DualMetricChart'
import {
  fetchDashboardAdminDetalle,
  fetchDashboardAdminShell,
} from '../../api/dashboard'
import { formatMoney } from '../../utils/formatMoney'

/** Resumen gerencial de la sede elegida. Solo ADMIN: la API /dashboard/admin exige ese rol. */
export function ReporteSedeResumen({ sedeId }: { sedeId: number }) {
  const shell = useQuery({
    queryKey: ['reporte-sede-resumen', sedeId],
    queryFn: () => fetchDashboardAdminShell(sedeId),
    enabled: sedeId > 0,
  })
  const detalle = useQuery({
    queryKey: ['reporte-sede-detalle', sedeId],
    queryFn: () => fetchDashboardAdminDetalle(sedeId),
    enabled: sedeId > 0,
  })

  if (sedeId < 1) {
    return null
  }
  if (shell.isLoading) {
    return <Spin />
  }
  if (shell.isError || !shell.data) {
    return (
      <Alert
        type="error"
        showIcon
        message="No se pudo cargar el resumen de la sede"
      />
    )
  }

  const r = shell.data.resumen
  const puntos = (detalle.data?.historicoMensual ?? []).map((p) => ({
    fecha: p.fechaMes,
    etiqueta: p.etiqueta,
    cobrado: p.cobrado,
    desembolsado: p.desembolsado,
  }))
  const analistas = [...(detalle.data?.analistas ?? [])]
    .sort((a, b) => b.cobradoMes - a.cobradoMes)
    .slice(0, 8)

  return (
    <section style={{ marginBottom: 16 }}>
      <h2 style={{ fontSize: 16, margin: '0 0 8px' }}>
        Resumen de sede — {shell.data.nombreOficina}
      </h2>
      <p style={{ margin: '0 0 12px', color: 'var(--credix-text-muted, #64748b)' }}>
        Cifras del dashboard administrativo de esta oficina (misma fuente que el tablero).
      </p>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
          gap: 8,
          marginBottom: 12,
        }}
      >
        <Kpi label="Saldo cartera" value={`S/ ${formatMoney(r.saldoCartera)}`} />
        <Kpi label="Saldo en mora" value={`S/ ${formatMoney(r.saldoMoraCartera)}`} />
        <Kpi label="Clientes en mora" value={String(r.clientesMora)} />
        <Kpi label="Cobrado del mes" value={`S/ ${formatMoney(r.cobradoMesActual)}`} />
        <Kpi label="Desembolsado del mes" value={`S/ ${formatMoney(r.desembolsoMesActual)}`} />
        <Kpi label="Clientes activos" value={String(r.totalClientes)} />
      </div>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(220px, 280px) 1fr',
          gap: 16,
          alignItems: 'start',
        }}
      >
        <CarteraMixChart
          sinMora={r.saldoCreditos}
          conMora={r.saldoMoraCartera}
          vencido={r.saldoVencido}
          ariaLabel="Composición de cartera de la sede"
        />
        <DualMetricChart
          puntos={puntos}
          ariaLabel="Cobrado y desembolsado mensual de la sede"
        />
      </div>
      <Table
        size="small"
        style={{ marginTop: 12 }}
        pagination={false}
        rowKey="usuarioId"
        dataSource={analistas}
        locale={{ emptyText: detalle.isLoading ? 'Cargando asesores…' : 'Sin asesores' }}
        columns={[
          { title: 'Asesor', dataIndex: 'nombreCompleto' },
          {
            title: 'Cobrado mes',
            dataIndex: 'cobradoMes',
            align: 'right',
            render: (v: number) => formatMoney(v),
          },
          {
            title: 'Desembolso mes',
            dataIndex: 'desembolsoMes',
            align: 'right',
            render: (v: number) => formatMoney(v),
          },
          { title: 'Clientes mora', dataIndex: 'clientesMora', align: 'right' },
          {
            title: '% mora',
            dataIndex: 'porcentajeMora',
            align: 'right',
            render: (v: number) => `${v.toFixed(1)} %`,
          },
        ]}
      />
    </section>
  )
}

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <div
      style={{
        border: '1px solid var(--credix-border, #e2e8f0)',
        borderRadius: 8,
        padding: '8px 10px',
      }}
    >
      <div style={{ fontSize: 12, color: 'var(--credix-text-muted, #64748b)' }}>{label}</div>
      <div style={{ fontWeight: 600 }}>{value}</div>
    </div>
  )
}
