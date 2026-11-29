import { Drawer } from 'antd'
import type { ComponentProps, ReactNode } from 'react'

type DrawerProps = ComponentProps<typeof Drawer>

/**
 * Drawer estándar Credix (admin CRUD). Para caja operativa usar `CajaDrawer`.
 */
export function CredixDrawer({
  children,
  className,
  destroyOnHidden = true,
  maskClosable = false,
  ...props
}: DrawerProps & { children?: ReactNode }) {
  return (
    <Drawer
      destroyOnHidden={destroyOnHidden}
      maskClosable={maskClosable}
      className={['credix-drawer', className].filter(Boolean).join(' ')}
      {...props}
    >
      {children}
    </Drawer>
  )
}
