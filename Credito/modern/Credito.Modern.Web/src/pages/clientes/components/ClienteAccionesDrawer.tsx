import {
  CreditCardOutlined,
  EditOutlined,
  EnvironmentOutlined,
  GoldOutlined,
  MailOutlined,
  MobileOutlined,
  PhoneOutlined,
  PlusCircleOutlined,
  UserOutlined,
} from '@ant-design/icons'
import { Button, Descriptions, Space, Tag, Typography } from 'antd'
import type { ClienteListadoRow } from '../../../api/clientes'
import { CredixDrawer } from '../../../components/credix'

const { Text } = Typography

interface ClienteAccionesDrawerProps {
  cliente: ClienteListadoRow | null
  onClose: () => void
  onVerCreditos: (personaId: number) => void
  onEditarCliente: (personaId: number) => void
  onNuevoCredito: (personaId: number) => void
  onNuevoCreditoPrendario: (personaId: number) => void
  onPortalClientes: (cliente: ClienteListadoRow) => void
}

export function ClienteAccionesDrawer({
  cliente,
  onClose,
  onVerCreditos,
  onEditarCliente,
  onNuevoCredito,
  onNuevoCreditoPrendario,
  onPortalClientes,
}: ClienteAccionesDrawerProps) {
  return (
    <CredixDrawer
      open={cliente !== null}
      onClose={onClose}
      title={cliente?.cliente ?? 'Detalle del cliente'}
      width={420}
      maskClosable
    >
      {cliente ? (
        <Space direction="vertical" size={16} style={{ width: '100%' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: '10px 12px',
              borderRadius: 8,
              background: 'var(--credix-surface-muted)',
              border: '1px solid var(--credix-border)',
            }}
          >
            <UserOutlined style={{ fontSize: 18, color: 'var(--credix-brand)' }} />
            <div style={{ minWidth: 0, flex: 1 }}>
              <Text strong style={{ display: 'block', lineHeight: 1.3 }}>
                {cliente.cliente}
              </Text>
              <Text type="secondary" style={{ fontSize: 12.5 }}>
                {cliente.documento || 'Sin documento'}
              </Text>
            </div>
            <Tag color="blue" style={{ margin: 0 }}>
              ID {cliente.personaId}
            </Tag>
          </div>

          <Descriptions size="small" column={1} bordered>
            <Descriptions.Item
              label={
                <span>
                  <PhoneOutlined /> Móvil
                </span>
              }
            >
              {cliente.celular ? (
                <a href={`tel:${cliente.celular}`}>{cliente.celular}</a>
              ) : (
                '—'
              )}
            </Descriptions.Item>
            <Descriptions.Item
              label={
                <span>
                  <MailOutlined /> Email
                </span>
              }
            >
              {cliente.email || '—'}
            </Descriptions.Item>
            <Descriptions.Item
              label={
                <span>
                  <EnvironmentOutlined /> Dirección
                </span>
              }
            >
              {cliente.direccion || '—'}
            </Descriptions.Item>
          </Descriptions>

          <div>
            <Text
              type="secondary"
              style={{
                display: 'block',
                fontSize: 12,
                fontWeight: 600,
                textTransform: 'uppercase',
                letterSpacing: '0.03em',
                marginBottom: 10,
              }}
            >
              ¿Qué deseas hacer?
            </Text>

            <Space direction="vertical" size={10} style={{ width: '100%' }}>
              <Button
                type="primary"
                size="large"
                block
                icon={<CreditCardOutlined />}
                onClick={() => {
                  const id = cliente.personaId
                  onClose()
                  onVerCreditos(id)
                }}
              >
                Ver créditos del cliente
              </Button>

              <Button
                size="large"
                block
                icon={<EditOutlined />}
                onClick={() => {
                  const id = cliente.personaId
                  onClose()
                  onEditarCliente(id)
                }}
              >
                Ver / editar información del cliente
              </Button>

              <Button
                size="large"
                block
                icon={<PlusCircleOutlined />}
                onClick={() => {
                  const id = cliente.personaId
                  onClose()
                  onNuevoCredito(id)
                }}
              >
                Nuevo crédito personal
              </Button>

              <Button
                size="large"
                block
                icon={<GoldOutlined />}
                onClick={() => {
                  const id = cliente.personaId
                  onClose()
                  onNuevoCreditoPrendario(id)
                }}
              >
                Nuevo crédito prendario
              </Button>

              <Button
                size="large"
                block
                icon={<MobileOutlined />}
                onClick={() => {
                  onClose()
                  onPortalClientes(cliente)
                }}
              >
                Acceso al Portal de Clientes
              </Button>
            </Space>
          </div>
        </Space>
      ) : null}
    </CredixDrawer>
  )
}
