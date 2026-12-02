import { useEffect, useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Tour } from 'antd'
import type { TourProps } from 'antd'
import { useCredixGuide } from './CredixGuideProvider'
import { lessonById, lessonsForPath, type CredixGuideLesson } from './credixGuideLessons'
import type { CredixGuideLessonId } from './credixContextualGuide'
import '../styles/credix-guide.css'

function resolveTarget(selector: string): HTMLElement | null {
  if (typeof document === 'undefined') return null
  return document.querySelector(selector) as HTMLElement | null
}

function waitForTargets(
  lessons: CredixGuideLesson[],
  attempts = 12,
): Promise<CredixGuideLesson[]> {
  return new Promise((resolve) => {
    let left = attempts
    const tick = () => {
      const ready = lessons.filter((l) => resolveTarget(l.target))
      if (ready.length > 0 || left <= 0) {
        resolve(ready)
        return
      }
      left -= 1
      window.setTimeout(tick, 80)
    }
    tick()
  })
}

/**
 * Tour contextual en la ruta actual: solo lecciones pendientes (o una forzada).
 * Mask off → el operador puede seguir trabajando (pull revelation).
 */
export function CredixGuideHost() {
  const location = useLocation()
  const {
    progress,
    enabled,
    replayLessonId,
    markManyDone,
    clearReplay,
  } = useCredixGuide()
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState<CredixGuideLesson[]>([])
  const [current, setCurrent] = useState(0)

  const pathLessons = useMemo(
    () => lessonsForPath(location.pathname),
    [location.pathname],
  )

  useEffect(() => {
    let cancelled = false
    setOpen(false)
    setActive([])
    setCurrent(0)

    const run = async () => {
      if (replayLessonId) {
        const lesson = lessonById(replayLessonId)
        if (!lesson) {
          clearReplay()
          return
        }
        const onPath = lessonsForPath(location.pathname).some(
          (l) => l.id === replayLessonId,
        )
        if (!onPath) return
        const ready = await waitForTargets([lesson])
        if (cancelled || ready.length === 0) return
        setActive(ready)
        setCurrent(0)
        setOpen(true)
        return
      }

      if (!enabled) return
      const pending = pathLessons.filter((l) => !progress[l.id])
      if (pending.length === 0) return
      const ready = await waitForTargets(pending)
      if (cancelled || ready.length === 0) return
      setActive(ready)
      setCurrent(0)
      setOpen(true)
    }

    void run()
    return () => {
      cancelled = true
    }
  }, [
    location.pathname,
    enabled,
    progress,
    pathLessons,
    replayLessonId,
    clearReplay,
  ])

  const finish = (seen: CredixGuideLessonId[]) => {
    if (seen.length > 0) markManyDone(seen)
    setOpen(false)
    setActive([])
    clearReplay()
  }

  const steps: TourProps['steps'] = active.map((l, i) => ({
    title: l.title,
    description: l.description,
    target: () => resolveTarget(l.target) as HTMLElement,
    nextButtonProps: {
      children: i === active.length - 1 ? 'Entendido' : 'Siguiente',
    },
    prevButtonProps: { children: 'Anterior' },
  }))

  if (active.length === 0) return null

  return (
    <Tour
      open={open}
      current={current}
      onChange={setCurrent}
      steps={steps}
      mask={false}
      type="primary"
      zIndex={1100}
      gap={{ offset: 4, radius: 8 }}
      className="credix-guide-tour"
      onClose={() => {
        const seen = active.slice(0, current + 1).map((l) => l.id)
        finish(seen)
      }}
      onFinish={() => finish(active.map((l) => l.id))}
      indicatorsRender={(curr, total) => (
        <span className="credix-guide-tour__count">
          {curr + 1} / {total}
        </span>
      )}
    />
  )
}
