import type { CredixGuideGroup, CredixGuideLessonId } from './credixContextualGuide'

export type CredixGuidePlacement = 'top' | 'bottom' | 'left' | 'right'

export interface CredixGuideLesson {
  id: CredixGuideLessonId
  group: CredixGuideGroup
  title: string
  /** Tip corto (1–2 frases) en el globo. */
  description: string
  /** Detalle opcional: progressive disclosure bajo el tip. */
  detail?: string
  /** Ruta canónica para «Repetir» / checklist. */
  route: string
  /** Prefijos de ruta donde puede dispararse el tip. */
  pathPrefixes: string[]
  /**
   * Filtro opcional sobre `location.search` (sin `?`).
   * Ej.: tip de cobro solo con pestaña cobranzas.
   */
  matchSearch?: (search: string) => boolean
  /** Selector CSS del ancla (`data-guide` o clase estable). */
  target: string
  order: number
  placement?: CredixGuidePlacement
}

export const CREDIX_GUIDE_GROUP_LABEL: Record<CredixGuideGroup, string> = {
  navegacion: 'Navegación',
  credito: 'Crédito',
  caja: 'Caja y tesorería',
  clientes: 'Clientes',
  informes: 'Informes',
}

/**
 * Lecciones en orden pedagógico. Una revelación por visita a la ruta
 * (contextual onboarding — SSD-20 / pull revelations).
 */
