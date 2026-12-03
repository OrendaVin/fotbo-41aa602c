// ── БАНЕРИ НА СПРАВЖНІХ СТОРІНКАХ І В СВОЇХ МІСЦЯХ — ПРИЙМАЛЬНА ПЕРЕВІРКА ───
//
//   node scripts/public-banners-mount-check.mjs
//
// Завдання №2, частина 7.2, крок 2. Крок 1 довів, що маршрут
// `GET /api/public/banners` віддає правильну відповідь (scripts/
// public-banners-http-check.mjs, scripts/public-banners-resolution-check.mjs).
// Ця перевірка про ІНШЕ: чи справді сторінка малює саме той банер, який сервер
// дозволив, — на своїй сторінці, у своєму місці, і тільки один.
//
//   1. ФОРМА ВІДПОВІДІ. Клієнт питає рівно трьома фактами (адреса, сторінка,
//      тип сторінки); відповідь, яка не є відповіддю (масив, текст, об’єкт без
//      місць), не стає «банерів немає» — вона не читається взагалі; у місці
//      лишається ОДИН банер, навіть якщо відповідь принесла два; банер, чиє
//      `slotKey` не збігається з місцем, відкидається.
//
//   2. СПРАВЖНІЙ РЕНДЕР (esbuild + react-dom/server, справжні компоненти).
//      Відповіддю на маршрут служить СПРАВЖНІЙ `resolvePublicBanners()` над
//      тестовими записами — тобто перевіряється не «чи компонент слухається
//      заглушки», а чи він слухається рішення сервера:
//        · опублікований банер у своєму вікні стоїть на своїй сторінці у своєму
//          місці — зі своєю картинкою, підписом «Реклама» й посиланням;
//        · на сусідній сторінці його немає, у сусідньому місці його немає;
//        · на головній його немає (і навпаки: банер головної не з’являється в
//          каталозі);
//        · чернетка, «готовий до публікації», пауза, знятий, архів, ще не
//          початий, прострочений і неоплачений не малюються ніде;
//        · у місці рівно один банер і рівно одна картинка — двоє не
//          накладаються, перемагає порядок власника;
//        · порожнє місце не малює ні рамки, ні заглушки (0 символів).
//
//   3. СПРАВЖНЯ СТОРІНКА. Каталог рендериться на своїй адресі й на сусідній:
//      смуга з’являється рівно один раз і тільки на своїй сторінці.
//
//   4. ЗМІНА МІСЦЯ Й СТОРІНКИ. Власник переносить банер в інше місце — після
//      оновлення сторінка малює його там і більше не малює в старому.
//
//   5. ОДИН ЗАПИТ НА СТОРІНКУ. Чотири місця на сторінці коштують одного
//      звернення до маршруту, і воно несе адресу, сторінку й тип сторінки.
//
// Мережа не потрібна: `fetch` підмінено, тож перевірка не залежить від того, чи
// запущений сервер. db.json лише читається — жодного запису в базу власника.

import { build } from 'esbuild'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(ROOT)
const at = (file) => join(ROOT, file)

let failures = 0
const check = (name, ok, extra = '') => {
  if (ok) {
    console.log(`  ✓ ${name}`)
    return true
  }
  failures += 1
  console.log(`  ✗ ${name}${extra ? ` — ${extra}` : ''}`)
  return false
}
const note = (line) => console.log(`    · ${line}`)

const { resolvePublicBanners } = await import('../src/lib/bannerVisibility.js')
const { pageTargetOf, registerSiteRoutes } = await import('../src/lib/sitePages.js')
const {
  isPublicResolution,
  normalizePublicResolution,
  publicBannersQuery,
} = await import('../src/services/publicBannersApi.js')

const db0 = JSON.parse(readFileSync('db.json', 'utf8'))
const read = (file) => readFileSync(file, 'utf8')

// The real addresses the site opens. Both the check and the bundle register the
// same list, so «which page is this?» is answered the way the site answers it.
const ROUTES = [
  { path: '/', page: { type: 'home', name: 'Головна сторінка' } },
  { path: '/catalog', page: { type: 'catalog', name: 'Каталог', search: true } },
]
registerSiteRoutes(ROUTES)

