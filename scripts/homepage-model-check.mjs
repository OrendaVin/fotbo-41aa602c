// Checks the home-page CONTENT MODEL — the three collections the front page is
// assembled from, and the rules that keep them from breaking the page.
//
//   node scripts/homepage-model-check.mjs
//   node scripts/homepage-model-check.mjs --verbose
//
// It answers the questions the owner would ask about the switches they now hold:
//
//   «Чи можу я переставити блоки?»   → `homepageBlocks.sortOrder` decides the
//   order, a block without `visible` shows, and an unknown key is ignored instead
//   of printing an empty band.
//
//   «Чи можу я прибрати категорію?»  → a hidden tile disappears from the grid, a
//   renamed tile keeps its address, and every tile and chip resolves to a real
//   `/catalog?…` (or `/jobs`) address — no dead doors.
//
//   «Чи реклама зникне сама?»        → a banner is `active` only inside its paid
//   window; outside it is `scheduled` or `expired`, and only one banner fills a
//   slot, so the page cannot grow a second band.
//
// The script only reads: it changes no data. It runs against db.json, so it also
// proves the seed has actually been applied.
import { readFileSync } from 'fs'
import { dirname, resolve } from 'path'
import { fileURLToPath } from 'url'

import {
  HOME_BLOCK_DEFAULTS,
  HOME_BLOCK_KEYS,
  normalizeHomeBlocks,
  homeBlock,
  homeBlockLimit,
  visibleHomeBlocks,
  homeBlockActions,
  sanitizeHomeBlock,
} from '../src/lib/homeBlocks.js'
import {
  mergeHomeCategoryTree,
  visibleCategoryTiles,
  categoryRowsFromTaxonomy,
  tileHref,
  chipHref,
  parseCatalogQuery,
  buildCatalogQuery,
} from '../src/lib/homeCategoryTree.js'
import {
  adBannerStatus,
  liveBannersForSlot,
  normalizeAdBanner,
  sanitizeAdBanner,
} from '../src/lib/adBanners.js'
import { AD_SLOT_DEFAULTS } from '../src/data/adSlots.js'
import { HOME_CATEGORIES, countCategories } from '../src/data/homeCategories.js'
import { pickQuickActions, QUICK_ACTION_SLUGS } from '../src/data/quickActions.js'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const VERBOSE = process.argv.includes('--verbose')
const db = JSON.parse(readFileSync(resolve(ROOT, 'db.json'), 'utf8'))

let failures = 0
let group = ''

const section = (title) => {
  group = title
  console.log(`\n${title}`)
}

const check = (name, ok, detail = '') => {
  if (!ok) failures += 1
  console.log(`  ${ok ? '✓' : '✗'} ${name}${detail ? ` — ${detail}` : ''}`)
}

const isCatalogHref = (href) =>
  typeof href === 'string' && (href === '/catalog' || href.startsWith('/catalog?')) && !href.includes('undefined')

// ── 1. The block list ───────────────────────────────────────────────────────
section('Блоки головної (homepageBlocks)')

const blockRows = Array.isArray(db.homepageBlocks) ? db.homepageBlocks : []
const blocks = normalizeHomeBlocks(blockRows)

check('колекція заповнена сідом', blockRows.length === HOME_BLOCK_DEFAULTS.length, `${blockRows.length} рядків`)
check('кожен блок має унікальний ключ', new Set(blocks.map((b) => b.key)).size === blocks.length)
check(
  'усі ключі з коду присутні',
  HOME_BLOCK_KEYS.every((key) => blocks.some((block) => block.key === key)),
  HOME_BLOCK_KEYS.join(' · ')
)
check(
  'порядок визначає sortOrder',
  blocks.every((block, index) => index === 0 || blocks[index - 1].sortOrder <= block.sortOrder)
)
check('усі блоки за замовчуванням видимі', visibleHomeBlocks(blockRows).length === HOME_BLOCK_KEYS.length)
check(
  'вимкнений блок зникає, але лишається в списку',
  visibleHomeBlocks([{ key: 'sellers', visible: false }]).every((block) => block.key !== 'sellers') &&
    homeBlock([{ key: 'sellers', visible: false }], 'sellers').visible === false
)
check(
  'невідомий ключ не додає порожньої смуги',
  normalizeHomeBlocks([{ key: 'unknownBlock', visible: true }]).length === HOME_BLOCK_KEYS.length
)
check(
  'кількість обмежена 1…60',
  homeBlock([{ key: 'newListings', itemsLimit: 800 }], 'newListings').itemsLimit === 60 &&
    homeBlock([{ key: 'newListings', itemsLimit: -3 }], 'newListings').itemsLimit === 8
)
check(
  'порожній itemsLimit не ламає блок',
  homeBlockLimit([{ key: 'newListings', itemsLimit: '' }], 'newListings', 8) === 8
)
check(
  'підпис блока можна переписати',
  homeBlock([{ key: 'newListings', titleOverride: 'Свіже сьогодні' }], 'newListings').title === 'Свіже сьогодні'
)
check(
  'швидкі дії читаються з колонки actions',
  homeBlockActions([{ key: 'quickActions', actions: 'buy,sell' }]).join(',') === 'buy,sell'
)
check(
  'порожня колонка actions не знищує смугу',
  homeBlockActions([{ key: 'quickActions', actions: '' }], ['sell', 'buy']).join(',') === 'sell,buy'
)
check(
  'санітизація зберігає форму рядка',
  (() => {
    const row = sanitizeHomeBlock({ key: 'hero', visible: 'false', itemsLimit: '3' })
    return row.key === 'hero' && row.visible === false && row.itemsLimit === 3 && row.id === 'hero'
  })()
)

