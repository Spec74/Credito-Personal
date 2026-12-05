import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Grid, Tour } from 'antd'
import type { TourProps } from 'antd'
import { useCredixGuide } from './CredixGuideProvider'
import {
  lessonById,
  lessonsForPath,
  type CredixGuideLesson,
  type CredixGuidePlacement,
} from './credixGuideLessons'
import type { CredixGuideLessonId } from './credixContextualGuide'
import { placementForViewport as smartPlacement } from '../utils/credixViewportPlacement'
import '../styles/credix-guide.css'

function placementForViewport(
  preferred: CredixGuidePlacement | undefined,
  isNarrow: boolean,
  targetSelector: string,
): CredixGuidePlacement {
  const el = resolveTarget(targetSelector)
  const rect = el?.getBoundingClientRect() ?? null
  return smartPlacement(preferred, { isNarrow, target: rect }) as CredixGuidePlacement
}

function resolveTarget(selector: string): HTMLElement | null {
  if (typeof document === 'undefined') return null
  return document.querySelector(selector) as HTMLElement | null
}

function waitForTargets(
  lessons: CredixGuideLesson[],
  attempts = 24,
): Promise<CredixGuideLesson[]> {
  return new Promise((resolve) => {
    let left = attempts
    const tick = () => {
      const ready = lessons.filter((l) => {
        const el = resolveTarget(l.target)
        return el != null && el.getClientRects().length > 0
      })
      if (ready.length > 0 || left <= 0) {
        resolve(ready)
        return
      }
      left -= 1
      window.setTimeout(tick, 100)
    }
    tick()
  })
}

function scrollTargetIntoView(selector: string) {
  const el = resolveTarget(selector)
  if (!el) return
  try {
    el.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' })
  } catch {
    el.scrollIntoView()
  }
}

/**
 * Tip contextual en la ruta actual: una lección pendiente por visita
 * (o una forzada desde el checklist). Mask off → el operador sigue trabajando.
 */
export function CredixGuideHost() {
  const location = useLocation()
  const screens = Grid.useBreakpoint()
  const isNarrow = screens.md !== true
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
  const visitKeyRef = useRef('')
  const dismissedThisVisitRef = useRef(false)

  const visitKey = `${location.pathname}?${location.search.replace(/^\?/, '')}`

  const pathLessons = useMemo(
    () => lessonsForPath(location.pathname, location.search),
    [location.pathname, location.search],
  )

  useEffect(() => {
    if (visitKeyRef.current !== visitKey) {
      visitKeyRef.current = visitKey
      dismissedThisVisitRef.current = false
    }
  }, [visitKey])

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
        const onPath = lessonsForPath(location.pathname, location.search).some(
          (l) => l.id === replayLessonId,
        )
        if (!onPath) return
        const ready = await waitForTargets([lesson])
        if (cancelled || ready.length === 0) return
        scrollTargetIntoView(ready[0]!.target)
        setActive(ready)
        setCurrent(0)
        setOpen(true)
        return
      }

      if (!enabled) return
      if (dismissedThisVisitRef.current) return

      const pending = pathLessons.filter((l) => !progress[l.id]).slice(0, 1)
      if (pending.length === 0) return
      const ready = await waitForTargets(pending)
      if (cancelled || ready.length === 0) return
      scrollTargetIntoView(ready[0]!.target)
      setActive(ready)
      setCurrent(0)
      setOpen(true)
    }

    void run()
    return () => {
      cancelled = true
    }
  }, [
    visitKey,
    location.pathname,
    location.search,
    enabled,
    progress,
    pathLessons,
    replayLessonId,
    clearReplay,
  ])

  const finish = (seen: CredixGuideLessonId[]) => {
    dismissedThisVisitRef.current = true
    if (seen.length > 0) markManyDone(seen)
    setOpen(false)
    setActive([])
    clearReplay()
  }

  const steps: TourProps['steps'] = active.map((l, i) => ({
    title: l.title,
    description: (
      <div className="credix-guide-tour__body">
        <p className="credix-guide-tour__lead">{l.description}</p>
        {l.detail ? <p className="credix-guide-tour__detail">{l.detail}</p> : null}
      </div>
    ),
    target: () => resolveTarget(l.target) as HTMLElement,
    placement: placementForViewport(l.placement, isNarrow, l.target),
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
      gap={{ offset: 6, radius: 8 }}
      className="credix-guide-tour"
      onClose={() => {
        const seen = active.slice(0, current + 1).map((l) => l.id)
        finish(seen)
      }}
      onFinish={() => finish(active.map((l) => l.id))}
      indicatorsRender={(curr, total) =>
        total > 1 ? (
          <span className="credix-guide-tour__count">
            {curr + 1} / {total}
          </span>
        ) : null
      }
    />
  )
}
