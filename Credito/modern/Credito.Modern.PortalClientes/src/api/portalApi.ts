export type SituacionCredito =
  | 'AL_DIA'
  | 'POR_VENCER'
  | 'VENCIDO'
  | 'CANCELADO'
  | 'POR_DESEMBOLSAR'

export interface PortalClientePerfil {
  personaId: number
  dni: string
  nombreCompleto: string
  celular: string | null
  debeCambiarClave: boolean
}

export interface PortalLoginResponse {
  accessToken: string
  expiresAtUtc: string
  cliente: PortalClientePerfil
}

export interface PortalProximaCuota {
  numero: number
  fechaVencimiento: string
  montoCuota: number
  saldoPorPagar: number
  diasRestantes: number
  diasAtraso: number
}

export interface PortalCreditoResumen {
  creditoId: number
  producto: string
  modalidad: string
  oficina: string
  analista: string | null
  estadoCredito: string
  situacion: SituacionCredito
  montoCredito: number
  numeroCuotas: number
  cuotasPagadas: number
  cuotasPendientes: number
  cuotasVencidas: number
  totalPagado: number
  saldoPendiente: number
  moraPendiente: number
  fechaDesembolso: string | null
  fechaPrimerPago: string | null
  fechaVencimiento: string | null
  proximaCuota: PortalProximaCuota | null
}

export interface PortalMisCreditosResponse {
  cliente: PortalClientePerfil
  creditosActivos: number
  creditosCancelados: number
  saldoTotalPendiente: number
  generadoEn: string
  creditos: PortalCreditoResumen[]
}

export interface PortalCuota {
  numero: number
  fechaVencimiento: string
  montoCuota: number
  importePagado: number
  importeMora: number
  saldoPorPagar: number
  diasAtraso: number
  estado: 'PAGADA' | 'VENCIDA' | 'PARCIAL' | 'PENDIENTE'
  fechaPago: string | null
}

export interface PortalPagoItem {
  movimientoCajaId: number | null
  fecha: string
  operacion: string
  glosa: string
  importePago: number
  saldo: number | null
}

export interface PortalCreditoDetalle {
  resumen: PortalCreditoResumen
  oficinaDireccion: string | null
  oficinaTelefono: string | null
  cuotas: PortalCuota[]
  pagos: PortalPagoItem[]
}

export class PortalApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '/api/v1').replace(/\/+$/, '')

async function request<T>(
  path: string,
  options: RequestInit = {},
  token?: string,
): Promise<T> {
  const headers = new Headers(options.headers)
  if (token) headers.set('Authorization', `Bearer ${token}`)
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers })
  if (!res.ok) {
    let detail = 'No se pudo completar la solicitud.'
    try {
      const body = (await res.json()) as { detail?: string; title?: string }
      if (body.detail) detail = body.detail
      else if (body.title) detail = body.title
    } catch {
      // respuesta sin JSON
    }
    throw new PortalApiError(res.status, detail)
  }

  return (await res.json()) as T
}

export function loginPortal(dni: string, clave: string): Promise<PortalLoginResponse> {
  return request<PortalLoginResponse>('/portal-cliente/auth/login', {
    method: 'POST',
    body: JSON.stringify({ dni: dni.trim(), clave }),
  })
}

/** Primer ingreso: consume el código de activación y fija el PIN. Devuelve la sesión ya iniciada. */
export function activarPortal(dni: string, codigo: string, pin: string): Promise<PortalLoginResponse> {
  return request<PortalLoginResponse>('/portal-cliente/auth/activar', {
    method: 'POST',
    body: JSON.stringify({ dni: dni.trim(), codigo, pin }),
  })
}

export function cambiarClavePortal(
  token: string,
  claveActual: string,
  nuevaClave: string,
): Promise<{ mensaje: string; debeCambiarClave: boolean }> {
  return request(
    '/portal-cliente/auth/cambiar-clave',
    {
      method: 'POST',
      body: JSON.stringify({ claveActual, nuevaClave }),
    },
    token,
  )
}

export function fetchMisCreditos(token: string): Promise<PortalMisCreditosResponse> {
  return request<PortalMisCreditosResponse>('/portal-cliente/mis-creditos', {}, token)
}

export function fetchDetalleCredito(
  token: string,
  creditoId: number,
): Promise<PortalCreditoDetalle> {
  return request<PortalCreditoDetalle>(`/portal-cliente/mis-creditos/${creditoId}`, {}, token)
}

export async function descargarPdfPortal(
  token: string,
  creditoId: number,
  tipo: 'plan-pagos' | 'estado-credito',
): Promise<void> {
  const path =
    tipo === 'plan-pagos'
      ? `/portal-cliente/mis-creditos/${creditoId}/plan-pagos-pdf`
      : `/portal-cliente/mis-creditos/${creditoId}/estado-credito-pdf`
  const fileName =
    tipo === 'plan-pagos'
      ? `cronograma-credito-${creditoId}.pdf`
      : `estado-cuenta-${creditoId}.pdf`

  const res = await fetch(`${API_BASE}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  if (!res.ok) {
    throw new PortalApiError(res.status, 'No se pudo descargar el documento PDF.')
  }

  const blob = await res.blob()
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
