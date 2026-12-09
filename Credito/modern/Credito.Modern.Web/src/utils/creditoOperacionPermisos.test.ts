import { describe, expect, it } from 'vitest'
import {
  debeMostrarDashboardAdmin,
  debeMostrarDashboardAnalista,
  esCreditoAprobador2,
  esCreditoOperador,
  esCreditoPerfilSoloBandeja,
  esRolCaja,
  puedeOperarCreditoCompleto,
  puedeAprobarCreditoUi,
  puedeCompletarBienesPrendarioUi,
  esCreditoProductoPrendario,
  puedeAnularCreditoUi,
  puedeDepurarClienteCredito,
  puedeHabilitarDepuradoCliente,
  puedeMutarAviso,
  puedePublicarAvisos,
  puedeReprogramarCreditoUi,
} from './creditoOperacionPermisos'

describe('creditoOperacionPermisos', () => {
  it('no trata como solo bandeja a analista con aprobadores', () => {
    const roles = ['ANALISTA', 'APROBADOR 1', 'APROBADOR 2']

    expect(esCreditoPerfilSoloBandeja(roles)).toBe(false)
    expect(puedeOperarCreditoCompleto(roles)).toBe(true)
  })

  it('mantiene APROBADOR 1 puro como solo bandeja', () => {
    expect(esCreditoPerfilSoloBandeja(['APROBADOR 1'])).toBe(true)
  })

  it('APROBADOR 1 + CAJA no es solo bandeja (denominación viva)', () => {
    expect(esCreditoPerfilSoloBandeja(['APROBADOR 1', 'CAJA'])).toBe(false)
    expect(esCreditoPerfilSoloBandeja(['APROBADOR 1', 'CAJA CENTRAL'])).toBe(false)
    expect(esRolCaja(['CAJA'])).toBe(true)
    expect(esCreditoOperador(['CAJA'])).toBe(true)
    expect(esCreditoOperador(['CAJA CENTRAL'])).toBe(true)
  })

  it('APROBADOR unificado (legacy 1/2) puede anular; puro sigue solo bandeja', () => {
    expect(esCreditoAprobador2(['APROBADOR 2'])).toBe(true)
    expect(esCreditoPerfilSoloBandeja(['APROBADOR'])).toBe(true)
    expect(esCreditoPerfilSoloBandeja(['APROBADOR 2'])).toBe(true)
    expect(puedeAnularCreditoUi(['APROBADOR 2'])).toBe(true)
    expect(puedeAnularCreditoUi(['APROBADOR 1'])).toBe(true)
    expect(puedeAnularCreditoUi(['APROBADOR'])).toBe(true)
  })

  it('bandeja aprobar: APROBADOR, ENCARGADO o ADMIN (no ANALISTA solo)', () => {
    expect(puedeAprobarCreditoUi(['APROBADOR'])).toBe(true)
    expect(puedeAprobarCreditoUi(['ENCARGADO'])).toBe(true)
    expect(puedeAprobarCreditoUi(['ADMINISTRADOR'])).toBe(true)
    expect(puedeAprobarCreditoUi(['ANALISTA'])).toBe(false)
    expect(puedeAprobarCreditoUi(['CAJA'])).toBe(false)
  })
})

describe('dashboard analista en inicio', () => {
  it('muestra el tablero al analista y no al admin', () => {
    expect(debeMostrarDashboardAnalista(['ANALISTA'])).toBe(true)
    expect(debeMostrarDashboardAnalista(['ADMINISTRADOR'])).toBe(false)
    expect(debeMostrarDashboardAnalista(['ADMINISTRADOR', 'ANALISTA'])).toBe(false)
    expect(debeMostrarDashboardAnalista(['ADMINISTRADOR', 'ANALISTA'], 'analista')).toBe(true)
    expect(debeMostrarDashboardAnalista(['CAJERO'])).toBe(false)
  })
})

