import { useEffect } from 'react'

type Opts = {
  enabled: boolean
  open: boolean
  onOpen: () => void
  onClose: () => void
  /** Zona izquierda (px) desde la que un swipe abre el menú. */
  edgePx?: number
  /** Desplazamiento mínimo horizontal (px). */
  minSwipePx?: number
  /** Ratio horizontal/vertical para ignorar scroll. */
  horizontalRatio?: number
}

/**
 * Gestos estándar de navegación móvil (Material / iOS-like):
 * - swipe desde el borde izquierdo → abrir
 * - swipe a la izquierda con menú abierto → cerrar
 * El cierre por tap en máscara lo maneja el Drawer (`maskClosable`).
 */
export function useMobileNavGestures({
  enabled,
  open,
  onOpen,
  onClose,
  edgePx = 28,
  minSwipePx = 56,
  horizontalRatio = 1.35,
}: Opts): void {
  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return

    let startX = 0
    let startY = 0
    let tracking = false
    let fromEdge = false

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return
      const t = e.touches[0]
      startX = t.clientX
      startY = t.clientY
      fromEdge = !open && startX <= edgePx
      tracking = open || fromEdge
    }

    const onTouchEnd = (e: TouchEvent) => {
      if (!tracking || e.changedTouches.length !== 1) {
        tracking = false
        return
      }
      const t = e.changedTouches[0]
      const dx = t.clientX - startX
      const dy = t.clientY - startY
      tracking = false

      if (Math.abs(dx) < minSwipePx) return
      if (Math.abs(dx) < Math.abs(dy) * horizontalRatio) return

      // No pelear con inputs/scrollables horizontales tipados.
      const target = e.target
      if (target instanceof Element) {
        if (target.closest('input, textarea, select, [data-no-nav-swipe]')) return
      }

      if (!open && fromEdge && dx > 0) {
        onOpen()
        return
      }
      if (open && dx < 0) {
        onClose()
      }
    }

    const onTouchCancel = () => {
      tracking = false
    }

    window.addEventListener('touchstart', onTouchStart, { passive: true })
    window.addEventListener('touchend', onTouchEnd, { passive: true })
    window.addEventListener('touchcancel', onTouchCancel, { passive: true })
    return () => {
      window.removeEventListener('touchstart', onTouchStart)
      window.removeEventListener('touchend', onTouchEnd)
      window.removeEventListener('touchcancel', onTouchCancel)
    }
  }, [enabled, open, onOpen, onClose, edgePx, minSwipePx, horizontalRatio])
}
