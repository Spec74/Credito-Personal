import { beforeEach, describe, expect, it } from 'vitest'
import {
  CREDIX_GUIDE_ENABLED_KEY,
  CREDIX_GUIDE_KEY,
  isGuideLessonDone,
  markGuideLessonDone,
  markGuideLessonsDone,
  persistGuideEnabled,
  readGuideEnabled,
  readGuideProgress,
  resetGuideProgress,
} from './credixContextualGuide'
import {
  CREDIX_GUIDE_LESSONS,
  guideCompletionPercent,
  lessonsForPath,
} from './credixGuideLessons'

function memoryStorage(): Storage {
  const map = new Map<string, string>()
  return {
    get length() {
      return map.size
    },
    clear: () => map.clear(),
    getItem: (k: string) => map.get(k) ?? null,
    key: (i: number) => [...map.keys()][i] ?? null,
    removeItem: (k: string) => {
      map.delete(k)
    },
    setItem: (k: string, v: string) => {
      map.set(k, String(v))
    },
  }
}

describe('credixContextualGuide', () => {
  let storage: Storage

  beforeEach(() => {
    storage = memoryStorage()
  })

  it('inicia sin lecciones hechas', () => {
    expect(readGuideProgress(storage)).toEqual({})
    expect(isGuideLessonDone('boveda-ops', storage)).toBe(false)
    expect(readGuideEnabled(storage)).toBe(true)
  })

  it('marca y relee progreso', () => {
    markGuideLessonDone('shell-menu', storage)
    expect(storage.getItem(CREDIX_GUIDE_KEY)).toBeTruthy()
    expect(isGuideLessonDone('shell-menu', storage)).toBe(true)
    expect(isGuideLessonDone('caja-diario', storage)).toBe(false)
  })

  it('marca varias lecciones y calcula avance', () => {
    markGuideLessonsDone(['shell-menu', 'shell-apariencia'], storage)
    const progress = readGuideProgress(storage)
    expect(progress['shell-menu']).toBe(true)
    expect(progress['shell-apariencia']).toBe(true)
    expect(guideCompletionPercent(progress)).toBeGreaterThan(0)
    expect(guideCompletionPercent(progress)).toBeLessThan(100)
  })

  it('persiste pausa de tips', () => {
    persistGuideEnabled(false, storage)
    expect(storage.getItem(CREDIX_GUIDE_ENABLED_KEY)).toBe('0')
    expect(readGuideEnabled(storage)).toBe(false)
  })

  it('restablece progreso', () => {
    markGuideLessonDone('clientes-buscar', storage)
    resetGuideProgress(storage)
    expect(readGuideProgress(storage)).toEqual({})
  })
})

describe('credixGuideLessons', () => {
  it('filtra lecciones por ruta', () => {
    const inicio = lessonsForPath('/inicio')
    expect(inicio.map((l) => l.id)).toEqual([
      'shell-menu',
      'shell-apariencia',
      'inicio-tablero',
    ])
    expect(lessonsForPath('/caja/diario').map((l) => l.id)).toEqual(['caja-diario'])
    expect(lessonsForPath('/tesoreria/boveda').map((l) => l.id)).toEqual(['boveda-ops'])
  })

  it('catálogo completo y orden estable', () => {
    expect(CREDIX_GUIDE_LESSONS.length).toBe(7)
    const orders = CREDIX_GUIDE_LESSONS.map((l) => l.order)
    expect([...orders].sort((a, b) => a - b)).toEqual(orders)
  })
})
