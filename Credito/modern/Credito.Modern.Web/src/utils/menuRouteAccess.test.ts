import { describe, expect, it } from 'vitest'
import { hasMenuRouteAccess } from './menuRouteAccess'
import type { MenuItemDto } from '../types/api'

/** Ítem de menú ya enriquecido por la API (`ruta` canónica). */
function menu(ruta: string | null, denominacion = 'Menu', extras?: Partial<MenuItemDto>): MenuItemDto {
  return {
    menuId: Math.floor(Math.random() * 100_000),
    denominacion,
    modulo: null,
    url: null,
    icono: null,
    indPadre: false,
    orden: null,
    referencia: null,
    retirado: false,
    ...extras,
    ruta: extras?.ruta !== undefined ? extras.ruta : ruta,
  }
}

const menuPrendarioListado = menu('/credito/prendario', 'Cartera', {
  modulo: 'PRENDARIO',
})
const menuPrendarioNuevo = menu('/credito/prendario/nuevo', 'Nuevo', {
  modulo: 'PRENDARIO',
})

describe('menuRouteAccess', () => {
  it('hub admin no habilita rutas administrativas exactas', () => {
    expect(hasMenuRouteAccess('/admin/usuarios', [menu('/admin')])).toBe(false)
    expect(hasMenuRouteAccess('/admin/roles', [menu('/admin')])).toBe(false)
    expect(hasMenuRouteAccess('/mantenimiento/oficinas', [menu('/admin')])).toBe(false)
  })

  it('menu administrativo exacto habilita su ruta', () => {
    expect(hasMenuRouteAccess('/admin/usuarios', [menu('/admin/usuarios')])).toBe(true)
    expect(hasMenuRouteAccess('/admin/roles', [menu('/admin/roles')])).toBe(true)
    expect(hasMenuRouteAccess('/mantenimiento/oficinas', [menu('/mantenimiento/oficinas')])).toBe(
      true,
    )
  })

  it('hub caja no habilita operaciones sensibles exactas', () => {
    expect(hasMenuRouteAccess('/caja/asignar', [menu('/caja')])).toBe(false)
    expect(hasMenuRouteAccess('/caja/saldos', [menu('/caja')])).toBe(false)
    expect(hasMenuRouteAccess('/caja/verificar-pagos', [menu('/caja')])).toBe(false)
  })

  it('menu caja exacto habilita operaciones asignadas', () => {
    expect(hasMenuRouteAccess('/caja/asignar', [menu('/caja/asignar')])).toBe(true)
    expect(hasMenuRouteAccess('/caja/saldos', [menu('/caja/saldos')])).toBe(true)
    expect(hasMenuRouteAccess('/caja/verificar-pagos', [menu('/caja/verificar-pagos')])).toBe(true)
  })

  it('caja diario habilita Cobro campo (atajo operativo)', () => {
    expect(hasMenuRouteAccess('/caja/cobro', [menu('/caja/diario')])).toBe(true)
    expect(hasMenuRouteAccess('/caja/cobro-bloque', [menu('/caja/diario')])).toBe(true)
    expect(hasMenuRouteAccess('/caja/cobro', [menu('/clientes')])).toBe(false)
    // Maestro de cajas ≠ hub operativo
    expect(hasMenuRouteAccess('/caja/cobro', [menu('/mantenimiento/cajas')])).toBe(false)
  })

  it('extraAllowedPaths habilita asignar caja y Cobro por rol', () => {
    expect(hasMenuRouteAccess('/caja/asignar', [menu('/caja/diario')], ['/caja/asignar'])).toBe(
      true,
    )
    expect(hasMenuRouteAccess('/caja/asignar', [menu('/caja/diario')])).toBe(false)
    expect(hasMenuRouteAccess('/caja/cobro', [menu('/clientes')], ['/caja/cobro'])).toBe(true)
  })

  it('hub credito no habilita aprobacion ni parametros de simulador', () => {
    expect(hasMenuRouteAccess('/credito/aprobar', [menu('/credito')])).toBe(false)
    expect(hasMenuRouteAccess('/credito/parametros-simulador', [menu('/credito')])).toBe(false)
  })

  it('hub credito no habilita prendario', () => {
    expect(hasMenuRouteAccess('/credito/prendario', [menu('/credito')])).toBe(false)
    expect(hasMenuRouteAccess('/credito/prendario', [menu('/credito/consulta')])).toBe(false)
    expect(hasMenuRouteAccess('/credito/prendario', [menu('/credito/tareas')])).toBe(false)
  })

  it('menu prendario del analista habilita la ruta', () => {
    expect(hasMenuRouteAccess('/credito/prendario', [menuPrendarioListado])).toBe(true)
    expect(hasMenuRouteAccess('/credito/prendario/nuevo', [menuPrendarioNuevo])).toBe(true)
    expect(hasMenuRouteAccess('/credito/prendario/gestionar/8', [menuPrendarioListado])).toBe(true)
  })

  it('listado no alcanza para el alta, y el hub de credito no alcanza gestionar', () => {
    expect(hasMenuRouteAccess('/credito/prendario/nuevo', [menuPrendarioListado])).toBe(false)
    expect(hasMenuRouteAccess('/credito/prendario/gestionar/8', [menu('/credito')])).toBe(false)
    expect(hasMenuRouteAccess('/credito/prendario/gestionar/8', [menu('/credito/consulta')])).toBe(
      false,
    )
  })

  it('menu boveda habilita el informe de movimientos de la misma oficina', () => {
    expect(hasMenuRouteAccess('/tesoreria/boveda', [menu('/tesoreria/boveda')])).toBe(true)
    expect(hasMenuRouteAccess('/tesoreria/movimiento-boveda', [menu('/tesoreria/boveda')])).toBe(
      true,
    )
    expect(hasMenuRouteAccess('/tesoreria/movimiento-boveda', [menu('/tesoreria')])).toBe(true)
  })

  it('bóveda habilita fondeo y red; oficinas habilita el wizard de sucursal', () => {
    expect(hasMenuRouteAccess('/tesoreria/fondear-sucursales', [menu('/tesoreria/boveda')])).toBe(
      true,
    )
    expect(hasMenuRouteAccess('/tesoreria/red', [menu('/tesoreria/boveda')])).toBe(true)
    expect(hasMenuRouteAccess('/tesoreria', [menu('/tesoreria/boveda')])).toBe(true)
    expect(hasMenuRouteAccess('/tesoreria', [])).toBe(false)
    expect(
      hasMenuRouteAccess('/mantenimiento/oficinas/nueva-sucursal', [
        menu('/mantenimiento/oficinas'),
      ]),
    ).toBe(true)
  })

  it('caja diario no habilita informe de movimiento boveda', () => {
    expect(hasMenuRouteAccess('/tesoreria/movimiento-boveda', [menu('/caja/diario')])).toBe(false)
  })

  it('hub admin habilita la pantalla reservada de comisiones', () => {
    expect(hasMenuRouteAccess('/admin/comisiones', [menu('/admin')])).toBe(true)
    expect(hasMenuRouteAccess('/admin/comisiones', [menu('/admin/comisiones')])).toBe(true)
  })

  it('el padre SEGURIDAD del SP no habilita usuarios ni roles', () => {
    const padre = menu(null, 'SEGURIDAD', { indPadre: true })
    expect(hasMenuRouteAccess('/admin/usuarios', [padre])).toBe(false)
    expect(hasMenuRouteAccess('/admin/roles', [padre])).toBe(false)
  })

  it('el padre CREDITO del SP no habilita consulta (simulador sí: acceso rápido)', () => {
    const padre = menu(null, 'CREDITO', { indPadre: true })
    expect(hasMenuRouteAccess('/credito/consulta', [padre])).toBe(false)
    expect(hasMenuRouteAccess('/credito/simulador', [padre])).toBe(true)
    expect(hasMenuRouteAccess('/credito/nuevo', [padre])).toBe(true)
  })

  it('hub /admin se habilita si el menú tiene usuarios/roles/oficinas (sin ítem Administración)', () => {
    expect(hasMenuRouteAccess('/admin', [menu('/admin/usuarios')])).toBe(true)
    expect(hasMenuRouteAccess('/admin', [menu('/admin/roles')])).toBe(true)
    expect(hasMenuRouteAccess('/admin', [menu('/mantenimiento/oficinas')])).toBe(true)
    expect(hasMenuRouteAccess('/admin', [])).toBe(false)
  })

  it('alias maestro de cajas entre /caja/maestro y /mantenimiento/cajas', () => {
    expect(hasMenuRouteAccess('/mantenimiento/cajas', [menu('/mantenimiento/cajas')])).toBe(true)
    expect(hasMenuRouteAccess('/caja/maestro', [menu('/mantenimiento/cajas')])).toBe(true)
    expect(hasMenuRouteAccess('/mantenimiento/cajas', [menu('/caja/maestro')])).toBe(true)
  })

  it('accesos rápidos del layout: comisiones y lectura de avisos; publicar avisos solo con extra de rol', () => {
    expect(hasMenuRouteAccess('/admin/comisiones', [])).toBe(true)
    expect(hasMenuRouteAccess('/admin/comunicados', [])).toBe(false)
    expect(hasMenuRouteAccess('/admin/comunicados', [], ['/admin/comunicados'])).toBe(true)
    expect(hasMenuRouteAccess('/comunicados', [])).toBe(true)
    expect(hasMenuRouteAccess('/agenda', [])).toBe(true)
    expect(hasMenuRouteAccess('/credito/simulador', [])).toBe(true)
    expect(hasMenuRouteAccess('/credito/nuevo', [])).toBe(true)
    expect(hasMenuRouteAccess('/informes/cobro-diario', [])).toBe(true)
    expect(hasMenuRouteAccess('/informes/morosidad-gestor', [])).toBe(true)
    expect(hasMenuRouteAccess('/informes/creditos-observados', [])).toBe(true)
    expect(hasMenuRouteAccess('/informes/clientes-inactivos', [])).toBe(true)
    expect(hasMenuRouteAccess('/configuracion/apariencia', [])).toBe(true)
  })

  it('menu Creditos (consulta) habilita ficha por persona', () => {
    expect(hasMenuRouteAccess('/credito/consulta', [menu('/credito/consulta')])).toBe(true)
    expect(hasMenuRouteAccess('/credito/persona/7942', [menu('/credito/consulta')])).toBe(true)
    expect(
      hasMenuRouteAccess('/credito/consulta/persona/535707', [menu('/credito/consulta')]),
    ).toBe(true)
    expect(hasMenuRouteAccess('/credito/persona/7942', [menu('/clientes')])).toBe(false)
  })

  it('hub reportes credito no habilita cierre gerencial sin ACL extra', () => {
    const menuReportesCredito = menu('/reportes/credito', 'CREDITO', { modulo: 'REPORTES' })
    expect(hasMenuRouteAccess('/informes/cierre-gerencial', [menuReportesCredito])).toBe(false)
    expect(hasMenuRouteAccess('/informes/cobro-diario', [menuReportesCredito])).toBe(true)
    expect(hasMenuRouteAccess('/informes/pla-uif', [menuReportesCredito])).toBe(true)
    expect(hasMenuRouteAccess('/informes/pla-uif', [])).toBe(false)
    expect(hasMenuRouteAccess('/informes', [menuReportesCredito])).toBe(true)
    expect(hasMenuRouteAccess('/informes', [])).toBe(false)
  })

  it('extraAllowedPaths habilita cierre gerencial (UsuarioConsultaIds)', () => {
    expect(
      hasMenuRouteAccess('/informes/cierre-gerencial', [], ['/informes/cierre-gerencial']),
    ).toBe(true)
  })

  it('hub reportes credito no habilita morosos sin ACL extra', () => {
    expect(hasMenuRouteAccess('/informes/morosos', [menu('/reportes/credito')])).toBe(false)
  })

  it('extraAllowedPaths habilita morosos (Morosidad.UsuarioConsultaIds)', () => {
    expect(hasMenuRouteAccess('/informes/morosos', [], ['/informes/morosos'])).toBe(true)
  })

  it('menú Artículos habilita marcas, modelos y tipos', () => {
    const articulos = [menu('/maestros/articulos', 'ARTICULOS', { modulo: 'MAESTRO' })]
    expect(hasMenuRouteAccess('/maestros/articulos', articulos)).toBe(true)
    expect(hasMenuRouteAccess('/maestros/marcas', articulos)).toBe(true)
    expect(hasMenuRouteAccess('/maestros/modelos', articulos)).toBe(true)
    expect(hasMenuRouteAccess('/maestros/tipos-articulo', articulos)).toBe(true)
    expect(hasMenuRouteAccess('/maestros/marcas', [menu('/clientes')])).toBe(false)
  })

  it('solo usa item.ruta; url del maestro no cuenta', () => {
    const item = menu('/caja/saldos', 'Atajo', { url: '/Home/Index' })
    expect(hasMenuRouteAccess('/caja/saldos', [item])).toBe(true)
    expect(hasMenuRouteAccess('/inicio', [item], [], { includeAlwaysAllowed: false })).toBe(false)
  })

  it('ítem retirado no otorga acceso', () => {
    expect(
      hasMenuRouteAccess('/caja/saldos', [
        menu('/caja/saldos', 'Saldos', { retirado: true, ruta: null }),
      ]),
    ).toBe(false)
  })
})
