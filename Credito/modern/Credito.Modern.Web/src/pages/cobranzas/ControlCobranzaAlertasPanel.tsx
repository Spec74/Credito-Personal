import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Alert, Button, Form, Grid, Input, Select, Tag, Tooltip, Typography } from 'antd'
import { ReloadOutlined, ThunderboltOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import {
  fetchControlCobranzaAlertaDetalle,
  fetchControlCobranzaAlertas,
  postControlCobranzaAlertaGestion,
  syncControlCobranzaAlertas,
  type CobranzaAlerta,
  type CobranzaAlertaEstado,
} from '../../api/controlCobranzaDiaria'
import { ApiError } from '../../api/errors'
import {
  CredixDatePicker,
  CredixDrawer,
  CredixPanel,
  credixConfirm,
  message,
} from '../../components/credix'
import { formatMoney } from '../../utils/formatMoney'

const { Text, Paragraph } = Typography

function tagPrioridad(p: string) {
  const u = p.toUpperCase()
  if (u === 'CRITICO') return <Tag color="red">Crítico</Tag>
  if (u === 'ALTO') return <Tag color="orange">Alto</Tag>
  if (u === 'MODERADO') return <Tag color="gold">Moderado</Tag>
  return <Tag color="blue">Preventivo</Tag>
}

function tagEstado(e: string) {
  const u = e.toUpperCase()
  if (u === 'EN_GESTION') return <Tag color="processing">En gestión</Tag>
  if (u === 'RESUELTA') return <Tag color="success">Resuelta</Tag>
  return <Tag>Abierta</Tag>
}

function labelTipo(t: string) {
  if (t === 'SIN_PAGO_3') return 'Sin pago 3+ días'
  if (t === 'INCUMPLIMIENTO') return 'Incumplimiento'
  return t
}

export function ControlCobranzaAlertasPanel({
  fechaCorte,
  fechaIni,
  ventana,
  oficinaId,
  gestorId,
  enabled,
}: {
  fechaCorte: string
  fechaIni: string
  ventana: 7 | 15 | 26
  oficinaId?: number
  gestorId?: number
  enabled: boolean
}) {
  const queryClient = useQueryClient()
  const screens = Grid.useBreakpoint()
  const isNarrow = screens.md !== true
  const [filtroPrio, setFiltroPrio] = useState<string | undefined>()
  const [alertaId, setAlertaId] = useState<number | null>(null)
  const [form] = Form.useForm<{
    estado: CobranzaAlertaEstado
    comentario: string
    fechaCompromiso?: dayjs.Dayjs | null
    evidenciaUrl?: string
  }>()

  const alertasQuery = useQuery({
    queryKey: ['control-cobranza-alertas', fechaCorte, oficinaId ?? 0, gestorId ?? 0, filtroPrio ?? ''],
    queryFn: () =>
      fetchControlCobranzaAlertas({
        oficinaId,
        gestorId,
        prioridad: filtroPrio,
      }),
    enabled,
    staleTime: 30_000,
  })

  const detalleQuery = useQuery({
    queryKey: ['control-cobranza-alerta', alertaId],
    queryFn: () => fetchControlCobranzaAlertaDetalle(alertaId!),
    enabled: alertaId != null && alertaId >= 1,
  })

  const syncMut = useMutation({
    mutationFn: () =>
      syncControlCobranzaAlertas({
        fechaCorte,
        fechaIni,
        dias: ventana,
        oficinaId,
        gestorId,
      }),
    onSuccess: (r) => {
      message.success(
        `Sync: +${r.creadas} · ↑${r.actualizadas} · auto ${r.autoResueltas} · activas ${r.activas}`,
      )
      void queryClient.invalidateQueries({ queryKey: ['control-cobranza-alertas'] })
    },
    onError: (e: unknown) =>
      message.error(e instanceof ApiError ? e.message : 'No se pudo sincronizar alertas'),
  })

  const gestionMut = useMutation({
    mutationFn: (body: {
      estado: string
      comentario: string
      fechaCompromiso?: string | null
      evidenciaUrl?: string | null
    }) => postControlCobranzaAlertaGestion(alertaId!, body),
    onSuccess: () => {
      message.success('Gestión registrada')
      void queryClient.invalidateQueries({ queryKey: ['control-cobranza-alertas'] })
      void queryClient.invalidateQueries({ queryKey: ['control-cobranza-alerta', alertaId] })
      form.resetFields(['comentario', 'evidenciaUrl'])
    },
    onError: (e: unknown) =>
      message.error(e instanceof ApiError ? e.message : 'No se pudo registrar la gestión'),
  })

  const resumen = alertasQuery.data?.resumen
  const filas = alertasQuery.data?.alertas ?? []

  const openGestion = (a: CobranzaAlerta) => {
    setAlertaId(a.cobranzaAlertaId)
    form.setFieldsValue({
      estado: a.estado === 'ABIERTA' ? 'EN_GESTION' : (a.estado as CobranzaAlertaEstado),
      comentario: '',
      fechaCompromiso: a.fechaCompromiso ? dayjs(a.fechaCompromiso) : dayjs().add(1, 'day'),
      evidenciaUrl: '',
    })
  }

  const opcionesEstado = useMemo(() => {
    const actual = detalleQuery.data?.alerta.estado?.toUpperCase()
    if (actual === 'ABIERTA') {
      return [
        { value: 'EN_GESTION', label: 'En gestión' },
        { value: 'RESUELTA', label: 'Resuelta' },
      ]
    }
    if (actual === 'EN_GESTION') {
      return [
        { value: 'EN_GESTION', label: 'En gestión (actualizar)' },
        { value: 'ABIERTA', label: 'Reabrir a abierta' },
        { value: 'RESUELTA', label: 'Resuelta' },
      ]
    }
    return [{ value: 'RESUELTA', label: 'Resuelta' }]
  }, [detalleQuery.data?.alerta.estado])

  return (
    <>
      <CredixPanel
        title="Alertas y gestiones"
        extra={
          <div className="ccd-panel-tools">
            <Select
              allowClear
              placeholder="Prioridad"
              value={filtroPrio}
              options={[
                { value: 'CRITICO', label: 'Crítico' },
                { value: 'ALTO', label: 'Alto' },
                { value: 'MODERADO', label: 'Moderado' },
                { value: 'PREVENTIVO', label: 'Preventivo' },
              ]}
              onChange={setFiltroPrio}
            />
            <Button
              type="primary"
              icon={<ThunderboltOutlined />}
              loading={syncMut.isPending}
              onClick={() =>
                credixConfirm({
                  title: '¿Sincronizar alertas con el corte?',
                  content:
                    'Crea o escala alertas según rachas del periodo. La auto-resolución solo corre si el corte es hoy y solo sobre créditos evaluados. No modifica pagos.',
                  okText: 'Sincronizar',
                  onOk: () => syncMut.mutateAsync(),
                })
              }
            >
              Sincronizar
            </Button>
            <Button
              icon={<ReloadOutlined />}
              loading={alertasQuery.isFetching}
              onClick={() => void alertasQuery.refetch()}
            >
              Actualizar
            </Button>
          </div>
        }
      >
        {alertasQuery.isError ? (
          <Alert
            type="error"
            showIcon
            style={{ marginBottom: 12 }}
            message="No se pudieron cargar alertas"
            description={
              alertasQuery.error instanceof ApiError
                ? alertasQuery.error.message
                : 'Verifique el esquema Fase 2 (CobranzaAlerta).'
            }
          />
        ) : null}

        <div className="ccd-kpis" style={{ marginBottom: 12 }}>
          <div className="ccd-kpi" style={{ cursor: 'default' }}>
            <span className="ccd-kpi__label">Activas</span>
            <span className="ccd-kpi__value">{resumen?.totalActivas ?? '—'}</span>
          </div>
          <div className="ccd-kpi" style={{ cursor: 'default' }}>
            <span className="ccd-kpi__label">Abiertas</span>
            <span className="ccd-kpi__value">{resumen?.abiertas ?? '—'}</span>
          </div>
          <div className="ccd-kpi" style={{ cursor: 'default' }}>
            <span className="ccd-kpi__label">En gestión</span>
            <span className="ccd-kpi__value">{resumen?.enGestion ?? '—'}</span>
          </div>
          <div className="ccd-kpi" style={{ cursor: 'default' }}>
            <span className="ccd-kpi__label">Críticas / Altas</span>
            <span className="ccd-kpi__value">
              {resumen ? `${resumen.criticas}/${resumen.altas}` : '—'}
            </span>
          </div>
        </div>

        {filas.length < 1 ? (
          <Alert
            type="info"
            showIcon
            message="Sin alertas activas"
            description="Pulse Sincronizar para generar alertas a partir de las rachas del corte actual."
          />
        ) : (
          <>
            <p className="ccd-scroll-hint">En móvil las alertas se muestran como tarjetas.</p>
            <div className="ccd-alertas-desktop">
              <div className="ccd-matrix-wrap">
                <table className="ccd-matrix ccd-table--alerts">
                  <thead>
                    <tr>
                      <th className="ccd-col-center">Prioridad</th>
                      <th className="ccd-col-left">Cliente / crédito</th>
                      <th className="ccd-col-left">Tipo</th>
                      <th className="ccd-col-center">Racha</th>
                      <th className="ccd-col-num">Atraso</th>
                      <th className="ccd-col-center">Estado</th>
                      <th className="ccd-col-center">Compromiso</th>
                      <th className="ccd-col-center">Acción</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filas.map((a) => (
                      <tr key={a.cobranzaAlertaId}>
                        <td className="ccd-col-center">{tagPrioridad(a.prioridad)}</td>
                        <td className="ccd-col-left">
                          <div>
                            <Link
                              className="ccd-client-link"
                              to={`/credito/consulta?creditoId=${a.creditoId}&personaId=${a.personaId}`}
                            >
                              {a.cliente}
                            </Link>
                          </div>
                          <Text type="secondary" style={{ fontSize: 11 }}>
                            #{a.creditoId}
                            {a.gestor ? ` · ${a.gestor}` : ''}
                            {a.gestionesCount > 0 ? ` · ${a.gestionesCount} gest.` : ''}
                          </Text>
                        </td>
                        <td className="ccd-col-left">{labelTipo(a.tipo)}</td>
                        <td className="ccd-col-center ccd-col-racha">
                          <Tooltip title="Sin pago / Incumplimiento">
                            {a.rachaSinPago}/{a.rachaIncumplimiento}
                          </Tooltip>
                        </td>
                        <td className="ccd-col-num">{formatMoney(a.atrasoAcumulado)}</td>
                        <td className="ccd-col-center">{tagEstado(a.estado)}</td>
                        <td className="ccd-col-center">
                          {a.fechaCompromiso
                            ? dayjs(a.fechaCompromiso).format('DD/MM/YYYY')
                            : '—'}
                        </td>
                        <td className="ccd-col-center">
                          <Button size="small" type="link" onClick={() => openGestion(a)}>
                            Gestionar
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="ccd-alertas-mobile">
              {filas.map((a) => (
                <article key={a.cobranzaAlertaId} className="ccd-alerta-card">
                  <div className="ccd-alerta-card__top">
                    <div>
                      {tagPrioridad(a.prioridad)} {tagEstado(a.estado)}
                    </div>
                    <Text type="secondary" style={{ fontSize: 11 }}>
                      #{a.creditoId}
                    </Text>
                  </div>
                  <div>
                    <Link to={`/credito/consulta?creditoId=${a.creditoId}&personaId=${a.personaId}`}>
                      <strong>{a.cliente}</strong>
                    </Link>
                    <div>
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        {labelTipo(a.tipo)}
                        {a.gestor ? ` · ${a.gestor}` : ''}
                      </Text>
                    </div>
                  </div>
                  <div className="ccd-alerta-card__meta">
                    <div>
                      Racha
                      <strong>
                        {a.rachaSinPago}/{a.rachaIncumplimiento}
                      </strong>
                    </div>
                    <div>
                      Atraso
                      <strong>{formatMoney(a.atrasoAcumulado)}</strong>
                    </div>
                    <div>
                      Compromiso
                      <strong>
                        {a.fechaCompromiso
                          ? dayjs(a.fechaCompromiso).format('DD/MM/YYYY')
                          : '—'}
                      </strong>
                    </div>
                    <div>
                      Gestiones
                      <strong>{a.gestionesCount}</strong>
                    </div>
                  </div>
                  <div className="ccd-alerta-card__actions">
                    <Button type="primary" onClick={() => openGestion(a)}>
                      Gestionar
                    </Button>
                  </div>
                </article>
              ))}
            </div>
          </>
        )}
      </CredixPanel>

      <CredixDrawer
        title={
          detalleQuery.data
            ? `Alerta #${detalleQuery.data.alerta.cobranzaAlertaId}`
            : 'Gestión de alerta'
        }
        open={alertaId != null}
        onClose={() => setAlertaId(null)}
        width={isNarrow ? '100%' : 480}
        styles={isNarrow ? { body: { paddingBottom: 24 } } : undefined}
        footer={
          <div className="ccd-drawer-footer">
            <Button onClick={() => setAlertaId(null)}>Cerrar</Button>
            <Button
              type="primary"
              loading={gestionMut.isPending}
              disabled={detalleQuery.data?.alerta.estado === 'RESUELTA'}
              onClick={() => {
                void form.validateFields().then((v) => {
                  gestionMut.mutate({
                    estado: v.estado,
                    comentario: v.comentario,
                    fechaCompromiso: v.fechaCompromiso
                      ? v.fechaCompromiso.format('YYYY-MM-DD')
                      : null,
                    evidenciaUrl: v.evidenciaUrl?.trim() || null,
                  })
                })
              }}
            >
              Guardar gestión
            </Button>
          </div>
        }
      >
        {detalleQuery.isLoading ? (
          <Paragraph type="secondary">Cargando…</Paragraph>
        ) : detalleQuery.data ? (
          <>
            <Paragraph style={{ marginBottom: 8 }}>
              <strong>{detalleQuery.data.alerta.cliente}</strong>
              <br />
              <Text type="secondary">
                Crédito #{detalleQuery.data.alerta.creditoId} · {labelTipo(detalleQuery.data.alerta.tipo)}{' '}
                {tagPrioridad(detalleQuery.data.alerta.prioridad)} {tagEstado(detalleQuery.data.alerta.estado)}
              </Text>
            </Paragraph>

            <Form
              form={form}
              layout="vertical"
              className="ccd-drawer-form"
              disabled={detalleQuery.data.alerta.estado === 'RESUELTA'}
            >
              <Form.Item
                name="estado"
                label="Nuevo estado"
                rules={[{ required: true, message: 'Seleccione estado' }]}
              >
                <Select options={opcionesEstado} />
              </Form.Item>
              <Form.Item
                name="comentario"
                label="Comentario / compromiso"
                rules={[
                  { required: true, message: 'Comentario obligatorio' },
                  { min: 3, message: 'Mínimo 3 caracteres' },
                ]}
              >
                <Input.TextArea rows={isNarrow ? 4 : 3} maxLength={500} showCount />
              </Form.Item>
              <Form.Item name="fechaCompromiso" label="Fecha compromiso">
                <CredixDatePicker format="DD/MM/YYYY" />
              </Form.Item>
              <Form.Item
                name="evidenciaUrl"
                label="Evidencia (URL opcional)"
                extra="Enlace a foto de visita, captura WhatsApp o voucher en Drive/OneDrive. Déjelo vacío si no aplica."
                rules={[
                  {
                    validator: (_, val?: string) => {
                      const v = (val ?? '').trim()
                      if (!v) return Promise.resolve()
                      return /^https?:\/\/.+/i.test(v)
                        ? Promise.resolve()
                        : Promise.reject(new Error('Debe empezar con http:// o https://'))
                    },
                  },
                ]}
              >
                <Input maxLength={500} placeholder="https://drive.google.com/…" inputMode="url" />
              </Form.Item>
            </Form>

            <Text strong>Historial</Text>
            <div className="ccd-historial">
              {(detalleQuery.data.gestiones ?? []).length < 1 ? (
                <Text type="secondary">Sin gestiones aún.</Text>
              ) : (
                detalleQuery.data.gestiones.map((g) => (
                  <div key={g.cobranzaAlertaGestionId} className="ccd-historial__item">
                    <Text type="secondary" style={{ fontSize: 11 }}>
                      {dayjs(g.fechaReg).format('DD/MM/YYYY HH:mm')} · {g.usuarioReg ?? g.usuarioRegId} ·{' '}
                      {g.estadoAnterior} → {g.estadoNuevo}
                    </Text>
                    <div>{g.comentario}</div>
                    {g.fechaCompromiso ? (
                      <Text type="secondary" style={{ fontSize: 11 }}>
                        Compromiso {dayjs(g.fechaCompromiso).format('DD/MM/YYYY')}
                      </Text>
                    ) : null}
                    {g.evidenciaUrl && /^https?:\/\//i.test(g.evidenciaUrl) ? (
                      <div>
                        <a
                          className="ccd-client-link"
                          href={g.evidenciaUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{ fontSize: 12 }}
                        >
                          Ver evidencia adjunta
                        </a>
                      </div>
                    ) : null}
                  </div>
                ))
              )}
            </div>
          </>
        ) : (
          <Alert type="warning" showIcon message="No se pudo cargar el detalle" />
        )}
      </CredixDrawer>
    </>
  )
}
