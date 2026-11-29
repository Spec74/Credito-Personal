import { Modal, type ModalFuncProps } from 'antd'
import { credixAppModal } from './CredixStaticDialogHost'

const WRAP = 'credix-modal credix-modal--confirm'

function withWrap(options: ModalFuncProps): ModalFuncProps {
  return {
    centered: true,
    ...options,
    wrapClassName: [WRAP, options.wrapClassName].filter(Boolean).join(' '),
    rootClassName: [WRAP, options.rootClassName].filter(Boolean).join(' '),
  }
}

/**
 * Confirmación estándar Credix. Usa Ant App para heredar claro/oscuro.
 */
export function credixConfirm(options: ModalFuncProps) {
  const api = credixAppModal()
  const confirm = api ? api.confirm.bind(api) : Modal.confirm.bind(Modal)
  return confirm(
    withWrap({
      okText: 'Confirmar',
      cancelText: 'Cancelar',
      ...options,
    }),
  )
}

export function credixSuccess(options: ModalFuncProps) {
  const api = credixAppModal()
  const success = api ? api.success.bind(api) : Modal.success.bind(Modal)
  return success(withWrap({ okText: 'Aceptar', ...options }))
}

export function credixWarning(options: ModalFuncProps) {
  const api = credixAppModal()
  const warning = api ? api.warning.bind(api) : Modal.warning.bind(Modal)
  return warning(withWrap({ okText: 'Entendido', ...options }))
}

export function credixError(options: ModalFuncProps) {
  const api = credixAppModal()
  const error = api ? api.error.bind(api) : Modal.error.bind(Modal)
  return error(withWrap({ okText: 'Entendido', ...options }))
}
