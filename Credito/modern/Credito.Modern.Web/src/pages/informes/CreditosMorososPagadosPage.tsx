import { useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import { SearchOutlined } from '@ant-design/icons'
import { Alert, Button, Form, InputNumber } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import dayjs, { type Dayjs } from 'dayjs'
import {
  downloadCreditosMorososPagadosCsv,
  downloadCreditosMorososPagadosPdf,
  fetchCreditosMorososPagados,
} from '../../api/creditoPlanes'
import { ApiError } from '../../api/errors'
import { useAuth } from '../../auth/useAuth'
import { InformeExportBar } from '../../components/informes/InformeExportBar'
import { CredixDataTable, CredixInformePage, CredixRangePicker } from '../../components/credix'
import { GestorSelect, OficinaSelect } from '../../components/reportes/ReporteFiltrosMaestros'
import { useEsCentral } from '../../hooks/useEsCentral'
import { readUrlDay, readUrlUserId, resolveInformeOficinaId } from '../../utils/informeUrlParams'

import { reportesCreditoBreadcrumb } from '../../utils/reportesBreadcrumbs'
import { useInformeStats } from '../../hooks/useInformeStats'
import { usePuedeElegirGestorInforme } from '../../hooks/usePuedeElegirGestorInforme'
import type {
  InformeRangoGestorParams,
  RptCreditosMorososPagadosRow,
} from '../../types/api'
import { formatFecha } from '../../utils/formatFecha'
import { formatMoney } from '../../utils/formatMoney'

type FormValues = {
  oficinaId: number
  rango: [Dayjs, Dayjs]
  usuarioId?: number
}

function toParams(v: FormValues): InformeRangoGestorParams {
  const p: InformeRangoGestorParams = {
    oficinaId: v.oficinaId,
    fechaIni: v.rango[0].format('YYYY-MM-DD'),
    fechaFin: v.rango[1].format('YYYY-MM-DD'),
  }
  if (v.usuarioId != null && v.usuarioId > 0) {
    p.usuarioId = v.usuarioId
  }
  return p
}

export function CreditosMorososPagadosPage() {
  const { session } = useAuth()
  const [form] = Form.useForm<FormValues>()
  const puedeElegirGestor = usePuedeElegirGestorInforme()
  const { esCentral } = useEsCentral()
  const [searchParams] = useSearchParams()
  const oficinaWatch = Form.useWatch('oficinaId', form)

  const defaultValues: FormValues = {
    oficinaId: session?.oficinaId ?? 0,
    rango: [dayjs().startOf('month'), dayjs()],
    usuarioId: puedeElegirGestor ? undefined : session?.usuarioId,
  }

  const consulta = useMutation({
    mutationFn: (v: FormValues) => fetchCreditosMorososPagados(toParams(v)),
  })

  useEffect(() => {
    if (!session) return
    const ini = readUrlDay(searchParams, 'pFechaIni', 'fechaIni')
    const fin = readUrlDay(searchParams, 'pFechaFin', 'fechaFin')
    const uid = readUrlUserId(searchParams)
    const next: FormValues = {
      oficinaId: resolveInformeOficinaId(searchParams, session.oficinaId),
      rango: ini && fin ? [ini, fin] : defaultValues.rango!,
      usuarioId: puedeElegirGestor
        ? uid != null && uid > 0
          ? uid
          : undefined
        : session.usuarioId,
    }
    form.setFieldsValue(next)
    if (
      searchParams.has('oficinaId') ||
      searchParams.has('pOficinaId') ||
      searchParams.has('usuarioId') ||
      searchParams.has('pUsuarioId') ||
      searchParams.has('fechaIni') ||
      searchParams.has('pFechaIni')
    ) {
      consulta.mutate(next)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- auto-consulta desde índice reportes
  }, [session, searchParams.toString(), puedeElegirGestor])
  const csv = useMutation({
    mutationFn: (v: FormValues) => downloadCreditosMorososPagadosCsv(toParams(v)),
  })

  const pdf = useMutation({
    mutationFn: (v: FormValues) => downloadCreditosMorososPagadosPdf(toParams(v)),
  })

  const stats = useInformeStats(consulta, oficinaWatch ?? session?.oficinaId)
  const columns: ColumnsType<RptCreditosMorososPagadosRow> = [
    { title: 'Crédito', dataIndex: 'creditoId', width: 75 },
    { title: 'Cliente', dataIndex: 'cliente', ellipsis: true },
    { title: 'Agente', dataIndex: 'agente', width: 120, ellipsis: true },
    {
      title: 'Monto',
      dataIndex: 'montoCredito',
      width: 95,
      align: 'right',
      render: formatMoney,
    },
    {
      title: 'Interés',
      dataIndex: 'interes',
      width: 85,
      align: 'right',
      render: formatMoney,
    },
    { title: 'Forma pago', dataIndex: 'formaPago', width: 90 },
    { title: 'Cuotas', dataIndex: 'numeroCuotas', width: 65 },
    {
      title: 'Gastos adm.',
      dataIndex: 'montoGastosAdm',
      width: 95,
      align: 'right',
      render: formatMoney,
    },
    {
      title: 'Cent. riesgo',
      dataIndex: 'centralRiesgo',
      width: 90,
      align: 'right',
      render: formatMoney,
    },
    {
      title: '1er pago',
      dataIndex: 'fechaPrimerPago',
      width: 100,
      render: formatFecha,
    },
    {
      title: 'Vencimiento',
      dataIndex: 'fechaVencimiento',
      width: 100,
      render: formatFecha,
    },
    {
      title: 'F. pagado',
      dataIndex: 'fechaPagado',
      width: 100,
      render: formatFecha,
    },
  ]

  return (
    <CredixInformePage
      title="Créditos morosos pagados"
      subtitle={undefined}
      breadcrumb={reportesCreditoBreadcrumb('Morosos pagados')}
      stats={stats}
      filters={
        <Form
          form={form}
          layout="inline"
          initialValues={defaultValues}
          onFinish={(v) => consulta.mutate(v)}
        >
          <Form.Item name="oficinaId" label="Oficina">
            <OficinaSelect disabled={!esCentral} size="middle" />
          </Form.Item>
          <Form.Item name="rango" rules={[{ required: true }]}>
            <CredixRangePicker format="DD/MM/YYYY" />
          </Form.Item>
          {puedeElegirGestor ? (
            <Form.Item name="usuarioId" label="Gestor">
              <GestorSelect allowAll legacyList size="middle" />
            </Form.Item>
          ) : (
            <Form.Item name="usuarioId" hidden>
              <InputNumber />
            </Form.Item>
          )}
          <Form.Item>
            <Button
              type="primary"
              icon={<SearchOutlined />}
              htmlType="submit"
              loading={consulta.isPending}
            >
              Consultar
            </Button>
          </Form.Item>
        </Form>
      }
      exportBar={
        <InformeExportBar
          hideCsv
          csvLoading={csv.isPending}
          pdfLoading={pdf.isPending}
          onCsv={async () => csv.mutate(await form.validateFields())}
          onPdfTabular={async () => pdf.mutate(await form.validateFields())}
        />
      }
      error={
        consulta.isError ? (
          <Alert
            type="error"
            showIcon
            style={{ marginBottom: 16 }}
            message={
              consulta.error instanceof ApiError ? consulta.error.message : 'Error en la consulta'
            }
          />
        ) : null
      }
    >
      <CredixDataTable<RptCreditosMorososPagadosRow>
        rowKey="creditoId"
        columns={columns}
        dataSource={consulta.data ?? []}
        loading={consulta.isPending}
        pagination={{ pageSize: 25 }}
        locale={{ emptyText: 'Consulte para ver morosos pagados' }}
      />
    </CredixInformePage>
  )
}
