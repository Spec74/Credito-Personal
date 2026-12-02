import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Alert, Spin } from 'antd'
import dayjs from 'dayjs'
import { fetchCreditosActivos } from '../../api/creditoInformesExport'
import { CredixInformePage } from '../../components/credix'
import { formatMoney } from '../../utils/formatMoney'
import { concentracionPorCliente } from './concentracionClientes'

export function ConcentracionClientesPage() {
  const [search] = useSearchParams()
  const oficinaId = Number(search.get('oficinaId'))
  const fechaIni = search.get('fechaIni') || '2018-01-01'
  const fechaFin = search.get('fechaFin') || dayjs().format('YYYY-MM-DD')

  const consulta = useQuery({
    queryKey: ['concentracion-clientes', oficinaId, fechaIni, fechaFin],
    queryFn: () => fetchCreditosActivos({ oficinaId, fechaIni, fechaFin }),
    enabled: oficinaId > 0,
  })

  const filas = useMemo(
    () => concentracionPorCliente(consulta.data ?? []),
    [consulta.data],
  )
  const max = filas.reduce((m, r) => Math.max(m, r.saldo), 0)

  return (
    <CredixInformePage
      title="Concentración de clientes"
      subtitle="Los 15 clientes con más saldo vivo de la sede"
      breadcrumb={[
        { title: <Link to="/inicio">Inicio</Link> },
        { title: <Link to="/reportes/credito">Reportes</Link> },
        { title: 'Concentración' },
      ]}
      enableTableSearch={false}
    >
      {oficinaId < 1 ? <Alert type="warning" showIcon message="Falta la sede." /> : null}
      {consulta.isLoading ? <Spin /> : null}
      {consulta.isError ? (
        <Alert type="error" showIcon message="No se pudo cargar la cartera de la sede." />
      ) : null}
      {filas.map((r) => (
        <div
          key={r.cliente}
          style={{
            display: 'grid',
            gridTemplateColumns: '220px 1fr 110px 64px',
            gap: 8,
            alignItems: 'center',
            marginBottom: 6,
          }}
        >
          <span>{r.cliente}</span>
          <div style={{ background: '#EAF4FB', height: 8 }}>
            <div
              style={{
                width: `${max > 0 ? Math.max(3, (r.saldo / max) * 100) : 0}%`,
                background: '#114885',
                height: 8,
              }}
            />
          </div>
          <span style={{ textAlign: 'right' }}>S/ {formatMoney(r.saldo)}</span>
          <span style={{ textAlign: 'right' }}>{r.participacion.toFixed(1)} %</span>
        </div>
      ))}
      {!consulta.isLoading && filas.length === 0 && oficinaId > 0 ? (
        <Alert type="info" showIcon message="Esta sede no tiene saldo vivo." />
      ) : null}
    </CredixInformePage>
  )
}
