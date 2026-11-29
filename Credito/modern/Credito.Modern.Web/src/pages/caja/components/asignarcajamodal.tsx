import type { AsignarCajaResult } from '../../../api/cajaAsignacion'
import { CajaModal } from '../../../components/caja/CajaModal'
import { AsignarCajaForm } from './asignarcajaform'

type Props = {
  open: boolean
  oficinaId: number
  onClose: () => void
  onSuccess: (result: AsignarCajaResult) => void
}

export function AsignarCajaModal({ open, oficinaId, onClose, onSuccess }: Props) {
  return (
    <CajaModal
      className="caja-asignar-modal"
      title="Asignar caja"
      open={open}
      onCancel={onClose}
      footer={null}
      width={480}
    >
      {open ? (
        <AsignarCajaForm
          oficinaId={oficinaId}
          submitLabel="Guardar"
          onCancel={onClose}
          onSuccess={onSuccess}
        />
      ) : null}
    </CajaModal>
  )
}
