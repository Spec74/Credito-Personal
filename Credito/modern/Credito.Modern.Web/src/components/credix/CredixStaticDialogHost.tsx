import { useEffect } from 'react'
import { App } from 'antd'
import type { MessageInstance } from 'antd/es/message/interface'
import type { HookAPI } from 'antd/es/modal/useModal'

let modalApi: HookAPI | null = null
let messageApi: MessageInstance | null = null

/** Captura modal/message de Ant App para heredar tema (claro/oscuro). */
export function CredixStaticDialogHost() {
  const { modal, message } = App.useApp()
  useEffect(() => {
    modalApi = modal
    messageApi = message
    return () => {
      modalApi = null
      messageApi = null
    }
  }, [modal, message])
  return null
}

export function credixAppModal(): HookAPI | null {
  return modalApi
}

export function credixAppMessage(): MessageInstance | null {
  return messageApi
}
