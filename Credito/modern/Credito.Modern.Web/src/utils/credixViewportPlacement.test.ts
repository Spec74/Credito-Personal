import { describe, expect, it } from 'vitest'
import {
  headerPopoverPlacement,
  placementForViewport,
} from './credixViewportPlacement'

describe('credixViewportPlacement', () => {
  it('en móvil fuerza bottom/top según espacio', () => {
    const viewport = { width: 390, height: 800 }
    const nearBottom = {
      top: 700,
      bottom: 740,
      left: 20,
      right: 200,
      width: 180,
      height: 40,
      x: 20,
      y: 700,
      toJSON() {
        return {}
      },
    } as DOMRect

    expect(
      placementForViewport('right', {
        isNarrow: true,
        target: nearBottom,
        cardMinHeight: 168,
        viewport,
      }),
    ).toBe('top')

    expect(
      placementForViewport('left', {
        isNarrow: true,
        target: {
          ...nearBottom,
          top: 40,
          bottom: 80,
          y: 40,
        },
        cardMinHeight: 168,
        viewport,
      }),
    ).toBe('bottom')
  })

  it('header popover: bottom en móvil, bottomRight en PC', () => {
    expect(headerPopoverPlacement(true)).toBe('bottom')
    expect(headerPopoverPlacement(false)).toBe('bottomRight')
  })
})
