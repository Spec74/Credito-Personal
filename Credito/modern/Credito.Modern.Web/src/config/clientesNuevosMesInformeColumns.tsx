import { Tag } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import dayjs from 'dayjs'
import type { RptCreditoObservadoRow } from '../types/api'
import { formatInformeFecha } from '../utils/formatFecha'
import { formatMoney } from '../utils/formatMoney'

export type AgenteCaptacionResumenRow = {
  agenteId: number
  agente: string
  clientes: number
  monto: number
  interes: number
  participacionPct: number
}

export function normalizarNombrePersona(raw: string | null | undefined): string {
  if (!raw) return '—'
  return raw.trim().replace(/\s+/g, ' ')
}

export function esCreditoEnCorte(fechaPrimerPago: string | null | undefined, fechaFinCorteIso: string): boolean {
  if (!fechaPrimerPago) return true
  const finMesCorte = dayjs(fechaFinCorteIso).endOf('month')
  const fpp = dayjs(fechaPrimerPago)
  if (!fpp.isValid() || !finMesCorte.isValid()) return true
  return !fpp.isAfter(finMesCorte, 'day')
}

/** Columnas limpias y consistentes para el detalle de Captación de Clientes Nuevos (sin columnas inservibles). */
export function buildClientesNuevosMesInformeColumns(
  fechaFinCorteIso?: string,
): ColumnsType<RptCreditoObservadoRow> {
  return [
    {
      title: 'N° Créd.',
      dataIndex: 'creditoId',
      width: 90,
      align: 'center',
      fixed: 'left',
      render: (v: number) => <span style={{ fontVariantNumeric: 'tabular-nums' }}>{v}</span>,
    },
    {
      title: 'Agente',
      dataIndex: 'agente',
      ellipsis: true,
      minWidth: 190,
      render: (v: string) => normalizarNombrePersona(v),
    },
    {
      title: 'Cliente',
      dataIndex: 'cliente',
      ellipsis: true,
      minWidth: 200,
      render: (v: string) => normalizarNombrePersona(v),
    },
    {
      title: 'F. 1er pago',
      dataIndex: 'fechaPrimerPago',
      width: 112,
      align: 'center',
      render: (v: string) => (
        <span style={{ fontVariantNumeric: 'tabular-nums' }}>{formatInformeFecha(v)}</span>
      ),
    },
    {
      title: 'F. vcto',
      dataIndex: 'fechaVencimiento',
      width: 112,
      align: 'center',
      render: (v: string) => (
        <span style={{ fontVariantNumeric: 'tabular-nums' }}>{formatInformeFecha(v)}</span>
      ),
    },
    {
      title: 'Monto (S/)',
      dataIndex: 'montoCredito',
      width: 118,
      align: 'right',
      render: (v: number) => (
        <span style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 600 }}>{formatMoney(v)}</span>
      ),
    },
    {
      title: 'Interés (S/)',
      dataIndex: 'interes',
      width: 108,
      align: 'right',
      render: (v: number) => (
        <span style={{ fontVariantNumeric: 'tabular-nums' }}>{formatMoney(v)}</span>
      ),
    },
    {
      title: 'Corte',
      key: 'estadoCorte',
      width: 132,
      align: 'center',
      render: (_, row) => {
        const enCorte = fechaFinCorteIso ? esCreditoEnCorte(row.fechaPrimerPago, fechaFinCorteIso) : true
        return enCorte ? (
          <Tag color="green" style={{ marginInlineEnd: 0 }}>En corte</Tag>
        ) : (
          <Tag color="gold" style={{ marginInlineEnd: 0 }}>Inicio posterior</Tag>
        )
      },
    },
  ]
}

/** Columnas del resumen ejecutivo agrupado por agente (ranking de captación). */
export function buildAgenteCaptacionResumenColumns(): ColumnsType<AgenteCaptacionResumenRow> {
  return [
    {
      title: 'N°',
      key: 'orden',
      width: 56,
      align: 'center',
      render: (_, __, idx) => (
        <span style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 600 }}>{idx + 1}</span>
      ),
    },
    {
      title: 'Agente',
      dataIndex: 'agente',
      minWidth: 220,
      ellipsis: true,
      render: (v: string) => <span style={{ fontWeight: 500 }}>{v}</span>,
    },
    {
      title: 'Clientes',
      dataIndex: 'clientes',
      width: 100,
      align: 'right',
      render: (v: number) => (
        <span style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 600 }}>{v}</span>
      ),
    },
    {
      title: 'Capital colocado (S/)',
      dataIndex: 'monto',
      width: 165,
      align: 'right',
      render: (v: number) => (
        <span style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 600 }}>{formatMoney(v)}</span>
      ),
    },
    {
      title: 'Participación',
      dataIndex: 'participacionPct',
      width: 118,
      align: 'right',
      render: (v: number) => (
        <span style={{ fontVariantNumeric: 'tabular-nums' }}>{v.toFixed(1)}%</span>
      ),
    },
    {
      title: 'Estado',
      key: 'estado',
      width: 132,
      align: 'center',
      render: (_, row) =>
        row.clientes > 0 ? (
          <Tag color="green" style={{ marginInlineEnd: 0 }}>Con colocación</Tag>
        ) : (
          <Tag color="red" style={{ marginInlineEnd: 0 }}>Sin registro</Tag>
        ),
    },
  ]
}
