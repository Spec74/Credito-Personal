/**
 * Contextual onboarding (pull revelations) — progreso por lección en este navegador.
 * No es un tour modal al login: cada tip aparece al llegar al módulo relevante.
 *
 * Ref: NN/g pull revelations · Krystal Higgins user-guided tour · CONSTITUTION-UX · SSD-20.
 */

export const CREDIX_GUIDE_KEY = 'credix-guide-progress'
export const CREDIX_GUIDE_ENABLED_KEY = 'credix-guide-enabled'

export type CredixGuideLessonId =
  | 'shell-menu'
  | 'shell-help'
  | 'shell-apariencia'
  | 'inicio-tablero'
  | 'credito-hub'
  | 'credito-consulta'
  | 'credito-panel'
  | 'credito-aprobar'
  | 'credito-nuevo'
  | 'caja-diario'
  | 'caja-cobrar'
  | 'boveda-ops'
  | 'clientes-buscar'
  | 'informes-hub'
  | 'morosos-semaforo'

export type CredixGuideGroup =
  | 'navegacion'
  | 'credito'
  | 'caja'
  | 'clientes'
  | 'informes'

export type CredixGuideProgress = Partial<Record<CredixGuideLessonId, true>>

const LESSON_IDS: readonly CredixGuideLessonId[] = [
  'shell-menu',
  'shell-help',
  'shell-apariencia',
  'inicio-tablero',
  'credito-hub',
  'credito-consulta',
  'credito-panel',
  'credito-aprobar',
  'credito-nuevo',
  'caja-diario',
  'caja-cobrar',
  'boveda-ops',
  'clientes-buscar',
  'informes-hub',
  'morosos-semaforo',
] as const

function isLessonId(v: unknown): v is CredixGuideLessonId {
  return typeof v === 'string' && (LESSON_IDS as readonly string[]).includes(v)
}

export function readGuideProgress(
  storage?: Pick<Storage, 'getItem'> | null,
): CredixGuideProgress {
  try {
    const raw = storage?.getItem(CREDIX_GUIDE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as Record<string, unknown>
    if (!parsed || typeof parsed !== 'object') return {}
    const out: CredixGuideProgress = {}
    for (const [k, v] of Object.entries(parsed)) {
      if (isLessonId(k) && v === true) out[k] = true
    }
    return out
  } catch {
    return {}
  }
}

export function isGuideLessonDone(
  lessonId: CredixGuideLessonId,
  storage?: Pick<Storage, 'getItem'> | null,
): boolean {
  const store =
    storage ?? (typeof window !== 'undefined' ? window.localStorage : null)
  return readGuideProgress(store)[lessonId] === true
}

export function markGuideLessonDone(
  lessonId: CredixGuideLessonId,
  storage?: Pick<Storage, 'getItem' | 'setItem'> | null,
): void {
  const store =
    storage ?? (typeof window !== 'undefined' ? window.localStorage : null)
  if (!store) return
  try {
    const next = { ...readGuideProgress(store), [lessonId]: true as const }
    store.setItem(CREDIX_GUIDE_KEY, JSON.stringify(next))
  } catch {
    /* private mode */
  }
}

export function markGuideLessonsDone(
  lessonIds: CredixGuideLessonId[],
  storage?: Pick<Storage, 'getItem' | 'setItem'> | null,
): CredixGuideProgress {
  const store =
    storage ?? (typeof window !== 'undefined' ? window.localStorage : null)
  const next = { ...readGuideProgress(store) }
  for (const id of lessonIds) next[id] = true
  if (store) {
    try {
      store.setItem(CREDIX_GUIDE_KEY, JSON.stringify(next))
    } catch {
      /* private mode */
    }
  }
  return next
}

export function resetGuideProgress(
  storage?: Pick<Storage, 'removeItem'> | null,
): void {
  const store =
    storage ?? (typeof window !== 'undefined' ? window.localStorage : null)
  try {
    store?.removeItem(CREDIX_GUIDE_KEY)
  } catch {
    /* private mode */
  }
}

/** Guía activa por defecto; el operador puede pausarla en Apariencia. */
export function readGuideEnabled(
  storage?: Pick<Storage, 'getItem'> | null,
): boolean {
  try {
    const raw = storage?.getItem(CREDIX_GUIDE_ENABLED_KEY)
    if (raw === null || raw === undefined) return true
    return raw !== '0' && raw !== 'false'
  } catch {
    return true
  }
}

export function persistGuideEnabled(
  enabled: boolean,
  storage?: Pick<Storage, 'setItem'> | null,
): void {
  try {
    storage?.setItem(CREDIX_GUIDE_ENABLED_KEY, enabled ? '1' : '0')
  } catch {
    /* private mode */
  }
}

export { LESSON_IDS as CREDIX_GUIDE_LESSON_IDS }
