export type CredixPlacement =
  | 'top'
  | 'bottom'
  | 'left'
  | 'right'
  | 'topLeft'
  | 'topRight'
  | 'bottomLeft'
  | 'bottomRight'

/**
 * Coloca popovers/tours según espacio real del viewport (móvil + bordes de PC).
 * Preferencia del autor se respeta cuando cabe; si no, se voltea.
 */
export function placementForViewport(
  preferred: CredixPlacement | undefined,
  opts: {
    isNarrow: boolean
    target?: DOMRect | null
    cardMinHeight?: number
    cardMinWidth?: number
    /** Para tests o hosts sin window real. */
    viewport?: { width: number; height: number }
  },
): CredixPlacement {
  const base = preferred ?? 'bottom'
  const minH = opts.cardMinHeight ?? 168
  const minW = opts.cardMinWidth ?? 280
  const rect = opts.target
  const vh =
    opts.viewport?.height
    ?? (typeof window !== 'undefined' ? window.innerHeight : 800)
  const vw =
    opts.viewport?.width
    ?? (typeof window !== 'undefined' ? window.innerWidth : 1280)

  if (opts.isNarrow) {
    if (!rect) {
      return base === 'left' || base === 'right' ? 'bottom' : base
    }
    const below = vh - rect.bottom
    const above = rect.top
    if (below < minH && above > below) return 'top'
    return 'bottom'
  }

  if (!rect) return base

  const below = vh - rect.bottom
  const above = rect.top
  const right = vw - rect.right
  const left = rect.left

  if (base === 'left' || base === 'right') {
    if (base === 'right' && right < minW && left >= minW) return 'left'
    if (base === 'left' && left < minW && right >= minW) return 'right'
    if (right < minW && left < minW) {
      return below >= above ? 'bottom' : 'top'
    }
    return base
  }

  if (base === 'bottom' || base === 'bottomLeft' || base === 'bottomRight') {
    if (below < minH && above >= minH) {
      return base === 'bottomLeft' ? 'topLeft' : base === 'bottomRight' ? 'topRight' : 'top'
    }
    return base
  }

  if (base === 'top' || base === 'topLeft' || base === 'topRight') {
    if (above < minH && below >= minH) {
      return base === 'topLeft' ? 'bottomLeft' : base === 'topRight' ? 'bottomRight' : 'bottom'
    }
    return base
  }

  return base
}

export function headerPopoverPlacement(isNarrow: boolean): CredixPlacement {
  return isNarrow ? 'bottom' : 'bottomRight'
}
