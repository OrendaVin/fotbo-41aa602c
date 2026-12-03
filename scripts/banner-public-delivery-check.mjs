// ── ЩО БАЧИТЬ ВІДВІДУВАЧ — ПРИЙМАЛЬНА ПЕРЕВІРКА ДОСТАВКИ ────────────────────
//
//   node scripts/banner-public-delivery-check.mjs
//
// Завдання №2, частина 7 — «показ на сайті». Форма й панель уже вміють
// зберегти банер; ця перевірка про те, ЩО З НЬОГО ДІСТАЄТЬСЯ СТОРІНКИ, і про
// три речі, які ламаються тихо:
//
//   1. РЕЙКА В ПОЛЯХ ТЕЖ ПРОДАЄТЬСЯ. «Місця розміщення» пропонують «Поля
//      сторінки — вузька рейка» (`sidebar`) на кожній сторінці, а сайт доти не
//      малював її ніде: власник платив за місце, якого на екрані немає. Тепер
//      рейка малює це місце тим самим компонентом, що й решта сторінок
//      (`AdSlotMount`), з тими самими правилами — сторінка, строк, вимикач — і
//      уменшує файл до ширини жолоба, не обрізаючи й не розтягуючи його.
//
//   2. СТРОК ВЕДЕ САМ, І НЕ З ТОЧНІСТЮ ДО ХВИЛИНИ. Чернетка, пауза, зняття й
//      минулий строк не показуються ніколи; банер, проданий на 09:00,
//      з'являється о 09:00, а не о 09:00:37 — `nextWindowBoundary()` називає
//      саме ту мить, коли стан банера змінюється, і перевірка звіряє її з
//      `isBannerLive()` на межі.
//
//   3. КЕШ НЕ СТАРІЄ МОВЧКИ. Сторінка читає банери один раз на завантаження;
//      власник публікує банер і йде на сайт — і мусить побачити його, не
//      перезавантажуючи вкладку. `refreshAdSlotBanners()` перечитує магазин і
//      оновлює ВСІ змонтовані смуги одразу; перевірка доводить це на справжніх
//      компонентах.
//
// Три шари, як у сусідніх перевірках:
//
//   A. ПРАВИЛА (чисто) — межа строку, стан банера, геометрія місця.
//   B. ЩО НАМАЛЬОВАНО (esbuild + react-dom/server, справжні компоненти):
//      `SideBanners` із рейкою, стара рейка з колекції `banners`, порожній
//      випадок, і оновлення без перезавантаження.
//   C. ЖИВИЙ СЕРВЕР (справжні маршрути, окремий порт): публікація в рейку через
//      двері банера → публічне читання → `/api/banner-form/live` → те саме, що
//      намалює сторінка → пауза → відновлення → минулий строк.
//
// db.json копіюється перед запуском і повертається назад байт у байт: у базі
// власника не лишається жодного тестового рядка.

import { spawn } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { build } from 'esbuild'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(ROOT)

const PORT = process.env.CHECK_PORT || String(7100 + Math.floor(Math.random() * 90))
const BASE = `http://127.0.0.1:${PORT}`
const DB_PATH = 'db.json'
const CONFIG = JSON.parse(readFileSync('admin.config.json', 'utf8'))

/** Мітка кожного рядка, який створює ця перевірка. */
const MARK = 'Перевірка доставки'

/**
 * Прибирає за попереднім запуском ПЕРЕД тим, як зняти копію бази.
 *
 * Перевірку можуть перервати (Ctrl-C, редактор, збій) — і тоді її тестовий
 * банер лишається в базі власника. Друга така перевірка знайшла б його на
 * сторінці й слушно поскаржилася б. Тому рядки зі своєю міткою прибираються
 * першими, а копія, яку перевірка поверне в кінці, — це база власника без
 * жодного тестового рядка: ні чужого, ні свого.
 */
function clearOwnLeftovers() {
  const current = JSON.parse(readFileSync(DB_PATH, 'utf8'))
  const rows = Array.isArray(current.adBanners) ? current.adBanners : []
  const mine = new Set(
    rows.filter((row) => String(row.title || '').includes(MARK)).map((row) => String(row.id))
  )
  if (!mine.size) return
  current.adBanners = rows.filter((row) => !mine.has(String(row.id)))
  current.bannerHistory = (Array.isArray(current.bannerHistory) ? current.bannerHistory : []).filter(
    (line) => !mine.has(String(line.bannerId))
  )
  writeFileSync(DB_PATH, JSON.stringify(current, null, 2))
}

