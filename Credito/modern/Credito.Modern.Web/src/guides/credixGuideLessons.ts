import type { CredixGuideLessonId } from './credixContextualGuide'

export interface CredixGuideLesson {
  id: CredixGuideLessonId
  title: string
  description: string
  /** Ruta canónica para «Repetir» / checklist. */
  route: string
  /** Prefijos de ruta donde puede dispararse el tip. */
  pathPrefixes: string[]
  /** Selector CSS del ancla (`data-guide` o clase estable). */
  target: string
  order: number
}

/**
 * Lecciones en orden pedagógico. Una a la vez, al llegar al módulo
 * (contextual onboarding — SSD-20).
 */
export const CREDIX_GUIDE_LESSONS: readonly CredixGuideLesson[] = [
  {
    id: 'shell-menu',
    title: 'Menú de módulos',
    description:
      'Aquí están Caja, Bóveda, Crédito e Informes. En móvil ábralo con el ícono de tres rayas.',
    route: '/inicio',
    pathPrefixes: ['/inicio'],
    target: '[data-guide="shell-menu"]',
    order: 10,
  },
  {
    id: 'shell-apariencia',
    title: 'Apariencia',
    description:
      'Tema claro/oscuro, densidad y menú. También puede volver a abrir esta guía.',
    route: '/inicio',
    pathPrefixes: ['/inicio', '/configuracion/apariencia'],
    target: '[data-guide="shell-apariencia"]',
    order: 20,
  },
  {
    id: 'inicio-tablero',
    title: 'Su tablero',
    description:
      'Resumen de cobros y tareas del día en la oficina activa. Use Actualizar tras operar.',
    route: '/inicio',
    pathPrefixes: ['/inicio'],
    target: '[data-guide="inicio-tablero"]',
    order: 30,
  },
  {
    id: 'caja-diario',
    title: 'Caja diario',
    description:
      'Cobros, entradas/salidas y cierre del día. Confirme importes antes de cada movimiento.',
    route: '/caja/diario',
    pathPrefixes: ['/caja/diario'],
    target: '[data-guide="caja-diario"]',
    order: 40,
  },
  {
    id: 'boveda-ops',
    title: 'Operaciones de bóveda',
    description:
      'Mueva dinero a caja, analista o entre bancos. Tras transferir, el formulario se limpia solo.',
    route: '/tesoreria/boveda',
    pathPrefixes: ['/tesoreria/boveda'],
    target: '[data-guide="boveda-ops"]',
    order: 50,
  },
  {
    id: 'clientes-buscar',
    title: 'Buscar clientes',
    description:
      'Sin texto: sus clientes. Con 2+ caracteres: catálogo. Busque antes de crear uno nuevo.',
    route: '/clientes',
    pathPrefixes: ['/clientes'],
    target: '[data-guide="clientes-buscar"]',
    order: 60,
  },
  {
    id: 'morosos-semaforo',
    title: 'Semáforo de morosos',
    description:
      'Toque Nunca pagaron / Dejaron de pagar / Con atraso para filtrar. Exportar Excel usa la fecha de corte.',
    route: '/informes/morosos',
    pathPrefixes: ['/informes/morosos'],
    target: '[data-guide="morosos-semaforo"]',
    order: 70,
  },
] as const

export function lessonById(id: CredixGuideLessonId): CredixGuideLesson | undefined {
  return CREDIX_GUIDE_LESSONS.find((l) => l.id === id)
}

export function lessonsForPath(pathname: string): CredixGuideLesson[] {
  const clean = (pathname.split('?')[0] ?? '/').replace(/\/+$/, '') || '/'
  return CREDIX_GUIDE_LESSONS.filter((l) =>
    l.pathPrefixes.some(
      (p) => clean === p || clean.startsWith(`${p}/`),
    ),
  ).sort((a, b) => a.order - b.order)
}

export function guideCompletionPercent(
  progress: Partial<Record<CredixGuideLessonId, true>>,
): number {
  const total = CREDIX_GUIDE_LESSONS.length
  if (total === 0) return 100
  const done = CREDIX_GUIDE_LESSONS.filter((l) => progress[l.id]).length
  return Math.round((done / total) * 100)
}
