import { describe, expect, it } from 'vitest'
import {
  coincideBusquedaGeo,
  elegirMejorHitGeo,
  esUbicacionConfiable,
  jaroWinkler,
  normalizarTextoGeo,
} from './geoMatch'

describe('geoMatch', () => {
  it('normaliza abreviaturas y tildes de dirección peruana', () => {
    expect(normalizarTextoGeo('Jr. Lima 245')).toBe('jiron lima 245')
    expect(normalizarTextoGeo('Av. Mariscal')).toBe('avenida mariscal')
  })

  it('acepta distrito parcial o con error leve', () => {
    expect(coincideBusquedaGeo('san juan', 'SAN JUAN BAUTISTA · HUAMANGA')).toBe(true)
    expect(coincideBusquedaGeo('bautsta', 'SAN JUAN BAUTISTA')).toBe(true)
    expect(jaroWinkler('bautista', 'bautsta')).toBeGreaterThan(0.86)
  })

  it('elige la calle del distrito pedido y no el primer resultado ajeno', () => {
    const elegido = elegirMejorHitGeo(
      [
        {
          etiqueta: 'Jirón Lima, Lima, Peru',
          lat: -12.05,
          lng: -77.03,
          tipo: 'road',
          via: 'Jirón Lima',
          distrito: 'Lima',
        },
        {
          etiqueta: 'Jirón Lima, Ayacucho, Huamanga',
          lat: -13.1602,
          lng: -74.2241,
          tipo: 'road',
          via: 'Jirón Lima',
          distrito: 'Ayacucho',
          provincia: 'Huamanga',
        },
      ],
      { direccion: 'jr lima 245', distrito: 'Ayacucho' },
    )
    expect(elegido?.hit.etiqueta).toContain('Ayacucho')
    expect(
      esUbicacionConfiable(
        elegirMejorHitGeo(
          [
            {
              etiqueta: 'Jirón Lima, Ayacucho, Huamanga',
              lat: -13.1602,
              lng: -74.2241,
              tipo: 'road',
              via: 'Jirón Lima',
              distrito: 'Ayacucho',
            },
          ],
          { direccion: 'jr lima 245', distrito: 'SAN JUAN BAUTISTA - HUAMANGA' },
        ),
        { direccion: 'jr lima 245', distrito: 'SAN JUAN BAUTISTA - HUAMANGA' },
      ),
    ).toBe(true)
    expect(esUbicacionConfiable(elegido, { direccion: 'jr lima 245', distrito: 'Ayacucho' })).toBe(
      true,
    )
  })

  it('rechaza un texto que no se parece a ninguna calle', () => {
    const elegido = elegirMejorHitGeo(
      [
        {
          etiqueta: 'Plaza Mayor, Ayacucho',
          lat: -13.16,
          lng: -74.22,
          tipo: 'square',
          distrito: 'Ayacucho',
        },
      ],
      { direccion: 'xyzabc qwerty', distrito: 'Ayacucho' },
    )
    expect(esUbicacionConfiable(elegido, { direccion: 'xyzabc qwerty', distrito: 'Ayacucho' })).toBe(
      false,
    )
    expect(
      esUbicacionConfiable(
        {
          hit: {
            etiqueta: 'Jr. Lima, San José de Sisa, San Martín',
            lat: -6.62,
            lng: -76.69,
          },
          score: 50,
          calle: 1,
        },
        { direccion: 'jr lima 245', distrito: 'SAN JUAN BAUTISTA - HUAMANGA' },
      ),
    ).toBe(false)
  })
})