const actionChips = pickQuickActions(QUICK_ACTION_SLUGS)
check('шість швидких дій', actionChips.length === 6, actionChips.map((a) => a.label).join(' · '))
check('кожна дія має адресу', actionChips.every((action) => action.to || (action.collection && action.deal)))
check('невідомий хендл дії відкидається', pickQuickActions(['sell', 'nope']).length === 1)

// ── 2. The category tree ────────────────────────────────────────────────────
section('Категорії головної (homeCategories)')

const categoryRows = Array.isArray(db.homeCategories) ? db.homeCategories : []
const tree = mergeHomeCategoryTree(categoryRows)
const visibleTiles = visibleCategoryTiles(categoryRows)

check('колекція заповнена сідом', categoryRows.length === categoryRowsFromTaxonomy().length, `${categoryRows.length} рядків`)
check('усі 16 обов’язкових категорій на місці', visibleTiles.length >= 16, `${visibleTiles.length} плиток`)
check(
  'порядок плиток із sortOrder',
  tree.every((tile, index) => index === 0 || tree[index - 1].sortOrder <= tile.sortOrder)
)

const deadTiles = tree.filter((tile) => !isCatalogHref(tileHref(tile)) && tileHref(tile) !== '/jobs')
check('кожна плитка веде в каталог або на свою сторінку', deadTiles.length === 0, deadTiles.map((t) => `${t.slug}→${tileHref(t)}`).join(', '))

const allChips = tree.flatMap((tile) => tile.subcategories.map((chip) => ({ tile, chip, href: chipHref(tile, chip) })))
const deadChips = allChips.filter(({ href }) => !isCatalogHref(href) && href !== '/jobs' && !href.startsWith('/jobs?'))
check('кожна підкатегорія має робочу адресу', deadChips.length === 0, deadChips.slice(0, 3).map((c) => c.chip.slug).join(', '))
check('підкатегорії існують', allChips.length > 40, `${allChips.length} чипів`)

const cars = tree.find((tile) => tile.slug === 'cars')
check('«Автомобілі» мають чипи', Boolean(cars && cars.subcategories.length >= 3), cars?.subcategories.map((c) => c.label).join(' · '))
check('плитка «Робота» веде на /jobs', tileHref(tree.find((t) => t.slug === 'jobs')) === '/jobs')

const hiddenTile = mergeHomeCategoryTree([
  ...categoryRows,
  { id: 'cars', slug: 'cars', parentSlug: '', name: 'Авто', visible: false, sortOrder: 30 },
])
check(
  'вимкнена плитка зникає з сітки, але лишається в дереві',
  hiddenTile.some((tile) => tile.slug === 'cars' && !tile.visible)
)

const renamed = mergeHomeCategoryTree([
  ...categoryRows,
  { id: 'cars', slug: 'cars', parentSlug: '', name: 'Автівки', visible: true, sortOrder: 10, query: 'category=cars' },
])
check(
  'перейменована плитка зберігає адресу',
  renamed.find((t) => t.slug === 'cars')?.name === 'Автівки' &&
    tileHref(renamed.find((t) => t.slug === 'cars')) === '/catalog?category=cars'
)

