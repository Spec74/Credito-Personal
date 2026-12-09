import { describe, expect, it } from 'vitest'
import { filtraTareasPorAnalista, filtraTareasPorBusqueda } from './tareaListSearch'

const base = {
  clienteNombre: 'Ana Pérez',
  clienteDni: '12345678',
  creditoId: 10,
  tareaId: 1,
  nombreUsuario: 'APEREZ',
  usuarioId: 7,
}

describe('filtraTareasPorAnalista', () => {
  it('sin id o id inválido no filtra', () => {
    const rows = [base, { ...base, tareaId: 2, usuarioId: 9 }]
    expect(filtraTareasPorAnalista(rows, undefined)).toEqual(rows)
    expect(filtraTareasPorAnalista(rows, null)).toEqual(rows)
    expect(filtraTareasPorAnalista(rows, 0)).toEqual(rows)
  })

  it('filtra por usuarioId canónico aunque el listado esté vacío de otros analistas', () => {
    const rows = [base, { ...base, tareaId: 2, usuarioId: 9, nombreUsuario: 'OTRO' }]
    expect(filtraTareasPorAnalista(rows, 7)).toEqual([base])
  })
})

describe('filtraTareasPorBusqueda', () => {
  it('exige todas las palabras', () => {
    expect(filtraTareasPorBusqueda([base], 'ana 123')).toHaveLength(1)
    expect(filtraTareasPorBusqueda([base], 'ana 999')).toHaveLength(0)
  })
})
