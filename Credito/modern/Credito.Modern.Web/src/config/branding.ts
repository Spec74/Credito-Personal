const appBase = import.meta.env.BASE_URL || '/'
const publicBase = appBase.endsWith('/') ? appBase : `${appBase}/`

/** Marca alineada al legado (logo embebido en los RDLC legacy). */
export const branding = {
  appShortName: 'CREDIX',
  companyLine1: 'Inversiones',
  companyName: 'CrediConfiable',
  tagline: 'Tramitamos tu préstamo hoy mismo...',
  systemDescription: 'Sistema comercial de ventas y crédito',
  supportPhone: '954892020',
  /** Cache-bust al reemplazar / limpiar el PNG en `public/brand`. */
  logoSrc: `${publicBase}brand/credix.png?v=20261128c`,
  logoSrc3x: `${publicBase}brand/credix.png?v=20261128c`,
  logoWidth: 280,
  colors: {
    /** Alineado a `--credix-brand` y Ant Design `colorPrimary`. */
    primary: '#114885',
    accent: '#2e69ae',
    /** Isotipo original (cian del PNG de marca). */
    mark: '#3DB5EA',
    markDeep: '#1A8FD4',
    background: '#f8f9fb',
  },
} as const
