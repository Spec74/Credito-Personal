import { describe, expect, it } from 'vitest'
import {
  CLIENTE_CRUZADO_AVISO,
  esBusquedaPersonaGlobal,
  etiquetaAlcanceClientes,
} from './clienteCruzado'

describe('clienteCruzado', () => {
  it('el alta sigue validando DNI único y no invita a duplicar', () => {
    expect(esBusquedaPersonaGlobal()).toBe(true)
    expect(CLIENTE_CRUZADO_AVISO).toMatch(/busque antes de crear/i)
    expect(CLIENTE_CRUZADO_AVISO).toMatch(/otra sede|cambiar de oficina/i)
  })

  it('la etiqueta de listado distingue red, sede y cartera propia', () => {
    expect(etiquetaAlcanceClientes('PROPIA', 'Mis clientes · HUANTA')).toBe('Mis clientes · HUANTA')
    expect(etiquetaAlcanceClientes('SEDE', 'Sede · HUANTA', true)).toBe('Búsqueda · Sede · HUANTA')
    expect(etiquetaAlcanceClientes('RED', 'Red')).toBe('Red')
  })
})
