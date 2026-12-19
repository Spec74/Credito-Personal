import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Alert, Button, Descriptions, Modal, Popconfirm, Skeleton, Space, Tag, Typography } from 'antd'
import {
  CheckCircleOutlined,
  CopyOutlined,
  KeyOutlined,
  LinkOutlined,
  StopOutlined,
  WhatsAppOutlined,
} from '@ant-design/icons'
import {
  cambiarEstadoPortalAcceso,
  fetchPortalAccesoEstado,
  provisionarPortalAcceso,
  type PortalAccesoEstado,
  type PortalAccesoProvisionResponse,
} from '../../../api/portalClienteAdmin'
import { ApiError } from '../../../api/errors'
import { message } from '../../../components/credix'
import { buildEnlaceActivacion, buildMensajeActivacion, buildWhatsappUrl } from './portalAccesoMensajes'

const { Text } = Typography

interface PortalClienteAccesoModalProps {
  personaId: number | null
  clienteNombre?: string
  onClose: () => void
}

function formatError(e: unknown, fallback: string): string {
  return e instanceof ApiError ? e.message : fallback
}

function EstadoTag({ estado }: { estado: PortalAccesoEstado }) {
  if (!estado.tieneAcceso) return <Tag>No habilitado</Tag>
  if (!estado.activo) return <Tag color="red">Desactivado</Tag>
  if (estado.pendienteActivacion) {
    return estado.codigoVencido ? (
      <Tag color="orange">Código vencido</Tag>
    ) : (
      <Tag color="gold">Pendiente de activación</Tag>
    )
  }
  if (estado.bloqueado) return <Tag color="orange">Bloqueado temporalmente</Tag>
  return <Tag color="green">Activo</Tag>
}

