// «З якого пристрою» — one readable description of a browser, shared by the
// server (which stores it on the account) and the panel (which shows it).
//
// The User-Agent is the only thing a browser tells the server about itself, so
// this module turns that long line into three plain words: the browser, the
// system and the kind of device. Nothing here is a fingerprint — it is a label
// the owner can read, and it is never used to identify anyone on its own.

const BROWSERS = [
  { re: /Edg\//i, name: 'Edge' },
  { re: /OPR\/|Opera/i, name: 'Opera' },
  { re: /SamsungBrowser/i, name: 'Samsung Internet' },
  { re: /YaBrowser/i, name: 'Яндекс.Браузер' },
  { re: /Firefox\//i, name: 'Firefox' },
  { re: /CriOS/i, name: 'Chrome' },
  { re: /Chrome\//i, name: 'Chrome' },
  { re: /Safari\//i, name: 'Safari' },
]

const SYSTEMS = [
  { re: /Windows/i, name: 'Windows' },
  { re: /Android/i, name: 'Android' },
  { re: /iPhone|iPad|iPod/i, name: 'iOS' },
  { re: /Mac OS X|Macintosh/i, name: 'macOS' },
  { re: /CrOS/i, name: 'ChromeOS' },
  { re: /Linux/i, name: 'Linux' },
]

/**
 * Turn a User-Agent into words the owner understands.
 * @param {string} userAgent
 * @returns {{ browser: string, system: string, kind: string, label: string }}
 */
export function describeUserAgent(userAgent = '') {
  const ua = String(userAgent || '')
  if (!ua) {
    return {
      browser: 'Невідомий браузер',
      system: 'Невідома система',
      kind: 'пристрій',
      label: 'Невідомий пристрій',
    }
  }

  const browser = BROWSERS.find((item) => item.re.test(ua))?.name || 'Інший браузер'
  const system = SYSTEMS.find((item) => item.re.test(ua))?.name || 'Інша система'
  const kind = /iPad|Tablet/i.test(ua)
    ? 'планшет'
    : /Mobile|Android|iPhone|iPod/i.test(ua)
      ? 'телефон'
      : 'комп’ютер'

  return { browser, system, kind, label: `${browser} · ${system} · ${kind}` }
}
