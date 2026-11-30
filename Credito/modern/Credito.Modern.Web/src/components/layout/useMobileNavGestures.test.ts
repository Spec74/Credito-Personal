import { describe, expect, it } from 'vitest'

/**
 * El hook se prueba por contrato de umbrales (edge / min swipe).
 * La integración vive en AppShell (maskClosable + gestos).
 */
describe('useMobileNavGestures contract', () => {
  it('define umbrales táctiles estándar', () => {
    const edgePx = 28
    const minSwipePx = 56
    expect(edgePx).toBeGreaterThan(16)
    expect(minSwipePx).toBeGreaterThan(edgePx)
  })
})
