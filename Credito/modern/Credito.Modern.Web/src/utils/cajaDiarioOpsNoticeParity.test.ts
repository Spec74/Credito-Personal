/**
 * Paridad: avisos GAD/desembolso cableados en caja diario.
 */
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

function read(rel: string) {
  return readFileSync(join(root, rel), 'utf8')
}

describe('caja diario ops notices', () => {
  it('página monta stack de avisos y badge de desembolsos', () => {
    const page = read('pages/caja/CajaDiarioPage.tsx')
    expect(page).toContain('CajaDiarioPendientesNotices')
    expect(page).toContain('desembolsosPendientesCount')
    expect(page).toContain("panel', 'gad'")
  })

  it('tokens de ancho y aviso usan estándar CrediX', () => {
    const ds = read('styles/credix-design-system.css')
    const layout = read('styles/credix-module-layout.css')
    expect(ds).toContain('--credix-content-max')
    expect(ds).toContain('--credix-ops-notice-max')
    expect(layout).toContain('var(--credix-content-max')
  })
})
