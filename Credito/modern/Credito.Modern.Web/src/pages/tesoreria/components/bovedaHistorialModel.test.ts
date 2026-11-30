import { describe, expect, it } from 'vitest'
import type { RptMovimientoBovedaRow } from '../../../api/boveda'
import {
  matchMovimientoBusqueda,
  nombreResponsableMov,
  responsablesUnicos,
} from './bovedaHistorialModel'

function row(
  partial: Partial<RptMovimientoBovedaRow> & { movimientoBovedaId: number },
): RptMovimientoBovedaRow {
  return {
    fechaReg: '2026-11-30T10:00:00',
    codOperacion: 'TRS',
    glosa: 'Fondeo Huanta',
    entrada: null,
    salida: 100,
    tipoPago: 'Efectivo',
    agente: null,
    ...partial,
  }
}

describe('bovedaHistorialModel búsqueda', () => {
  it('prioriza quien registró sobre agente legacy vacío', () => {
    expect(
      nombreResponsableMov(
        row({
          movimientoBovedaId: 1,
          usuarioReg: 'María Encargada',
          agente: '',
        }),
      ),
    ).toBe('María Encargada')
  })

  it('encuentra por nombre de quien registró', () => {
    const mov = row({
      movimientoBovedaId: 2,
      usuarioReg: 'Juan Pérez López',
      glosa: 'Remesa Central',
    })
    expect(matchMovimientoBusqueda(mov, 'juan perez')).toBe(true)
    expect(matchMovimientoBusqueda(mov, 'lopez')).toBe(true)
    expect(matchMovimientoBusqueda(mov, 'noexiste')).toBe(false)
  })

  it('lista responsables únicos normalizados', () => {
    const opts = responsablesUnicos([
      row({ movimientoBovedaId: 1, usuarioReg: 'Ana' }),
      row({ movimientoBovedaId: 2, usuarioReg: 'ana' }),
      row({ movimientoBovedaId: 3, usuarioReg: 'Bruno' }),
    ])
    expect(opts.map((o) => o.label)).toEqual(['Ana', 'Bruno'])
  })
})
