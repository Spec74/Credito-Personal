import { useCredixAppearance } from '../theme/CredixAppearanceProvider'
import type { CredixDensity } from '../theme/credixDensity'

/**
 * Densidad efectiva. La fuente de verdad es Apariencia
 * (`CredixAppearanceProvider`); no reaplicar clases aquí.
 */
export function useCredixDensity(): CredixDensity {
  return useCredixAppearance().densityResolved
}