export function PortalClienteAccesoModal({ personaId, clienteNombre, onClose }: PortalClienteAccesoModalProps) {
  const queryClient = useQueryClient()
  const [provision, setProvision] = useState<PortalAccesoProvisionResponse | null>(null)

  useEffect(() => {
    setProvision(null)
  }, [personaId])

  const estadoQuery = useQuery({
    queryKey: ['portal-cliente-acceso', personaId],
    queryFn: () => fetchPortalAccesoEstado(personaId!),
    enabled: personaId != null && personaId > 0,
  })

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['portal-cliente-acceso', personaId] })
  }

  const provisionMut = useMutation({
    mutationFn: () => provisionarPortalAcceso(personaId!),
    onSuccess: (res) => {
      setProvision(res)
      message.success(res.mensaje)
      refresh()
    },
    onError: (e) => message.error(formatError(e, 'No se pudo generar el código de activación.')),
  })

  const toggleActivoMut = useMutation({
    mutationFn: (activo: boolean) => cambiarEstadoPortalAcceso(personaId!, activo),
    onSuccess: (res) => {
      setProvision(null)
      message.success(res.activo ? 'Acceso reactivado.' : 'Acceso desactivado.')
      refresh()
    },
    onError: (e) => message.error(formatError(e, 'No se pudo actualizar el estado del acceso.')),
  })

  const estado = estadoQuery.data

  const comunicacion = useMemo(() => {
    if (!provision) return null
    const enlace = buildEnlaceActivacion(
      import.meta.env.VITE_PORTAL_CLIENTES_URL as string | undefined,
      provision.dni,
      provision.codigoActivacion,
    )
    const texto = buildMensajeActivacion({
      nombre: provision.nombreCompleto,
      dni: provision.dni,
      codigo: provision.codigoActivacion,
      expiraEn: provision.expiraEn,
      enlace,
    })
    return { enlace, texto, whatsapp: buildWhatsappUrl(provision.celular, texto) }
  }, [provision])

  const copiar = async (texto: string, ok: string) => {
    try {
      await navigator.clipboard.writeText(texto)
      message.success(ok)
    } catch {
      message.info(texto)
    }
  }

  const botonPrincipal = !estado
    ? null
    : !estado.tieneAcceso
      ? { texto: 'Habilitar acceso al portal', confirmar: null }
      : estado.pendienteActivacion
        ? { texto: 'Generar nuevo código', confirmar: null }
        : {
            texto: 'Restablecer acceso (olvidó su PIN)',
            confirmar: 'Su PIN actual dejará de funcionar y deberá activar de nuevo con un código nuevo. ¿Continuar?',
          }

  const botonGenerar = (onClick?: () => void) =>
    botonPrincipal ? (
      <Button type="primary" icon={<KeyOutlined />} loading={provisionMut.isPending} onClick={onClick}>
        {botonPrincipal.texto}
      </Button>
    ) : null

  return (
    <Modal
      open={personaId != null}
      onCancel={onClose}
      footer={null}
      width={560}
      destroyOnClose
      title={`Portal de Clientes · ${estado?.nombreCompleto ?? clienteNombre ?? ''}`}
    >
      {estadoQuery.isLoading ? (
        <Skeleton active paragraph={{ rows: 4 }} />
      ) : estadoQuery.isError || !estado ? (
        <Alert
          type="error"
          showIcon
          message="No se pudo consultar el acceso"
          description={formatError(estadoQuery.error, 'Intenta nuevamente.')}
        />
      ) : (
        <Space direction="vertical" size="middle" style={{ width: '100%' }}>
          <Descriptions size="small" column={2} bordered>
            <Descriptions.Item label="DNI">{estado.dni || '—'}</Descriptions.Item>
            <Descriptions.Item label="Celular">{estado.celular ?? '—'}</Descriptions.Item>
            <Descriptions.Item label="Estado">
              <EstadoTag estado={estado} />
            </Descriptions.Item>
            <Descriptions.Item label="PIN">
              {!estado.tieneAcceso ? (
                '—'
              ) : estado.pendienteActivacion ? (
                <Tag color="gold">Aún no creado</Tag>
              ) : (
                <Tag color="blue">Personal</Tag>
              )}
            </Descriptions.Item>
            <Descriptions.Item label="Último acceso">{estado.ultimoAcceso ?? 'Nunca'}</Descriptions.Item>
            <Descriptions.Item label={estado.pendienteActivacion ? 'Código vence' : 'Último cambio de PIN'}>
              {estado.pendienteActivacion ? (estado.codigoExpiraEn ?? '—') : (estado.fechaCambioClave ?? '—')}
            </Descriptions.Item>
          </Descriptions>

          {estado.tieneAcceso && estado.pendienteActivacion && estado.codigoVencido && !provision ? (
            <Alert
              type="warning"
              showIcon
              message="El código de activación venció"
              description="Genera un código nuevo y envíaselo al cliente. El anterior ya no sirve."
            />
          ) : null}

          {provision && comunicacion ? (
            <Alert
              type="success"
              showIcon
              message="Código de activación (se muestra una sola vez)"
              description={
                <Space direction="vertical" size={10} style={{ width: '100%' }}>
                  <div>
                    <Text type="secondary">DNI: </Text>
                    <Text strong copyable>
                      {provision.dni}
                    </Text>
                    <br />
                    <Text type="secondary">Código: </Text>
                    <Text strong code style={{ fontSize: 20, letterSpacing: '0.14em' }}>
                      {provision.codigoActivacion}
                    </Text>
                    <br />
                    <Text type="secondary">Vence: {provision.expiraEn} · un solo uso</Text>
                  </div>
                  <Text type="secondary">
                    El cliente abre el enlace, crea su PIN de 6 números y entra. No debe recibir una contraseña ni
                    cambiarla después.
                  </Text>
                  <Space wrap>
                    {comunicacion.whatsapp ? (
                      <Button
                        size="small"
                        type="primary"
                        icon={<WhatsAppOutlined />}
                        href={comunicacion.whatsapp}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Enviar por WhatsApp
                      </Button>
                    ) : (
                      <Text type="warning">Sin celular válido: entrega el mensaje en persona.</Text>
                    )}
                    <Button
                      size="small"
                      icon={<CopyOutlined />}
                      onClick={() => void copiar(comunicacion.texto, 'Mensaje copiado.')}
                    >
                      Copiar mensaje
                    </Button>
                    {comunicacion.enlace ? (
                      <Button
                        size="small"
                        icon={<LinkOutlined />}
                        onClick={() => void copiar(comunicacion.enlace!, 'Enlace copiado.')}
                      >
                        Copiar enlace
                      </Button>
                    ) : null}
                  </Space>
                  {!comunicacion.enlace ? (
                    <Text type="secondary">
                      Para enviar un enlace directo configura <Text code>VITE_PORTAL_CLIENTES_URL</Text> en el ERP.
                    </Text>
                  ) : null}
                </Space>
              }
            />
          ) : null}

          <Space wrap style={{ justifyContent: 'space-between', width: '100%' }}>
            {botonPrincipal?.confirmar ? (
              <Popconfirm
                title="Restablecer acceso"
                description={botonPrincipal.confirmar}
                okText="Sí, restablecer"
                cancelText="Cancelar"
                onConfirm={() => provisionMut.mutate()}
              >
                {botonGenerar()}
              </Popconfirm>
            ) : (
              botonGenerar(() => provisionMut.mutate())
            )}

            {estado.tieneAcceso ? (
              estado.activo ? (
                <Button
                  danger
                  icon={<StopOutlined />}
                  loading={toggleActivoMut.isPending}
                  onClick={() => toggleActivoMut.mutate(false)}
                >
                  Desactivar acceso
                </Button>
              ) : (
                <Button
                  icon={<CheckCircleOutlined />}
                  loading={toggleActivoMut.isPending}
                  onClick={() => toggleActivoMut.mutate(true)}
                >
                  Reactivar acceso
                </Button>
              )
            ) : null}
          </Space>
        </Space>
      )}
    </Modal>
  )
}
