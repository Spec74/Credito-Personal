import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Alert, Button, Grid, Space, Typography } from 'antd'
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
  const screens = Grid.useBreakpoint()
  const isMobile = screens.md !== true
  const { esCentral } = useEsCentral()
  const [personaId, setPersonaId] = useState(personaIdInicial)
  const [clienteInput, setClienteInput] = useState(clienteLabelInicial)
  const [clienteLabel, setClienteLabel] = useState(clienteLabelInicial)
  const [payRow, setPayRow] = useState<CuentaPorCobrarPendienteRow | null>(null)
  const [tipoPagoId, setTipoPagoId] = useState(1)
  const [fechaTransferencia, setFechaTransferencia] = useState(nowDatetimeLocal())
  const [fechaTouched, setFechaTouched] = useState(false)

  useEffect(() => {
    setPersonaId(personaIdInicial)
    setClienteInput(clienteLabelInicial)
    setClienteLabel(clienteLabelInicial)
  }, [personaIdInicial, clienteLabelInicial])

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
      setFechaTouched(false)
      onChanged()
      void query.refetch()
    },
    onError: (e) => cajaToastError(errMsg(e)),
  })

  const openPay = (row: CuentaPorCobrarPendienteRow) => {
    setTipoPagoId(1)
    setFechaTransferencia(nowDatetimeLocal())
    setFechaTouched(false)
    setPayRow(row)
  }

  const confirmPay = () => {
    if (!payRow) return
    if (!(payRow.monto > 0)) {
      cajaToastError('El monto de la cuenta por cobrar no es válido.')
      return
    }
    if (esTipoPagoDigital(tipoPagoId)) {
      setFechaTouched(true)
      if (!fechaTransferencia.trim()) {
        cajaToastError('Indique fecha y hora del voucher / transferencia.')
        return
      }
      const legacy =
        toLegacyFechaTransferencia(fechaTransferencia) ?? fechaTransferencia.trim()
      if (!legacy || legacy.length < 10) {
        cajaToastError('Fecha/hora del voucher inválida.')
        return
      }
      pagar.mutate({
        row: payRow,
        tipoPagoId,
        fechaPagoTransferencia: legacy.slice(0, 16),
      })
      return
    }
    pagar.mutate({ row: payRow, tipoPagoId: 1 })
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

  const digital = esTipoPagoDigital(tipoPagoId)
  const detallePay =
    payRow == null
      ? ''
      : payRow.operacion === 'GAD' && (payRow.centralRiesgo ?? 0) > 0
        ? `GAD ${formatMoney(payRow.montoGastosAdm)} + central riesgo ${formatMoney(payRow.centralRiesgo)}`
        : payRow.concepto || payRow.operacion

  const modalWidth =
    typeof window !== 'undefined'
      ? Math.min(digital ? 560 : 480, Math.floor(window.innerWidth * 0.94))
      : digital
        ? 560
        : 480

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
        className="caja-cxc-pagar-modal"
        title="Cobrar cuenta por cobrar"
        open={payRow != null}
        onCancel={() => {
          if (!pagar.isPending) setPayRow(null)
        }}
        onOk={confirmPay}
        okText="Confirmar cobro"
        confirmLoading={pagar.isPending}
        width={modalWidth}
        destroyOnHidden
        centered={!isMobile}
        styles={{
          body: {
            maxHeight: isMobile ? '70dvh' : '72vh',
            overflowY: 'auto',
          },
        }}
      >
        {payRow ? (
          <Space
            direction="vertical"
            size="middle"
            style={{ width: '100%' }}
            className="caja-cxc-pagar-modal__body"
          >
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
                  onChange={(id) => {
                    setTipoPagoId(id)
                    if (esTipoPagoDigital(id) && !fechaTransferencia.trim()) {
                      setFechaTransferencia(nowDatetimeLocal())
                    }
                  }}
                  disabled={mediosLoading || pagar.isPending}
                  wrap
                />
              </div>
            </div>
            {digital ? (
              <>
                {/* QR / celular / cuenta·CCI con monto embebido (paridad cobro diario). */}
                <CobroMedioInstrucciones
                  tipoPagoId={tipoPagoId}
                  monto={payRow.monto}
                  montoLabel={formatMoney(payRow.monto)}
                />
                <Alert
                  type="info"
                  showIcon
                  message="Tras el pago del cliente, tipifique fecha/hora del voucher. Quedará pendiente de verificación del encargado."
                />
                <div>
                  <Text type="secondary">Fecha/hora del voucher</Text>
                  <div style={{ marginTop: 8 }}>
                    <FechaHoraDigitalField
                      value={fechaTransferencia}
                      status={
                        fechaTouched && !fechaTransferencia.trim()
                          ? 'error'
                          : undefined
                      }
                      onChange={(v) => {
                        setFechaTransferencia(v)
                        setFechaTouched(true)
                      }}
                    />
                  </div>
                </div>
              </>
            ) : null}
          </Space>
        ) : null}
      </CajaModal>
    </CajaSection>
  )
}
