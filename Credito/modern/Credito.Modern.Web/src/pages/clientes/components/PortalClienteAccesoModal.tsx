import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Alert, Button, Descriptions, Modal, Skeleton, Space, Tag, Typography } from 'antd'
import { CopyOutlined, KeyOutlined, StopOutlined, CheckCircleOutlined, WhatsAppOutlined } from '@ant-design/icons'
import {
  cambiarEstadoPortalAcceso,
  fetchPortalAccesoEstado,
  provisionarPortalAcceso,
  type PortalAccesoProvisionResponse,
} from '../../../api/portalClienteAdmin'
import { ApiError } from '../../../api/errors'
import { message } from '../../../components/credix'

const { Text } = Typography

interface PortalClienteAccesoModalProps {
  personaId: number | null
  clienteNombre?: string
  onClose: () => void
}

function formatError(e: unknown, fallback: string): string {
  return e instanceof ApiError ? e.message : fallback
}

function buildWhatsappUrl(celular: string | null, dni: string, clave: string): string | null {
  if (!celular) return null
  const digits = celular.replace(/\D/g, '')
  if (digits.length < 9) return null
  const phone = digits.length === 9 ? `51${digits}` : digits
  const text = encodeURIComponent(
    `Hola, ya tienes habilitado el Portal de Clientes de CrediConfiable para consultar tus créditos y cuotas.\n` +
      `Usuario (DNI): ${dni}\n` +
      `Clave temporal: ${clave}\n` +
      `Al ingresar por primera vez el sistema te pedirá crear tu propia contraseña personal.`,
  )
  return `https://wa.me/${phone}?text=${text}`
}

export function PortalClienteAccesoModal({
  personaId,
  clienteNombre,
  onClose,
}: PortalClienteAccesoModalProps) {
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
    onError: (e) => message.error(formatError(e, 'No se pudo generar la clave temporal.')),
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
  const waUrl = provision ? buildWhatsappUrl(provision.celular, provision.dni, provision.claveTemporal) : null

  const copiarClave = async () => {
    if (!provision) return
    try {
      await navigator.clipboard.writeText(
        `DNI: ${provision.dni} | Clave temporal: ${provision.claveTemporal}`,
      )
      message.success('Credenciales temporales copiadas.')
    } catch {
      message.info(`Clave temporal: ${provision.claveTemporal}`)
    }
  }

  return (
    <Modal
      open={personaId != null}
      onCancel={onClose}
      footer={null}
      width={540}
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
              {!estado.tieneAcceso ? (
                <Tag>No habilitado</Tag>
              ) : !estado.activo ? (
                <Tag color="red">Desactivado</Tag>
              ) : estado.bloqueado ? (
                <Tag color="orange">Bloqueado temporalmente</Tag>
              ) : (
                <Tag color="green">Activo</Tag>
              )}
            </Descriptions.Item>
            <Descriptions.Item label="Cambio de clave">
              {!estado.tieneAcceso ? (
                '—'
              ) : estado.debeCambiarClave ? (
                <Tag color="gold">Pendiente</Tag>
              ) : (
                <Tag color="blue">Personalizada</Tag>
              )}
            </Descriptions.Item>
            <Descriptions.Item label="Último acceso">{estado.ultimoAcceso ?? 'Nunca'}</Descriptions.Item>
            <Descriptions.Item label="Último cambio clave">
              {estado.fechaCambioClave ?? '—'}
            </Descriptions.Item>
          </Descriptions>

          {provision ? (
            <Alert
              type="success"
              showIcon
              message="Clave temporal generada (se muestra una sola vez)"
              description={
                <Space direction="vertical" size={8} style={{ width: '100%' }}>
                  <div>
                    <Text>DNI: </Text>
                    <Text strong copyable>
                      {provision.dni}
                    </Text>
                    <br />
                    <Text>Clave temporal: </Text>
                    <Text
                      strong
                      code
                      style={{ fontSize: 18, letterSpacing: '0.12em' }}
                    >
                      {provision.claveTemporal}
                    </Text>
                  </div>
                  <Text type="secondary">
                    Entrega esta clave al cliente. Al ingresar, el portal le obligará a crear su
                    propia contraseña personal.
                  </Text>
                  <Space wrap>
                    <Button size="small" icon={<CopyOutlined />} onClick={() => void copiarClave()}>
                      Copiar datos
                    </Button>
                    {waUrl ? (
                      <Button
                        size="small"
                        type="primary"
                        icon={<WhatsAppOutlined />}
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Enviar por WhatsApp
                      </Button>
                    ) : null}
                  </Space>
                </Space>
              }
            />
          ) : null}

          <Space wrap style={{ justifyContent: 'space-between', width: '100%' }}>
            <Button
              type="primary"
              icon={<KeyOutlined />}
              loading={provisionMut.isPending}
              onClick={() => provisionMut.mutate()}
            >
              {estado.tieneAcceso ? 'Generar nueva clave temporal' : 'Habilitar acceso al portal'}
            </Button>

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
