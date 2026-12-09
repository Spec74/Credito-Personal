import { describe, expect, it } from 'vitest'
import {
  cuotaEstadoMeta,
  formatFechaCorta,
  formatSoles,
  primerNombre,
  situacionMeta,
} from './format'

describe('Portal Clientes format helpers', () => {
  it('formatea soles y fechas legibles', () => {
    expect(formatSoles(1250.5)).toContain('1,250.50')
    expect(formatFechaCorta('2026-12-07')).toBe('07 dic 2026')
    expect(formatFechaCorta(null)).toBe('—')
  })

  it('extrae el primer nombre desde formato APELLIDOS, NOMBRES', () => {
    expect(primerNombre('QUISPE HUAMAN, MARIA ELENA')).toBe('MARIA')
    expect(primerNombre('Juan Perez')).toBe('Juan')
  })

  it('retorna etiquetas semánticas para situación y cuotas', () => {
    expect(situacionMeta('VENCIDO').label).toBe('Vencido')
    expect(situacionMeta('AL_DIA').label).toBe('Al día')
    expect(cuotaEstadoMeta('PAGADA').tone).toBe('ok')
    expect(cuotaEstadoMeta('VENCIDA').tone).toBe('danger')
  })
})
