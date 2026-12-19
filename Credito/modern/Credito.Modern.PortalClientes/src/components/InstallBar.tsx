import { useEffect, useState } from 'react'
import { isIosSafari, isStandalone } from '../utils/pwa'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

const DISMISS_KEY = 'crediconfiable_portal_install_dismissed'

function wasDismissed(): boolean {
  try {
    return sessionStorage.getItem(DISMISS_KEY) === '1'
  } catch {
    return false
  }
}

/**
 * Invitación a instalar la PWA. Android/Chrome usa el evento nativo; iOS Safari no lo tiene,
 * así que se muestran las instrucciones manuales (Compartir ▸ Agregar a pantalla de inicio).
 */
export function InstallBar() {
  const [prompt, setPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [dismissed, setDismissed] = useState(wasDismissed)
  const ios = isIosSafari(navigator.userAgent, navigator.maxTouchPoints)

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault()
      setPrompt(e as BeforeInstallPromptEvent)
    }
    window.addEventListener('beforeinstallprompt', onPrompt)
    return () => window.removeEventListener('beforeinstallprompt', onPrompt)
  }, [])

  if (dismissed || isStandalone() || (!prompt && !ios)) return null

  const cerrar = () => {
    setDismissed(true)
    try {
      sessionStorage.setItem(DISMISS_KEY, '1')
    } catch {
      // ignore
    }
  }

  const instalar = async () => {
    if (!prompt) return
    await prompt.prompt()
    await prompt.userChoice
    setPrompt(null)
  }

  return (
    <div className="pc-install-bar" role="region" aria-label="Instalar la aplicación">
      <span>
        {prompt
          ? 'Instala Mi Crédito en tu celular para ingresar más rápido.'
          : 'Para instalar Mi Crédito: toca Compartir y luego "Agregar a pantalla de inicio".'}
      </span>
      <span className="pc-install-actions">
        {prompt ? (
          <button type="button" className="pc-btn pc-btn-primary" onClick={() => void instalar()}>
            Instalar
          </button>
        ) : null}
        <button type="button" className="pc-btn-ghost" onClick={cerrar} aria-label="Cerrar aviso de instalación">
          Ahora no
        </button>
      </span>
    </div>
  )
}