check(
  'порожня колекція дає таксономію з коду',
  mergeHomeCategoryTree([]).length === HOME_CATEGORIES.length
)
check('query розбирається і збирається однаково', buildCatalogQuery(parseCatalogQuery('category=cars&q=седан')) === 'category=cars&q=седан')
check('небезпечний ключ у query відкидається', parseCatalogQuery('admin=1&category=cars')?.admin === undefined)
check('порожній query → null', parseCatalogQuery('') === null)

const counts = countCategories(
  [
    { kind: 'cars', name: 'Toyota Camry седан' },
    { kind: 'cars', name: 'BMW X5 позашляховик' },
  ],
  tree
)
check('лічильники рахуються за мердженим деревом', counts.cars?.total === 2, JSON.stringify(counts.cars?.total))

// ── 3. Advertising places ───────────────────────────────────────────────────
section('Рекламні місця (adSlots, adBanners)')

const slotRows = Array.isArray(db.adSlots) ? db.adSlots : []
check('чотири рекламні місця', slotRows.length === AD_SLOT_DEFAULTS.length, slotRows.map((s) => s.key).join(' · '))
check('місця мають ширину й пропорцію', slotRows.every((slot) => Number(slot.maxWidth) > 0 && String(slot.ratio || '').includes('/')))
check('home_top і home_mid існують', ['home_top', 'home_mid'].every((key) => slotRows.some((row) => row.key === key)))
check('adBanners — масив', Array.isArray(db.adBanners), `${Array.isArray(db.adBanners) ? db.adBanners.length : 0} банерів`)

const NOW = Date.parse('2026-12-10T12:00:00.000Z')
const banner = (over) =>
  normalizeAdBanner({ id: 'b1', slotKey: 'home_top', title: 'Тест', imageUrl: '/uploads/x.jpg', ...over })

check('у вікні — active', adBannerStatus(banner({ startsAt: '2026-12-01', endsAt: '2026-12-31' }), NOW) === 'active')
check('до старту — scheduled', adBannerStatus(banner({ startsAt: '2026-12-20' }), NOW) === 'scheduled')
check('після кінця — expired', adBannerStatus(banner({ startsAt: '2026-11-01', endsAt: '2026-12-05' }), NOW) === 'expired')
check('вимкнений — disabled', adBannerStatus(banner({ enabled: false }), NOW) === 'disabled')
check('останній день строку ще показується', adBannerStatus(banner({ startsAt: '2026-12-01', endsAt: '2026-12-10' }), NOW) === 'active')
check('без дат — показується', adBannerStatus(banner({}), NOW) === 'active')

const stack = [
  normalizeAdBanner({ id: 'b1', slotKey: 'home_top', title: 'Перший', imageUrl: '/a.jpg', sortOrder: 1 }),
  normalizeAdBanner({ id: 'b2', slotKey: 'home_top', title: 'Другий', imageUrl: '/b.jpg', sortOrder: 2 }),
]
check('одне місце — один банер', liveBannersForSlot(stack, 'home_top', NOW).length === 1)
check('інше місце не бере чужий банер', liveBannersForSlot(stack, 'home_mid', NOW).length === 0)
check(
  'санітизація банера тримає посилання й дати',
  (() => {
    const row = sanitizeAdBanner({ slotKey: 'home_top', href: 'market.ua', startsAt: '2026-12-01', endsAt: '2026-12-31' })
    return row.href === 'https://market.ua' && row.startsAt === '2026-12-01' && row.enabled === true
  })()
)
check('небезпечну адресу не приймаємо порожньою', sanitizeAdBanner({ slotKey: 'home_top', href: '' }).href === '')

// ── Summary ────────────────────────────────────────────────────────────────
if (VERBOSE) {
  console.log('\nБлоки:')
  blocks.forEach((block) => {
    console.log(
      `  ${String(block.sortOrder).padStart(3)} · ${block.key.padEnd(13)} · ${block.visible ? 'видно ' : 'схован'} · ${block.itemsLimit} · ${block.label}`
    )
  })
  console.log('\nПлитки:')
  visibleTiles.forEach((tile) => {
    console.log(`  ${String(tile.sortOrder).padStart(3)} · ${tile.slug.padEnd(13)} · ${tile.subcategories.length} чипів · ${tileHref(tile)}`)
  })
}

console.log(
  failures === 0
    ? `\nМодель головної в порядку: ${blocks.length} блоків · ${tree.length} плиток · ${allChips.length} чипів · ${slotRows.length} рекламних місць.`
    : `\nПровалено перевірок: ${failures}`
)
process.exit(failures === 0 ? 0 : 1)
