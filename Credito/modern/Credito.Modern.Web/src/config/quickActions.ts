/** Accesos rápidos del sidebar inferior. */
export type QuickActionKind = 'navigate' | 'pdf-observados' | 'pdf-vencidos' | 'pdf-inactivos'

export type QuickActionIcon =
  | 'comisiones'
  | 'simulador'
  | 'observados'
  | 'vencidos'
  | 'inactivos'

export interface QuickAction {
  label: string
  /** Ruta SPA (navigate) o contexto del informe. */
  spaPath: string
  /**
   * `navigate`: abre pantalla SPA.
   * `pdf-*`: genera el PDF en pestaña nueva.
   */
  kind: QuickActionKind
  icon: QuickActionIcon
}

export const quickActions: QuickAction[] = [
  {
    label: 'Comisiones',
    spaPath: '/admin/comisiones',
    kind: 'navigate',
    icon: 'comisiones',
  },
  {
    label: 'Simulador de crédito',
    spaPath: '/credito/simulador',
    kind: 'navigate',
    icon: 'simulador',
  },
  {
    label: 'Observados',
    spaPath: '/informes/creditos-observados',
    kind: 'pdf-observados',
    icon: 'observados',
  },
  {
    label: 'Solo mora',
    spaPath: '/informes/cobro-diario?soloMora=1',
    kind: 'pdf-vencidos',
    icon: 'vencidos',
  },
  {
    label: 'Clientes inactivos',
    spaPath: '/informes/clientes-inactivos',
    kind: 'pdf-inactivos',
    icon: 'inactivos',
  },
]
