import { useMemo } from 'react'
import { Form } from 'antd'
import type { FormInstance } from 'antd/es/form'
import { resolveOficinaRolesCatalogId } from '../utils/usuariosGestionScope'

type DetalleOficinaAsignada = {
  oficinaId: number
  asignado: boolean
}

/**
 * Observa oficinas del formulario y resuelve la sede del catálogo de roles.
 * Los Form.useWatch van siempre aquí (Rules of Hooks), nunca condicionados a
 * alcanceRed ni al estado de carga de la lista.
 */
export function useUsuarioOficinaRolesScope(
  form: FormInstance,
  opts: {
    alcanceRed: boolean
    oficinaSesionId: number
    oficinasDetalle?: readonly DetalleOficinaAsignada[] | null
  },
) {
  const oficinaIdsWatch = Form.useWatch('oficinaIds', form) as number[] | undefined
  const rolIdsWatch = (Form.useWatch('rolIds', form) as number[] | undefined) ?? []

  const oficinaAsignadaDetalleId = useMemo(() => {
    const hit = opts.oficinasDetalle?.find((o) => o.asignado)
    return hit?.oficinaId ?? null
  }, [opts.oficinasDetalle])

  const oficinaRolesId = useMemo(
    () =>
      resolveOficinaRolesCatalogId({
        alcanceRed: opts.alcanceRed,
        oficinaSesionId: opts.oficinaSesionId,
        oficinaIdsSeleccionadas: oficinaIdsWatch,
        oficinaAsignadaDetalleId,
      }),
    [
      opts.alcanceRed,
      opts.oficinaSesionId,
      oficinaIdsWatch,
      oficinaAsignadaDetalleId,
    ],
  )

  return { oficinaIdsWatch, rolIdsWatch, oficinaRolesId }
}
