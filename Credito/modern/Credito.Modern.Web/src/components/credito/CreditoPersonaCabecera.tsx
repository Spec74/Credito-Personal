import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Alert, Button, Dropdown, Input, Space, Statistic, Tag, Typography } from 'antd'
import { message } from '../credix/credixMessage'
import type { MenuProps } from 'antd'
import {
  FileAddOutlined,
  LockOutlined,
  MoreOutlined,
  PlayCircleOutlined,
  StopOutlined,
  UnlockOutlined,
  UserDeleteOutlined,
  UserOutlined,
} from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import { habilitarClienteDepurado, toggleClienteBloqueado } from '../../api/clientes'
import { depurarPersonaCredito, fetchPersonaCreditoFicha } from '../../api/creditoGestion'
import { ApiError } from '../../api/errors'
import { useAuth } from '../../auth/useAuth'
import { cajaConfirm } from '../caja/cajaConfirm'
import { CredixModal } from '../credix/CredixModal'
import {
  puedeCrearSolicitudCreditoUi,
  puedeDepurarClienteCredito,
  puedeEditarTopeCreditoUi,
  puedeHabilitarDepuradoCliente,
} from '../../utils/creditoOperacionPermisos'
import {
  calificacionTagColor,
  sbsRiesgoClassName,
} from './personaCreditoSbs'
import { creditoStaleTime } from '../../utils/creditoQueryOptions'

const { Text, Title } = Typography

function errMsg(e: unknown): string {
  return e instanceof ApiError ? e.message : 'Error desconocido'
}

type Props = {
  oficinaId: number
  personaId: number
  clienteLabel?: string
  onSolicitudCreada?: (solicitudCreditoId: number) => void
  onDepurado?: () => void
}

