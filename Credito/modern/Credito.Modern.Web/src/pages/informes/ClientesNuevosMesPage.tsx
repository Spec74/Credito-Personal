import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import { Alert, Button, Form, InputNumber, Segmented, Space, Switch, Table, Typography } from 'antd'
import { SearchOutlined } from '@ant-design/icons'
import type { Dayjs } from 'dayjs'
import dayjs from 'dayjs'
import {
  downloadClientesNuevosMesCsv,
  downloadClientesNuevosMesPdf,
  fetchClientesNuevosMes,
} from '../../api/creditoPlanes'
import { ApiError } from '../../api/errors'
import { useAuth } from '../../auth/useAuth'
import { InformeExportBar } from '../../components/informes/InformeExportBar'
import { CredixDataTable, CredixInformePage, CredixRangePicker, type CredixStatItem } from '../../components/credix'
import { GestorSelect, OficinaSelect } from '../../components/reportes/ReporteFiltrosMaestros'
import { useEsCentral } from '../../hooks/useEsCentral'
import {
  buildAgenteCaptacionResumenColumns,
  buildClientesNuevosMesInformeColumns,
  esCreditoEnCorte,
  normalizarNombrePersona,
  type AgenteCaptacionResumenRow,
} from '../../config/clientesNuevosMesInformeColumns'
import { reportesCreditoBreadcrumb } from '../../utils/reportesBreadcrumbs'
import { useInformeStats } from '../../hooks/useInformeStats'
import type { RptCreditoObservadoRow } from '../../types/api'
import { formatFecha } from '../../utils/formatFecha'
import { formatMoney } from '../../utils/formatMoney'
import { sumMoney } from '../../utils/money'
import { usePuedeElegirGestorInforme } from '../../hooks/usePuedeElegirGestorInforme'
import { readUrlDay, readUrlUserId, resolveInformeOficinaId } from '../../utils/informeUrlParams'
import {
  gestorLabelFromId,
  toClientesNuevosMesParams,
} from '../../utils/gestorInformeForm'

const RESUMEN_AGENTE_COLUMNS = buildAgenteCaptacionResumenColumns()

type FormValues = {
  oficinaId: number
  usuarioId?: number
  rango: [Dayjs, Dayjs]
}

type VistaReporte = 'ambos' | 'resumen' | 'detalle'

function mesCalendarioActual(): [Dayjs, Dayjs] {
  return [dayjs().startOf('month'), dayjs().endOf('month')]
}