export const CREDIX_GUIDE_LESSONS: readonly CredixGuideLesson[] = [
  {
    id: 'shell-menu',
    group: 'navegacion',
    title: 'Menú de módulos',
    description:
      'Desde aquí entra a Caja, Crédito, Bóveda, Clientes e Informes según su rol.',
    detail: 'En pantallas angostas ábralo con el ícono de tres rayas (arriba a la izquierda).',
    route: '/inicio',
    pathPrefixes: ['/inicio'],
    target: '[data-guide="shell-menu"]',
    order: 10,
    placement: 'right',
  },
  {
    id: 'shell-help',
    group: 'navegacion',
    title: 'Ayuda contextual',
    description:
      'El botón «?» reabre esta guía cuando la necesite: checklist, progreso y tips por módulo.',
    detail: 'También puede pausar los tips automáticos o reiniciar el avance desde Apariencia.',
    route: '/inicio',
    pathPrefixes: ['/inicio', '/configuracion/apariencia'],
    target: '[data-guide="shell-help"]',
    order: 15,
    placement: 'bottom',
  },
  {
    id: 'shell-apariencia',
    group: 'navegacion',
    title: 'Apariencia',
    description:
      'Ajuste tema claro/oscuro, densidad y menú. Los cambios se aplican de inmediato en toda la app.',
    detail: 'En Apariencia también gestiona el progreso de «Aprender CrediX».',
    route: '/inicio',
    pathPrefixes: ['/inicio', '/configuracion/apariencia'],
    target: '[data-guide="shell-apariencia"]',
    order: 20,
    placement: 'bottom',
  },
  {
    id: 'inicio-tablero',
    group: 'navegacion',
    title: 'Su tablero',
    description:
      'Resumen operativo de la oficina activa: cobros, tareas y accesos del día.',
    detail: 'Use Actualizar después de cobrar o cerrar caja para ver cifras al día.',
    route: '/inicio',
    pathPrefixes: ['/inicio'],
    target: '[data-guide="inicio-tablero"]',
    order: 30,
    placement: 'bottom',
  },
  {
    id: 'credito-hub',
    group: 'credito',
    title: 'Índice de Crédito',
    description:
      'Atajos a consulta, aprobación, nueva solicitud, simulador y tareas de cartera.',
    detail: 'Lo que ve aquí depende de su rol; si solo aprueba, priorice la bandeja.',
    route: '/credito',
    pathPrefixes: ['/credito'],
    target: '[data-guide="credito-hub"]',
    order: 40,
    placement: 'bottom',
  },
  {
    id: 'credito-consulta',
    group: 'credito',
    title: 'Buscar un crédito',
    description:
      'Busque por cliente o documento. Elija la persona y luego el crédito en la grilla.',
    detail:
      'Sin texto ve recientes de su oficina; con 2+ caracteres busca en el catálogo. Limpie para empezar de cero.',
    route: '/credito/consulta',
    pathPrefixes: ['/credito/consulta', '/credito/persona', '/credito/consulta/persona'],
    target: '[data-guide="credito-consulta"]',
    order: 50,
    placement: 'bottom',
  },
  {
    id: 'credito-panel',
    group: 'credito',
    title: 'Plan, gestión y movimientos',
    description:
      'Con el crédito abierto: Cobrar / reportes arriba; pestañas Plan de pago, Gestión y Movimientos abajo.',
    detail:
      'Plan muestra cuotas y estados. Gestión: cargos, evidencias y ajustes. Movimientos: historial de caja.',
    route: '/credito/consulta',
    pathPrefixes: ['/credito/consulta', '/credito/persona', '/credito/consulta/persona'],
    matchSearch: (search) => {
      const q = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search)
      const id = Number(q.get('creditoId') ?? 0)
      return id > 0
    },
    target: '[data-guide="credito-panel"]',
    order: 55,
    placement: 'top',
  },
  {
    id: 'credito-aprobar',
    group: 'credito',
    title: 'Aprobar créditos',
    description:
      'Bandeja de solicitudes pendientes. Revise monto, analista y cliente antes de aprobar o rechazar.',
    detail: 'Puede abrir la ficha o el PDF del cliente desde cada fila para contrastar datos.',
    route: '/credito/aprobar',
    pathPrefixes: ['/credito/aprobar'],
    target: '[data-guide="credito-aprobar"]',
    order: 60,
    placement: 'bottom',
  },
  {
    id: 'credito-nuevo',
    group: 'credito',
    title: 'Nueva solicitud',
    description:
      'Flujo en tres pasos: cliente → condiciones → solicitar. Complete cada bloque antes de avanzar.',
    detail: 'Si el cliente está bloqueado o sin tope, resuelva eso en ficha antes de originar.',
    route: '/credito/nuevo',
    pathPrefixes: ['/credito/nuevo'],
    target: '[data-guide="credito-nuevo"]',
    order: 65,
    placement: 'bottom',
  },
  {
    id: 'caja-diario',
    group: 'caja',
    title: 'Caja diario',
    description:
      'Sesión de caja del día: cobranzas, desembolsos, entradas/salidas y cierre.',
    detail:
      'Confirme efectivo y estado Abierto antes de operar. Al cerrar, las cuotas de hoy sin cobro pueden registrarse como impago.',
    route: '/caja/diario',
    pathPrefixes: ['/caja/diario'],
    target: '[data-guide="caja-diario"]',
    order: 70,
    placement: 'bottom',
  },
  {
    id: 'caja-cobrar',
    group: 'caja',
    title: 'Cobrar en caja',
    description:
      'Busque al cliente, elija el crédito y marque cuotas o use pago libre. Confirme el medio antes de pagar.',
    detail:
      'El dock de pago resume el total. En campo use «Ir a Cobro» para la ruta de cobranza móvil.',
    route: '/caja/diario',
    pathPrefixes: ['/caja/diario'],
    matchSearch: (search) => {
      const q = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search)
      const tab = (q.get('tab') ?? 'cobranzas').toLowerCase()
      return tab === 'cobranzas' || Boolean(q.get('creditoId'))
    },
    target: '[data-guide="caja-cobrar"]',
    order: 75,
    placement: 'bottom',
  },
  {
    id: 'boveda-ops',
    group: 'caja',
    title: 'Operaciones de bóveda',
    description:
      'Mueva efectivo entre bóveda, caja, analista o bancos. Elija el tipo de operación y confirme montos.',
    detail: 'Tras transferir con éxito el formulario se limpia solo; revise saldos antes de repetir.',
    route: '/tesoreria/boveda',
    pathPrefixes: ['/tesoreria/boveda'],
    target: '[data-guide="boveda-ops"]',
    order: 80,
    placement: 'bottom',
  },
  {
    id: 'clientes-buscar',
    group: 'clientes',
    title: 'Buscar clientes',
    description:
      'Analista: su cartera de esta oficina. Encargado: la sede. Admin en Central: la red. La búsqueda no abre el catálogo global.',
    detail: 'Desde la ficha puede ir a créditos, avales y datos de contacto sin perder el contexto.',
    route: '/clientes',
    pathPrefixes: ['/clientes'],
    target: '[data-guide="clientes-buscar"]',
    order: 90,
    placement: 'bottom',
  },
  {
    id: 'informes-hub',
    group: 'informes',
    title: 'Índice de informes',
    description:
      'Catálogo de reportes de cartera, caja y gerencia. Use el buscador para filtrar por nombre.',
    detail: 'Los recientes quedan arriba para volver rápido. Algunos informes dependen de permisos.',
    route: '/informes',
    pathPrefixes: ['/informes'],
    target: '[data-guide="informes-hub"]',
    order: 100,
    placement: 'bottom',
  },
  {
    id: 'morosos-semaforo',
    group: 'informes',
    title: 'Semáforo de morosos',
    description:
      'Toque Nunca pagaron / Dejaron de pagar / Con atraso para filtrar la cartera problemática.',
    detail: 'Exportar Excel respeta la fecha de corte y el filtro activo del semáforo.',
    route: '/informes/morosos',
    pathPrefixes: ['/informes/morosos'],
    target: '[data-guide="morosos-semaforo"]',
    order: 110,
    placement: 'bottom',
  },
] as const

