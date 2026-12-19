import { describe, expect, it } from 'vitest'
import { isIosSafari } from './pwa'

const IPHONE_SAFARI =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1'
const IPHONE_CHROME =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/124.0 Mobile/15E148 Safari/604.1'
const ANDROID_CHROME =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36'

describe('isIosSafari', () => {
  it('detecta Safari en iPhone', () => expect(isIosSafari(IPHONE_SAFARI)).toBe(true))
  it('descarta Chrome en iOS', () => expect(isIosSafari(IPHONE_CHROME)).toBe(false))
  it('descarta Android', () => expect(isIosSafari(ANDROID_CHROME)).toBe(false))
})