describe('dashboard admin en inicio', () => {
  it('muestra el tablero gerencial al admin y al encargado de sede salvo mapa o tablero personal', () => {
    expect(debeMostrarDashboardAdmin(['ADMINISTRADOR'])).toBe(true)
    expect(debeMostrarDashboardAdmin(['ADMIN'])).toBe(true)
    expect(debeMostrarDashboardAdmin(['ENCARGADO'])).toBe(true)
    expect(debeMostrarDashboardAdmin(['ENCARGADO', 'ANALISTA'])).toBe(true)
    expect(debeMostrarDashboardAdmin(['ENCARGADO', 'ANALISTA'], 'analista')).toBe(false)
    expect(debeMostrarDashboardAnalista(['ENCARGADO', 'ANALISTA'])).toBe(false)
    expect(debeMostrarDashboardAnalista(['ENCARGADO', 'ANALISTA'], 'analista')).toBe(true)
    expect(debeMostrarDashboardAdmin(['ADMINISTRADOR'], 'modulos')).toBe(false)
    expect(debeMostrarDashboardAdmin(['ADMINISTRADOR', 'ANALISTA'], 'analista')).toBe(false)
    expect(debeMostrarDashboardAdmin(['ADMINISTRADOR', 'ANALISTA'])).toBe(true)
    expect(debeMostrarDashboardAdmin(['ANALISTA'])).toBe(false)
    expect(debeMostrarDashboardAdmin(['CAJERO'])).toBe(false)
  })
})

describe('avisos intranet', () => {
  it('solo admin o encargado publican', () => {
    expect(puedePublicarAvisos(['ADMINISTRADOR'])).toBe(true)
    expect(puedePublicarAvisos(['ADMIN'])).toBe(true)
    expect(puedePublicarAvisos(['ENCARGADO'])).toBe(true)
    expect(puedePublicarAvisos(['ANALISTA'])).toBe(false)
    expect(puedePublicarAvisos(['ANALISTA', 'CAJA'])).toBe(false)
    expect(puedePublicarAvisos(['APROBADOR 1'])).toBe(false)
    expect(puedePublicarAvisos(['CAJERO ENCARGADO'])).toBe(false)
  })

  it('encargado no muta avisos de red', () => {
    expect(puedeMutarAviso(['ADMINISTRADOR'], 'RED')).toBe(true)
    expect(puedeMutarAviso(['ENCARGADO'], 'RED')).toBe(false)
    expect(puedeMutarAviso(['ENCARGADO'], 'OFICINA')).toBe(true)
    expect(puedeMutarAviso(['ANALISTA'], 'OFICINA')).toBe(false)
  })
})

describe('bienes prendario', () => {
  it('permite completar bienes a analista y admin', () => {
    expect(puedeCompletarBienesPrendarioUi(['ANALISTA'])).toBe(true)
    expect(puedeCompletarBienesPrendarioUi(['ADMINISTRADOR'])).toBe(true)
    expect(puedeCompletarBienesPrendarioUi(['APROBADOR 1'])).toBe(false)
    expect(puedeCompletarBienesPrendarioUi(['LECTURA', 'ANALISTA'])).toBe(false)
  })

  it('detecta producto prendario por flag o productoId 2', () => {
    expect(esCreditoProductoPrendario({ esPrendario: true, productoId: 1 })).toBe(true)
    expect(esCreditoProductoPrendario({ esPrendario: false, productoId: 2 })).toBe(true)
    expect(esCreditoProductoPrendario({ esPrendario: false, productoId: 1 })).toBe(false)
  })
})

describe('reprogramar y depurar', () => {
  it('reprogramar solo administrador', () => {
    expect(puedeReprogramarCreditoUi(['ADMINISTRADOR'])).toBe(true)
    expect(puedeReprogramarCreditoUi(['APROBADOR 1'])).toBe(false)
    expect(puedeReprogramarCreditoUi(['ANALISTA'])).toBe(false)
  })

  it('depurar operadores; rehabilitar aprobador1/admin', () => {
    expect(puedeDepurarClienteCredito(['ANALISTA', 'CAJA'], false)).toBe(true)
    expect(puedeDepurarClienteCredito(['ANALISTA'], true)).toBe(false)
    expect(puedeHabilitarDepuradoCliente(['APROBADOR 1'], true)).toBe(true)
    expect(puedeHabilitarDepuradoCliente(['ADMINISTRADOR'], true)).toBe(true)
    expect(puedeHabilitarDepuradoCliente(['ANALISTA'], true)).toBe(false)
    expect(puedeHabilitarDepuradoCliente(['APROBADOR 1'], false)).toBe(false)
  })
})
