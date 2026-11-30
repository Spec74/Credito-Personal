import { useMemo, useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Alert, Button, Space, Typography } from 'antd'
import { AccountBookOutlined } from '@ant-design/icons'
import type { ColumnsType } from 'antd/es/table'
import {
  fetchCuentasPorCobrarPendientes,
  pagarCuentaPorCobrar,
} from '../../../api/cajaDiario'
import { CajaSection } from '../../../components/caja/CajaSection'
import { ClienteBuscarAutoComplete } from '../../../components/caja/ClienteBuscarAutoComplete'
import { CobroMedioInstrucciones } from '../../../components/caja/CobroMedioInstrucciones'
import { TipoPagoChips } from '../../../components/caja/TipoPagoChips'
import { CajaModal } from '../../../components/caja/CajaModal'
import { CredixDataTable } from '../../../components/credix'
import { useEsCentral } from '../../../hooks/useEsCentral'
import { useMediosPagoOperativos } from '../../../hooks/useMediosPagoOperativos'
import type { CuentaPorCobrarPendienteRow } from '../../../types/api'
import { formatMoney } from '../../../utils/formatMoney'
import { formatFecha, toLegacyFechaTransferencia } from '../../../utils/formatFecha'
import { esTipoPagoDigital } from '../../../utils/tipoPago'
import {
  FechaHoraDigitalField,
  nowDatetimeLocal,
} from '../components/FechaHoraDigitalField'
import { cajaToastError, cajaToastSuccess } from './cajaFeedback'
import type { CajaSession } from './types'
import { errMsg } from './types'

const { Text, Paragraph } = Typography

