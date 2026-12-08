import {
  AccountBookOutlined,
  AuditOutlined,
  BankOutlined,
  BarChartOutlined,
  CalculatorOutlined,
  CheckCircleOutlined,
  FileAddOutlined,
  FileTextOutlined,
  GiftOutlined,
  GoldOutlined,
  InboxOutlined,
  PercentageOutlined,
  PlusOutlined,
  QrcodeOutlined,
  SafetyOutlined,
  ScheduleOutlined,
  SearchOutlined,
  SettingOutlined,
  ShopOutlined,
  ShoppingCartOutlined,
  SwapOutlined,
  TableOutlined,
  TagsOutlined,
  TeamOutlined,
  UserOutlined,
  WalletOutlined,
  WarningOutlined,
} from '@ant-design/icons'
import type { ReactNode } from 'react'

/** Iconos Ant Design Outlined por ruta SPA (alineados con `menuIcons`). */
export function hubLinkIcon(to: string, label?: string): ReactNode {
  const path = to.toLowerCase()
  const text = (label ?? '').toLowerCase()

  if (path.includes('/caja/diario') || text.includes('caja diario')) {
    return <WalletOutlined />
  }
  if (path.includes('/caja/chica')) return <WalletOutlined />
  if (path.includes('/caja/saldos') || text.includes('saldos')) return <AccountBookOutlined />
  if (path.includes('/caja/asignar')) return <SwapOutlined />
  if (path.includes('/caja/verificar')) return <AuditOutlined />
  if (path.includes('/caja/maestro')) return <SettingOutlined />
  if (path.includes('/credito/nuevo')) return <FileAddOutlined />
  if (path.includes('/credito/simulador')) return <CalculatorOutlined />
  if (path.includes('/credito/prendario') || text.includes('prendario')) return <GoldOutlined />
  if (path.includes('/credito/consulta')) return <SearchOutlined />
  if (path.includes('/credito/aprobar')) return <CheckCircleOutlined />
  if (path.includes('/credito/condonaciones')) return <FileTextOutlined />
  if (path.includes('/credito/tareas')) return <ScheduleOutlined />
  if (path.includes('/clientes')) return <TeamOutlined />
  if (path.includes('/ventas/venta-rapida')) return <ShoppingCartOutlined />
  if (path.includes('/ventas/orden')) return <ShopOutlined />
  if (path.includes('/canjear')) return <GiftOutlined />
  if (path.includes('/lista-precio')) return <TagsOutlined />
  if (path.includes('/almacen/entrada')) return <InboxOutlined />
  if (path.includes('/almacen/salida')) return <SwapOutlined />
  if (path.includes('/transferencia')) return <SwapOutlined />
  if (path.includes('/kardex') || path.includes('/stock')) return <BarChartOutlined />
  if (path.includes('/boveda')) return <BankOutlined />
  if (path.includes('/reportes/cobranza') || text.includes('cobranza')) {
    return <WalletOutlined />
  }
  if (path.includes('/informes/cobro') || text.includes('cobro diario')) {
    return <WalletOutlined />
  }
  if (path.includes('morosidad') || text.includes('morosidad') || text.includes('vencido')) {
    return <WarningOutlined />
  }
  if (path.includes('rentabilidad')) return <BarChartOutlined />
  if (path.includes('aprobacion') || text.includes('aprob')) return <CheckCircleOutlined />
  if (path.includes('central-riesgo') || text.includes('central')) return <SafetyOutlined />
  if (path.includes('clientes') || text.includes('cliente')) return <TeamOutlined />
  if (path.includes('saldo-cartera') || text.includes('cartera')) return <BankOutlined />
  if (path.includes('plan-pagos') || path.includes('estado-credito')) return <TableOutlined />
  if (path.includes('caja') || text.includes('caja')) return <WalletOutlined />
  if (path.includes('/informes')) return <FileTextOutlined />
  if (path.includes('/admin/usuario')) return <UserOutlined />
  if (path.includes('/admin/rol')) return <SafetyOutlined />
  if (path.includes('/admin/comision')) return <PercentageOutlined />
  if (path.includes('/mantenimiento/oficina') || path.includes('/admin/oficina')) {
    return <BankOutlined />
  }
  if (path.includes('/mantenimiento/caja')) return <WalletOutlined />
  if (path === '/admin' || path.endsWith('/admin')) return <SafetyOutlined />
  if (path.includes('/maestros/articulo')) return <ShopOutlined />
  if (path.includes('/maestros')) return <TableOutlined />
  if (path.includes('/cobertura')) return <AuditOutlined />
  if (path.includes('/codigo-barras')) return <QrcodeOutlined />
  if (path.includes('/nuevo')) return <PlusOutlined />
  return <FileTextOutlined />
}
