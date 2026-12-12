import { describe, expect, it } from 'vitest'
import { resolveDistritoMapCoords } from './dashboardMapaCentroides'

describe('resolveDistritoMapCoords', () => {
  it('prioriza lat/lng de la API', () => {
    const c = resolveDistritoMapCoords({
      distrito: 'AYACUCHO',
      distritoId: 1,
      oficinaId: 1,
      lat: -13.2,
      lng: -74.3,
    })
    expect(c.lat).toBeCloseTo(-13.2, 5)
    expect(c.lng).toBeCloseTo(-74.3, 5)
  })

  it('usa catálogo cuando la API no envía coords', () => {
    const c = resolveDistritoMapCoords({
      distrito: 'San Juan Bautista',
      distritoId: 2,
      oficinaId: 1,
      lat: null,
      lng: null,
    })
    expect(c.lat).toBeCloseTo(-13.1669, 4)
    expect(c.lng).toBeCloseTo(-74.2165, 4)
  })

  it('ancla operativa para Sin distrito sin coords de oficina', () => {
    const c = resolveDistritoMapCoords({
      distrito: 'Sin distrito',
      distritoId: 99,
      oficinaId: 1,
      lat: null,
      lng: null,
    })
    expect(c.lat).toBeGreaterThan(-13.18)
    expect(c.lat).toBeLessThan(-13.13)
    expect(c.lng).toBeGreaterThan(-74.25)
    expect(c.lng).toBeLessThan(-74.2)
  })
})