/** CxC en pestaña Cobranzas (paridad bloque «GAD pendientes» del MVC). */
export function CxcInlinePanel({
  ctx,
  personaId: personaIdInicial = 0,
  clienteLabel: clienteLabelInicial = '',
  onChanged,
}: {
  ctx: CajaSession
  personaId?: number
  clienteLabel?: string
  onChanged: () => void
}) {
  const { esCentral } = useEsCentral()
  const [personaId, setPersonaId] = useState(personaIdInicial)
  const [clienteInput, setClienteInput] = useState(clienteLabelInicial)
  const [clienteLabel, setClienteLabel] = useState(clienteLabelInicial)
  const [payRow, setPayRow] = useState<CuentaPorCobrarPendienteRow | null>(null)
  const [tipoPagoId, setTipoPagoId] = useState(1)
  const [fechaTransferencia, setFechaTransferencia] = useState(nowDatetimeLocal())

  const { options: tipoPagoOptionsRaw, isLoading: mediosLoading } =
    useMediosPagoOperativos(ctx.oficinaId, { esCentral })
  const tipoPagoOptions = useMemo(
    () => tipoPagoOptionsRaw.map((t) => ({ value: t.value, label: t.label })),
    [tipoPagoOptionsRaw],
  )

  const query = useQuery({
    queryKey: ['caja-cxc-inline', ctx.cajaDiarioId, personaId],
    queryFn: () =>
      fetchCuentasPorCobrarPendientes(
        ctx.oficinaId,
        ctx.cajaDiarioId,
        personaId,
      ),
  })

  const pagar = useMutation({
    mutationFn: (args: {
      row: CuentaPorCobrarPendienteRow
      tipoPagoId: number
      fechaPagoTransferencia?: string
    }) =>
      pagarCuentaPorCobrar({
        oficinaId: ctx.oficinaId,
        cajaDiarioId: ctx.cajaDiarioId,
        ordenVentaId: args.row.ordenVentaId,
        cuentaxCobrarId: args.row.cuentaxCobrarId,
        tipoPagoId: args.tipoPagoId,
        fechaPagoTransferencia: args.fechaPagoTransferencia,
      }),
    onSuccess: () => {
      cajaToastSuccess('CxC cobrada', 'caja-cxc')
      setPayRow(null)
      onChanged()
      void query.refetch()
    },
    onError: (e) => cajaToastError(errMsg(e)),
  })

  const openPay = (row: CuentaPorCobrarPendienteRow) => {
    setTipoPagoId(1)
    setFechaTransferencia(nowDatetimeLocal())
    setPayRow(row)
  }

  const confirmPay = () => {
    if (!payRow) return
    if (esTipoPagoDigital(tipoPagoId) && !fechaTransferencia.trim()) {
      cajaToastError('Indique fecha y hora del voucher / transferencia.')
      return
    }
    pagar.mutate({
      row: payRow,
      tipoPagoId,
      fechaPagoTransferencia: esTipoPagoDigital(tipoPagoId)
        ? toLegacyFechaTransferencia(fechaTransferencia) ?? fechaTransferencia
        : undefined,
    })
  }

  const columns: ColumnsType<CuentaPorCobrarPendienteRow> = [
    { title: 'Cliente', dataIndex: 'personaNombre', ellipsis: true },
    {
      title: 'Concepto',
      dataIndex: 'concepto',
      ellipsis: true,
      width: 220,
      render: (concepto: string, row) => concepto || row.operacion,
    },
    { title: 'Origen', dataIndex: 'origen', width: 110 },
    {
      title: 'Monto',
      dataIndex: 'monto',
      align: 'right',
      width: 100,
      render: formatMoney,
    },
    {
      title: 'Fecha',
      dataIndex: 'fechaReg',
      width: 110,
      render: (v: string) => formatFecha(v),
    },
    {
      title: 'Acciones',
      key: 'acciones',
      width: 128,
      fixed: 'right',
      className: 'credix-col-acciones',
      render: (_, row) => (
        <Button
          size="small"
          type="primary"
          loading={pagar.isPending && payRow?.cuentaxCobrarId === row.cuentaxCobrarId}
          onClick={() => openPay(row)}
        >
          Pagar
        </Button>
      ),
    },
  ]

  const detallePay =
    payRow == null
      ? ''
      : payRow.operacion === 'GAD' && (payRow.centralRiesgo ?? 0) > 0
        ? `GAD ${formatMoney(payRow.montoGastosAdm)} + central riesgo ${formatMoney(payRow.centralRiesgo)}`
        : payRow.concepto || payRow.operacion

  return (
    <CajaSection
      tone="cxc"
      kicker="GAD"
      title="Cuentas por cobrar"
      subtitle={clienteLabel || 'Todos los clientes'}
      icon={<AccountBookOutlined />}
    >
      <div className="caja-diario-cxc-toolbar">
        <ClienteBuscarAutoComplete
          value={clienteInput}
          onChange={setClienteInput}
          onSelectPersona={(pid, label) => {
            setPersonaId(pid)
            setClienteInput(label)
            setClienteLabel(label)
          }}
          placeholder="Filtrar por cliente"
          minWidth={260}
        />
        <Button
          onClick={() => {
            setPersonaId(0)
            setClienteInput('')
            setClienteLabel('')
          }}
        >
          Ver todos
        </Button>
      </div>
      <CredixDataTable<CuentaPorCobrarPendienteRow>
        mode="operacion"
        className="caja-cxc-table"
        rowKey={(r) => `${r.ordenVentaId}-${r.cuentaxCobrarId}`}
        columns={columns}
        dataSource={query.data ?? []}
        loading={query.isLoading}
        pagination={{ pageSize: 10, showSizeChanger: true }}
        scroll={{ x: 780 }}
      />

      <CajaModal
        title="Cobrar cuenta por cobrar"
        open={payRow != null}
        onCancel={() => {
          if (!pagar.isPending) setPayRow(null)
        }}
        onOk={confirmPay}
        okText="Confirmar cobro"
        confirmLoading={pagar.isPending}
        width={480}
        destroyOnHidden
      >
        {payRow ? (
          <Space direction="vertical" size="middle" style={{ width: '100%' }}>
            <div>
              <Text strong>{payRow.personaNombre}</Text>
              <Paragraph type="secondary" style={{ marginBottom: 0 }}>
                {detallePay} · {formatMoney(payRow.monto)}
              </Paragraph>
            </div>
            <div>
              <Text type="secondary">Medio de pago</Text>
              <div style={{ marginTop: 8 }}>
                <TipoPagoChips
                  value={tipoPagoId}
                  options={tipoPagoOptions}
                  onChange={setTipoPagoId}
                  disabled={mediosLoading || pagar.isPending}
                  wrap
                />
              </div>
            </div>
            {esTipoPagoDigital(tipoPagoId) ? (
              <>
                <Alert
                  type="info"
                  showIcon
                  message="Medio digital: tipifique fecha/hora del voucher. Quedará pendiente de verificación del encargado."
                />
                <FechaHoraDigitalField
                  value={fechaTransferencia}
                  onChange={setFechaTransferencia}
                />
                <CobroMedioInstrucciones tipoPagoId={tipoPagoId} />
              </>
            ) : null}
          </Space>
        ) : null}
      </CajaModal>
    </CajaSection>
  )
}
