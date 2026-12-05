/**
 * Paridad Fase 2: panel de alertas cableado al control diario + API client.
 */
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

function read(rel: string) {
  return readFileSync(join(root, rel), 'utf8')
}

describe('control cobranza alertas (Fase 2)', () => {
  it('page monta panel de alertas con sync/gestión', () => {
    const page = read('pages/cobranzas/ControlCobranzaDiariaPage.tsx')
    const panel = read('pages/cobranzas/ControlCobranzaAlertasPanel.tsx')
    expect(page).toContain('ControlCobranzaAlertasPanel')
    expect(panel).toContain('syncControlCobranzaAlertas')
    expect(panel).toContain('postControlCobranzaAlertaGestion')
    expect(panel).toContain('Sincronizar')
    expect(panel).toContain('Gestionar')
  })

  it('API client expone sync/list/detalle/gestiones', () => {
    const api = read('api/controlCobranzaDiaria.ts')
    expect(api).toContain('/cobranzas/control-diario/alertas/sync')
    expect(api).toContain('/cobranzas/control-diario/alertas')
    expect(api).toContain('/gestiones')
    expect(api).toContain('export function syncControlCobranzaAlertas')
    expect(api).toContain('export function postControlCobranzaAlertaGestion')
  })
})