const DAY = 24 * 60 * 60 * 1000
const iso = (ms) => new Date(ms).toISOString()
const NOW = Date.now()

const BOXES = pageTargetOf('/catalog?category=boxes') || { pageId: 'catalog-category-boxes', pageType: 'category' }
const SHOES = pageTargetOf('/catalog?category=shoes') || { pageId: 'catalog-category-shoes', pageType: 'category' }
const HOME = pageTargetOf('/') || { pageId: 'home', pageType: 'home' }

const BOXES_PATH = '/catalog?category=boxes'
const SHOES_PATH = '/catalog?category=shoes'
const HOME_PATH = '/'

// ── 1. The shape of the answer ─────────────────────────────────────────────
console.log('\n1. Що клієнт питає і що він приймає за відповідь')

const listed = publicBannersQuery({ path: BOXES_PATH, pageId: BOXES.pageId, pageType: BOXES.pageType })
check(
  'адреса запиту несе шлях, сторінку й тип сторінки',
  listed.startsWith('/public/banners?') &&
    listed.includes(`path=${encodeURIComponent(BOXES_PATH)}`) &&
    listed.includes(`pageId=${encodeURIComponent(BOXES.pageId)}`) &&
    listed.includes(`pageType=${encodeURIComponent(BOXES.pageType)}`),
  listed
)
check('без адреси питаємо сам маршрут', publicBannersQuery({}) === '/public/banners')

check('масив — це не відповідь', normalizePublicResolution([]) === null && isPublicResolution([]) === false)
check('рядок — це не відповідь', normalizePublicResolution('ok') === null)
check('об’єкт без місць — це не відповідь', normalizePublicResolution({ banners: {} }) === null)
const empty = normalizePublicResolution({ slots: [], banners: {} })
check('порожня сторінка — це відповідь', empty && empty.slots.length === 0 && Object.keys(empty.banners).length === 0)

const doubled = normalizePublicResolution({
  slots: [
    { slotKey: 'catalog', name: 'Каталог', size: { width: 1240, height: 155 } },
    { slotKey: 'catalog', name: 'Каталог (дубль)', size: { width: 1240, height: 155 } },
  ],
  banners: {
    catalog: { id: 'a', slotKey: 'catalog', imageUrl: '/a.png' },
    catalog_other: { id: 'b', slotKey: 'catalog', imageUrl: '/b.png' },
    home_top: { id: 'c', slotKey: 'home_top', imageUrl: '/c.png' },
    empty_picture: { id: 'd', slotKey: 'catalog', imageUrl: '' },
  },
})
check('два записи одного місця — це одне місце', doubled.slots.length === 1, String(doubled.slots.length))
check(
  'банер лишається тільки у своєму місці й тільки з картинкою',
  Object.keys(doubled.banners).join(',') === 'catalog',
  Object.keys(doubled.banners).join(',')
)
check('місце закрите в панелі — це закрите місце', normalizePublicResolution({
  slots: [{ slotKey: 'catalog', emptyReason: 'slot-closed' }],
  banners: {},
}).slots[0].status === 'disabled')

// ── 2. The records the server will judge ───────────────────────────────────
console.log('\n2. Справжній рендер: банер стоїть там, де його купили')

const image = '/uploads/1796085657389-3f0a8aff.png'
const image2 = '/uploads/1796086325471-ba3ddbeb.png'
const imageHome = '/uploads/1796098124809-10f6e789.png'

const banner = (id, patch = {}) => ({
  id,
  title: `Банер ${id}`,
  pageId: BOXES.pageId,
  pageType: BOXES.pageType,
  pagePath: BOXES_PATH,
  slotKey: 'catalog',
  imageUrl: image,
  imageWidth: 1200,
  imageHeight: 150,
  href: '/catalog?category=boxes',
  price: 900,
  status: 'published',
  enabled: true,
  startsAt: iso(NOW - DAY),
  endsAt: iso(NOW + 5 * DAY),
  sortOrder: 10,
  createdAt: iso(NOW - DAY),
  ...patch,
})

