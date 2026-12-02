import { useLocation, useNavigate } from 'react-router-dom'
import { Button, Progress, Switch, Typography } from 'antd'
import { CheckCircleFilled, PlayCircleOutlined, ReloadOutlined } from '@ant-design/icons'
import { useCredixGuide, CREDIX_GUIDE_LESSONS } from './CredixGuideProvider'
import { lessonById } from './credixGuideLessons'
import type { CredixGuideLessonId } from './credixContextualGuide'

const { Text } = Typography

/** Checklist «Aprender CrediX» — Apariencia y panel de ayuda del header. */
export function CredixGuideChecklist({ compact = false }: { compact?: boolean }) {
  const navigate = useNavigate()
  const location = useLocation()
  const {
    progress,
    enabled,
    completionPercent,
    setEnabled,
    resetAll,
    replayLesson,
  } = useCredixGuide()

  const repeat = (lessonId: CredixGuideLessonId) => {
    const lesson = lessonById(lessonId)
    if (!lesson) return
    replayLesson(lessonId)
    const path = location.pathname.replace(/\/+$/, '') || '/'
    if (path !== lesson.route && !path.startsWith(`${lesson.route}/`)) {
      navigate(lesson.route)
    }
  }

  return (
    <div className={`credix-guide-checklist${compact ? ' is-compact' : ''}`}>
      <div className="credix-guide-checklist__head">
        <div>
          <Text strong>Aprender CrediX</Text>
          {!compact ? (
            <Text type="secondary" className="credix-guide-checklist__hint">
              Tips al entrar a cada módulo. Puede omitirlos o repetirlos.
            </Text>
          ) : null}
        </div>
        <Progress
          type="circle"
          percent={completionPercent}
          size={compact ? 44 : 56}
          strokeColor="var(--credix-brand, #114885)"
          format={(p) => `${p ?? 0}%`}
        />
      </div>

      <label className="credix-guide-checklist__toggle">
        <Switch checked={enabled} onChange={setEnabled} size="small" />
        <span>Mostrar tips automáticamente</span>
      </label>

      <ul className="credix-guide-checklist__list">
        {CREDIX_GUIDE_LESSONS.map((lesson) => {
          const done = progress[lesson.id] === true
          return (
            <li key={lesson.id} className={done ? 'is-done' : undefined}>
              <span className="credix-guide-checklist__item-main">
                {done ? (
                  <CheckCircleFilled className="credix-guide-checklist__ok" aria-hidden />
                ) : (
                  <span className="credix-guide-checklist__dot" aria-hidden />
                )}
                <span>
                  <strong>{lesson.title}</strong>
                  {!compact ? <small>{lesson.description}</small> : null}
                </span>
              </span>
              <Button
                type="link"
                size="small"
                icon={<PlayCircleOutlined />}
                onClick={() => repeat(lesson.id)}
              >
                {done ? 'Repetir' : 'Ver'}
              </Button>
            </li>
          )
        })}
      </ul>

      <Button icon={<ReloadOutlined />} onClick={resetAll} block={!compact}>
        Reiniciar guía
      </Button>
    </div>
  )
}
