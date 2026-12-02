import { Navigate } from 'react-router-dom'
import { useCredixAppearance } from '../theme/CredixAppearanceProvider'
import { resolveStartupPath } from '../theme/credixAppearance'

/** `/` respeta la vista de inicio configurada en Apariencia. */
export function StartupRedirect() {
  const { prefs } = useCredixAppearance()
  return <Navigate to={resolveStartupPath(prefs)} replace />
}
