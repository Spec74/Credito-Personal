import { message as staticMessage } from 'antd'
import type { MessageInstance } from 'antd/es/message/interface'
import { credixAppMessage } from './CredixStaticDialogHost'

/**
 * Toasts Credix: Ant App (tema claro/oscuro) cuando el host está montado;
 * si no, API estático de antd.
 */
export const message: MessageInstance = new Proxy({} as MessageInstance, {
  get(_target, prop, _receiver) {
    const api = (credixAppMessage() ?? staticMessage) as MessageInstance
    const value = Reflect.get(api as object, prop, api)
    return typeof value === 'function' ? (value as (...a: unknown[]) => unknown).bind(api) : value
  },
})
