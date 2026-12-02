import { useState } from 'react'
import { Badge, Button, Popover } from 'antd'
import { QuestionCircleOutlined } from '@ant-design/icons'
import { CredixGuideChecklist } from './CredixGuideChecklist'
import { useCredixGuide } from './CredixGuideProvider'
import { guideDoneCount } from './credixGuideLessons'

/** Engranaje de ayuda: checklist recuperable desde cualquier pantalla autenticada. */
export function CredixGuideHelpButton() {
  const { completionPercent, progress } = useCredixGuide()
  const [open, setOpen] = useState(false)
  const { done, total } = guideDoneCount(progress)
  const remaining = Math.max(0, total - done)

  return (
    <Popover
      trigger="click"
      open={open}
      onOpenChange={setOpen}
      placement="bottomRight"
      overlayClassName="credix-guide-help-popover"
      title={`Aprender CrediX · ${completionPercent}%`}
      content={
        <div className="credix-guide-help-popover__body">
          <CredixGuideChecklist compact />
        </div>
      }
    >
      <Badge
        count={remaining > 0 && remaining <= 9 ? remaining : remaining > 9 ? '!' : 0}
        size="small"
        offset={[-2, 4]}
        color="var(--credix-brand, #114885)"
      >
        <Button
          type="text"
          icon={<QuestionCircleOutlined />}
          aria-label={`Aprender CrediX, ${done} de ${total} tips`}
          title={`Aprender CrediX (${completionPercent}%)`}
          className="credix-header-guide"
          data-guide="shell-help"
        />
      </Badge>
    </Popover>
  )
}
