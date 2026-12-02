import { useLocation, useNavigate } from 'react-router-dom'
import { Button, Modal, Progress, Switch, Typography } from 'antd'
import {
  CheckCircleFilled,
  PlayCircleOutlined,
  ReloadOutlined,
} from '@ant-design/icons'
import { useCredixGuide } from './CredixGuideProvider'
import {
  guideDoneCount,
  lessonById,
  lessonsByGroup,
} from './credixGuideLessons'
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

  const { done, total } = guideDoneCount(progress)
  const groups = lessonsByGroup()

  const repeat = (lessonId: CredixGuideLessonId) => {
    const lesson = lessonById(lessonId)
    if (!lesson) return
    replayLesson(lessonId)
    const path = location.pathname.replace(/\/+$/, '') || '/'
    const onRoute =
      path === lesson.route ||
      path.startsWith(`${lesson.route}/`) ||
      (lesson.route === '/credito' && path === '/credito') ||
      (lesson.route === '/informes' && path === '/informes')
    if (!onRoute) {
      navigate(lesson.route)
    }
  }

  const confirmReset = () => {
    Modal.confirm({
      title: '¿Reiniciar la guía?',
      content:
        'Se borrará el avance de todos los tips en este navegador. Volverán a mostrarse al entrar a cada módulo.',
      okText: 'Reiniciar',
      cancelText: 'Cancelar',
      onOk: () => resetAll(),
    })
  }

  return (
    <div className={`credix-guide-checklist${compact ? ' is-compact' : ''}`}>
      <div className="credix-guide-checklist__head">
        <div>
          <Text strong>Aprender CrediX</Text>
          <Text type="secondary" className="credix-guide-checklist__hint">
            {compact
              ? `${done} de ${total} tips · al llegar a cada módulo`
              : 'Tips al entrar a cada módulo (uno por visita). Puede omitirlos, pausarlos o repetirlos cuando quiera.'}
          </Text>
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

      <div className="credix-guide-checklist__groups">
        {groups.map(({ group, label, lessons }) => {
          const groupDone = lessons.filter((l) => progress[l.id]).length
          return (
            <section key={group} className="credix-guide-checklist__group">
              <header className="credix-guide-checklist__group-head">
                <Text strong>{label}</Text>
                <Text type="secondary">
                  {groupDone}/{lessons.length}
                </Text>
              </header>
              <ul className="credix-guide-checklist__list">
                {lessons.map((lesson) => {
                  const isDone = progress[lesson.id] === true
                  return (
                    <li key={lesson.id} className={isDone ? 'is-done' : undefined}>
                      <span className="credix-guide-checklist__item-main">
                        {isDone ? (
                          <CheckCircleFilled
                            className="credix-guide-checklist__ok"
                            aria-hidden
                          />
                        ) : (
                          <span className="credix-guide-checklist__dot" aria-hidden />
                        )}
                        <span>
                          <strong>{lesson.title}</strong>
                          <small>
                            {compact
                              ? lesson.description
                              : [lesson.description, lesson.detail]
                                  .filter(Boolean)
                                  .join(' ')}
                          </small>
                        </span>
                      </span>
                      <Button
                        type="link"
                        size="small"
                        icon={<PlayCircleOutlined />}
                        onClick={() => repeat(lesson.id)}
                      >
                        {isDone ? 'Repetir' : 'Ver'}
                      </Button>
                    </li>
                  )
                })}
              </ul>
            </section>
          )
        })}
      </div>

      <Button icon={<ReloadOutlined />} onClick={confirmReset} block={!compact}>
        Reiniciar guía
      </Button>
    </div>
  )
}
