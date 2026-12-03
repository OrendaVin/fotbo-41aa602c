// ── ПУБЛІКАЦІЯ БАНЕРА НА СТОРІНЦІ — ПРИЙМАЛЬНА ПЕРЕВІРКА ──────────────────
//
//   node scripts/banner-publication-window-check.mjs
//
// Завдання №2, частина 7. Попередні кроки довели форму: сторінку, місце, розмір,
// файл, три екрани, ціну, дати й чернетку. Ця перевірка про ТЕ, ЩО БАЧИТЬ
// ВІДВІДУВАЧ після натискання «Опублікувати», і про дві обіцянки, які легко
// порушити непомітно:
//
//   1. ОДИН БАНЕР — ОДНЕ МІСЦЕ ОДНІЄЇ СТОРІНКИ. Опублікований банер малюється
//      рівно там, де його продали: на обраній сторінці, в обраному місці, з
//      обраним посиланням. На сусідній сторінці його немає, в сусідньому місці
//      тієї самої сторінки — теж.
//
//   2. СТРОК ВЕДЕ САМ. Банер із датою початку в майбутньому не видно до цієї
//      дати; після дати завершення він зникає без жодної дії власника; пауза,
//      зняття й чернетка не показуються ніколи. Усе — тими самими правилами
//      (src/lib/bannerSchedule.js), які читають панель, сторінка й сервер.
//
//   3. ОДИН ФАЙЛ — ТРИ ЕКРАНИ. Місце задає пропорцію, сторінка малює файл у неї
//      `object-contain`: нічого не обрізано й не розтягнуто, а смуга ніколи не
//      ширша за екран (жодної горизонтальної прокрутки).
//
//   4. ПРОДАНО — ОТЖЕ НАМАЛЬОВАНО. Кожне місце, яке панель пропонує на сторінці,
//      ця сторінка справді монтує. Місце, яке продається і не малюється ніколи,
//      — це оплачена обіцянка, якої немає на екрані (саме тому «Тарифи» дістали
//      верхнє місце, сітка каталогу — підстрахувальне місце на короткому списку,
//      а сторінки замовлення банера перестали продавати рекламу взагалі).
//
// Перевірка складається з трьох шарів:
//
//   A. ПРАВИЛА (чисті, без сервера) — `bannersForTarget` на справжніх місцях із
//      db.json: розклад, сторінка, стан, одне місце — один банер.
//   B. ЩО НАМАЛЬОВАНО (esbuild + react-dom/server, справжні компоненти):
//      `AdSlotMount` на сторінці й не на сторінці, `AdSlot` головної, геометрія
//      трьох екранів у самому HTML.
//   C. ЖИВИЙ СЕРВЕР (справжні маршрути, окремий порт): вхід у панель, загрузка
//      файла через двері банера, публікація, показ, пауза, відновлення, зняття,
//      строк, що минув, і прибирання за собою.
//
// db.json копіюється перед запуском і повертається назад байт у байт: у базі
// власника не лишається жодного тестового рядка.

