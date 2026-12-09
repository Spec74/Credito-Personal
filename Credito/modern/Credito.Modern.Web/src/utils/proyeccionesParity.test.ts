import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  computeDraftTotals,
  formatPct,
  resultadoBadgeMeta,
  toGuardarDetalles,
  type DraftRow,
} from '../pages/cobranzas/proyecciones/proyeccionesHelpers'

const srcRoot = resolve(__dirname, '..')
const read = (rel: string) => readFileSync(resolve(srcRoot, rel), 'utf8')

describe('Proyecciones diarias — paridad de contrato, rutas y helpers', () => {
  it('expone ruta /cobranzas/proyecciones en router y ACL exacto', () => {
    expect(read('routes/index.tsx')).toContain('/cobranzas/proyecciones')
    expect(read('routes/lazyPages.ts')).toContain('ProyeccionesPage')
    expect(read('utils/menuRouteAccess.ts')).toContain('/cobranzas/proyecciones')
  })

  it('api client cubre permisos, consulta, guardado, estado, copia, pdf y excel', () => {
    const api = read('api/proyecciones.ts')
    expect(api).toContain('/proyecciones/permisos')
    expect(api).toContain('/proyecciones/diaria')
    expect(api).toContain('/proyecciones/diaria/estado')
    expect(api).toContain('/proyecciones/diaria/copiar-anterior')
    expect(api).toContain('/proyecciones/diaria/pdf')
    expect(api).toContain('/proyecciones/diaria/excel')
  })

  it('calcula totales de borrador y normaliza payload de guardado', () => {
    const rows: DraftRow[] = [
      {
        usuarioId: 101,
        analista: 'Anabel',
        nombreUsuario: 'APARIONA',
        metaMonto: 1700,
        metaOperaciones: 3,
        vencidosMonto: 2000,
        vencidosClientes: 1,
        retomantesCantidad: 1,
        retomantesMonto: 300,
        nuevosCantidad: null,
        nuevosMonto: 0,
        observacion: '  Retomante confirmado  ',
      },
      {
        usuarioId: 102,
        analista: 'Yudith',
        nombreUsuario: 'JVILLALOBOS',
        metaMonto: 1350,
        metaOperaciones: 2,
        vencidosMonto: 702,
        vencidosClientes: 1,
        retomantesCantidad: 0,
        retomantesMonto: 0,
        nuevosCantidad: 1,
        nuevosMonto: 300,
        observacion: '   ',
      },
    ]

    const tot = computeDraftTotals(rows)
    expect(tot.metaMonto).toBe(3050)
    expect(tot.metaOperaciones).toBe(5)
    expect(tot.vencidosMonto).toBe(2702)
    expect(tot.retomantesCantidad).toBe(1)
    expect(tot.retomantesMonto).toBe(300)
    expect(tot.nuevosCantidad).toBe(1)
    expect(tot.nuevosMonto).toBe(300)

    const payload = toGuardarDetalles(rows)
    expect(payload[0].observacion).toBe('Retomante confirmado')
    expect(payload[1].observacion).toBeNull()
    expect(formatPct(81.7)).toBe('81.7%')
    expect(formatPct(null)).toBe('Sin meta')
    expect(resultadoBadgeMeta('CUMPLE').label).toBe('CUMPLE')
  })
})
