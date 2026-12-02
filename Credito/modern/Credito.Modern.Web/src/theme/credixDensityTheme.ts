import type { ThemeConfig } from 'antd'
import type { CredixDensity } from './credixDensity'

/**
 * Tokens Ant por densidad (se fusionan sobre el tema claro/oscuro).
 * No cambia tipografía base: solo alturas, paddings y márgenes de controles.
 */
export function densityThemeTokens(density: CredixDensity): ThemeConfig {
  if (density === 'comfortable') {
    return {
      token: {
        controlHeight: 40,
        controlHeightLG: 44,
        controlHeightSM: 32,
      },
      components: {
        Button: {
          controlHeight: 40,
          controlHeightLG: 44,
          controlHeightSM: 32,
          paddingInline: 18,
        },
        Table: {
          cellPaddingBlock: 14,
          cellPaddingInline: 14,
          cellPaddingBlockMD: 12,
          cellPaddingBlockSM: 8,
        },
        Form: {
          itemMarginBottom: 20,
        },
        Card: {
          paddingLG: 20,
        },
        Modal: {
          paddingMD: 20,
          paddingContentHorizontalLG: 24,
        },
        Menu: {
          itemHeight: 44,
        },
        Input: {
          paddingBlock: 8,
          paddingInline: 12,
        },
      },
    }
  }

  if (density === 'compact') {
    return {
      token: {
        controlHeight: 32,
        controlHeightLG: 36,
        controlHeightSM: 24,
      },
      components: {
        Button: {
          controlHeight: 32,
          controlHeightLG: 36,
          controlHeightSM: 24,
          paddingInline: 12,
        },
        Table: {
          cellPaddingBlock: 6,
          cellPaddingInline: 10,
          cellPaddingBlockMD: 6,
          cellPaddingBlockSM: 4,
        },
        Form: {
          itemMarginBottom: 12,
        },
        Card: {
          paddingLG: 12,
        },
        Modal: {
          paddingMD: 12,
          paddingContentHorizontalLG: 16,
        },
        Menu: {
          itemHeight: 36,
        },
        Input: {
          paddingBlock: 4,
          paddingInline: 10,
        },
      },
    }
  }

  /* standard / default = tokens del tema base */
  return {}
}
