import type { ComponentProps } from 'react'
import { CredixModal } from '../credix/CredixModal'

const ROOT = 'caja-modal-root'

type CredixModalProps = ComponentProps<typeof CredixModal>

export function CajaModal({ rootClassName, ...props }: CredixModalProps) {
  return (
    <CredixModal
      {...props}
      rootClassName={[ROOT, rootClassName].filter(Boolean).join(' ')}
    />
  )
}