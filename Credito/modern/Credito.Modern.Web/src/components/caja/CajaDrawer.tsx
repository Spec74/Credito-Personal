import type { ComponentProps } from 'react'
import { CredixDrawer } from '../credix/CredixDrawer'

const ROOT = 'caja-drawer-root'

type CredixDrawerProps = ComponentProps<typeof CredixDrawer>

export function CajaDrawer({ rootClassName, ...props }: CredixDrawerProps) {
  return (
    <CredixDrawer
      {...props}
      rootClassName={[ROOT, rootClassName].filter(Boolean).join(' ')}
    />
  )
}