const LIVE = banner('live')
const NEIGHBOUR = banner('neighbour', {
  pageId: SHOES.pageId,
  pageType: SHOES.pageType,
  pagePath: SHOES_PATH,
  imageUrl: '/uploads/1796098363811-00ee210a.png',
})
const HOME_BANNER = banner('home_live', {
  pageId: HOME.pageId,
  pageType: HOME.pageType,
  pagePath: HOME_PATH,
  slotKey: 'home_top',
  imageUrl: imageHome,
  href: '/',
})
const FIRST = banner('first', { slotKey: 'catalog_grid', imageUrl: image2, sortOrder: 1 })
const SECOND = banner('second', { slotKey: 'catalog_grid', sortOrder: 2 })
const HIDDEN = [
  banner('draft', { status: 'draft' }),
  banner('ready', { status: 'ready' }),
  banner('paused', { status: 'paused' }),
  banner('unpublished', { status: 'unpublished' }),
  banner('archived', { archivedAt: iso(NOW - DAY) }),
  banner('scheduled', { startsAt: iso(NOW + DAY), endsAt: iso(NOW + 5 * DAY) }),
  banner('expired', { startsAt: iso(NOW - 5 * DAY), endsAt: iso(NOW - DAY) }),
  banner('unpaid', { paymentStatus: 'unpaid' }),
  banner('no_image', { imageUrl: '' }),
  banner('other_slot', { slotKey: 'home_top' }),
]

const testDb = (rows) => ({
  adBanners: rows,
  adSlots: Array.isArray(db0.adSlots) ? db0.adSlots : [],
  bannerOrders: [],
  adOrders: [],
})

/** The answer the route would give for an address — computed by the real rules. */
function resolutionsFor(rows) {
  const db = testDb(rows)
  const answer = {}
  ;[
    [BOXES_PATH, BOXES],
    [SHOES_PATH, SHOES],
    [HOME_PATH, HOME],
  ].forEach(([path, target]) => {
    answer[path] = resolvePublicBanners(db, { ...target, path })
  })
  return answer
}

// ── The harness ────────────────────────────────────────────────────────────
const dir = mkdtempSync(join(tmpdir(), 'public-mount-'))
const entryPath = join(dir, 'entry.jsx')
const bundlePath = join(dir, 'bundle.mjs')

writeFileSync(
  entryPath,
  `
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import Providers from ${JSON.stringify(at('src/app/providers.jsx'))}
import CatalogPage from ${JSON.stringify(at('src/features/catalog/CatalogPage.jsx'))}
import AdSlotMount from ${JSON.stringify(at('src/components/ads/AdSlotMount.jsx'))}
import { registerSiteRoutes } from ${JSON.stringify(at('src/lib/sitePages.js'))}
import {
  preloadAdSlotBanners,
  refreshAdSlotBanners,
  resetAdSlotBannerCache,
} from ${JSON.stringify(at('src/hooks/useAdSlotBanners.js'))}

registerSiteRoutes(${JSON.stringify(ROUTES)})

// React prints a server-render warning for every <Link>; it is about an effect
// only a browser runs, and this harness renders real pages on the server.
const nativeError = console.error
console.error = (...args) => {
  if (String(args[0]).includes('useLayoutEffect')) return
  nativeError(...args)
}

const DB = ${JSON.stringify(db0)}
/** The route's answers, keyed by the address the client asks about. */
let resolutions = {}
/** How many times the page asked the route, and what it asked. */
export const requests = []

globalThis.fetch = async (url) => {
  const address = String(url)
  if (address.startsWith('/api/public/banners')) {
    requests.push(address)
    const query = address.split('?')[1] || ''
    const path = new URLSearchParams(query).get('path') || ''
    const answer = resolutions[path]
    const body = answer ?? { slots: [], banners: {}, page: {} }
    return { ok: true, status: 200, json: async () => body, text: async () => '' }
  }
  const clean = address.split('?')[0].replace(/^\\/api\\//, '')
  const body = DB[clean] ?? []
  return { ok: true, status: 200, json: async () => body, text: async () => '' }
}

/** Stands on a page of the site — the address in the bar, nothing else. */
export function stand(path) {
  const [pathname, query = ''] = String(path).split('?')
  globalThis.window = { location: { pathname: pathname || '/', search: query ? '?' + query : '' } }
}

/** One page load: nothing held, then one read of the route. */
export async function load(answer) {
  resolutions = answer
  resetAdSlotBannerCache()
  await preloadAdSlotBanners()
}

/** The page asks again — what a screen does after the shop changed. */
export async function refresh(answer) {
  resolutions = answer
  await refreshAdSlotBanners()
}

export function mount(slotKey, variant = 'page') {
  return renderToStaticMarkup(
    React.createElement(MemoryRouter, null, React.createElement(AdSlotMount, { slotKey, variant }))
  )
}

export function page(path) {
  return renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      { initialEntries: [path] },
      React.createElement(Providers, null, React.createElement(CatalogPage))
    )
  )
}
`
)