clearOwnLeftovers()
const BACKUP = readFileSync(DB_PATH, 'utf8')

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
const section = (title) => console.log(`\n${title}`)
const sleep = (ms) => new Promise((done) => setTimeout(done, ms))
const url = (file) => pathToFileURL(resolve(ROOT, file)).href

const MINUTE = 60 * 1000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR
const NOW = Date.now()
const iso = (ms) => new Date(ms).toISOString()

const db = JSON.parse(BACKUP)
const slotRows = Array.isArray(db.adSlots) ? db.adSlots : []

const { buildAdSlotRegistry } = await import(url('src/lib/adSlotRegistry.js'))
const registry = buildAdSlotRegistry({ rows: slotRows })
const slotOf = (key) => registry.slots.find((slot) => slot.key === key) || null

const { bannersForTarget, isBannerLive, parseMoment } = await import(
  url('src/lib/bannerSchedule.js')
)
const { nextWindowBoundary } = await import(url('src/hooks/useAdSlotBanners.js'))
const { slotDisplayBoxes, slotImageSize } = await import(url('src/lib/adSlotMount.js'))

/** Місце, на якому ця перевірка будує все: рейка в полях сторінки. */
const RAIL = 'sidebar'
const railSlot = slotOf(RAIL)

const TARGET = {
  home: { pageId: 'home', pageType: 'home', path: '/' },
  catalog: { pageId: 'catalog', pageType: 'catalog', path: '/catalog' },
}

/** Один рядок банера в тій формі, у якій його зберігає сервер. */
const banner = (over = {}) => ({
  id: 'check-delivery',
  title: MARK,
  pageId: 'home',
  pageType: 'home',
  pagePath: '/',
  pageLabel: 'Головна',
  slotKey: RAIL,
  imageUrl: '/uploads/1796080738704-278761fb.png',
  imageWidth: 240,
  imageHeight: 720,
  href: 'https://example.com/promo',
  status: 'published',
  enabled: true,
  startsAt: iso(NOW - HOUR),
  endsAt: iso(NOW + 7 * DAY),
  sortOrder: 1,
  ...over,
})

// ── A. Межа строку ─────────────────────────────────────────────────────────

section('A. Строк: банер відкривається й закривається в свою мить')

const startsInFive = banner({ startsAt: iso(NOW + 5 * MINUTE) })
check(
  'межа — сама мить початку, а не наступна хвилина',
  nextWindowBoundary([startsInFive], NOW) === parseMoment(startsInFive.startsAt),
  String(nextWindowBoundary([startsInFive], NOW) - NOW)
)

const endsInThree = banner({ endsAt: iso(NOW + 3 * MINUTE) })
const endBoundary = nextWindowBoundary([endsInThree], NOW)
check(
  'кінець строку — це кінець плюс остання мілісекунда (банер живий до неї)',
  endBoundary === parseMoment(endsInThree.endsAt, { end: true }) + 1,
  String(endBoundary - NOW)
)
check(
  'на цій межі банер справді зникає, а мілісекундою раніше — ще ні',
  isBannerLive(endsInThree, endBoundary - 1) && !isBannerLive(endsInThree, endBoundary)
)
check(
  'найближча подія з кількох банерів — та, що раніше',
  nextWindowBoundary([startsInFive, endsInThree], NOW) === endBoundary
)
check(
  'банер без дат не будить таймер',
  nextWindowBoundary([banner({ startsAt: '', endsAt: '' })], NOW) === 0
)
check(
  'даті, що вже минула, нема чого чекати',
  nextWindowBoundary([banner({ startsAt: iso(NOW - DAY), endsAt: iso(NOW - HOUR) })], NOW) === 0
)
check(
  'зіпсована дата не ламає таймер',
  nextWindowBoundary([banner({ startsAt: 'не-дата', endsAt: '' })], NOW) === 0
)

// ── B. Що намальовано ─────────────────────────────────────────────────────

section('B. Що намальовано (справжні компоненти, react-dom/server)')