export function ClientesNuevosMesPage() {
  const { session } = useAuth()
  const [searchParams] = useSearchParams()
  const [form] = Form.useForm<FormValues>()
  const [vista, setVista] = useState<VistaReporte>('ambos')
  const [mostrarExcluidos, setMostrarExcluidos] = useState(false)
  const puedeElegirGestor = usePuedeElegirGestorInforme()
  const { esCentral } = useEsCentral()
  const oficinaWatch = Form.useWatch('oficinaId', form)
  const rangoWatch = Form.useWatch('rango', form)
  const oficinaEfectiva = oficinaWatch ?? session?.oficinaId ?? 0

  const defaultValues: FormValues = {
    oficinaId: session?.oficinaId ?? 0,
    usuarioId: puedeElegirGestor ? undefined : session?.usuarioId,
    rango: mesCalendarioActual(),
  }

  const consulta = useMutation({
    mutationFn: (v: FormValues) => {
      if (!v.oficinaId) {
        throw new Error('Sin oficina en sesión')
      }
      return fetchClientesNuevosMes(
        toClientesNuevosMesParams(
          v.oficinaId,
          v.usuarioId,
          v.rango[0].format('YYYY-MM-DD'),
          v.rango[1].format('YYYY-MM-DD'),
        ),
      )
    },
  })

  useEffect(() => {
    if (!session) return
    const ini = readUrlDay(searchParams, 'pFechaIni', 'fechaIni')
    const fin = readUrlDay(searchParams, 'pFechaFin', 'fechaFin')
    const uid = readUrlUserId(searchParams)
    const next: FormValues = {
      oficinaId: resolveInformeOficinaId(searchParams, session.oficinaId),
      usuarioId:
        uid != null && uid > 0 ? uid : puedeElegirGestor ? undefined : session.usuarioId,
      rango: ini && fin ? [ini, fin] : mesCalendarioActual(),
    }
    form.setFieldsValue(next)
    if (
      searchParams.has('pOficinaId') ||
      searchParams.has('oficinaId') ||
      searchParams.has('pFechaIni') ||
      searchParams.has('fechaIni') ||
      searchParams.has('usuarioId') ||
      searchParams.has('pUsuarioId')
    ) {
      consulta.mutate(next)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- auto-consulta desde índice reportes
  }, [session, searchParams.toString()])

  const csv = useMutation({
    mutationFn: async (v: FormValues) => {
      if (!v.oficinaId) return
      await downloadClientesNuevosMesCsv(
        toClientesNuevosMesParams(
          v.oficinaId,
          v.usuarioId,
          v.rango[0].format('YYYY-MM-DD'),
          v.rango[1].format('YYYY-MM-DD'),
        ),
      )
    },
  })

  const pdf = useMutation({
    mutationFn: async (v: FormValues) => {
      if (!v.oficinaId) return
      await downloadClientesNuevosMesPdf(
        toClientesNuevosMesParams(
          v.oficinaId,
          v.usuarioId,
          v.rango[0].format('YYYY-MM-DD'),
          v.rango[1].format('YYYY-MM-DD'),
        ),
      )
    },
  })

  const filasTodas = useMemo(() => consulta.data ?? [], [consulta.data])
  const fechaFinCorteIso = (rangoWatch?.[1] ?? defaultValues.rango[1]).format('YYYY-MM-DD')

  const { filasEnCorte, filasExcluidas } = useMemo(() => {
    const enCorte: RptCreditoObservadoRow[] = []
    const excluidas: RptCreditoObservadoRow[] = []
    for (const row of filasTodas) {
      if (esCreditoEnCorte(row.fechaPrimerPago, fechaFinCorteIso)) {
        enCorte.push(row)
      } else {
        excluidas.push(row)
      }
    }
    return { filasEnCorte: enCorte, filasExcluidas: excluidas }
  }, [filasTodas, fechaFinCorteIso])

  const filasDetalle = useMemo(
    () => (mostrarExcluidos ? filasTodas : filasEnCorte),
    [mostrarExcluidos, filasTodas, filasEnCorte],
  )

  const resumenAgentes = useMemo((): AgenteCaptacionResumenRow[] => {
    const map = new Map<number, { agente: string; clientes: number; monto: number; interes: number }>()
    for (const r of filasEnCorte) {
      const prev = map.get(r.agenteId)
      if (prev) {
        prev.clientes += 1
        prev.monto += Number(r.montoCredito || 0)
        prev.interes += Number(r.interes || 0)
      } else {
        map.set(r.agenteId, {
          agente: normalizarNombrePersona(r.agente),
          clientes: 1,
          monto: Number(r.montoCredito || 0),
          interes: Number(r.interes || 0),
        })
      }
    }
    const totalMonto = sumMoney(filasEnCorte.map((r) => r.montoCredito))
    return Array.from(map.entries())
      .map(([agenteId, info]) => ({
        agenteId,
        agente: info.agente,
        clientes: info.clientes,
        monto: info.monto,
        interes: info.interes,
        participacionPct: totalMonto > 0 ? (info.monto / totalMonto) * 100 : 0,
      }))
      .sort((a, b) => b.clientes - a.clientes || b.monto - a.monto || a.agente.localeCompare(b.agente))
  }, [filasEnCorte])

  const detailColumns = useMemo(
    () => buildClientesNuevosMesInformeColumns(fechaFinCorteIso),
    [fechaFinCorteIso],
  )

  const queried = consulta.isSuccess || consulta.isError
  const exportDisabled = !consulta.isSuccess || filasTodas.length === 0

  const totalCapitalCorte = useMemo(
    () => sumMoney(filasEnCorte.map((r) => r.montoCredito)),
    [filasEnCorte],
  )
  const totalExcluidosCapital = useMemo(
    () => sumMoney(filasExcluidas.map((r) => r.montoCredito)),
    [filasExcluidas],
  )

  const statsExtras = useMemo((): CredixStatItem[] => {
    if (!consulta.isSuccess || filasTodas.length === 0) {
      return []
    }
    return [
      { value: String(filasEnCorte.length), label: 'Clientes nuevos (corte)', tone: 'default' },
      { value: formatMoney(totalCapitalCorte), label: 'Capital colocado', tone: 'green' },
      { value: String(resumenAgentes.length), label: 'Agentes con colocación', tone: 'default' },
    ]
  }, [consulta.isSuccess, filasTodas.length, filasEnCorte.length, totalCapitalCorte, resumenAgentes.length])

  const stats = useInformeStats(consulta, oficinaEfectiva, statsExtras)

  const gestorId = form.getFieldValue('usuarioId') as number | undefined
  const rango = rangoWatch

  return (
    <CredixInformePage
      title="Captación de clientes nuevos"
      subtitle="Control comercial de clientes nuevos desembolsados en el periodo, agrupado por agente y verificado contra corte de primer pago"
      breadcrumb={reportesCreditoBreadcrumb('Captación de clientes nuevos')}
      stats={stats}
      panelTitle="CAPTACIÓN DE CLIENTES NUEVOS"
      tableResultCount={filasDetalle.length}
      enableTableSearch={queried && filasDetalle.length > 0 && vista !== 'resumen'}
      searchPlaceholder="Buscar por crédito, cliente o agente…"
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
          {puedeElegirGestor ? (
            <Form.Item name="usuarioId" label="Agente">
              <GestorSelect allowAll legacyList size="middle" />
            </Form.Item>
          ) : (
            <Form.Item name="usuarioId" hidden>
              <InputNumber />
            </Form.Item>
          )}
          <Form.Item
            name="rango"
            label="Corte"
            rules={[
              { required: true, message: 'Indique el periodo' },
              {
                validator: (_, value: [Dayjs, Dayjs] | undefined) => {
                  if (!value?.[0] || !value[1]) {
                    return Promise.resolve()
                  }
                  if (value[1].isBefore(value[0], 'day')) {
                    return Promise.reject(
                      new Error('La fecha final no puede ser anterior a la inicial'),
                    )
                  }
                  return Promise.resolve()
                },
              },
            ]}
          >
            <CredixRangePicker format="DD/MM/YYYY" allowClear={false} />
          </Form.Item>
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
          csvLoading={csv.isPending}
          pdfLoading={pdf.isPending}
          csvDisabled={exportDisabled}
          pdfDisabled={exportDisabled}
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
      {queried && consulta.isSuccess ? (
        <Space
          wrap
          style={{
            width: '100%',
            justifyContent: 'space-between',
            marginBottom: 12,
          }}
        >
          <Typography.Text type="secondary" style={{ fontSize: 13 }}>
            {rango?.[0] && rango[1]
              ? `Corte: ${formatFecha(rango[0].format('YYYY-MM-DD'))} – ${formatFecha(rango[1].format('YYYY-MM-DD'))}`
              : null}{' '}
            ·{' '}
            {oficinaEfectiva === session?.oficinaId && session?.oficinaDenominacion?.trim()
              ? session.oficinaDenominacion.trim()
              : oficinaEfectiva > 0
                ? `Oficina #${oficinaEfectiva}`
                : 'Oficina'}{' '}
            · {gestorLabelFromId(gestorId)}
          </Typography.Text>

          <Space wrap size={12}>
            {filasExcluidas.length > 0 ? (
              <Space size={6}>
                <Switch
                  size="small"
                  checked={mostrarExcluidos}
                  onChange={setMostrarExcluidos}
                />
                <Typography.Text style={{ fontSize: 12.5 }}>
                  Ver inicio posterior ({filasExcluidas.length})
                </Typography.Text>
              </Space>
            ) : null}
            <Segmented<VistaReporte>
              size="small"
              value={vista}
              onChange={setVista}
              options={[
                { label: 'Resumen + Detalle', value: 'ambos' },
                { label: 'Solo resumen', value: 'resumen' },
                { label: 'Solo detalle', value: 'detalle' },
              ]}
            />
          </Space>
        </Space>
      ) : null}

      {queried && consulta.isSuccess && filasExcluidas.length > 0 ? (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 14, fontSize: 13 }}
          message={`Excluidos del corte: ${filasExcluidas.length} crédito(s) por ${formatMoney(totalExcluidosCapital)} con primer pago posterior al mes de corte.`}
        />
      ) : null}

      {queried && consulta.isSuccess && (vista === 'ambos' || vista === 'resumen') ? (
        <div style={{ marginBottom: vista === 'ambos' ? 20 : 0 }}>
          <Typography.Title level={5} style={{ margin: '0 0 8px', fontSize: 14 }}>
            1. Resumen agrupado por agente (ranking de captación)
          </Typography.Title>
          <Table<AgenteCaptacionResumenRow>
            size="small"
            bordered
            rowKey="agenteId"
            columns={RESUMEN_AGENTE_COLUMNS}
            dataSource={resumenAgentes}
            pagination={false}
            scroll={{ x: 640 }}
            style={{ fontSize: 13 }}
            locale={{ emptyText: 'Sin colocaciones en el corte seleccionado.' }}
            summary={() =>
              resumenAgentes.length > 0 ? (
                <Table.Summary fixed>
                  <Table.Summary.Row style={{ fontWeight: 700, fontSize: 13 }}>
                    <Table.Summary.Cell index={0} colSpan={2}>
                      TOTAL AGENCIA
                    </Table.Summary.Cell>
                    <Table.Summary.Cell index={2} align="right">
                      <span style={{ fontVariantNumeric: 'tabular-nums' }}>{filasEnCorte.length}</span>
                    </Table.Summary.Cell>
                    <Table.Summary.Cell index={3} align="right">
                      <span style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {formatMoney(totalCapitalCorte)}
                      </span>
                    </Table.Summary.Cell>
                    <Table.Summary.Cell index={4} align="right">
                      100.0%
                    </Table.Summary.Cell>
                    <Table.Summary.Cell index={5} align="center">
                      {resumenAgentes.length} agente(s)
                    </Table.Summary.Cell>
                  </Table.Summary.Row>
                </Table.Summary>
              ) : null
            }
          />
        </div>
      ) : null}

      {vista === 'ambos' || vista === 'detalle' ? (
        <div>
          {queried && consulta.isSuccess && vista === 'ambos' ? (
            <Typography.Title level={5} style={{ margin: '0 0 8px', fontSize: 14 }}>
              2. Detalle verificado de desembolsos ({filasDetalle.length})
            </Typography.Title>
          ) : null}
          <CredixDataTable<RptCreditoObservadoRow>
            rowKey="creditoId"
            columns={detailColumns}
            dataSource={filasDetalle}
            loading={consulta.isPending}
            style={{ fontSize: 13 }}
            pagination={{ pageSize: 25, showSizeChanger: true, pageSizeOptions: ['10', '25', '50', '100'] }}
            locale={{ emptyText: 'Pulse Consultar para cargar resultados.' }}
          />
        </div>
      ) : null}
    </CredixInformePage>
  )
}
