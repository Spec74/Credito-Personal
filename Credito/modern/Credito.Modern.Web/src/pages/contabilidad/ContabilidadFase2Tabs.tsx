import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Alert,
  Button,
  Card,
  Checkbox,
  Col,
  DatePicker,
  Descriptions,
  Form,
  Input,
  InputNumber,
  Modal,
  Row,
  Select,
  Space,
  Table,
  Tag,
  message,
} from 'antd'
import { PlusOutlined, ThunderboltOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import {
  fetchContabilidadAsientos,
  fetchContabilidadConciliacion,
  fetchContabilidadEstadosFinancieros,
  fetchContabilidadGastos,
  fetchContabilidadTributario,
  generarAsientosPeriodo,
  registrarContabilidadGasto,
  type ContabilidadAsiento,
  type ContabilidadAsientoDetalle,
  type ContabilidadBalanceCuenta,
  type ContabilidadGasto,
} from '../../api/contabilidad'

const fmtSoles = (v: number | null | undefined) =>
  `S/ ${Number(v ?? 0).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

interface Props {
  periodo: string
  sedeEfectiva: number | undefined
  oficinaSesionId: number
  puedeOperar: boolean
  estaCerrado: boolean
}

export function AsientosTab({ periodo, sedeEfectiva, puedeOperar, estaCerrado }: Props) {
  const qc = useQueryClient()
  const query = useQuery({
    queryKey: ['conta-asientos', periodo, sedeEfectiva ?? 'red'],
    queryFn: () => fetchContabilidadAsientos(periodo, sedeEfectiva),
  })

  const genMut = useMutation({
    mutationFn: () => generarAsientosPeriodo({ periodo, oficinaId: sedeEfectiva }),
    onSuccess: (res) => {
      message.success(res.mensaje)
      void qc.invalidateQueries({ queryKey: ['conta-asientos'] })
    },
    onError: (err: unknown) => message.error(err instanceof Error ? err.message : 'Error generando asientos'),
  })

  return (
    <>
      {puedeOperar ? (
        <div style={{ marginBottom: 12 }}>
          <Button
            type="primary"
            icon={<ThunderboltOutlined />}
            loading={genMut.isPending}
            disabled={estaCerrado}
            onClick={() => genMut.mutate()}
          >
            Generar asientos PCGE ({periodo})
          </Button>
        </div>
      ) : null}
      <Table<ContabilidadAsiento>
        rowKey="asientoId"
        size="small"
        loading={query.isLoading}
        dataSource={query.data ?? []}
        expandable={{
          expandedRowRender: (record) => (
            <Table<ContabilidadAsientoDetalle>
              rowKey="asientoDetalleId"
              size="small"
              pagination={false}
              dataSource={record.detalles}
              columns={[
                { title: '#', dataIndex: 'linea', width: 50 },
                { title: 'Cuenta', dataIndex: 'cuentaCodigo', width: 95 },
                { title: 'Denominación', dataIndex: 'cuentaNombre' },
                { title: 'Referencia', dataIndex: 'referencia' },
                { title: 'Debe', dataIndex: 'debe', align: 'right', render: fmtSoles },
                { title: 'Haber', dataIndex: 'haber', align: 'right', render: fmtSoles },
              ]}
            />
          ),
        }}
        columns={[
          { title: 'ID', dataIndex: 'asientoId', width: 80 },
          { title: 'Agencia', dataIndex: 'agencia', width: 150 },
          {
            title: 'Fecha',
            dataIndex: 'fechaContable',
            width: 110,
            render: (v: string) => dayjs(v).format('DD/MM/YYYY'),
          },
          { title: 'Origen', dataIndex: 'origen', width: 120, render: (v: string) => <Tag>{v}</Tag> },
          { title: 'Glosa', dataIndex: 'glosa', ellipsis: true },
          { title: 'Debe', dataIndex: 'totalDebe', align: 'right', render: fmtSoles },
          { title: 'Haber', dataIndex: 'totalHaber', align: 'right', render: fmtSoles },
          {
            title: 'Estado',
            dataIndex: 'estado',
            width: 100,
            render: (v: string) => <Tag color={v === 'VIGENTE' ? 'green' : 'default'}>{v}</Tag>,
          },
        ]}
      />
    </>
  )
}

export function ConciliacionTab({ periodo, sedeEfectiva }: Pick<Props, 'periodo' | 'sedeEfectiva'>) {
  const query = useQuery({
    queryKey: ['conta-conciliacion', periodo, sedeEfectiva ?? 'red'],
    queryFn: () => fetchContabilidadConciliacion(periodo, sedeEfectiva),
  })
  const d = query.data
  if (!d) return null

  return (
    <Space direction="vertical" style={{ width: '100%' }} size="middle">
      <Alert
        type={d.todoCuadrado ? 'success' : 'warning'}
        showIcon
        message={
          d.todoCuadrado
            ? 'Conciliación cuadrada: el auxiliar de cobros coincide al céntimo con caja/bancos.'
            : `Existe una diferencia de ${fmtSoles(d.diferenciaCobrosCaja)} entre el auxiliar de cobros y MovimientoCaja. Ejecute "Ejecutar devengo y desglose" para sincronizar.`
        }
      />
      <Row gutter={[16, 16]}>
        <Col xs={24} md={12}>
          <Card size="small" title="Conciliación de Capital">
            <Descriptions column={1} size="small" bordered>
              <Descriptions.Item label="Capital inicial">{fmtSoles(d.capitalInicial)}</Descriptions.Item>
              <Descriptions.Item label="+ Desembolsos del mes">{fmtSoles(d.desembolsosMes)}</Descriptions.Item>
              <Descriptions.Item label="- Amortizaciones del mes">{fmtSoles(d.amortizacionesMes)}</Descriptions.Item>
              <Descriptions.Item label="= Capital final">{fmtSoles(d.capitalFinal)}</Descriptions.Item>
            </Descriptions>
          </Card>
        </Col>
        <Col xs={24} md={12}>
          <Card size="small" title="Conciliación de Intereses">
            <Descriptions column={1} size="small" bordered>
              <Descriptions.Item label="Interés por cobrar inicial">{fmtSoles(d.interesPorCobrarInicial)}</Descriptions.Item>
              <Descriptions.Item label="+ Devengo del mes">{fmtSoles(d.interesDevengadoMes)}</Descriptions.Item>
              <Descriptions.Item label="- Cobros aplicados">{fmtSoles(d.interesCobradoMes)}</Descriptions.Item>
              <Descriptions.Item label="= Interés por cobrar final">{fmtSoles(d.interesPorCobrarFinal)}</Descriptions.Item>
              <Descriptions.Item label="Interés futuro (por devengar)">{fmtSoles(d.interesFuturoCierre)}</Descriptions.Item>
            </Descriptions>
          </Card>
        </Col>
        <Col xs={24}>
          <Card size="small" title="Conciliación Auxiliar vs. Caja / Bancos / Medios Digitales">
            <Descriptions column={3} size="small" bordered>
              <Descriptions.Item label="Auxiliar cobros">{fmtSoles(d.auxiliarCobrosMes)}</Descriptions.Item>
              <Descriptions.Item label="Caja cobros">{fmtSoles(d.cajaCobrosMes)}</Descriptions.Item>
              <Descriptions.Item label="Diferencia cobros">
                <Tag color={d.diferenciaCobrosCaja === 0 ? 'green' : 'red'}>{fmtSoles(d.diferenciaCobrosCaja)}</Tag>
              </Descriptions.Item>
              <Descriptions.Item label="Auxiliar desembolsos">{fmtSoles(d.auxiliarDesembolsosMes)}</Descriptions.Item>
              <Descriptions.Item label="Caja desembolsos">{fmtSoles(d.cajaDesembolsosMes)}</Descriptions.Item>
              <Descriptions.Item label="Diferencia desembolsos">
                <Tag color={d.diferenciaDesembolsosCaja === 0 ? 'green' : 'orange'}>
                  {fmtSoles(d.diferenciaDesembolsosCaja)}
                </Tag>
              </Descriptions.Item>
            </Descriptions>
          </Card>
        </Col>
      </Row>
    </Space>
  )
}

export function GastosTab({ periodo, sedeEfectiva, oficinaSesionId, puedeOperar, estaCerrado }: Props) {
  const qc = useQueryClient()
  const [open, setOpen] = useState(false)
  const [form] = Form.useForm()

  const query = useQuery({
    queryKey: ['conta-gastos', periodo, sedeEfectiva ?? 'red'],
    queryFn: () => fetchContabilidadGastos(periodo, sedeEfectiva),
  })

  const regMut = useMutation({
    mutationFn: (vals: {
      proveedorRuc: string
      proveedorNombre: string
      tipoComprobante: string
      serieNumero: string
      fechaDevengo: dayjs.Dayjs
      cuentaCodigo: string
      baseImponible: number
      igv: number
      esDeducibleTributario: boolean
      sustento?: string
    }) =>
      registrarContabilidadGasto({
        oficinaId: sedeEfectiva ?? oficinaSesionId,
        proveedorRuc: vals.proveedorRuc,
        proveedorNombre: vals.proveedorNombre,
        tipoComprobante: vals.tipoComprobante,
        serieNumero: vals.serieNumero,
        fechaDevengo: vals.fechaDevengo.format('YYYY-MM-DD'),
        cuentaCodigo: vals.cuentaCodigo || '6399',
        baseImponible: Number(vals.baseImponible ?? 0),
        igv: Number(vals.igv ?? 0),
        esDeducibleTributario: Boolean(vals.esDeducibleTributario),
        sustento: vals.sustento,
      }),
    onSuccess: () => {
      message.success('Gasto registrado correctamente.')
      setOpen(false)
      form.resetFields()
      void qc.invalidateQueries({ queryKey: ['conta-gastos'] })
      void qc.invalidateQueries({ queryKey: ['conta-resumen'] })
      void qc.invalidateQueries({ queryKey: ['conta-tributario'] })
    },
    onError: (err: unknown) => message.error(err instanceof Error ? err.message : 'Error registrando gasto'),
  })

  return (
    <>
      {puedeOperar ? (
        <div style={{ marginBottom: 12 }}>
          <Button type="primary" icon={<PlusOutlined />} disabled={estaCerrado} onClick={() => setOpen(true)}>
            Registrar gasto
          </Button>
        </div>
      ) : null}
      <Table<ContabilidadGasto>
        rowKey="gastoId"
        size="small"
        loading={query.isLoading}
        dataSource={query.data ?? []}
        columns={[
          { title: 'Agencia', dataIndex: 'agencia', width: 140 },
          { title: 'RUC', dataIndex: 'proveedorRuc', width: 115 },
          { title: 'Proveedor', dataIndex: 'proveedorNombre', ellipsis: true },
          { title: 'Comp.', dataIndex: 'tipoComprobante', width: 100 },
          { title: 'Serie-N°', dataIndex: 'serieNumero', width: 120 },
          {
            title: 'Fecha',
            dataIndex: 'fechaDevengo',
            width: 105,
            render: (v: string) => dayjs(v).format('DD/MM/YYYY'),
          },
          { title: 'Base', dataIndex: 'baseImponible', align: 'right', render: fmtSoles },
          { title: 'IGV', dataIndex: 'igv', align: 'right', render: fmtSoles },
          { title: 'Total', dataIndex: 'total', align: 'right', render: fmtSoles },
          {
            title: 'Deducible',
            dataIndex: 'esDeducibleTributario',
            width: 95,
            render: (v: boolean) => <Tag color={v ? 'green' : 'orange'}>{v ? 'Sí' : 'No'}</Tag>,
          },
        ]}
      />

      <Modal
        title="Registrar gasto operativo"
        open={open}
        onCancel={() => setOpen(false)}
        onOk={() => form.submit()}
        confirmLoading={regMut.isPending}
      >
        <Form
          form={form}
          layout="vertical"
          initialValues={{
            tipoComprobante: 'FACTURA',
            cuentaCodigo: '6399',
            fechaDevengo: dayjs(),
            igv: 0,
            esDeducibleTributario: true,
          }}
          onFinish={(vals) => regMut.mutate(vals)}
        >
          <Row gutter={12}>
            <Col span={10}>
              <Form.Item name="proveedorRuc" label="RUC / DNI" rules={[{ required: true }]}>
                <Input maxLength={20} />
              </Form.Item>
            </Col>
            <Col span={14}>
              <Form.Item name="proveedorNombre" label="Proveedor" rules={[{ required: true }]}>
                <Input maxLength={150} />
              </Form.Item>
            </Col>
            <Col span={10}>
              <Form.Item name="tipoComprobante" label="Comprobante" rules={[{ required: true }]}>
                <Select
                  options={[
                    { value: 'FACTURA', label: 'Factura' },
                    { value: 'BOLETA', label: 'Boleta' },
                    { value: 'RECIBO_HONORARIOS', label: 'Recibo Honorarios' },
                    { value: 'OTRO', label: 'Otro' },
                  ]}
                />
              </Form.Item>
            </Col>
            <Col span={14}>
              <Form.Item name="serieNumero" label="Serie y número" rules={[{ required: true }]}>
                <Input placeholder="F001-000123" maxLength={40} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="fechaDevengo" label="Fecha de devengo" rules={[{ required: true }]}>
                <DatePicker style={{ width: '100%' }} format="DD/MM/YYYY" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="cuentaCodigo" label="Cuenta PCGE">
                <Input maxLength={20} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="baseImponible" label="Base imponible (S/)" rules={[{ required: true }]}>
                <InputNumber min={0} precision={2} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="igv" label="IGV (S/)">
                <InputNumber min={0} precision={2} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item name="esDeducibleTributario" valuePropName="checked">
            <Checkbox>Gasto deducible tributariamente</Checkbox>
          </Form.Item>
          <Form.Item name="sustento" label="Sustento / detalle">
            <Input.TextArea rows={2} maxLength={300} />
          </Form.Item>
        </Form>
      </Modal>
    </>
  )
}

export function ReporteTributarioTab({ periodo, sedeEfectiva }: Pick<Props, 'periodo' | 'sedeEfectiva'>) {
  const query = useQuery({
    queryKey: ['conta-tributario', periodo, sedeEfectiva ?? 'red'],
    queryFn: () => fetchContabilidadTributario(periodo, sedeEfectiva),
  })
  const t = query.data
  if (!t) return null

  return (
    <Space direction="vertical" style={{ width: '100%' }} size="middle">
      <Alert
        type={t.configuracionAprobada ? 'info' : 'warning'}
        showIcon
        message={
          t.configuracionAprobada
            ? `Configuración fiscal aprobada por ${t.aprobadoPor} (${t.regimenTributario}). No enviar a SUNAT sin revisión del contador.`
            : 'Configuración fiscal en borrador (pendiente de aprobación de Contabilidad en CONTA.ConfiguracionFiscal). No enviar a SUNAT sin revisión y aprobación.'
        }
      />
      <Row gutter={[16, 16]}>
        <Col xs={24} md={12}>
          <Card size="small" title={`Impuesto a la Renta — Pago a cuenta (${(t.tasaPagoCuentaRenta * 100).toFixed(2)}%)`}>
            <Descriptions column={1} size="small" bordered>
              <Descriptions.Item label="Ingresos financieros devengados">{fmtSoles(t.ingresosFinancierosDevengados)}</Descriptions.Item>
              <Descriptions.Item label="Otros ingresos gravables (mora/adm)">{fmtSoles(t.otrosIngresosGravables)}</Descriptions.Item>
              <Descriptions.Item label="Descuentos y ajustes">{fmtSoles(t.descuentosYAjustes)}</Descriptions.Item>
              <Descriptions.Item label="Base pagos a cuenta de Renta">{fmtSoles(t.basePagoCuentaRenta)}</Descriptions.Item>
              <Descriptions.Item label="Pago a cuenta estimado">
                <strong>{fmtSoles(t.pagoCuentaRentaEstimado)}</strong>
              </Descriptions.Item>
              <Descriptions.Item label="Gastos contables / deducibles / no deducibles">
                {fmtSoles(t.gastosContablesMes)} / {fmtSoles(t.gastosDeduciblesMes)} / {fmtSoles(t.gastosNoDeduciblesMes)}
              </Descriptions.Item>
            </Descriptions>
          </Card>
        </Col>
        <Col xs={24} md={12}>
          <Card size="small" title={`IGV (${(t.tasaIgv * 100).toFixed(0)}%) — Regla separada de Renta`}>
            <Descriptions column={1} size="small" bordered>
              <Descriptions.Item label="Operaciones gravadas IGV">{fmtSoles(t.operacionesGravadasIgv)}</Descriptions.Item>
              <Descriptions.Item label="Operaciones no gravadas IGV">{fmtSoles(t.operacionesNoGravadasIgv)}</Descriptions.Item>
              <Descriptions.Item label="Débito fiscal IGV">{fmtSoles(t.debitoFiscalIgv)}</Descriptions.Item>
              <Descriptions.Item label="Crédito fiscal IGV (gastos)">{fmtSoles(t.creditoFiscalIgv)}</Descriptions.Item>
              <Descriptions.Item label="Saldo IGV (positivo=pagar / negativo=crédito)">
                <strong>{fmtSoles(t.saldoIgvPagarOAplicar)}</strong>
              </Descriptions.Item>
              <Descriptions.Item label="Comprobantes de gasto del mes">{t.comprobantesGastoCount}</Descriptions.Item>
            </Descriptions>
          </Card>
        </Col>
      </Row>
    </Space>
  )
}

export function EstadosFinancierosTab({ periodo, sedeEfectiva }: Pick<Props, 'periodo' | 'sedeEfectiva'>) {
  const query = useQuery({
    queryKey: ['conta-estados-fin', periodo, sedeEfectiva ?? 'red'],
    queryFn: () => fetchContabilidadEstadosFinancieros(periodo, sedeEfectiva),
  })
  const e = query.data
  if (!e) return null

  return (
    <Space direction="vertical" style={{ width: '100%' }} size="middle">
      <Card size="small" title={`Estado de Resultados del periodo ${e.periodo} (${e.alcanceLabel})`}>
        <Descriptions column={2} size="small" bordered>
          <Descriptions.Item label="Ingresos financieros (intereses devengados)">
            {fmtSoles(e.ingresosFinancieros)}
          </Descriptions.Item>
          <Descriptions.Item label="Ingresos moratorios y otros">
            {fmtSoles(e.ingresosMoratoriosYOtros)}
          </Descriptions.Item>
          <Descriptions.Item label="Total ingresos">{fmtSoles(e.totalIngresos)}</Descriptions.Item>
          <Descriptions.Item label="(-) Gastos operativos">{fmtSoles(e.totalGastosOperativos)}</Descriptions.Item>
          <Descriptions.Item label="Resultado neto del periodo">
            <strong>{fmtSoles(e.resultadoNetoPeriodo)}</strong>
          </Descriptions.Item>
          <Descriptions.Item label="Margen neto">
            <Tag color={e.resultadoNetoPeriodo >= 0 ? 'green' : 'red'}>{e.margenNetoPorcentaje.toFixed(2)}%</Tag>
          </Descriptions.Item>
        </Descriptions>
      </Card>

      <Card size="small" title="Balance de Comprobación / Libro Mayor resumido por cuenta PCGE">
        <Table<ContabilidadBalanceCuenta>
          rowKey="cuentaCodigo"
          size="small"
          pagination={false}
          dataSource={e.balanceComprobacion}
          columns={[
            { title: 'Cuenta', dataIndex: 'cuentaCodigo', width: 95 },
            { title: 'Denominación', dataIndex: 'denominacion' },
            { title: 'Tipo', dataIndex: 'tipoCuenta', width: 105, render: (v: string) => <Tag>{v}</Tag> },
            { title: 'Debe', dataIndex: 'debePeriodo', align: 'right', render: fmtSoles },
            { title: 'Haber', dataIndex: 'haberPeriodo', align: 'right', render: fmtSoles },
            { title: 'Saldo deudor', dataIndex: 'saldoDeudor', align: 'right', render: fmtSoles },
            { title: 'Saldo acreedor', dataIndex: 'saldoAcreedor', align: 'right', render: fmtSoles },
          ]}
          summary={() => (
            <Table.Summary.Row>
              <Table.Summary.Cell index={0} colSpan={3}>
                <strong>TOTALES</strong>
              </Table.Summary.Cell>
              <Table.Summary.Cell index={3} align="right">
                <strong>{fmtSoles(e.totalDebe)}</strong>
              </Table.Summary.Cell>
              <Table.Summary.Cell index={4} align="right">
                <strong>{fmtSoles(e.totalHaber)}</strong>
              </Table.Summary.Cell>
              <Table.Summary.Cell index={5} align="right">
                <strong>{fmtSoles(e.totalSaldoDeudor)}</strong>
              </Table.Summary.Cell>
              <Table.Summary.Cell index={6} align="right">
                <strong>{fmtSoles(e.totalSaldoAcreedor)}</strong>
              </Table.Summary.Cell>
            </Table.Summary.Row>
          )}
        />
      </Card>
    </Space>
  )
}
