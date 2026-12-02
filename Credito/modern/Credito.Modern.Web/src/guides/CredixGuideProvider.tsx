import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import {
  CREDIX_GUIDE_ENABLED_KEY,
  CREDIX_GUIDE_KEY,
  markGuideLessonDone,
  markGuideLessonsDone,
  persistGuideEnabled,
  readGuideEnabled,
  readGuideProgress,
  resetGuideProgress,
  type CredixGuideLessonId,
  type CredixGuideProgress,
} from './credixContextualGuide'
import { CREDIX_GUIDE_LESSONS, guideCompletionPercent } from './credixGuideLessons'

interface CredixGuideContextValue {
  progress: CredixGuideProgress
  enabled: boolean
  completionPercent: number
  /** Fuerza abrir una lección (p. ej. desde checklist), aunque ya esté hecha. */
  replayLessonId: CredixGuideLessonId | null
  setEnabled: (enabled: boolean) => void
  markDone: (lessonId: CredixGuideLessonId) => void
  markManyDone: (lessonIds: CredixGuideLessonId[]) => void
  resetAll: () => void
  replayLesson: (lessonId: CredixGuideLessonId) => void
  clearReplay: () => void
}

const CredixGuideContext = createContext<CredixGuideContextValue | null>(null)

function initialProgress(): CredixGuideProgress {
  return typeof window === 'undefined'
    ? {}
    : readGuideProgress(window.localStorage)
}

function initialEnabled(): boolean {
  return typeof window === 'undefined'
    ? true
    : readGuideEnabled(window.localStorage)
}

export function CredixGuideProvider({ children }: { children: ReactNode }) {
  const [progress, setProgress] = useState<CredixGuideProgress>(initialProgress)
  const [enabled, setEnabledState] = useState(initialEnabled)
  const [replayLessonId, setReplayLessonId] = useState<CredixGuideLessonId | null>(
    null,
  )

  useEffect(() => {
    const onStorage = (ev: StorageEvent) => {
      if (ev.key === CREDIX_GUIDE_KEY) {
        setProgress(readGuideProgress(window.localStorage))
      }
      if (ev.key === CREDIX_GUIDE_ENABLED_KEY) {
        setEnabledState(readGuideEnabled(window.localStorage))
      }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const setEnabled = useCallback((next: boolean) => {
    setEnabledState(next)
    persistGuideEnabled(next, window.localStorage)
  }, [])

  const markDone = useCallback((lessonId: CredixGuideLessonId) => {
    markGuideLessonDone(lessonId, window.localStorage)
    setProgress(readGuideProgress(window.localStorage))
  }, [])

  const markManyDone = useCallback((lessonIds: CredixGuideLessonId[]) => {
    const next = markGuideLessonsDone(lessonIds, window.localStorage)
    setProgress(next)
  }, [])

  const resetAll = useCallback(() => {
    resetGuideProgress(window.localStorage)
    setProgress({})
    setReplayLessonId(null)
    setEnabled(true)
  }, [setEnabled])

  const replayLesson = useCallback((lessonId: CredixGuideLessonId) => {
    setReplayLessonId(lessonId)
  }, [])

  const clearReplay = useCallback(() => setReplayLessonId(null), [])

  const completionPercent = useMemo(
    () => guideCompletionPercent(progress),
    [progress],
  )

  const value = useMemo(
    () => ({
      progress,
      enabled,
      completionPercent,
      replayLessonId,
      setEnabled,
      markDone,
      markManyDone,
      resetAll,
      replayLesson,
      clearReplay,
    }),
    [
      progress,
      enabled,
      completionPercent,
      replayLessonId,
      setEnabled,
      markDone,
      markManyDone,
      resetAll,
      replayLesson,
      clearReplay,
    ],
  )

  return (
    <CredixGuideContext.Provider value={value}>{children}</CredixGuideContext.Provider>
  )
}

export function useCredixGuide(): CredixGuideContextValue {
  const ctx = useContext(CredixGuideContext)
  if (!ctx) {
    throw new Error('useCredixGuide requiere CredixGuideProvider')
  }
  return ctx
}

export function useCredixGuideOptional(): CredixGuideContextValue | null {
  return useContext(CredixGuideContext)
}

export { CREDIX_GUIDE_LESSONS }
