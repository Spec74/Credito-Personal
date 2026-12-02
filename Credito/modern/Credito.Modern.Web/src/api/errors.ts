import type { ProblemDetails } from '../types/api'

export class ApiError extends Error {
  readonly status: number
  readonly problem?: ProblemDetails

  constructor(message: string, status: number, problem?: ProblemDetails) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.problem = problem
  }
}

function readProblemField(
  raw: Record<string, unknown>,
  camel: keyof ProblemDetails,
  pascal: string,
): string | undefined {
  const v = raw[camel] ?? raw[pascal]
  return typeof v === 'string' && v.trim() ? v.trim() : undefined
}

export async function parseApiError(response: Response): Promise<ApiError> {
  let problem: ProblemDetails | undefined
  let message: string | undefined
  try {
    const text = (await response.text()).trim()
    if (text) {
      try {
        const raw = JSON.parse(text) as Record<string, unknown>
        const detail = readProblemField(raw, 'detail', 'Detail')
        const title = readProblemField(raw, 'title', 'Title')
        problem = {
          detail,
          title,
          status: response.status,
          type: readProblemField(raw, 'type', 'Type'),
        }
        message = detail || title
      } catch {
        // p. ej. NotFound("texto plano") u otro cuerpo no JSON
        if (text.length <= 280 && !text.startsWith('<')) {
          message = text.replace(/^"|"$/g, '')
        }
      }
    }
  } catch {
    /* body ilegible */
  }
  if (!message && response.status === 403) {
    message =
      'No tiene permiso para esta acción. El dato no se guardó; pida el rol o vuelva a iniciar sesión.'
  }
  if (!message && response.status === 404) {
    message = 'No se encontró el recurso solicitado.'
  }
  if (!message && response.status === 409) {
    message = 'La operación no se pudo completar con los datos actuales.'
  }
  return new ApiError(
    message || `Error HTTP ${response.status}`,
    response.status,
    problem,
  )
}