await build({
  entryPoints: [entryPath],
  bundle: true,
  outfile: bundlePath,
  format: 'esm',
  platform: 'node',
  jsx: 'automatic',
  loader: { '.js': 'jsx', '.jsx': 'jsx' },
  logLevel: 'silent',
  external: ['react', 'react-dom', 'react-dom/server', 'react-router-dom'],
})

const app = await import(pathToFileURL(bundlePath).href)
const images = (html) => (String(html).match(/<img/g) || []).length

// The whole shop, as the owner would have it published.
const rows = [LIVE, NEIGHBOUR, HOME_BANNER, FIRST, SECOND, ...HIDDEN]
const answers = resolutionsFor(rows)

// ── 2a. On its own page, in its own place ─────────────────────────────────
app.stand(BOXES_PATH)
await app.load(answers)

const onBoxes = app.mount('catalog')
check('банер на своїй сторінці малюється', onBoxes.includes(image))
check('підпис «Реклама» на місці', onBoxes.includes('Реклама'))
check('посилання рекламодавця збережене', onBoxes.includes('href="/catalog?category=boxes"'))
check('у місці рівно одна картинка', images(onBoxes) === 1, String(images(onBoxes)))
check('у сусідньому місці цієї ж сторінки банера немає', app.mount('catalog_bottom') === '')
check('місце іншої сторінки на цій сторінці не малюється', app.mount('home_top') === '')

// ── 2b. Nowhere else ──────────────────────────────────────────────────────
app.stand(SHOES_PATH)
await app.load(answers)
const onShoes = app.mount('catalog')
check('на сусідній сторінці банера «Бокси» немає', !onShoes.includes(image), onShoes.slice(0, 120))
check('на сусідній сторінці стоїть її власний банер', onShoes.includes('/uploads/1796098363811-00ee210a.png'))

app.stand(HOME_PATH)
await app.load(answers)
const onHome = app.mount('home_top')
check('банер головної стоїть на головній', onHome.includes(imageHome))
const homeCatalogPlace = app.mount('catalog')
check('місце каталогу на головній не малюється', homeCatalogPlace === '')

// ── 2c. Nothing published is nothing drawn ────────────────────────────────
const hiddenAnswers = resolutionsFor(HIDDEN)
let drawnWhileHidden = 0
for (const path of [BOXES_PATH, SHOES_PATH, HOME_PATH]) {
  app.stand(path)
  await app.load(hiddenAnswers)
  const keys = ['catalog', 'catalog_grid', 'catalog_bottom', 'home_top', 'home_mid', 'home_bottom']
  const drawn = keys.filter((key) => app.mount(key) !== '')
  if (drawn.length) drawnWhileHidden += drawn.length
  check(`«${path}»: нічого не позначене як опубліковане не малюється`, drawn.length === 0, drawn.join(', '))
}
check('жоден відмовлений банер не потрапив на жодну сторінку', drawnWhileHidden === 0)