import { spawn } from 'node:child_process'
import { mkdtempSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { build } from 'esbuild'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(ROOT)

const PORT = process.env.CHECK_PORT || String(6900 + Math.floor(Math.random() * 90))
const BASE = `http://127.0.0.1:${PORT}`
const DB_PATH = 'db.json'
const BACKUP = readFileSync(DB_PATH, 'utf8')
const CONFIG = JSON.parse(readFileSync('admin.config.json', 'utf8'))

/** The mark every row this check creates carries, so the restore can prove it. */
const MARK = 'Перевірка публікації'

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

const sleep = (ms) => new Promise((done) => setTimeout(done, ms))
const url = (file) => pathToFileURL(resolve(ROOT, file)).href

const MINUTE = 60 * 1000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR
const NOW = Date.now()

const db = JSON.parse(BACKUP)

const { AD_SLOT_KEYS, buildAdSlotRegistry } = await import(url('src/lib/adSlotRegistry.js'))
const registry = buildAdSlotRegistry({ rows: Array.isArray(db.adSlots) ? db.adSlots : [] })
const slotOf = (key) => registry.slots.find((slot) => slot.key === key) || null

const { bannersForTarget, bannerStatus } = await import(url('src/lib/bannerSchedule.js'))
const { displaySizes, slotSizeOf } = await import(url('src/lib/bannerSize.js'))

// ── A. Стартові дані ───────────────────────────────────────────────────────

const iso = (ms) => new Date(ms).toISOString()

/** Один рекламодавців рядок — у тій формі, у якій його зберігає сервер. */
const banner = (over = {}) => ({
  id: 'check-banner',
  title: MARK,
  slotKey: 'catalog',
  pageId: 'catalog',
  pageType: 'catalog',
  pagePath: '/catalog',
  pageLabel: 'Каталог',
  imageUrl: '/uploads/check-publication.png',
  imageWidth: 1240,
  imageHeight: 155,
  href: '/catalog?category=boxes',
  status: 'published',
  enabled: true,
  startsAt: iso(NOW - HOUR),
  endsAt: iso(NOW + 7 * DAY),
  sortOrder: 1,
  ...over,
})

/** Три сторінки, на яких ця перевірка показує різницю. */
const TARGET = {
  catalog: { pageId: 'catalog', pageType: 'catalog', path: '/catalog' },
  home: { pageId: 'home', pageType: 'home', path: '/' },
  boxes: { pageId: 'catalog-category-boxes', pageType: 'category', path: '/catalog?category=boxes' },
}

const liveIn = (rows, target, now = NOW) => bannersForTarget(rows, target, now)
const keysOf = (map) => Object.keys(map).sort().join(',')

// ── B. Правила: сторінка, місце, строк ─────────────────────────────────────

console.log('\nA. Сторінка, місце й строк — що з цього бачить відвідувач')

const running = liveIn([banner()], TARGET.catalog)
check('банер, що йде просто зараз, стоїть у своєму місці', keysOf(running) === 'catalog', keysOf(running))
check('на сусідній сторінці його немає', keysOf(liveIn([banner()], TARGET.home)) === '')
check(
  'на сторінці категорії його теж немає — продано саме «Каталог»',
  keysOf(liveIn([banner()], TARGET.boxes)) === ''
)
check(
  'і в сусідньому місці тієї самої сторінки його немає',
  !liveIn([banner()], TARGET.catalog).catalog_grid &&
    !liveIn([banner()], TARGET.catalog).catalog_bottom
)

const family = liveIn(
  [banner({ pageId: 'type:category', pagePath: '', slotKey: 'catalog' })],
  TARGET.boxes
)
check(
  'банер на весь тип сторінок показується на кожній сторінці цього типу',
  Boolean(family.catalog),
  keysOf(family)
)
check(
  'але не перетікає на сторінки іншого типу',
  keysOf(liveIn([banner({ pageId: 'type:listing', pagePath: '', slotKey: 'catalog' })], TARGET.boxes)) === ''
)

const future = liveIn([banner({ startsAt: iso(NOW + 2 * HOUR) })], TARGET.catalog)
check('банер із датою початку в майбутньому ще не видно', keysOf(future) === '', keysOf(future))
const afterStart = liveIn([banner({ startsAt: iso(NOW + 2 * HOUR) })], TARGET.catalog, NOW + 2 * HOUR + MINUTE)
check('і з’являється сам, коли ця дата настає', Boolean(afterStart.catalog), keysOf(afterStart))

const over = liveIn([banner({ endsAt: iso(NOW - MINUTE) })], TARGET.catalog)
check(
  'після дати завершення банер зникає сам, без жодної дії власника',
  keysOf(over) === '',
  keysOf(over)
)
check(
  'і панель називає це «строк минув»',
  bannerStatus(banner({ endsAt: iso(NOW - MINUTE) }), NOW) === 'expired',
  bannerStatus(banner({ endsAt: iso(NOW - MINUTE) }), NOW)
)

const offStates = [
  ['чернетка', { status: 'draft', enabled: false }],
  ['на паузі', { status: 'paused', enabled: false }],
  ['знятий з публікації', { status: 'unpublished', enabled: false }],
  ['без файла', { imageUrl: '' }],
]
offStates.forEach(([label, over]) => {
  const map = liveIn([banner(over)], TARGET.catalog)
  check(`${label} — на сторінці не показується`, keysOf(map) === '', keysOf(map))
})

const two = liveIn(
  [banner({ id: 'check-b', title: 'Другий', sortOrder: 5 }), banner({ id: 'check-a', sortOrder: 2 })],
  TARGET.catalog
)
check(
  'в одному місці — один банер, і це той, що вище в порядку власника',
  two.catalog?.id === 'check-a',
  two.catalog?.id
)

// ── C. Один файл — три екрани ──────────────────────────────────────────────

console.log('\nB. Один файл на трьох екранах — пропорція, а не обрізання')

const place = slotOf('content_top')
const placeSize = slotSizeOf(place)
const boxes = displaySizes(placeSize)

check(
  'місце задає свій макет (ширина × висота), а не файл',
  placeSize.width > 0 && placeSize.height > 0,
  `${placeSize.width} × ${placeSize.height}`
)
check(
  'на телефоні смуга не ширша за екран',
  boxes.mobile.width <= 360 && boxes.tablet.width <= 768 && boxes.desktop.width <= placeSize.width,
  `${boxes.desktop.width} / ${boxes.tablet.width} / ${boxes.mobile.width}`
)
const proportion = (box) => box.width / box.height
check(
  'усі три екрани зберігають ту саму пропорцію — файл не розтягнуто',
  [boxes.tablet, boxes.mobile].every(
    (box) => Math.abs(proportion(box) - proportion(boxes.desktop)) < 0.06
  ),
  [boxes.desktop, boxes.tablet, boxes.mobile].map((box) => proportion(box).toFixed(2)).join(' / ')
)
check(
  'висота завжди виводиться з ширини (жодного «стиснутого» екрана)',
  [boxes.desktop, boxes.tablet, boxes.mobile].every(
    (box) => Math.abs(box.height - Math.round((box.width * placeSize.height) / placeSize.width)) <= 2
  )
)

// ── D. Те, що намальовано ──────────────────────────────────────────────────

console.log('\nC. Що намальовано (справжні компоненти, react-dom/server)')

const bundleDir = mkdtempSync(join(tmpdir(), 'publication-window-'))
const entry = join(bundleDir, 'entry.jsx')
const bundleFile = resolve(ROOT, 'tmp/.banner-publication-window-bundle.mjs')
writeFileSync(
  entry,
  `
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import AdSlotMount from ${JSON.stringify(resolve(ROOT, 'src/components/ads/AdSlotMount.jsx'))}
import AdSlot from ${JSON.stringify(resolve(ROOT, 'src/features/home/AdSlot.jsx'))}
import { registerSiteRoutes } from ${JSON.stringify(resolve(ROOT, 'src/lib/sitePages.js'))}
import {
  preloadAdSlotBanners,
  resetAdSlotBannerCache,
} from ${JSON.stringify(resolve(ROOT, 'src/hooks/useAdSlotBanners.js'))}

// The addresses the site really opens (src/app/router.jsx). The site identifies
// a page by its address, and an address nobody registered cannot answer «which
// page am I» — so the harness registers the ones this check stands on.
registerSiteRoutes([
  { path: '/', page: { type: 'home', name: 'Головна сторінка' } },
  { path: '/catalog', page: { type: 'catalog', name: 'Каталог', search: true } },
  { path: '/tariffs', page: { type: 'content', name: 'Тарифи та просування' } },
])

export async function draw({ key, variant = 'page', path, search = '' }) {
  globalThis.window = { location: { pathname: path, search } }
  resetAdSlotBannerCache()
  await preloadAdSlotBanners()
  const html = renderToStaticMarkup(
    React.createElement(MemoryRouter, null, React.createElement(AdSlotMount, { slotKey: key, variant }))
  )
  delete globalThis.window
  return html
}

/** The front page's own place: the block passes the banner the feed answered. */
export function homePlace({ slotKey, banner }) {
  return renderToStaticMarkup(
    React.createElement(MemoryRouter, null, React.createElement(AdSlot, { slotKey, banner }))
  )
}
`
)

await build({
  entryPoints: [entry],
  bundle: true,
  outfile: bundleFile,
  platform: 'node',
  format: 'esm',
  jsx: 'automatic',
  packages: 'external',
  logLevel: 'silent',
  define: { 'process.env.NODE_ENV': '"production"' },
})

/** The native fetch, kept before the stub below replaces it. */
const nativeFetch = globalThis.fetch.bind(globalThis)
let served = { banners: [], slots: Array.isArray(db.adSlots) ? db.adSlots : [] }

globalThis.fetch = async (input, init) => {
  const address = String(input)
  if (!address.startsWith('/')) return nativeFetch(address, init)
  const collection = address.split('?')[0].replace(/^\/api\//, '')
  const body = collection === 'adBanners' ? served.banners : collection === 'adSlots' ? served.slots : []
  return { ok: true, status: 200, json: async () => body, text: async () => '' }
}

const ui = await import(`${pathToFileURL(bundleFile).href}?t=${Date.now()}`)

/**
 * A render without React's server-side «useLayoutEffect does nothing» warning.
 *
 * Every component here is real, and the warning is about an effect that only a
 * browser runs — it says nothing about the markup this check reads. Silencing
 * exactly that line keeps the report readable; any other error still prints.
 */
const quiet = async (fn) => {
  const original = console.error
  console.error = (...args) => {
    if (String(args[0] || '').includes('useLayoutEffect does nothing')) return
    original(...args)
  }
  try {
    return await fn()
  } finally {
    console.error = original
  }
}
const draw = (options) => quiet(() => ui.draw(options))
const drawHome = (options) => quiet(() => ui.homePlace(options))

served = { banners: [banner()], slots: db.adSlots }
const onCatalog = await draw({ key: 'catalog', path: '/catalog' })
const onHome = await draw({ key: 'catalog', path: '/' })
const onBoxes = await draw({ key: 'catalog', path: '/catalog', search: '?category=boxes' })
const inOtherPlace = await draw({ key: 'catalog_grid', variant: 'grid', path: '/catalog' })

check('на своїй сторінці банер намальовано', onCatalog.includes('/uploads/check-publication.png'))
check('посилання банера веде туди, куди його задав власник', onCatalog.includes('href="/catalog?category=boxes"'))
check('підпис «Реклама» на місці — відвідувач бачить, що це реклама', onCatalog.includes('Реклама'))
check('на іншій сторінці не намальовано нічого', onHome === '', onHome.slice(0, 120))
check('на сторінці категорії — теж нічого', onBoxes === '', onBoxes.slice(0, 120))
check('у сусідньому місці тієї самої сторінки — нічого', inOtherPlace === '', inOtherPlace.slice(0, 120))

check(
  'смуга ніколи не ширша за екран: три обмеження з місця стоять у розмітці',
  onCatalog.includes('--ad-w-mobile:') && onCatalog.includes('max-w-(--ad-w-mobile)')
)
check(
  'файл малюється `object-contain` — без обрізання й без розтягування',
  onCatalog.includes('object-contain') && !onCatalog.includes('object-cover')
)
check(
  'пропорція кадру взята з місця, а не з файла',
  onCatalog.includes(`aspect-ratio:${placeSize.width} / ${placeSize.height}`),
  (onCatalog.match(/aspect-ratio:[^"]+/) || [''])[0]
)
check(
  'ширина й висота картинки в розмітці — розмір місця (без стрибків верстки)',
  onCatalog.includes(`width="${placeSize.width}"`) && onCatalog.includes(`height="${placeSize.height}"`)
)
check('жодної горизонтальної прокрутки не закладено: `max-w-full` у картинки', onCatalog.includes('max-w-full'))

// The front page's own two places draw from the feed's card, not from the raw row.
const homeBanner = { id: 'home-check', slotKey: 'home_top', title: MARK, imageUrl: '/uploads/check-home.png', href: '/tariffs' }
const homeHtml = await drawHome({ slotKey: 'home_top', banner: homeBanner })
check('головна малює банер свого місця', homeHtml.includes('/uploads/check-home.png'))
check(
  'коли на головній немає оплаченого банера — не малюється нічого',
  (await drawHome({ slotKey: 'home_top', banner: null })) === ''
)

// ── E. Продано — отже намальовано ──────────────────────────────────────────

console.log('\nD. Кожне продане місце справді малюється своєю сторінкою')

const read = (file) => readFileSync(file, 'utf8')
const mountsIn = (file) => [...read(file).matchAll(/slotKey="([a-z_]+)"/g)].map((match) => match[1])

const SALES = {
  'src/features/catalog/CatalogPage.jsx': ['catalog', 'catalog_grid', 'catalog_bottom'],
  'src/features/home/HomePage.jsx': ['home_bottom'],
  'src/features/product/ProductDetailPage.jsx': ['listing_inline'],
  'src/features/sellers/SellersPage.jsx': ['shop_top', 'shop_bottom'],
  'src/features/sellers/SellerProfilePage.jsx': ['shop_top', 'shop_bottom'],
  'src/features/jobs/JobsPage.jsx': ['content_top', 'content_bottom'],
  'src/features/jobs/JobDetailPage.jsx': ['content_top', 'content_bottom'],
  'src/features/faq/FaqPage.jsx': ['content_top', 'content_bottom'],
  'src/features/page/InfoPage.jsx': ['content_top', 'content_bottom'],
  'src/features/articles/ArticlesPage.jsx': ['content_top', 'content_bottom'],
  'src/features/articles/ArticlePage.jsx': ['content_top', 'content_bottom'],
  'src/features/tariffs/TariffsPage.jsx': ['content_top', 'content_bottom'],
}

Object.entries(SALES).forEach(([file, keys]) => {
  const mounted = mountsIn(file)
  const missing = keys.filter((key) => !mounted.includes(key))
  check(`${file.split('/').pop()} монтує ${keys.join(', ')}`, missing.length === 0, missing.join(', '))
})

// The front page's two upper places are blocks of the page: `<AdSlot>` reads
// their key from the block's settings, so the key appears as a default rather
// than as a `slotKey="…"` attribute. Both are checked as text, because a place
// the composer never hands over is a place that is sold and never drawn.
const homeSource = read('src/features/home/HomePage.jsx')
check(
  'головна складає верхнє й середнє місце своїми блоками',
  homeSource.includes("'home_top'") && homeSource.includes("'home_mid'")
)
check(
  '«Тарифи» малюють верхнє місце інформаційних сторінок — його панель продає',
  mountsIn('src/features/tariffs/TariffsPage.jsx').includes('content_top')
)
check(
  'сітка каталогу має підстрахувальне місце на короткому списку',
  mountsIn('src/features/catalog/CatalogPage.jsx').filter((key) => key === 'catalog_grid').length === 2
)
check(
  'сторінки замовлення банера рекламу не продають — це кроки замовлення',
  /path: '\/advertising\/product-banner',[\s\S]{0,400}?type: 'service'/.test(read('src/app/router.jsx')) &&
    /path: '\/advertising\/order-status',[\s\S]{0,400}?type: 'service'/.test(read('src/app/router.jsx'))
)
const mountedKeys = new Set([
  ...Object.values(SALES).flat(),
  // Composed by the front page itself (checked above).
  'home_top',
  'home_mid',
])
const unmounted = AD_SLOT_KEYS.filter((key) => key !== 'sidebar' && !mountedKeys.has(key))
check('немає місця, яке панель продає, а жодна сторінка не малює', unmounted.length === 0, unmounted.join(', '))

// ── F. Живий сервер: публікація → показ → строк ────────────────────────────

console.log('\nE. Живий сервер: публікація, показ, пауза, строк')

const request = async (path, { token = '', method = 'GET', body = null } = {}) => {
  const response = await nativeFetch(`${BASE}/api${path}`, {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  return { status: response.status, body: await response.json().catch(() => null) }
}

const server = spawn(process.execPath, ['server.js'], {
  env: { ...process.env, PORT, TELEGRAM_DISABLE: '1', NODE_ENV: 'production' },
  stdio: ['ignore', 'ignore', 'ignore'],
})

/** The picture this check uploads, so it can delete it again afterwards. */
let uploadedFile = ''

try {
  let up = false
  for (let attempt = 0; attempt < 80 && !up; attempt += 1) {
    await sleep(250)
    try {
      const ping = await nativeFetch(`${BASE}/api/adSlots`)
      up = ping.ok
    } catch {
      up = false
    }
  }
  check('сервер піднявся', up)

  const captcha = await request('/captcha')
  const login = await request('/admin/login', {
    method: 'POST',
    body: { password: CONFIG.password, captchaId: captcha.body?.id, captchaAnswer: '1' },
  })
  const token = login.body?.token || ''
  check('адмінський токен отримано', Boolean(token), `код ${login.status}`)

  // The upload goes through the banner's own door — the same one the form uses.
  const picture = readFileSync('public/uploads/1796080738704-278761fb.png')
  const form = new FormData()
  form.append('file', new Blob([picture], { type: 'image/png' }), 'publication-check.png')
  const uploadResponse = await nativeFetch(`${BASE}/api/banner-form/image`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  })
  const upload = await uploadResponse.json().catch(() => null)
  // The stored path is what the site serves (`/uploads/…`); the file on disk
  // lives under `public/`, and that is what has to be deleted again.
  uploadedFile = upload?.url ? `public${String(upload.url).startsWith('/') ? '' : '/'}${upload.url}` : ''
  check('файл банера завантажено', uploadResponse.status === 201 && Boolean(upload?.url), JSON.stringify(upload).slice(0, 160))

  const create = (over = {}) =>
    request('/banner-form/banners', {
      token,
      method: 'POST',
      body: {
        title: MARK,
        pageId: 'catalog',
        pageType: 'catalog',
        pagePath: '/catalog',
        pageLabel: 'Каталог',
        slotKey: 'catalog',
        imageUrl: upload?.url,
        imageWidth: upload?.width,
        imageHeight: upload?.height,
        href: '/catalog?category=boxes',
        startsAt: new Date(Date.now() - HOUR).toISOString(),
        endsAt: new Date(Date.now() + 7 * DAY).toISOString(),
        ...over,
      },
    })

  const published = await create({ publish: true })
  const row = published.body?.banner || null
  check('банер опубліковано', published.status === 201, JSON.stringify(published.body).slice(0, 200))
  check(
    'він зберігся зі своєю сторінкою, місцем і строком',
    row?.pageId === 'catalog' &&
      row?.slotKey === 'catalog' &&
      row?.enabled !== false &&
      Boolean(row?.startsAt) &&
      Boolean(row?.endsAt),
    `${row?.pageId} · ${row?.slotKey} · ${row?.status}`
  )
  check(
    'і панель називає його чинним, а не чернеткою',
    ['published', 'active'].includes(row?.status),
    String(row?.status)
  )

  // What the visitor's browser really reads — no token at all.
  const publicRows = await request('/adBanners')
  check(
    'сторінка читає його без входу в панель',
    Array.isArray(publicRows.body) && publicRows.body.some((one) => one.id === row?.id),
    `${publicRows.status} · ${Array.isArray(publicRows.body) ? publicRows.body.length : '—'}`
  )

  const drawLive = async (path = '/catalog', search = '') => {
    served = {
      banners: Array.isArray(publicRows.body) ? publicRows.body : [],
      slots: Array.isArray(db.adSlots) ? db.adSlots : [],
    }
    return draw({ key: 'catalog', variant: 'page', path, search })
  }
  const drawn = await drawLive()
  check('на обраній сторінці він справді намальований', drawn.includes(upload?.url || 'ні'), drawn.slice(0, 120))
  check('на сусідній сторінці його немає', (await drawLive('/')) === '')

  const pause = await request(`/banner-form/banners/${row?.id}/actions/pause`, { token, method: 'POST', body: {} })
  check('пауза прийнята', pause.status === 200 && pause.body?.banner?.status === 'paused', String(pause.status))
  const pausedRows = await request('/adBanners')
  const pausedDrawn = await (async () => {
    served = { banners: pausedRows.body || [], slots: db.adSlots }
    return draw({ key: 'catalog', path: '/catalog' })
  })()
  check('після паузи його немає на сторінці', pausedDrawn === '', pausedDrawn.slice(0, 120))

  const resume = await request(`/banner-form/banners/${row?.id}/actions/resume`, { token, method: 'POST', body: {} })
  check(
    'відновлення прийняте',
    resume.status === 200 && resume.body?.banner?.enabled !== false && resume.body?.banner?.status !== 'paused',
    `${resume.status} · ${resume.body?.banner?.status}`
  )
  const resumedRows = await request('/adBanners')
  const resumedDrawn = await (async () => {
    served = { banners: resumedRows.body || [], slots: db.adSlots }
    return draw({ key: 'catalog', path: '/catalog' })
  })()
  check('після відновлення він знову на сторінці', resumedDrawn.includes(upload?.url || 'ні'))

  // ── The clock, not the owner ────────────────────────────────────────────
  //
  // The window really runs out here: a banner is sold for five seconds, drawn
  // while they last, and gone afterwards with nobody touching it. The panel is
  // NOT allowed to be told about it in this test — the storefront must reach
  // its own answer, because in real life nobody sweeps anything at midnight.
  //
  // The place is freed first (the first banner is paused again), so what the
  // page draws can only be the banner whose window is being measured.
  await request(`/banner-form/banners/${row?.id}/actions/pause`, { token, method: 'POST', body: {} })
  const cleared = await request('/adBanners')
  served = { banners: cleared.body || [], slots: db.adSlots }
  check('місце звільнено — сторінка порожня', (await draw({ key: 'catalog', path: '/catalog' })) === '')

  const ticking = await create({
    title: `${MARK} — строк`,
    startsAt: new Date(Date.now() - 2 * HOUR).toISOString(),
    endsAt: new Date(Date.now() + 5 * 1000).toISOString(),
    publish: true,
  })
  const tickingRow = ticking.body?.banner || null
  check('банер з коротким строком опубліковано', ticking.status === 201, JSON.stringify(ticking.body).slice(0, 160))

  const liveNow = await request('/adBanners')
  served = { banners: liveNow.body || [], slots: db.adSlots }
  const whileRunning = await draw({ key: 'catalog', path: '/catalog' })
  check(
    'поки строк іде — він на сторінці',
    whileRunning.includes('строк') && whileRunning.includes(upload?.url || 'ні'),
    whileRunning.slice(0, 120)
  )

  await sleep(6000)

  const liveAfter = await request('/adBanners')
  served = { banners: liveAfter.body || [], slots: db.adSlots }
  const afterEnd = await draw({ key: 'catalog', path: '/catalog' })
  check('коли строк минув — на сторінці його вже немає', afterEnd === '', afterEnd.slice(0, 160))

  const listed = await request('/banner-form/banners', { token })
  const expiredRow = (listed.body?.banners || []).find((one) => one.id === tickingRow?.id)
  check(
    'панель називає це «Строк минув»',
    expiredRow?.status === 'expired',
    `${expiredRow?.status} · ${listed.status}`
  )
  await request(`/banner-form/banners/${tickingRow?.id}/actions/unpublish`, { token, method: 'POST', body: {} })

  const unpublish = await request(`/banner-form/banners/${row?.id}/actions/unpublish`, {
    token,
    method: 'POST',
    body: {},
  })
  check(
    'зняття з публікації зберігає дані й історію',
    unpublish.status === 200 && unpublish.body?.banner?.status === 'unpublished' && Boolean(unpublish.body?.banner?.imageUrl),
    String(unpublish.status)
  )
  const history = await request(`/banner-form/banners/${row?.id}/history`, { token })
  const actions = (history.body?.history || []).map((entry) => entry.action)
  check(
    'в історії — кожен крок: створено, пауза, відновлено, знято',
    ['created', 'pause', 'resume', 'unpublish'].every((action) => actions.includes(action)),
    actions.join(',') || 'порожньо'
  )

  // The front page's own place: published for «Головна», drawn in `home_top`.
  const homeRow = await create({
    publish: true,
    pageId: 'home',
    pageType: 'home',
    pagePath: '/',
    pageLabel: 'Головна сторінка',
    slotKey: 'home_top',
    href: '/tariffs',
  })
  check('банер для головної опубліковано', homeRow.status === 201, JSON.stringify(homeRow.body).slice(0, 160))
  const feed = await request('/home')
  const feedPlace = feed.body?.ads?.banners || {}
  check(
    'головна отримує його саме в своєму місці',
    feedPlace.home_top?.id === homeRow.body?.banner?.id || feedPlace.home_top?.imageUrl === upload?.url,
    JSON.stringify(Object.keys(feedPlace))
  )
  check(
    'і не в сусідньому місці головної',
    !feedPlace.home_bottom || feedPlace.home_bottom?.imageUrl !== upload?.url,
    JSON.stringify(feedPlace.home_bottom || null)
  )
  const homeHtml = await drawHome({ slotKey: 'home_top', banner: feedPlace.home_top })
  check('головна малює цей банер своїм компонентом', homeHtml.includes(upload?.url || 'ні'))

  // The whole shop is untouched by this check.
  const restored = JSON.parse(readFileSync(DB_PATH, 'utf8'))
  const myRows = (restored.adBanners || []).filter((one) => String(one.title || '').startsWith(MARK))
  note(`тестових банерів у базі: ${myRows.length}`)
} catch (error) {
  failures += 1
  console.log(`  ✗ перевірка впала: ${error?.message || error}`)
  console.log(error?.stack || '')
} finally {
  server.kill('SIGTERM')
  await sleep(400)
  writeFileSync(DB_PATH, BACKUP)
  if (uploadedFile) {
    try {
      unlinkSync(uploadedFile)
    } catch {
      /* already gone */
    }
  }
  globalThis.fetch = nativeFetch
}

// The owner's base comes back exactly as it was — not «a similar one».
const after = readFileSync(DB_PATH, 'utf8')
check('db.json повернуто байт у байт', after === BACKUP)
const leftovers = (JSON.parse(after).adBanners || []).filter((one) => String(one.title || '').startsWith(MARK))
check('у базі власника не лишилося жодного тестового банера', leftovers.length === 0, String(leftovers.length))

console.log(failures ? `\n✗ не пройдено перевірок: ${failures}` : '\n✓ усі перевірки пройдено')
process.exit(failures ? 1 : 0)
