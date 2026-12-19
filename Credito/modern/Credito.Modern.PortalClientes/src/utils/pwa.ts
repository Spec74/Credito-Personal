/** Detección de plataforma para guiar la instalación de la PWA. */
export function isIosSafari(userAgent: string, maxTouchPoints = 0): boolean {
  const esIos = /iPad|iPhone|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1)
  const esSafari = /Safari/.test(userAgent) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(userAgent)
  return esIos && esSafari
}

export function isStandalone(): boolean {
  try {
    const nav = navigator as Navigator & { standalone?: boolean }
    return window.matchMedia('(display-mode: standalone)').matches || nav.standalone === true
  } catch {
    return false
  }
}