// ── 2d. One place — one banner ────────────────────────────────────────────
app.stand(BOXES_PATH)
await app.load(resolutionsFor([FIRST, SECOND]))
const grid = app.mount('catalog_grid', 'grid')
check('у місці рівно один банер', images(grid) === 1, String(images(grid)))
check('перемагає порядок власника (менший sortOrder)', grid.includes(image2))
check('другий не накладається поверх першого', !grid.includes(image), 'у розмітці обидві картинки')

// ── 3. The real page ──────────────────────────────────────────────────────
console.log('\n3. Справжня сторінка каталогу')

app.stand(BOXES_PATH)
await app.load(resolutionsFor([LIVE, NEIGHBOUR]))
const catalogBoxes = app.page(BOXES_PATH)
const catalogStripes = (catalogBoxes.match(new RegExp(image, 'g')) || []).length
check('каталог малює свій банер рівно один раз', catalogStripes === 1, String(catalogStripes))
check(
  'каталог не малює банера, купленого для іншого розділу',
  !catalogBoxes.includes('/uploads/1796098363811-00ee210a.png')
)
// A place INSIDE the results grid is drawn after the fourth card, so it needs the
// catalogue's own client-side data — a server render has no list yet. That place
// is therefore covered by mounting the component itself (section 2d), which is
// the same component the page mounts.
note('місце всередині сітки перевірене монтажем компонента (розділ 2d), а не рендером сторінки')

app.stand(SHOES_PATH)
await app.load(resolutionsFor([LIVE, NEIGHBOUR]))
const catalogShoes = app.page(SHOES_PATH)
check('той самий каталог на сусідній адресі банера «Бокси» не малює', !catalogShoes.includes(image))

// ── 4. The owner moves the banner ─────────────────────────────────────────
console.log('\n4. Власник переніс банер в інше місце')

app.stand(BOXES_PATH)
await app.load(answers)
check('до перенесення банер стоїть у «Каталог — зверху»', app.mount('catalog').includes(image))

const moved = rows.map((row) =>
  row.id === 'live' ? { ...row, slotKey: 'catalog_bottom', href: '/catalog' } : row
)
await app.refresh(resolutionsFor(moved))
check('після перенесення — у новому місці', app.mount('catalog_bottom').includes(image))
check('у старому місці його більше немає', app.mount('catalog') === '')

// ── 5. One request per page ───────────────────────────────────────────────
console.log('\n5. Один запит на сторінку')

app.stand(BOXES_PATH)
await app.load(resolutionsFor([LIVE]))
const before = app.requests.length
;['catalog', 'catalog_grid', 'catalog_bottom', 'home_bottom'].forEach((key) => app.mount(key))
check('чотири місця коштують одного звернення', app.requests.length === before, String(app.requests.length - before))
const lastRequest = app.requests[app.requests.length - 1] || ''
check(
  'запит несе адресу, сторінку й тип сторінки',
  lastRequest.includes(`path=${encodeURIComponent(BOXES_PATH)}`) &&
    lastRequest.includes(`pageId=${encodeURIComponent(BOXES.pageId)}`) &&
    lastRequest.includes('pageType='),
  lastRequest
)

// ── 6. The page never decides a status on its own ─────────────────────────
console.log('\n6. Рішення ухвалює сервер, а не сторінка')

const hookSource = read('src/hooks/useAdSlotBanners.js')
const mountSource = read('src/components/ads/AdSlotMount.jsx')
check('сторінка питає саме публічний маршрут', /fetchPublicBanners/.test(hookSource))
check('і не вирішує сама, чи банер живий, крім годинника', /isBannerLive/.test(hookSource))
check('монтаж малює лише те, що дав `bannerFor`', /bannerFor\(slotKey\)/.test(mountSource))
check(
  'вирішувати статус у компоненті немає чим',
  !/bannerStatus\(|isBannerLive\(/.test(mountSource),
  'AdSlotMount не має власного правила статусу'
)

// ── The result ────────────────────────────────────────────────────────────
console.log(
  failures
    ? `\n${failures} перевірок не пройдено.`
    : '\nУсі перевірки пройдено: банер стоїть на своїй сторінці, у своєму місці, по одному.'
)
if (failures) process.exitCode = 1
