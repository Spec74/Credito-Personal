import { apiFetch } from './client'

export interface PortalAccesoEstado {
  personaId: number
  dni: string
  nombreCompleto: string
  celular: string | null
  tieneAcceso: boolean
  activo: boolean
  debeCambiarClave: boolean
  bloqueado: boolean
  bloqueadoHasta: string | null
  ultimoAcceso: string | null
  fechaCambioClave: string | null
  /** Habilitado pero el cliente aún no creó su PIN. */
  pendienteActivacion: boolean
  codigoExpiraEn: string | null
  codigoVencido: boolean
}

export interface PortalAccesoProvisionResponse {
  personaId: number
  dni: string
  nombreCompleto: string
  celular: string | null
  /** Se muestra una sola vez; en el servidor solo queda su hash. */
  codigoActivacion: string
  expiraEn: string
  mensaje: string
}

export function fetchPortalAccesoEstado(personaId: number): Promise<PortalAccesoEstado> {
  return apiFetch<PortalAccesoEstado>(`/clientes/${personaId}/portal-acceso`)
}

export function provisionarPortalAcceso(personaId: number): Promise<PortalAccesoProvisionResponse> {
  return apiFetch<PortalAccesoProvisionResponse>(`/clientes/${personaId}/portal-acceso/provisionar`, {
    method: 'POST',
  })
}

export function cambiarEstadoPortalAcceso(
  personaId: number,
  activo: boolean,
): Promise<PortalAccesoEstado> {
  return apiFetch<PortalAccesoEstado>(`/clientes/${personaId}/portal-acceso/estado`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ activo }),
  })
}
