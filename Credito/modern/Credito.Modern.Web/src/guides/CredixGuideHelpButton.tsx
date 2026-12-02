import { useState } from 'react'
import { Button, Popover } from 'antd'
import { QuestionCircleOutlined } from '@ant-design/icons'
import { CredixGuideChecklist } from './CredixGuideChecklist'
import { useCredixGuide } from './CredixGuideProvider'

/** Engranaje de ayuda: checklist recuperable desde cualquier pantalla autenticada. */
export function CredixGuideHelpButton() {
  const { completionPercent } = useCredixGuide()
  const [open, setOpen] = useState(false)

  return (
    <Popover
      trigger="click"
      open={open}
      onOpenChange={setOpen}
      placement="bottomRight"
      overlayClassName="credix-guide-help-popover"
      title="Aprender CrediX"
      content={
        <div className="credix-guide-help-popover__body">
          <CredixGuideChecklist compact />
        </div>
      }
    >
      <Button
        type="text"
        icon={<QuestionCircleOutlined />}
        aria-label="Aprender CrediX"
        title={`Aprender CrediX (${completionPercent}%)`}
        className="credix-header-guide"
        data-guide="shell-help"
      />
    </Popover>
  )
}
