/* РЕКЛАМА › wiring + compactness — what the section now says on its landing.
 *
 *   node tmp/ads-nav-compact-check.mjs
 *
 * Read-only: renders marked-up components with esbuild + react-dom/server and
 * asserts the things a person actually sees — the queue is reachable from the
 * landing, the section knows which sub-section owns the numbers, and no block
 * on the landing is a dead end.
 */

import { build } from 'esbuild'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

const HARNESS = `
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import AdsSectionPage from './src/features/admin/AdsSectionPage.jsx'
import { ADS_ORDERS_SUB, ADS_SUBSECTIONS, adsPath, findAdsSub } from './src/features/admin/adsNav.js'

export const landing = () =>
  renderToStaticMarkup(
    React.createElement(MemoryRouter, { initialEntries: ['/admin/ads'] },
      React.createElement(AdsSectionPage)),
  )

export const meta = { ADS_ORDERS_SUB, ADS_SUBSECTIONS, adsPath, findAdsSub }
`

const workDir = mkdtempSync(join(tmpdir(), 'market-ads-nav-'))
const bundlePath = join(workDir, 'harness.mjs')

await build({
  stdin: { contents: HARNESS, resolveDir: ROOT, loader: 'jsx', sourcefile: 'ads-nav-harness.jsx' },
  bundle: true,
  format: 'esm',
  platform: 'node',
  jsx: 'automatic',
  target: 'node18',
  packages: 'external',
  outfile: bundlePath,
  logLevel: 'silent',
})

const quiet = console.error
console.error = (...args) => {
  if (String(args[0]).includes('useLayoutEffect')) return
  quiet(...args)
}

const mod = await import(pathToFileURL(bundlePath).href)
const html = mod.landing()
const { ADS_ORDERS_SUB, ADS_SUBSECTIONS, adsPath, findAdsSub } = mod.meta

let failures = 0
const check = (name, ok, extra = '') => {
  if (ok) {
    console.log(`  ✓ ${name}`)
    return
  }
  failures += 1
  console.log(`  ✗ ${name}${extra ? ` — ${extra}` : ''}`)
}
const has = (text) =>
  String(html).replace(/[\u00a0\u202f]/g, ' ').includes(String(text).replace(/[\u00a0\u202f]/g, ' '))

// ── 1. Навігація: черга — справжній підрозділ зі своєю адресою ─────────────
console.log('\nНавігація')
const ordersSub = findAdsSub(ADS_ORDERS_SUB)
check('підрозділ замовлень існує', Boolean(ordersSub), String(ADS_ORDERS_SUB))
check('він позначений як робочий', Boolean(ordersSub?.ready))
check('його адреса — /admin/ads/orders', adsPath(ADS_ORDERS_SUB) === '/admin/ads/orders', adsPath(ADS_ORDERS_SUB))
check('у підказці згадані гості й акаунти', /гіст|гост/i.test(ordersSub?.hint || '') && /акаунт/i.test(ordersSub?.hint || ''))
check('дванадцять підрозділів на місці', ADS_SUBSECTIONS.length === 12, String(ADS_SUBSECTIONS.length))
check('рейка підрозділів намальована', has('Підрозділи реклами'))
check('рейка веде в замовлення', String(html).includes('href="/admin/ads/orders"'))

// ── 2. Смуга чисел на посадковій: справжні числа з реальної черги ──────────
console.log('\nСмуга «Реклама просто зараз»')
check('смуга є', has('Реклама просто зараз'))
check('кнопка веде в чергу', has('Відкрити чергу'))
check('лічильник рішень', has('Чекають рішення'))
check('лічильник неоплачених', has('Очікують оплати'))
check('лічильник показів', has('Показуються'))
check('гроші за весь час', has('Оплачено всього'))
check('поки немає відповіді — три крапки, не нулі', has('…'))
check('сказано, що без оплати нічого не показується', has('без підтвердження оплати на сайті нічого не'))
check('сітка 2×2 на телефоні й 4 на компʼютері', has('grid-cols-2 gap-px bg-line sm:grid-cols-4'))

// ── 3. Компактність і телефон ──────────────────────────────────────────────
console.log('\nКомпактність і телефон')
const stripStart = Math.max(0, String(html).indexOf('Реклама просто зараз') - 1600)
const strip = String(html).slice(stripStart, String(html).indexOf('Структура розділу'))
check('шапка смуги щільна', strip.includes('px-3 py-2 sm:px-4'))
const cellClasses = strip.match(/class="min-w-0 bg-surface[^"]*"/g) || []
check(
  'клітинки смуги щільні',
  cellClasses.length === 4 && cellClasses.every((cls) => cls.includes('px-3 py-2') && !/\bpx-[45]\b/.test(cls)),
  `${cellClasses.length} клітинок`,
)
check('клітинки не розтягують трек', has('min-w-0 bg-surface'))
check('довгі підписи не ламають рядок', has('truncate text-[10.5px]'))
check('рейка має власний скрол', has('table-scroll'))
check('розділ не «у розробці» для замовлень', !/Замовлення реклами[\s\S]{0,400}Розділ у розробці/.test(html))

if (failures) {
  console.log(`\n${failures} перевірок не пройдено`)
  process.exit(1)
}
console.log('\nУсі перевірки пройдено')
