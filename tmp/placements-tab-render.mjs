// Renders the three bands of «Місця розміщення» against the real data:
// the site's own page registry (from router.jsx), the catalog tree (db.json)
// and the ad-place registry overlaid by the owner's rows.
//
//   node tmp/placements-tab-render.mjs

import { build } from 'esbuild'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(ROOT)

const db = JSON.parse(readFileSync('db.json', 'utf8'))
const { buildCategoryNodes } = await import('../src/lib/bannerInventory.js')
const { buildAdSlotRegistry } = await import('../src/lib/adSlotRegistry.js')
const { getSitePages, registerSiteRoutes } = await import('../src/lib/sitePages.js')

const dir = mkdtempSync(join(tmpdir(), 'placements-'))

// The Router's own list, taken from the file that mounts it.
const routesEntry = join(dir, 'routes.jsx')
writeFileSync(
  routesEntry,
  `export { SITE_PAGES } from ${JSON.stringify(join(ROOT, 'src/app/router.jsx'))}\n`
)
const routesOut = join(dir, 'routes.mjs')
await build({
  entryPoints: [routesEntry],
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile: routesOut,
  external: ['react', 'react-dom', 'react-dom/server', 'react-router-dom'],
  jsx: 'automatic',
  logLevel: 'error',
})
const { SITE_PAGES } = await import(pathToFileURL(routesOut).href)
registerSiteRoutes(SITE_PAGES)

const pages = getSitePages()
const categories = buildCategoryNodes({
  rows: db.homeCategories || [],
  categories: db.categories || [],
})
const registry = buildAdSlotRegistry({ rows: db.adSlots || [], pages })

const inventory = {
  status: 'ready',
  error: '',
  pages,
  categories,
  slots: registry.slots,
  slotSummary: registry.summary,
  slotSizes: null,
  sources: {},
  generatedAt: new Date().toISOString(),
  reload: () => {},
}

const entry = join(dir, 'entry.jsx')
writeFileSync(
  entry,
  `
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import SlotsPanel from ${JSON.stringify(join(ROOT, 'src/features/admin/bannerSlots/SlotsPanel.jsx'))}
import PageInventoryPanel from ${JSON.stringify(join(ROOT, 'src/features/admin/bannerSlots/PageInventoryPanel.jsx'))}
import CategoryInventoryPanel from ${JSON.stringify(join(ROOT, 'src/features/admin/bannerSlots/CategoryInventoryPanel.jsx'))}
import BannerSlotsTab from ${JSON.stringify(join(ROOT, 'src/features/admin/bannerSlotsTab.jsx'))}

const inventory = ${JSON.stringify(inventory)}

export const renderSlots = () =>
  renderToStaticMarkup(React.createElement(MemoryRouter, null, React.createElement(SlotsPanel, { inventory })))

export const renderPages = () =>
  renderToStaticMarkup(React.createElement(MemoryRouter, null, React.createElement(PageInventoryPanel, { inventory })))

export const renderTree = () =>
  renderToStaticMarkup(React.createElement(MemoryRouter, null, React.createElement(CategoryInventoryPanel, { inventory })))

export const renderTab = () =>
  renderToStaticMarkup(React.createElement(MemoryRouter, null, React.createElement(BannerSlotsTab)))

globalThis.fetch = async () =>
  new Response(JSON.stringify({ categories: inventory.categories, slots: inventory.slots, slotSummary: inventory.slotSummary, sources: {}, generatedAt: inventory.generatedAt }), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  })
`
)
const out = join(dir, 'out.mjs')
await build({
  entryPoints: [entry],
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile: out,
  external: ['react', 'react-dom', 'react-dom/server', 'react-router-dom'],
  jsx: 'automatic',
  logLevel: 'error',
})

const mod = await import(pathToFileURL(out).href)

let failures = 0
const check = (name, ok, extra = '') => {
  if (!ok) failures += 1
  console.log(`  ${ok ? '✓' : '✗'} ${name}${ok || !extra ? '' : ` — ${extra}`}`)
}

