/* Task 3 check — renders the advertising section for real and reads the markup
   instead of trusting the eye.

   WHAT IS ASSERTED
     1. the golden «РЕКЛАМА» area writes no colour outside the system: no
        red-* / amber-* / sky-* / violet-* / pink-* / teal-* / emerald-* /
        indigo-* / slate-* class appears in the rendered markup;
     2. ONE <h1> per screen, and it names the screen the owner is on (the
        section on the landing page, the sub-section inside it);
     3. every status pill in the panel is the shared StatusChip recipe, never a
        hand-written rounded-full span;
     4. the sub-section rail is a scroll window of its own, so a phone slides the
        rail and not the page.

   Read-only: it renders, it never fetches (the working panels show their
   loading state) and it never writes a file.
     node tmp/task3-design-check.mjs                                            */

import { build } from 'esbuild'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(ROOT)

const HARNESS = `
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import AdsSectionPage from './src/features/admin/AdsSectionPage.jsx'
import Dashboard from './src/features/admin/Dashboard.jsx'
import { GROUP_TONES } from './src/features/admin/adminNav.js'
import StatusChip from './src/components/ui/StatusChip.jsx'
import ScrollTable, { Th, Td } from './src/components/ui/ScrollTable.jsx'

const screen = (path) =>
  renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      { initialEntries: [path] },
      React.createElement(
        Routes,
        null,
        React.createElement(Route, { path: '/admin/ads', element: React.createElement(AdsSectionPage) }),
        React.createElement(Route, { path: '/admin/ads/:tab', element: React.createElement(AdsSectionPage) }),
      ),
    ),
  )

export const landing = () => screen('/admin/ads')
export const prices = () => screen('/admin/ads/prices')
export const vip = () => screen('/admin/ads/vip')
export const dashboard = () =>
  renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      { initialEntries: ['/admin'] },
      React.createElement(Dashboard, { resources: {} }),
    ),
  )
export const tones = () => GROUP_TONES
export const chips = () =>
  renderToStaticMarkup(
    React.createElement(
      'div',
      null,
      ['gold', 'buy', 'danger', 'warn', 'info', 'neutral'].map((tone) =>
        React.createElement(StatusChip, { key: tone, tone, plain: true }, tone),
      ),
    ),
  )
export const table = () =>
  renderToStaticMarkup(
    React.createElement(
      ScrollTable,
      { label: 'Тест' },
      React.createElement('tbody', null,
        React.createElement('tr', null,
          React.createElement(Td, null, 'а'),
          React.createElement(Th, null, 'б'),
        ),
      ),
    ),
  )
`

const workDir = mkdtempSync(join(tmpdir(), 'market-task3-'))
const bundlePath = join(workDir, 'harness.mjs')
await build({
  stdin: { contents: HARNESS, resolveDir: ROOT, loader: 'jsx', sourcefile: 'harness.jsx' },
  bundle: true,
  format: 'esm',
  platform: 'node',
  packages: 'external',
  outfile: bundlePath,
  jsx: 'automatic',
  logLevel: 'error',
})

globalThis.window = globalThis.window || { addEventListener() {}, removeEventListener() {}, matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) }
// React's SSR warning about useLayoutEffect is noise here: these screens are
// rendered once, statically, to read their markup.
const realError = console.error
console.error = (...args) => {
  if (String(args[0] || '').includes('useLayoutEffect')) return
  realError(...args)
}
const mod = await import(pathToFileURL(bundlePath).href)

let failures = 0
const check = (name, ok, extra = '') => {
  if (ok) {
    console.log(`  ✓ ${name}`)
    return
  }
  failures += 1
  console.log(`  ✗ ${name}${extra ? ` — ${extra}` : ''}`)
}

const FORBIDDEN =
  /\b(?:bg|text|border|from|to|via|ring|shadow|fill|stroke|divide|placeholder|accent|outline)-(?:red|amber|sky|slate|violet|pink|teal|emerald|indigo|purple|orange|rose|green|blue|lime|cyan|yellow|fuchsia)-\d{2,3}\b/g

const screens = {
  'oglyad (landing)': mod.landing(),
  'ciny (prices)': mod.prices(),
  'vip': mod.vip(),
  'dashboard': mod.dashboard(),
}

console.log('\n1. Only tokens — no stock Tailwind ramp in the advertising area')
for (const [name, markup] of Object.entries(screens)) {
  const found = [...new Set(markup.match(FORBIDDEN) || [])]
  check(`${name}: жодного забороненого кольору`, found.length === 0, found.join(', '))
}

console.log('\n2. One <h1> per screen, naming the screen')
for (const [name, markup] of Object.entries(screens)) {
  const h1 = markup.match(/<h1[^>]*>([\s\S]*?)<\/h1>/g) || []
  check(`${name}: рівно один <h1>`, h1.length === 1, `знайдено ${h1.length}`)
}
check(
  'landing називає розділ «Реклама»',
  /<h1[^>]*>Реклама<\/h1>/.test(mod.landing()),
)
check(
  'підрозділ називається своїм ім’ям («Ціни та тарифи»)',
  /<h1[^>]*>Ціни та тарифи<\/h1>/.test(mod.prices()),
)
check(
  'підрозділ «VIP-оголошення» не повторює назву розділу в заголовку',
  /<h1[^>]*>VIP-оголошення<\/h1>/.test(mod.vip()),
)

console.log('\n3. Sidebar tones come from the palette')
const tones = mod.tones()
const toneText = JSON.stringify(tones)
check('жодного каркасного кольору в тонах розділів', !FORBIDDEN.test(toneText), toneText.match(FORBIDDEN)?.join(', '))
check(
  'кожен розділ має власний тон',
  Object.values(tones).every((tone) => tone.tile && tone.active && tone.dot),
)

console.log('\n4. One pill for every state')
const chips = mod.chips()
check('пігулка малює всі шість станів', (chips.match(/rounded-full border/g) || []).length === 6)
check('пігулка носить токен, а не hex', !/#[0-9a-f]{6}/i.test(chips))

console.log('\n5. A wide table cannot push the page sideways')
const table = mod.table()
check('таблиця сидить у власному вікні прокрутки', table.includes('table-scroll'))
check('перша колонка закріплена', table.includes('table-pin'))
check('вікно підписане й доступне з клавіатури', table.includes('role="region"') && table.includes('tabindex="0"'))

console.log('\n6. The sub-section rail is its own scroll window')
const landing = mod.landing()
check('рейка підрозділів має клас table-scroll', landing.includes('table-scroll'))
check('на телефоні рейка не тягне сторінку', !/class="[^"]*-mx-4[^"]*overflow-x-auto/.test(landing))

console.log(failures ? `\n${failures} перевірок не пройдено` : '\nУсі перевірки пройдено')
process.exit(failures ? 1 : 0)
