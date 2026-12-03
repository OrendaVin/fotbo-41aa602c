// Renders <AdSlot /> on its own to prove the paid place behaves:
// a running banner is drawn with the place's own proportion, an expired one is
// not drawn at all, and `banner={null}` (the page already answered) draws nothing.
//
//   node scripts/adslot-check.mjs
import { build } from 'esbuild'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const out = mkdtempSync(join(tmpdir(), 'adslot-'))

const HARNESS = `
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import AdSlot from 'AD_SLOT_PATH'

const now = Date.now()
const DAY = 24 * 60 * 60 * 1000

const cases = {
  live: { slotKey: 'home_top', banner: { id: '1', slotKey: 'home_top', title: 'Реклама на MARKET', imageUrl: '/uploads/1794154690737-e4860fd7.jpg', href: '/tariffs', startsAt: new Date(now - DAY).toISOString(), endsAt: new Date(now + 5 * DAY).toISOString(), enabled: true } },
  expired: { slotKey: 'home_top', banner: { id: '2', slotKey: 'home_top', title: 'Стара реклама', imageUrl: '/uploads/1794154690737-e4860fd7.jpg', href: '/tariffs', startsAt: new Date(now - 9 * DAY).toISOString(), endsAt: new Date(now - DAY).toISOString(), enabled: true } },
  switchedOff: { slotKey: 'home_top', banner: { id: '3', slotKey: 'home_top', title: 'Вимкнена', imageUrl: '/uploads/1794154690737-e4860fd7.jpg', href: '', enabled: false } },
  noPicture: { slotKey: 'home_top', banner: { id: '4', slotKey: 'home_top', title: 'Без фото', imageUrl: '', href: '' } },
  answeredNull: { slotKey: 'home_top', banner: null },
  externalLink: { slotKey: 'home_mid', banner: { id: '5', slotKey: 'home_mid', title: 'Зовнішній', imageUrl: '/uploads/1794154690737-e4860fd7.jpg', href: 'example.com', enabled: true } },
}

const html = {}
for (const [name, props] of Object.entries(cases)) {
  html[name] = renderToStaticMarkup(<MemoryRouter><AdSlot {...props} /></MemoryRouter>)
}

console.log(JSON.stringify(html))
globalThis.__adSlotHtml = html
`

await build({
  stdin: {
    contents: HARNESS.replace('AD_SLOT_PATH', './src/features/home/AdSlot.jsx'),
    resolveDir: ROOT,
    loader: 'jsx',
    sourcefile: 'adslot-harness.jsx',
  },
  bundle: true,
  format: 'esm',
  platform: 'node',
  jsx: 'automatic',
  target: 'node18',
  packages: 'external',
  outfile: join(out, 'bundle.mjs'),
  logLevel: 'silent',
})

const quiet = console.error
console.error = (...args) => {
  if (String(args[0]).includes('useLayoutEffect')) return
  quiet(...args)
}

await import(pathToFileURL(join(out, 'bundle.mjs')).href)
console.error = quiet
const html = globalThis.__adSlotHtml

let bad = 0
const check = (name, ok, detail = '') => {
  if (!ok) bad += 1
  console.log(`  ${ok ? '✓' : '✗'} ${name}${!ok && detail ? ` — ${detail}` : ''}`)
}

check('чинний банер намальовано', html.live.includes('<img'))
check('картинка має розміри 1240×207', html.live.includes('width="1240"') && html.live.includes('height="207"'))
check('пропорція місця застосована (6 / 1)', html.live.includes('aspect-ratio:6 / 1'))
check('нижня межа висоти місця застосована', html.live.includes('min-height:64px'))
check('позначка «Реклама» на місці', html.live.includes('Реклама'))
check('банер веде на свою сторінку', html.live.includes('href="/tariffs"'))
check('чуже посилання відкривається з noopener', html.externalLink.includes('rel="noopener noreferrer sponsored"'))
check('строк минув — нічого не намальовано', html.expired === '')
check('вимкнений у панелі — нічого', html.switchedOff === '')
check('без картинки — нічого', html.noPicture === '')
check('сторінка сказала «порожньо» — нічого', html.answeredNull === '')
check('без банера — жодного порожнього каркаса', !html.answeredNull.includes('border-line'))

rmSync(out, { recursive: true, force: true })
console.log(bad === 0 ? '\nРекламне місце поводиться правильно.' : `\n${bad} збоїв`)
process.exit(bad === 0 ? 0 : 1)