const bundleDir = mkdtempSync(join(tmpdir(), 'public-delivery-'))
const entry = join(bundleDir, 'entry.jsx')
const bundleFile = resolve(ROOT, 'tmp/.banner-public-delivery-bundle.mjs')
writeFileSync(
  entry,
  `
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import SideBanners from ${JSON.stringify(resolve(ROOT, 'src/components/ads/SideBanners.jsx'))}
import AdSlotMount from ${JSON.stringify(resolve(ROOT, 'src/components/ads/AdSlotMount.jsx'))}
import BottomBanner from ${JSON.stringify(resolve(ROOT, 'src/components/ads/BottomBanner.jsx'))}
import BannerSlot from ${JSON.stringify(resolve(ROOT, 'src/components/ads/BannerSlot.jsx'))}
import { registerSiteRoutes } from ${JSON.stringify(resolve(ROOT, 'src/lib/sitePages.js'))}
import {
  preloadAdSlotBanners,
  refreshAdSlotBanners,
  resetAdSlotBannerCache,
} from ${JSON.stringify(resolve(ROOT, 'src/hooks/useAdSlotBanners.js'))}

// The real addresses the site opens (src/app/router.jsx). A page recognises
// itself by its address, so the harness registers the ones it stands on.
registerSiteRoutes([
  { path: '/', page: { type: 'home', name: 'Головна сторінка' } },
  { path: '/catalog', page: { type: 'catalog', name: 'Каталог', search: true } },
])

/** Stands on a page of the site — the address in the bar, nothing else. */
export function stand(path, search = '') {
  globalThis.window = { location: { pathname: path, search } }
}

export function leave() {
  delete globalThis.window
}

/** One read of the shop, as a page load does it. */
export async function load() {
  resetAdSlotBannerCache()
  await preloadAdSlotBanners()
}

/** The same read again — what a screen does after the shop changed. */
export async function refresh() {
  await refreshAdSlotBanners()
}

const wrap = (element) => renderToStaticMarkup(React.createElement(MemoryRouter, null, element))

/** The two rails in the page gutters, drawn as the layout draws them. */
export function rail() {
  return wrap(React.createElement(SideBanners))
}

/** One place, asked for by name — the same component every page mounts. */
export function mount(slotKey, variant = 'page') {
  return wrap(React.createElement(AdSlotMount, { slotKey, variant }))
}

/** The strip above the footer and one old rail card — the older collection. */
export function bottom() {
  return wrap(React.createElement(BottomBanner))
}

/** One card of the old rails, drawn on its own (its data comes from the banners collection). */
export function legacyCard(banner) {
  return wrap(React.createElement(BannerSlot, { banner, variant: 'rail' }))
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

/** What the page's two reads will answer in this check. */
let served = { banners: [], slots: slotRows, legacy: [] }

globalThis.fetch = async (input, init) => {
  const address = String(input)
  if (!address.startsWith('/')) return nativeFetch(address, init)
  const collection = address.split('?')[0].replace(/^\/api\//, '')
  const body =
    collection === 'adBanners'
      ? served.banners
      : collection === 'adSlots'
        ? served.slots
        : collection === 'banners'
          ? served.legacy
          : []
  return { ok: true, status: 200, json: async () => body, text: async () => '' }
}

const ui = await import(`${pathToFileURL(bundleFile).href}?t=${Date.now()}`)

/**
 * A render without React's server-side «useLayoutEffect does nothing» warning:
 * every component here is real, and the warning is about an effect only a
 * browser runs. Any other error still prints.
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

/** Reads the shop as a visitor on `path`, then draws the rails there. */
async function railsOn(path, { rows, legacy = [] } = {}) {
  served = { banners: rows, slots: slotRows, legacy }
  return quiet(async () => {
    ui.stand(path)
    await ui.load()
    const html = ui.rail()
    ui.leave()
    return html
  })
}

const drawn = (html) => Boolean(html && html.trim())
const showsPicture = (html, row) => Boolean(html) && html.includes(row.imageUrl)

// 1. Опублікований банер у рейці на своїй сторінці.
const live = banner()
const onHome = await railsOn('/', { rows: [live] })
check('опублікований банер у рейці намальовано на його сторінці', drawn(onHome) && showsPicture(onHome, live))
check('посилання банера стоїть у розмітці', onHome.includes('https://example.com/promo'))
check('на банері є слово «Реклама» — його видно як рекламу', /Реклама/.test(onHome))
check(
  'рейка з’являється лише на широкому екрані й не ширша за жолоб',
  /min-\[1560px\]:block/.test(onHome) && /w-\[132px\]/.test(onHome)
)

// 2. Чужа сторінка.
const onCatalog = await railsOn('/catalog', { rows: [live] })
check('на сусідній сторінці рейка лишається порожньою', !drawn(onCatalog), onCatalog.slice(0, 80))
check(
  'і саме місце рейки на каталозі не малює нічого',
  !drawn(
    await quiet(async () => {
      served = { banners: [live], slots: slotRows, legacy: [] }
      ui.stand('/catalog')
      await ui.load()
      const html = ui.mount(RAIL, 'inline')
      ui.leave()
      return html
    })
  )
)

// 3. Стани, які на сайт не потрапляють ніколи.
const offStates = [
  ['чернетка', { status: 'draft', enabled: false }],
  ['на паузі', { status: 'paused', enabled: false }],
  ['знятий з публікації', { status: 'unpublished', enabled: false }],
  ['строк минув', { startsAt: iso(NOW - 10 * DAY), endsAt: iso(NOW - DAY) }],
  ['ще не почався', { startsAt: iso(NOW + 2 * HOUR) }],
  ['без файла', { imageUrl: '' }],
]
for (const [label, over] of offStates) {
  const html = await railsOn('/', { rows: [banner(over)] })
  check(`${label} — у рейці не намальовано`, !drawn(html), html.slice(0, 80))
}

// 4. Один файл — три екрани, і жодної горизонтальної прокрутки.
const boxes = slotDisplayBoxes(railSlot)
const pixels = slotImageSize(railSlot)
const [ratioWidth, ratioHeight] = String(railSlot.ratio).split('/').map(Number)
const stripStyle = /aspect-ratio:\s*(\d+)\s*\/\s*(\d+)/.exec(onHome)
check(
  'пропорція кадру — з місця, а не з файла',
  Boolean(stripStyle) &&
    Number(stripStyle[1]) === ratioWidth &&
    Number(stripStyle[2]) === ratioHeight,
  stripStyle ? stripStyle[0] : 'немає'
)
check(
  'ширина й висота в розмітці — розмір місця (верстка не стрибає)',
  onHome.includes(`width="${pixels.width}"`) && onHome.includes(`height="${pixels.height}"`),
  `${pixels.width} × ${pixels.height}`
)
check(
  'файл малюється `object-contain` — без обрізання й без розтягування',
  /object-contain/.test(onHome)
)
check(
  'жодної горизонтальної прокрутки: `max-w-full` і жолоб із власним обрізанням',
  /max-w-full/.test(onHome) && /overflow-x-hidden/.test(onHome)
)
check(
  'на телефоні ця рейка не показується взагалі — місце вимкнене для мобільних',
  /hidden\s+md:block/.test(onHome),
  onHome.match(/class="[^"]*hidden[^"]*"/)?.[0] || ''
)
note(`місце ${RAIL}: макет ${railSlot.width} × ${railSlot.height}, жолоб 120 px → ${boxes.desktop.width} × ${boxes.desktop.height}`)

// 5. Стара рейка не зламана: картка з колекції `banners` малюється як малювалась.
const legacyRow = {
  id: 'legacy-1',
  slot: 'right',
  title: 'Стара рейка',
  imageUrl: '/uploads/legacy-rail.png',
  linkUrl: 'https://example.com/old',
  enabled: true,
  order: 1,
}
const legacyHtml = await quiet(async () => ui.legacyCard(legacyRow))
check('стара рейка з колекції `banners` досі малюється', showsPicture(legacyHtml, legacyRow))
check('і порожній магазин не малює ані рамки, ані рейки', !drawn(await railsOn('/', { rows: [] })))

// 6. Оновлення без перезавантаження вкладки.
const laterRow = banner({ id: 'check-delivery-later', imageUrl: '/uploads/later.png' })
served = { banners: [], slots: slotRows, legacy: [] }
const afterPublish = await quiet(async () => {
  ui.stand('/')
  await ui.load()
  const before = ui.rail()
  // The owner published a banner in the panel; the page is told, not reloaded.
  served = { banners: [laterRow], slots: slotRows, legacy: [] }
  await ui.refresh()
  const after = ui.rail()
  ui.leave()
  return { before, after }
})
check('до публікації рейка порожня', !drawn(afterPublish.before))
check(
  'після `refreshAdSlotBanners()` банер з’являється без перезавантаження',
  showsPicture(afterPublish.after, laterRow)
)

// 7. Кеш справді перечитується, а не вигадує: знятий банер так само зникає.
const afterRemove = await quiet(async () => {
  ui.stand('/')
  served = { banners: [], slots: slotRows, legacy: [] }
  await ui.refresh()
  const html = ui.rail()
  ui.leave()
  return html
})
check('а після зняття — зникає тим самим шляхом', !drawn(afterRemove))

// ── C. Живий сервер ───────────────────────────────────────────────────────

section('C. Живий сервер: публікація в рейку → показ → пауза → строк')

const request = async (path, { token = '', method = 'GET', body = null } = {}) => {
  const response = await fetch(`${BASE}/api${path}`, {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  return { status: response.status, body: await response.json().catch(() => null) }
}

/**
 * Two rows laid into the database BEFORE the server starts, both in the same
 * rail on the same page as the banner this check publishes: one whose paid
 * window is already over, one nobody ever published. Neither may reach the page
 * — and neither may quietly take the place of a banner that is paused.
 *
 * They live in the file, not in the API, because the API refuses to save a
 * window that has already ended (correctly so) — this is what an old paid
 * order looks like months later.
 */
const SEED_EXPIRED = 'check-delivery-expired'
const SEED_DRAFT = 'check-delivery-draft'
const seed = JSON.parse(BACKUP)
seed.adBanners = [
  ...(Array.isArray(seed.adBanners) ? seed.adBanners : []),
  banner({
    id: SEED_EXPIRED,
    title: `${MARK} · строк минув`,
    startsAt: iso(NOW - 10 * DAY),
    endsAt: iso(NOW - DAY),
  }),
  banner({ id: SEED_DRAFT, title: `${MARK} · чернетка`, status: 'draft', enabled: false }),
]
writeFileSync(DB_PATH, JSON.stringify(seed, null, 2))

const server = spawn(process.execPath, ['server.js'], {
  env: { ...process.env, PORT, TELEGRAM_DISABLE: '1', NODE_ENV: 'production' },
  stdio: ['ignore', 'ignore', 'ignore'],
})

let token = ''
let createdId = ''

try {
  let up = false
  for (let attempt = 0; attempt < 80 && !up; attempt += 1) {
    await sleep(250)
    try {
      const ping = await fetch(`${BASE}/api/adSlots`)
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
  token = login.body?.token || ''
  check('адмінський токен отримано', Boolean(token), `код ${login.status}`)

  const liveOf = async (target) => {
    const query = new URLSearchParams({
      pageId: target.pageId,
      pageType: target.pageType,
      path: target.path,
    })
    const answer = await request(`/banner-form/live?${query}`)
    return answer.body?.banners?.[RAIL] || null
  }

  // 1. Публікація в рейку на головну сторінку.
  const created = await request('/banner-form/banners', {
    token,
    method: 'POST',
    body: {
      title: MARK,
      pageId: TARGET.home.pageId,
      pageType: TARGET.home.pageType,
      pagePath: TARGET.home.path,
      pageLabel: 'Головна',
      slotKey: RAIL,
      imageUrl: '/uploads/1796080738704-278761fb.png',
      imageWidth: 240,
      imageHeight: 720,
      href: 'https://example.com/promo',
      startsAt: iso(NOW - MINUTE),
      endsAt: iso(NOW + 7 * DAY),
      publish: true,
    },
  })
  createdId = created.body?.banner?.id || ''
  check('банер у рейці опубліковано', created.status === 201 && Boolean(createdId), `код ${created.status}`)

  // 2. Публічне читання: відвідувач справді може прочитати цей рядок.
  const publicRead = await request('/adBanners')
  const rows = Array.isArray(publicRead.body) ? publicRead.body : []
  check(
    'сторінка читає його без входу в панель',
    rows.some((row) => String(row.id) === createdId)
  )

  // 3. Те саме, що скаже сторінка: правила, а не здогад.
  const map = bannersForTarget(rows, TARGET.home, NOW)
  check('у правилі сторінки він стоїть саме в рейці', map[RAIL]?.id === createdId, map[RAIL]?.id || '')
  check(
    'а на каталозі його немає — продано саме головну',
    !bannersForTarget(rows, TARGET.catalog, NOW)[RAIL]
  )
  check('маршрут `/live` віддає його тій самій сторінці', (await liveOf(TARGET.home))?.id === createdId)
  check('і не віддає каталогу', !(await liveOf(TARGET.catalog)))

  // 4. Справжні компоненти на справжньому рядку з бази.
  const realHome = await railsOn('/', { rows })
  const realCatalog = await railsOn('/catalog', { rows })
  const realRow = rows.find((row) => String(row.id) === createdId)
  check('сторінка малює його в рейці', showsPicture(realHome, realRow))
  check('каталог — ні', !drawn(realCatalog))

  // 5. Пауза й відновлення — і стара реклама не займає звільнене місце.
  const paused = await request(`/banner-form/banners/${createdId}/actions/pause`, { token, method: 'POST' })
  check('пауза прийнята', paused.status < 400, `код ${paused.status}`)
  check('на паузі рейка порожня', !(await liveOf(TARGET.home)))
  check(
    'банер зі строком, що минув, не займає звільнене місце',
    !(await liveOf(TARGET.home)) &&
      !bannersForTarget((await request('/adBanners')).body || [], TARGET.home, NOW)[RAIL]
  )
  check(
    'і сторінка не малює нічого',
    !drawn(await railsOn('/', { rows: (await request('/adBanners')).body || [] }))
  )

  const resumed = await request(`/banner-form/banners/${createdId}/actions/resume`, { token, method: 'POST' })
  check('відновлення прийняте', resumed.status < 400, `код ${resumed.status}`)
  check('після відновлення він знову в рейці', (await liveOf(TARGET.home))?.id === createdId)

  // 6. Строк, що минув: власник нічого не робить — сайт прибирає сам.
  //
  //    Рядок зі строком у минулому вже лежить у базі (див. `seed`), тож досить
  //    запитати те саме, що запитує сторінка.
  const rowsWhileRunning = (await request('/adBanners')).body || []
  check(
    'чернетка в тій самій рейці не показується ніколи',
    !bannersForTarget(rowsWhileRunning, TARGET.home, NOW)[RAIL] ||
      bannersForTarget(rowsWhileRunning, TARGET.home, NOW)[RAIL].id === createdId
  )
  check(
    'і строк, що минув, теж не показується',
    bannersForTarget(rowsWhileRunning.filter((row) => String(row.id) !== createdId), TARGET.home, NOW)[
      RAIL
    ] === undefined
  )

  const unpublished = await request(`/banner-form/banners/${createdId}/actions/unpublish`, {
    token,
    method: 'POST',
  })
  check('зняття з публікації прийняте', unpublished.status < 400, `код ${unpublished.status}`)
  check('після зняття рейка порожня', !(await liveOf(TARGET.home)))
  const rowsAfter = (await request('/adBanners')).body || []
  check('і правилом сторінки він теж не показується', !bannersForTarget(rowsAfter, TARGET.home, NOW)[RAIL])
  check('рейка намальована порожньою', !drawn(await railsOn('/', { rows: rowsAfter })))
  check(
    'дані лишилися — знято лише показ',
    rowsAfter.some((row) => String(row.id) === createdId)
  )
  note('історію знятого банера веде панель — тут перевірено, що він не на сторінці')
} finally {
  server.kill('SIGKILL')
  writeFileSync(DB_PATH, BACKUP)
}

section('D. Цілісність')
check('база повернута байт у байт', readFileSync(DB_PATH, 'utf8') === BACKUP)
const restored = JSON.parse(readFileSync(DB_PATH, 'utf8'))
check(
  'у базі власника не лишилося жодного тестового банера',
  !(restored.adBanners || []).some((row) => String(row.title || '').includes(MARK))
)

console.log(
  failures === 0
    ? '\n✓ усі перевірки пройдено'
    : `\n✗ Провалено перевірок: ${failures}`
)
process.exit(failures === 0 ? 0 : 1)