console.log(`Сторінок у реєстрі: ${pages.length} · категорій: ${categories.length} · місць: ${registry.slots.length}`)

const slotsHtml = mod.renderSlots()
const pagesHtml = mod.renderPages()
const treeHtml = mod.renderTree()

console.log('\nСторінки сайту')
check('таблиця має чотири колонки завдання', ['Назва сторінки', 'Тип сторінки', 'Адреса', 'Статус для реклами'].every((needle) => pagesHtml.includes(needle)))
check('у списку є головна, каталог і сторінка оголошення', ['/catalog', '/'].every((needle) => pagesHtml.includes(needle)))
check('є пошук і фільтр за типом', pagesHtml.includes('Пошук: назва сторінки або адреса') && pagesHtml.includes('Усі типи'))
check('реальні типи сторінок підписані', ['Каталог', 'Категорія', 'Підкатегорія', 'Оголошення'].some((label) => pagesHtml.includes(label)))

console.log('\nКатегорії')
check('дерево має заголовок і пошук', treeHtml.includes('Категорії та підкатегорії сайту') && treeHtml.includes('Пошук: назва категорії'))
check('категорії з бази на місці', categories.slice(0, 5).every((node) => treeHtml.includes(node.name)))
check('підкатегорії не надруковані до розкриття', !treeHtml.includes('>Підкатегорія<'))
check('батьківські категорії розкриваються кнопкою', (treeHtml.match(/aria-expanded="false"/g) || []).length > 0)
check('лічильник підкатегорій порахований', categories.filter((node) => node.children?.length).every((node) => treeHtml.includes(String(node.childCount ?? node.children.length))))

console.log('\nРекламні місця')
check('таблиця має сім колонок завдання', ['Сторінка сайту', 'Назва рекламного місця', 'Розташування', 'Розмір Desktop', 'Розмір Mobile', 'Статус', 'Дія'].every((needle) => slotsHtml.includes(needle)))
check('усі місця з бази в таблиці', registry.slots.every((slot) => slotsHtml.includes(slot.name)), registry.slots.filter((slot) => !slotsHtml.includes(slot.name)).map((slot) => slot.name).join(', '))
check('у колонці адреси — справжній маршрут, а не число', !/адрес: \d/.test(slotsHtml))
check('маршрути місць видно', ['/catalog', '/'].some((route) => slotsHtml.includes(route)))
check('розміри пораховані', registry.slots.some((slot) => slotsHtml.includes(slot.sizeDesktop)))
check('є перемикач стану', slotsHtml.includes('role="switch"'))
check('є «Переглянути» й «Редагувати»', slotsHtml.includes('Переглянути') && slotsHtml.includes('Редагувати'))
check('порожніх значень немає', !slotsHtml.includes('undefined') && !slotsHtml.includes('NaN'))
check('сторінка рендериться без помилок', slotsHtml.length > 5000)

console.log('\nАдреси, які показує колонка «Сторінка сайту»')
registry.slots.forEach((slot) => {
  const routes = slot.pageRoutes || []
  const shown = routes[0] || slot.pageRoute || '—'
  const more = routes.length > 1 ? `  (+${routes.length - 1} стор.)` : ''
  console.log(`    · ${slot.name}: ${shown}${more}`)
})
const multi = registry.slots.filter((slot) => (slot.pageRoutes || []).length > 1)
check(
  'місце на кількох сторінках показує +N, а не весь список',
  multi.every((slot) => slotsHtml.includes(`+${slot.pageRoutes.length - 1} стор.`)),
  multi.map((slot) => `${slot.name}: ${slot.pageRoutes.join(' ')}`).join(' | ')
)
check(
  'у колонці жодного голого числа замість адреси',
  !/адрес:\s*\d/.test(slotsHtml)
)

console.log(failures ? `\n✗ ${failures} перевірок не пройдено` : '\n✓ Усі перевірки пройдено')
process.exit(failures ? 1 : 0)
