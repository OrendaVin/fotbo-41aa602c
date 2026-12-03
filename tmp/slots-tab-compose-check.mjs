// Renders the composed «Місця розміщення» tab and checks the three bands.
//
//   node tmp/slots-tab-compose-check.mjs
//
// It fails here — not in the panel — if the tab throws, loses a band, invents a
// place, or drops the switch between pages and categories.
import { build } from 'esbuild'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const ROOT = process.cwd()
const dir = mkdtempSync(join(tmpdir(), 'slots-tab-'))
const entry = join(dir, 'entry.jsx')

writeFileSync(
  entry,
  `
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import BannerSlotsTab from '${ROOT}/src/features/admin/bannerSlotsTab.jsx'
import PageInventoryPanel from '${ROOT}/src/features/admin/bannerSlots/PageInventoryPanel.jsx'
import CategoryInventoryPanel from '${ROOT}/src/features/admin/bannerSlots/CategoryInventoryPanel.jsx'
import { buildCategoryNodes, mergeInventory } from '${ROOT}/src/lib/bannerInventory.js'
import { getSitePages } from '${ROOT}/src/lib/sitePages.js'
import '${ROOT}/src/app/router.jsx'
import { readFileSync } from 'node:fs'

export const run = () => {
  const html = renderToStaticMarkup(
    React.createElement(MemoryRouter, null, React.createElement(BannerSlotsTab))
  )
  const db = JSON.parse(readFileSync('${ROOT}/db.json', 'utf8'))
  const nodes = buildCategoryNodes({ rows: db.homeCategories || [], categories: db.categories || [] })
  const merged = mergeInventory({ pages: getSitePages(), nodes })
  const inventory = { ...merged, status: 'ready', error: '', reload: () => {} }
  const pagesHtml = renderToStaticMarkup(
    React.createElement(MemoryRouter, null, React.createElement(PageInventoryPanel, { inventory }))
  )
  const categoriesHtml = renderToStaticMarkup(
    React.createElement(MemoryRouter, null, React.createElement(CategoryInventoryPanel, { inventory }))
  )
  return { html, pagesHtml, categoriesHtml, pages: merged.pages, nodes, summary: merged.summary, slots: db.adSlots || [] }
}
`,
  'utf8'
)

const out = join(dir, 'bundle.mjs')
await build({
  entryPoints: [entry],
  outfile: out,
  bundle: true,
  format: 'esm',
  platform: 'node',
  loader: { '.js': 'jsx', '.jsx': 'jsx' },
  absWorkingDir: ROOT,
  jsx: 'automatic',
  external: ['react', 'react-dom', 'react-dom/server', 'react-router-dom', 'react/jsx-runtime'],
  logLevel: 'silent',
})

const realError = console.error
console.error = () => {}
const { run } = await import(`${pathToFileURL(resolve(out)).href}?t=${Date.now()}`)
let result
try {
  result = run()
} catch (error) {
  console.error = realError
  console.log('✗ рендер упав:', error?.message)
  process.exit(1)
}
console.error = realError

let failures = 0
const check = (name, ok, detail = '') => {
  if (ok) console.log(`  ✓ ${name}`)
  else {
    failures += 1
    console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`)
  }
}

const { html, pagesHtml, categoriesHtml, pages, nodes, slots } = result

console.log(`Сторінок у реєстрі: ${pages.length} · категорій: ${nodes.length} · місць: ${slots.length}`)

check('вкладка малюється', html.length > 2000, `${html.length}`)
check('один заголовок другого рівня', (html.match(/<h2[\s>]/g) || []).length === 1)
check('заголовок «Місця розміщення» є', html.includes('Місця розміщення'))
check('перемикач «Сторінки сайту / Категорії» є', html.includes('Сторінки сайту') && html.includes('Категорії'))
check('кнопка «Додати рекламне місце» є', html.includes('Додати рекламне місце'))
check('таблиця місць під списком', html.includes('Рекламні місця') && html.includes('Розмір Desktop'))
check('таблиця місць має всі сім колонок', [
  'Сторінка сайту',
  'Назва рекламного місця',
  'Розташування',
  'Розмір Desktop',
  'Розмір Mobile',
  'Статус',
  'Дія',
].every((label) => html.includes(label)))
// On the server nothing has been fetched yet, so the honest screen is the
// pending one — no built-in place is printed before the stored rows arrive.
check('до читання таблиця каже «Читаємо»', html.includes('Читаємо рекламні місця'))
check('вигаданих місць немає', !/Місце 1|Банер 1|lorem/i.test(html))
check('місця в базі реальні', slots.length >= 4 && slots.every((slot) => slot.key && slot.label))
check('немає фіксованої ширини, ширшої за телефон', !/w-\[(2[89]\d|[3-9]\d\d|\d{4,})px\]/.test(html))

// Both sub-views are mounted with the SAME real inventory: the tab hands over
// one read, and each panel prints the places the site really has.
const openPages = pages.filter((page) => page.availability === 'open')
// An address is printed as text, so the ampersand of a query arrives escaped —
// the same address to a reader, and the same page when clicked.
const asText = (value) =>
  String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
check('сторінки сайту малюються з реальними адресами', pagesHtml.includes('/catalog') && pagesHtml.includes('Адреса'))
check(
  'кожна відкрита сторінка є в списку',
  openPages.every((page) => pagesHtml.includes(asText(page.path))),
  `${openPages.length}`
)
check('сторінок у списку стільки ж, скільки в реєстрі', pagesHtml.includes(String(pages.length)))
check('категорії малюються з реальними назвами', nodes.slice(0, 4).every((node) => categoriesHtml.includes(node.name)))
check('дерево має кнопку розкриття підкатегорій', categoriesHtml.includes('Розкрити підкатегорії'))
check(
  'дерево має фільтри й пошук',
  categoriesHtml.includes('Пошук: назва категорії') && categoriesHtml.includes('Підкатегорії')
)

console.log(failures === 0 ? '\nВкладка зібрана правильно.' : `\nПровалено перевірок: ${failures}`)
process.exit(failures === 0 ? 0 : 1)
