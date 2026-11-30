import { useMemo, useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import {
  Alert,
  Button,
  Form,
  Input,
  InputNumber,
  Select,
  Typography,
} from 'antd'
import {
  confirmarClaveCajaDiario,
  entradaSalidaCajaDiario,
  fetchTipoOperaciones,
} from '../../../api/cajaDiario'
import { useEsCentral } from '../../../hooks/useEsCentral'
import { useMediosPagoOperativos } from '../../../hooks/useMediosPagoOperativos'
import { ClienteBuscarAutoComplete } from '../../../components/caja/ClienteBuscarAutoComplete'
import { CobroMedioInstrucciones } from '../../../components/caja/CobroMedioInstrucciones'
import { TipoPagoChips } from '../../../components/caja/TipoPagoChips'
import { CajaModal } from '../../../components/caja/CajaModal'
import { cajaConfirm } from '../../../components/caja/cajaConfirm'
import type { TipoOperacionListItem } from '../../../types/api'
import { toLegacyFechaTransferencia } from '../../../utils/formatFecha'
import { esTipoPagoDigital } from '../../../utils/tipoPago'
import { FIELD_MAX, glosaRules, moneyRequired } from '../../../validation/formRules'
import {
  FechaHoraDigitalField,
  nowDatetimeLocal,
} from '../components/FechaHoraDigitalField'
import { cajaToastError, cajaToastSuccess } from './cajaFeedback'
import type { CajaSession } from './types'
import { errMsg } from './types'

const { Paragraph } = Typography

type EsFormValues = {
  personaId: number
  tipoOperacionId: number
  importe: number
  descripcion?: string
  tipoPagoId: number
  fechaPagoTransferencia?: string
}

export function EntradaSalidaTab({
  ctx,
  onChanged,
}: {
  ctx: CajaSession
  onChanged: () => void
}) {
  const { esCentral } = useEsCentral()
  const [form] = Form.useForm<EsFormValues>()
  const [clienteLabel, setClienteLabel] = useState('')
  const [claveModalOpen, setClaveModalOpen] = useState(false)
  const [claveAdmin, setClaveAdmin] = useState('')
  const [pendingValues, setPendingValues] = useState<EsFormValues | null>(null)
  const tiposQuery = useQuery({
    queryKey: ['tipo-operaciones'],
    queryFn: fetchTipoOperaciones,
  })
  const { options: tipoPagoOptionsRaw, isLoading: mediosLoading } =
    useMediosPagoOperativos(ctx.oficinaId, { esCentral })
  const tipoPagoOptions = useMemo(
    () => tipoPagoOptionsRaw.map((t) => ({ value: t.value, label: t.label })),
    [tipoPagoOptionsRaw],
  )

  const tiposCaja = (tiposQuery.data ?? []).filter((t) => t.indCajaDiario)

  const guardar = useMutation({
    mutationFn: (values: EsFormValues) => {
      const digitalPay = esTipoPagoDigital(values.tipoPagoId)
      const fechaLegacy = digitalPay
        ? (
            toLegacyFechaTransferencia(values.fechaPagoTransferencia) ??
            values.fechaPagoTransferencia?.trim() ??
            ''
          ).slice(0, 16)
        : undefined
      return entradaSalidaCajaDiario({
        oficinaId: ctx.oficinaId,
        cajaDiarioId: ctx.cajaDiarioId,
        personaId: values.personaId,
        tipoOperacionId: values.tipoOperacionId,
        importe: values.importe,
        descripcion: values.descripcion ?? null,
        tipoPagoId: values.tipoPagoId,
        fechaPagoTransferencia: digitalPay ? fechaLegacy : undefined,
      })
    },
    onSuccess: (r) => {
      cajaToastSuccess(`Registrado (código ${r.resultCode})`, 'caja-es')
      form.resetFields()
      form.setFieldsValue({
        tipoPagoId: 1,
        fechaPagoTransferencia: nowDatetimeLocal(),
      })
      setClienteLabel('')
      onChanged()
    },
    onError: (e) => cajaToastError(errMsg(e)),
  })

  const tipoSel = Form.useWatch('tipoOperacionId', form)
  const tipoPagoWatch = Form.useWatch('tipoPagoId', form) ?? 1
  const fechaWatch = Form.useWatch('fechaPagoTransferencia', form) ?? ''
  const importeWatch = Form.useWatch('importe', form)
  const tipoOp = tiposCaja.find((t) => t.tipoOperacionId === tipoSel)
  const esEgreso = tipoOp != null && !tipoOp.indEntrada
  const digital = esTipoPagoDigital(tipoPagoWatch)
  const mostrarInstruccionesCobro = digital && !esEgreso

  const ejecutarGuardar = (v: EsFormValues) => {
    if (digital && !String(v.fechaPagoTransferencia ?? '').trim()) {
      cajaToastError('Indique fecha y hora del voucher / transferencia.')
      return
    }
    if (esEgreso) {
      setPendingValues(v)
      setClaveModalOpen(true)
      return
    }
    guardar.mutate(v)
  }

  return (
    <div className="caja-diario-entrada-salida">
      {esEgreso ? (
        <div className="caja-diario-entrada-salida-hint is-warning" role="note">
          <Paragraph type="warning" style={{ margin: 0 }}>
            Los egresos requieren clave de administrador. El importe actualiza el
            saldo de la caja; al transferir/cerrar a bóveda se mueve por medio.
          </Paragraph>
        </div>
      ) : (
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 12 }}
          message="Ingresos y egresos tipados actualizan MovimientoCaja y el saldo diario. Medios digitales quedan pendientes de verificación del encargado."
        />
      )}

      <Form
        className="caja-diario-entrada-salida-form"
        form={form}
        layout="vertical"
        initialValues={{
          tipoPagoId: 1,
          fechaPagoTransferencia: nowDatetimeLocal(),
        }}
        onFinish={(v) => {
          cajaConfirm({
            title: 'Confirmar operación',
            content: '¿Confirmar para realizar esta operación en caja?',
            onOk: () => ejecutarGuardar(v),
          })
        }}
      >
        <div className="caja-diario-es-grid">
          <Form.Item
            className="caja-diario-es-grid__full"
            label="Persona"
            required
          >
            <ClienteBuscarAutoComplete
              value={clienteLabel}
              onChange={setClienteLabel}
              onSelectPersona={(pid, label) => {
                setClienteLabel(label)
                form.setFieldValue('personaId', pid)
              }}
              placeholder="Buscar por DNI, nombre o código"
            />
          </Form.Item>
          <Form.Item
            name="personaId"
            hidden
            rules={[{ required: true, type: 'number', min: 1 }]}
          >
            <InputNumber />
          </Form.Item>
          <Form.Item
            name="tipoOperacionId"
            label="Tipo operación"
            rules={[{ required: true, message: 'Seleccione el tipo' }]}
          >
            <Select
              loading={tiposQuery.isLoading}
              options={tiposCaja.map((t: TipoOperacionListItem) => ({
                value: t.tipoOperacionId,
                label: `${t.codigo} — ${t.denominacion} (${t.indEntrada ? 'Ingreso' : 'Egreso'})`,
              }))}
              showSearch
              optionFilterProp="label"
              placeholder="Seleccione…"
            />
          </Form.Item>
          <Form.Item name="importe" label="Importe" rules={moneyRequired()}>
            <InputNumber
              style={{ width: '100%' }}
              min={0.01}
              step={0.01}
              precision={2}
            />
          </Form.Item>
          <Form.Item name="tipoPagoId" hidden rules={[{ required: true }]}>
            <InputNumber />
          </Form.Item>
          <Form.Item
            className="caja-diario-es-grid__full"
            label="Tipo pago"
            required
          >
            <TipoPagoChips
              value={tipoPagoWatch}
              options={tipoPagoOptions}
              onChange={(id) => form.setFieldValue('tipoPagoId', id)}
              disabled={mediosLoading || guardar.isPending}
              wrap
            />
          </Form.Item>
          {digital ? (
            <>
              <Form.Item name="fechaPagoTransferencia" hidden>
                <Input />
              </Form.Item>
              <Form.Item
                className="caja-diario-es-grid__full"
                label="Fecha/hora voucher"
                required
              >
                <FechaHoraDigitalField
                  value={fechaWatch}
                  onChange={(next) =>
                    form.setFieldValue('fechaPagoTransferencia', next)
                  }
                />
              </Form.Item>
            </>
          ) : null}
          {mostrarInstruccionesCobro ? (
            <div className="caja-diario-es-grid__full">
              <CobroMedioInstrucciones
                tipoPagoId={tipoPagoWatch}
                monto={
                  typeof importeWatch === 'number' && importeWatch > 0
                    ? importeWatch
                    : null
                }
              />
            </div>
          ) : null}
          {digital && esEgreso ? (
            <Alert
              className="caja-diario-es-grid__full"
              type="warning"
              showIcon
              style={{ marginBottom: 12 }}
              message="Egreso digital: tipifique fecha/hora del voucher. Debita el saldo de caja; no muestra QR de cobro."
            />
          ) : null}
          <Form.Item
            className="caja-diario-es-grid__full"
            name="descripcion"
            label="Descripción"
            rules={glosaRules}
          >
            <Input.TextArea rows={2} maxLength={FIELD_MAX.glosa} showCount />
          </Form.Item>
        </div>
        <div className="caja-diario-es-actions">
          <Button type="primary" htmlType="submit" loading={guardar.isPending}>
            Realizar operación
          </Button>
        </div>
      </Form>

      <CajaModal
        title="Autorización de egreso"
        open={claveModalOpen}
        onCancel={() => {
          setClaveModalOpen(false)
          setClaveAdmin('')
          setPendingValues(null)
        }}
        onOk={async () => {
          try {
            const r = await confirmarClaveCajaDiario(claveAdmin)
            if (!r.autorizado) {
              cajaToastError(r.mensaje ?? 'NO AUTORIZADO!!!!')
              return
            }
            if (pendingValues) {
              guardar.mutate(pendingValues)
            }
            setClaveModalOpen(false)
            setClaveAdmin('')
            setPendingValues(null)
          } catch (e) {
            cajaToastError(errMsg(e))
          }
        }}
        okText="Confirmar"
        confirmLoading={guardar.isPending}
      >
        <Paragraph type="secondary">
          Los egresos requieren clave de administrador.
        </Paragraph>
        <Input.Password
          placeholder="Clave de administrador"
          value={claveAdmin}
          onChange={(e) => setClaveAdmin(e.target.value)}
          autoFocus
        />
      </CajaModal>
    </div>
  )
}