export function CreditoPersonaCabecera({
  oficinaId,
  personaId,
  clienteLabel,
  onSolicitudCreada: _onSolicitudCreada,
  onDepurado,
}: Props) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { session } = useAuth()
  const roles = session?.roles ?? []
  const [modalDepurar, setModalDepurar] = useState(false)
  const [obsDepurar, setObsDepurar] = useState('')

  const fichaQuery = useQuery({
    queryKey: ['persona-credito-ficha', oficinaId, personaId],
    queryFn: () => fetchPersonaCreditoFicha(oficinaId, personaId),
    enabled: oficinaId > 0 && personaId > 0,
    staleTime: creditoStaleTime.ficha,
  })

  const invalidarFichaCliente = () => {
    void queryClient.invalidateQueries({
      queryKey: ['persona-credito-ficha', oficinaId, personaId],
    })
    void queryClient.invalidateQueries({
      queryKey: ['creditos-grilla-persona', oficinaId, personaId],
    })
  }

  const depurar = useMutation({
    mutationFn: () =>
      depurarPersonaCredito({
        oficinaId,
        personaId,
        observacion: obsDepurar.trim().toUpperCase(),
      }),
    onSuccess: () => {
      message.success('Cliente depurado')
      setModalDepurar(false)
      setObsDepurar('')
      invalidarFichaCliente()
      onDepurado?.()
    },
    onError: (e) => message.error(errMsg(e)),
  })

  const rehabilitar = useMutation({
    mutationFn: () => habilitarClienteDepurado(personaId),
    onSuccess: (ok) => {
      if (!ok) {
        message.warning('No había depuración activa para rehabilitar.')
        return
      }
      message.success('Cliente rehabilitado: ya puede originar créditos.')
      invalidarFichaCliente()
      onDepurado?.()
    },
    onError: (e) => message.error(errMsg(e)),
  })

  const f = fichaQuery.data
  const depurado = Boolean(f?.depuradoDescripcion)
  const puedeDepurar = f ? puedeDepurarClienteCredito(roles, depurado) : false
  const puedeHabilitarDepurado = f
    ? puedeHabilitarDepuradoCliente(roles, depurado)
    : false
  const puedeBloquear = f ? puedeEditarTopeCreditoUi(roles) : false
  const puedeCrear = f
    ? puedeCrearSolicitudCreditoUi(roles, {
        bloqueado: f.bloqueado,
        depuradoDescripcion: f.depuradoDescripcion,
        puedeCrearSolicitud: f.puedeCrearSolicitud,
      })
    : false

  const bloquearCliente = useMutation({
    mutationFn: () => toggleClienteBloqueado(personaId),
    onSuccess: (bloqueado) => {
      message.success(bloqueado ? 'Cliente bloqueado' : 'Cliente desbloqueado')
      void queryClient.invalidateQueries({
        queryKey: ['persona-credito-ficha', oficinaId, personaId],
      })
    },
    onError: (e) => message.error(errMsg(e)),
  })

  if (fichaQuery.isLoading) {
    return (
      <div className="credito-persona-cabecera credito-persona-cabecera--loading">
        <Text type="secondary">Cargando ficha del cliente…</Text>
      </div>
    )
  }

  if (fichaQuery.isError || !f) {
    return (
      <Alert
        type="error"
        showIcon
        message="No se pudo cargar la ficha del cliente"
        description={fichaQuery.error instanceof ApiError ? fichaQuery.error.message : undefined}
      />
    )
  }

  const titulo =
    clienteLabel?.trim() ||
    `${f.numeroDocumento} ${f.nombreCompleto}${f.codigo ? ` [${f.codigo}]` : ''}`

  const irSimulador = (solicitudId?: number | null) => {
    const q = new URLSearchParams({ personaId: String(personaId) })
    if (solicitudId != null && solicitudId > 0) {
      q.set('solicitudCreditoId', String(solicitudId))
    }
    navigate(`/credito/nuevo?${q}`)
  }

  const solicitarCrearSolicitud = () => {
    navigate(`/credito/nuevo?personaId=${personaId}`)
  }

  const masItems: NonNullable<MenuProps['items']> = [
    ...(puedeDepurar
      ? ([
          {
            key: 'depurar',
            icon: <UserDeleteOutlined />,
            label: 'Depurar cliente',
            onClick: () => {
              setObsDepurar('')
              setModalDepurar(true)
            },
          },
        ] satisfies NonNullable<MenuProps['items']>)
      : []),
    ...(puedeHabilitarDepurado
      ? ([
          {
            key: 'rehabilitar',
            icon: <PlayCircleOutlined />,
            label: 'Rehabilitar cliente',
            disabled: rehabilitar.isPending,
            onClick: () => {
              cajaConfirm({
                title: 'Rehabilitar cliente',
                content:
                  '¿Quitar la depuración? El cliente podrá volver a crear solicitudes de crédito.',
                onOk: () => rehabilitar.mutateAsync(),
              })
            },
          },
        ] satisfies NonNullable<MenuProps['items']>)
      : []),
    ...(puedeBloquear
      ? ([
          {
            key: 'bloquear',
            danger: !f.bloqueado,
            icon: f.bloqueado ? <UnlockOutlined /> : <LockOutlined />,
            label: f.bloqueado ? 'Desbloquear cliente' : 'Bloquear cliente',
            disabled: bloquearCliente.isPending,
            onClick: () => {
              cajaConfirm({
                title: f.bloqueado ? 'Desbloquear cliente' : 'Bloquear cliente',
                content: f.bloqueado
                  ? '¿Desea desbloquear este cliente? Volverá a estar disponible para operaciones.'
                  : '¿Desea bloquear este cliente? Se impedirá crear nuevas solicitudes de crédito.',
                onOk: () => bloquearCliente.mutateAsync(),
              })
            },
          },
        ] satisfies NonNullable<MenuProps['items']>)
      : []),
  ]

  return (
    <header className="credito-persona-cabecera credito-persona-cabecera--profile">
      <div className="credito-persona-cabecera__profile-grid">
        <div className="credito-persona-cabecera__avatar" aria-hidden>
          <UserOutlined />
          <span className="credito-persona-cabecera__avatar-caption">Cliente</span>
        </div>
        <div className="credito-persona-cabecera__main">
        <div className="credito-persona-cabecera__identity">
          <Title level={4} className="credito-persona-cabecera__nombre">
            {titulo}
          </Title>
          <Space wrap size={[6, 6]}>
            <Tag>{f.estadoCliente}</Tag>
            {f.bloqueado ? <Tag color="error">Bloqueado</Tag> : null}
            <Tag color={calificacionTagColor(f.calificacion)}>
              Calificación: {f.calificacionLabel}
              {f.calificacion ? ` (${f.calificacion})` : ''}
            </Tag>
            {f.clasificacionRiesgoSbsLabel ? (
              <span
                className={sbsRiesgoClassName(f.clasificacionRiesgoSbsCodigo)}
                title={f.clasificacionRiesgoSbsObs ?? undefined}
              >
                SBS: {f.clasificacionRiesgoSbsLabel}
              </span>
            ) : null}
            {f.solicitudCreditoId ? (
              <Tag color="gold">Solicitud CRE #{f.solicitudCreditoId}</Tag>
            ) : null}
          </Space>
        </div>

        <Space wrap className="credito-persona-cabecera__actions">
          {f.solicitudCreditoId ? (
            <Button
              type="primary"
              icon={<PlayCircleOutlined />}
              onClick={() => irSimulador(f.solicitudCreditoId)}
            >
              Continuar solicitud
            </Button>
          ) : puedeCrear ? (
            <Button
              type="primary"
              icon={<FileAddOutlined />}
              onClick={solicitarCrearSolicitud}
            >
              Nueva solicitud
            </Button>
          ) : null}
          {masItems.length > 0 ? (
            <Dropdown
              menu={{ items: masItems }}
              trigger={['click']}
              placement="bottomRight"
            >
              <Button icon={<MoreOutlined />}>Más</Button>
            </Dropdown>
          ) : null}
        </Space>
      </div>
      </div>

      {f.depuradoDescripcion ? (
        <Alert
          type="error"
          showIcon
          icon={<StopOutlined />}
          className="credito-persona-cabecera__depurado"
          message="Cliente depurado"
          description={f.depuradoDescripcion}
          action={
            puedeHabilitarDepurado ? (
              <Button
                size="small"
                type="primary"
                loading={rehabilitar.isPending}
                onClick={() => {
                  cajaConfirm({
                    title: 'Rehabilitar cliente',
                    content:
                      '¿Quitar la depuración? El cliente podrá volver a crear solicitudes de crédito.',
                    onOk: () => rehabilitar.mutateAsync(),
                  })
                }}
              >
                Rehabilitar
              </Button>
            ) : undefined
          }
        />
      ) : null}

      <ul className="credito-persona-cabecera__info-strip">
        <li className="credito-persona-cabecera__info-item">
          <strong>{f.totalCreditos}</strong>
          <small>Total créditos</small>
        </li>
        <li className="credito-persona-cabecera__info-item">
          <strong>{f.creditosPendientes}</strong>
          <small>Créditos pendientes</small>
        </li>
        <li className="credito-persona-cabecera__info-item credito-persona-cabecera__info-item--calif">
          <strong>{f.calificacion || '—'}</strong>
          <small>Calificación ({f.calificacionLabel})</small>
        </li>
        <li className="credito-persona-cabecera__info-item credito-persona-cabecera__info-item--tope">
          <Statistic
            title="Tope crédito"
            prefix="S/."
            precision={2}
            value={f.topeCredito}
            className="credito-persona-cabecera__kpi-tope"
          />
        </li>
      </ul>

      <CredixModal
        title="Depurar cliente"
        open={modalDepurar}
        onCancel={() => setModalDepurar(false)}
        onOk={() => {
          if (!obsDepurar.trim()) {
            message.warning('Indique el motivo de depuración')
            return
          }
          cajaConfirm({
            title: 'Confirmar depuración',
            content:
              '¿Depurar este cliente? No podrá crear solicitudes de crédito.',
            onOk: () => depurar.mutateAsync(),
          })
        }}
        confirmLoading={depurar.isPending}
        okText="Depurar"
        okButtonProps={{ danger: true }}
      >
        <Typography.Paragraph type="secondary">
          El cliente quedará depurado y no podrá originar créditos. El motivo se guardará en
          mayúsculas.
        </Typography.Paragraph>
        <Input.TextArea
          rows={3}
          placeholder="Motivo de depuración (obligatorio)"
          value={obsDepurar}
          onChange={(e) => setObsDepurar(e.target.value)}
        />
      </CredixModal>
    </header>
  )
}
