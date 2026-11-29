import type { ModalFuncProps } from 'antd'
import { credixConfirm } from '../credix/credixConfirm'

const ROOT = 'caja-modal-root'

/**
 * Confirmación operativa de caja: misma base que `credixConfirm` + clases `caja-modal-root`.
 */
export function cajaConfirm(options: ModalFuncProps) {
  return credixConfirm({
    ...options,
    wrapClassName: [ROOT, 'caja-modal-root--confirm', options.wrapClassName]
      .filter(Boolean)
      .join(' '),
    rootClassName: [ROOT, 'caja-modal-root--confirm', options.rootClassName]
      .filter(Boolean)
      .join(' '),
  })
}