/** Evita que el tip del hub se dispare en subrutas (solo índice exacto). */
function isExactOrNestedAllowed(lesson: CredixGuideLesson, cleanPath: string): boolean {
  if (lesson.id === 'credito-hub') {
    return cleanPath === '/credito'
  }
  if (lesson.id === 'informes-hub') {
    return cleanPath === '/informes'
  }
  return lesson.pathPrefixes.some((p) => cleanPath === p || cleanPath.startsWith(`${p}/`))
}

export function lessonById(id: CredixGuideLessonId): CredixGuideLesson | undefined {
  return CREDIX_GUIDE_LESSONS.find((l) => l.id === id)
}

export function lessonsForPath(
  pathname: string,
  search = '',
): CredixGuideLesson[] {
  const clean = (pathname.split('?')[0] ?? '/').replace(/\/+$/, '') || '/'
  const searchRaw = search.startsWith('?') ? search.slice(1) : search
  return CREDIX_GUIDE_LESSONS.filter((l) => {
    if (!isExactOrNestedAllowed(l, clean)) return false
    if (l.matchSearch && !l.matchSearch(searchRaw)) return false
    return true
  }).sort((a, b) => a.order - b.order)
}

export function guideCompletionPercent(
  progress: Partial<Record<CredixGuideLessonId, true>>,
): number {
  const total = CREDIX_GUIDE_LESSONS.length
  if (total === 0) return 100
  const done = CREDIX_GUIDE_LESSONS.filter((l) => progress[l.id]).length
  return Math.round((done / total) * 100)
}

export function guideDoneCount(
  progress: Partial<Record<CredixGuideLessonId, true>>,
): { done: number; total: number } {
  const total = CREDIX_GUIDE_LESSONS.length
  const done = CREDIX_GUIDE_LESSONS.filter((l) => progress[l.id]).length
  return { done, total }
}

export function lessonsByGroup(): { group: CredixGuideGroup; label: string; lessons: CredixGuideLesson[] }[] {
  const order: CredixGuideGroup[] = [
    'navegacion',
    'credito',
    'caja',
    'clientes',
    'informes',
  ]
  return order.map((group) => ({
    group,
    label: CREDIX_GUIDE_GROUP_LABEL[group],
    lessons: CREDIX_GUIDE_LESSONS.filter((l) => l.group === group),
  }))
}
