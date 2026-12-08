import { useEffect, useMemo, useState } from 'react'
import { Alert, Button, Form, InputNumber, Space, Typography } from 'antd'
import { CajaModal } from '../../../components/caja/CajaModal'
import { credixWarning } from '../../../components/credix'
import { formatMoney } from '../../../utils/formatMoney'
import { roundMoney } from '../../../utils/money'
import {
  CONTEO_DENOMINACIONES,
  CONTEO_ZERO_VALUES,
  evaluarConteoCierre,
  sumarConteoBilletes,
  type ConteoFormValues,
} from '../../../utils/conteoBilletes'

const { Text } = Typography

type Props = {
  open: boolean
  /** Efectivo tipado a cubrir con billetes (no incluye Yape/Interbank…). */
  importeCierre: number
  /** Posición total (efectivo + digitales) solo informativa. */
  importeTotal?: number
  loading?: boolean
  onCancel: () => void
  onConfirm: (sobrante: number) => void | Promise<void>
}

export function ConteoBilletesModal({
  open,
  importeCierre,
  importeTotal,
  loading,
  onCancel,
  onConfirm,
}: Props) {
  const [form] = Form.useForm<ConteoFormValues>()
  const [revision, setRevision] = useState(0)
  const [mostrarDetalleCero, setMostrarDetalleCero] = useState(false)

  useEffect(() => {
    if (!open) {
      form.resetFields()
      setRevision(0)
      setMostrarDetalleCero(false)
      return
    }
    form.setFieldsValue(CONTEO_ZERO_VALUES)
    setRevision((n) => n + 1)
  }, [open, form])

  const conteoTotal = useMemo(() => {
    return sumarConteoBilletes(form.getFieldsValue(true))
    // eslint-disable-next-line react-hooks/exhaustive-deps -- revision fuerza recálculo al editar cantidades
  }, [form, revision])

  const evalCierre = useMemo(
    () => evaluarConteoCierre(importeCierre, conteoTotal),
    [importeCierre, conteoTotal],
  )

  const digitales =
    importeTotal != null
      ? Math.max(0, roundMoney(importeTotal - evalCierre.requerido))
      : null

  const handleOk = async () => {
    const values = await form.validateFields()
    const total = sumarConteoBilletes(values)
    const result = evaluarConteoCierre(importeCierre, total)
    if (!result.suficiente) {
      credixWarning({
        title: 'Conteo insuficiente',
        content: `Faltan S/ ${formatMoney(result.faltante)}. Cuente al menos el efectivo tipado (S/ ${formatMoney(result.requerido)}). Los digitales no se cuentan aquí: pasan a bóveda con su mismo medio.`,
      })
      return
    }
    await onConfirm(result.sobrante)
  }

  const limpiar = () => {
    form.setFieldsValue(CONTEO_ZERO_VALUES)
    setRevision((n) => n + 1)
  }

  const mostrarGrilla = !evalCierre.sinEfectivo || mostrarDetalleCero

  return (
    <CajaModal
      title={evalCierre.sinEfectivo ? 'Cierre sin efectivo tipado' : 'Conteo de billetes'}
      open={open}
      onCancel={onCancel}
      onOk={() => void handleOk()}
      okText="Cerrar y transferir"
      okButtonProps={{ danger: true }}
      cancelText="Salir"
      confirmLoading={loading}
      width={560}
      className="caja-saldos-conteo-modal"
      destroyOnHidden
    >
      <div className="caja-saldos-conteo-modal__resumen" role="status">
        <div className="caja-saldos-conteo-modal__kpi">
          <span>Efectivo a contar</span>
          <strong>S/ {formatMoney(evalCierre.requerido)}</strong>
        </div>
        {importeTotal != null ? (
          <div className="caja-saldos-conteo-modal__kpi">
            <span>Posición total</span>
            <strong>S/ {formatMoney(importeTotal)}</strong>
          </div>
        ) : null}
        {digitales != null && digitales > 0 ? (
          <div className="caja-saldos-conteo-modal__kpi">
            <span>Digitales (sin contar)</span>
            <strong>S/ {formatMoney(digitales)}</strong>
          </div>
        ) : null}
      </div>

      {evalCierre.sinEfectivo ? (
        <Alert
          type="success"
          showIcon
          style={{ marginBottom: 12 }}
          message="Sin efectivo tipado: cierre normal"
          description={
            digitales != null && digitales > 0
              ? 'Solo hay saldos digitales (Yape, Plin, BCP, etc.). No hace falta contar billetes: se transfieren tipados a bóveda. Puede confirmar el cierre.'
              : 'No hay efectivo ni digitales pendientes de conteo. Puede confirmar el cierre con sobrante S/ 0.00.'
          }
          action={
            <Button size="small" type="link" onClick={() => setMostrarDetalleCero((v) => !v)}>
              {mostrarDetalleCero ? 'Ocultar billetes' : 'Registrar sobrante'}
            </Button>
          }
        />
      ) : (
        <Alert
          type={evalCierre.suficiente ? 'info' : 'warning'}
          showIcon
          style={{ marginBottom: 12 }}
          message={
            evalCierre.suficiente
              ? evalCierre.sobrante > 0
                ? `Conteo OK · sobrante S/ ${formatMoney(evalCierre.sobrante)} (se registra como efectivo)`
                : 'Conteo exacto · listo para cerrar'
              : `Faltan S/ ${formatMoney(evalCierre.faltante)} para cubrir el efectivo tipado`
          }
          description="Cuente solo billetes y monedas (hasta 5 céntimos). Yape, Plin, BCP, Interbank y BN pasan a bóveda con su mismo medio."
        />
      )}

      {mostrarGrilla ? (
        <>
          <div className="caja-saldos-conteo-modal__toolbar">
            <Text type="secondary">Cantidad por denominación</Text>
            <Button size="small" onClick={limpiar} disabled={loading}>
              Limpiar
            </Button>
          </div>
          <Form
            form={form}
            layout="vertical"
            initialValues={CONTEO_ZERO_VALUES}
            onValuesChange={() => setRevision((n) => n + 1)}
            requiredMark={false}
          >
            <div className="caja-saldos-conteo-modal__grid" role="group" aria-label="Denominaciones">
              {CONTEO_DENOMINACIONES.map((d) => {
                const qty = Number(form.getFieldValue(d.name) ?? 0)
                const line = roundMoney(Math.max(0, qty) * d.unit)
                return (
                  <Form.Item
                    key={d.name}
                    name={d.name}
                    label={
                      <span className="caja-saldos-conteo-modal__denom-label">
                        <span>{d.label}</span>
                        <span className="caja-saldos-conteo-modal__line">
                          S/ {formatMoney(line)}
                        </span>
                      </span>
                    }
                    rules={[{ type: 'number', min: 0, message: '≥ 0' }]}
                  >
                    <InputNumber
                      min={0}
                      step={1}
                      precision={0}
                      inputMode="numeric"
                      controls
                      style={{ width: '100%' }}
                      aria-label={`Cantidad ${d.label}`}
                    />
                  </Form.Item>
                )
              })}
            </div>
          </Form>
        </>
      ) : null}

      <div className="caja-saldos-conteo-modal__totales" aria-live="polite">
        <Space direction="vertical" size={2}>
          <Text>
            Conteo billetes: <strong>S/ {formatMoney(evalCierre.total)}</strong>
          </Text>
          {!evalCierre.suficiente ? (
            <Text type="danger">
              Faltante: <strong>S/ {formatMoney(evalCierre.faltante)}</strong>
            </Text>
          ) : (
            <Text type={evalCierre.sobrante > 0 ? 'success' : 'secondary'}>
              Sobrante (efectivo): <strong>S/ {formatMoney(evalCierre.sobrante)}</strong>
            </Text>
          )}
        </Space>
        <Text type="secondary" className="caja-saldos-conteo-modal__hint">
          {evalCierre.sinEfectivo
            ? 'Cierre permitido con conteo en cero.'
            : 'Confirme cuando el conteo cubra el efectivo tipado.'}
        </Text>
      </div>
    </CajaModal>
  )
}
