// ── ВІД ПАНЕЛІ ДО СТОРІНКИ САЙТУ — НАСКРІЗНА ПЕРЕВІРКА ─────────────────────
//
//   node scripts/banner-public-slot-check.mjs
//
// Завдання №2, частина 7.2, крок 3. Кроки 1 і 2 довели окремо, що маршрут
// `GET /api/public/banners` віддає правильну відповідь (scripts/
// public-banners-http-check.mjs, scripts/public-banners-resolution-check.mjs), а
// компонент малює саме те, що сервер дозволив (scripts/
// public-banners-mount-check.mjs). Але обидві перевірки ставили записи в базу
// руками й підмінювали `fetch`. Ця перевірка йде ТИМ ШЛЯХОМ, ЯКИМ ІДЕ ВЛАСНИК, і
// не підмінює нічого, крім адреси сервера:
//
//   панель (справжні маршрути /api/banner-form/*, справжній адмінський токен)
//        ↓ пише в справжню базу
//   справжній server.js
//        ↓ GET /api/public/banners
//   справжня сторінка (esbuild + react-dom/server: CatalogPage, HomePage,
//   AdSlotMount) — і її `fetch` іде в ЖИВИЙ сервер, а не в заглушку
//
// Що саме доводиться:
//
//   1. БАЗА ВЛАСНИКА ЯК Є. Перш ніж щось записати, перевіряються інваріанти на
//      його власних даних: кожна намальована смуга відповідає збереженому
//      банеру, купленому саме для цієї сторінки, саме в це місце, у межах його
//      строку; кількість смуг у розмітці дорівнює кількості зайнятих місць у
//      відповіді сервера. (Сьогодні в базі нуль банерів — і це теж перевірка:
//      порожня сторінка не малює ні рамки, ні заглушки.)
//
//   2. ЧЕРНЕТКА НЕ ПОТРАПЛЯЄ НА САЙТ. Власник зберігає банер як чернетку через
//      справжній маршрут панелі — на сайті його немає ні у відповіді, ні в
//      розмітці сторінки.
//
//   3. ПУБЛІКАЦІЯ → СВОЯ СТОРІНКА, СВОЄ МІСЦЕ. Після дії «Опублікувати» банер
//      приходить рівно на свою сторінку, рівно у своє місце, зі своєю картинкою,
//      посиланням і підписом «Реклама», і в розмірі цього місця.
//
//   4. СУСІДНІ СТОРІНКИ Й СУСІДНІ МІСЦЯ. На вужчій сторінці каталогу
//      («Каталог — Бокси»), на головній і в сусідніх місцях каталогу смуги
//      немає — ні у відповіді, ні в розмітці. Окремо — інформаційна сторінка
//      («Часті питання»): своє місце, своя сторінка, і на каталозі його немає.
//
//   5. ПЕРЕЇЗД МІСЦЯ. Власник переносить банер в інше місце через панель — і
//      смуга переїжджає: зникає зі старого, з’являється в новому, з розміром
//      нового місця, і в розмітці вона одна (не дві).
//
//   6. СТРОК ПОКАЗУ. Майбутній строк не показується; строк, що минув, зникає зі
//      сторінки сам; повернення строку повертає банер.
//
//   7. ДВА БАНЕРИ В ОДНОМУ МІСЦІ. У розмітці рівно одна смуга й одна картинка;
//      другий банер стоїть у черзі, а пауза першого через панель віддає місце
//      йому. Системи ротації в проєкті немає — і вона тут не вигадується.
//
//   8. ОПЛАТА. Замовлення, яке називає банер і не оплачене, прибирає його з
//      сайту; підтверджена оплата повертає. Зв’язок живе в замовленні
//      (`bannerOrders.bannerId`), у картку банера номер замовлення не
//      вписується — і це теж перевіряється. Фінансова перевірка не обходиться.
//
//   9. ДАНІ ВЛАСНИКА ЦІЛІ. Файл бази після перевірки побайтово той самий, що й
//      до неї; жодного тестового рядка не лишилось; картинка банера лежить на
//      диску (її ніхто не «вигадав»).
//
// db.json копіюється перед запуском і повертається назад, тому в базі власника
// не лишається ні тестових банерів, ні тестових замовлень.

import { spawn } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { build } from 'esbuild'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(ROOT)
const at = (file) => join(ROOT, file)

const DB_PATH = 'db.json'
const BACKUP = readFileSync(DB_PATH, 'utf8')
const DB0 = JSON.parse(BACKUP)
const CONFIG = JSON.parse(readFileSync('admin.config.json', 'utf8'))

const PORT = process.env.CHECK_PORT || String(6900 + Math.floor(Math.random() * 90))
const BASE = `http://127.0.0.1:${PORT}`

const MARK = 'Перевірка викладу 7.2'
const DAY = 24 * 60 * 60 * 1000
const iso = (ms) => new Date(ms).toISOString()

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

// ── The site's own pages, as the browser knows them ────────────────────────
//
// The registry derives every category and sub-category page from
// src/features/catalog/catalogSections.js by itself, so registering the two
// routes below gives the same page vocabulary the site uses for «/»,
// «/catalog» and every «/catalog?category=…» address.
const ROUTES = [
  { path: '/', page: { type: 'home', name: 'Головна сторінка' } },
  { path: '/catalog', page: { type: 'catalog', name: 'Каталог', search: true } },
  { path: '/faq', page: { type: 'content', name: 'Часті питання' } },
  { path: '/jobs', page: { type: 'jobs', name: 'Робота та вакансії' } },
]
const { pageTargetOf, registerSiteRoutes } = await import('../src/lib/sitePages.js')
registerSiteRoutes(ROUTES)

const HOME_TARGET = pageTargetOf('/') || { pageId: 'home', pageType: 'home' }
const CATALOG_TARGET = pageTargetOf('/catalog') || { pageId: 'catalog', pageType: 'catalog' }
const BOXES_TARGET = pageTargetOf('/catalog?category=boxes') || {
  pageId: 'catalog-category-boxes',
  pageType: 'category',
}

// The pictures the check advertises — real files of the project, never invented.
const PICTURE_CATALOG = '/uploads/1796085657389-3f0a8aff.png'
const PICTURE_HOME = '/uploads/1796098124809-10f6e789.png'

// ── The harness: real pages, real server, nothing stubbed but the address ──

const dir = mkdtempSync(join(tmpdir(), 'banner-public-slot-'))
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
import HomePage from ${JSON.stringify(at('src/features/home/HomePage.jsx'))}
import FaqPage from ${JSON.stringify(at('src/features/faq/FaqPage.jsx'))}
import JobsPage from ${JSON.stringify(at('src/features/jobs/JobsPage.jsx'))}
import AdSlotMount from ${JSON.stringify(at('src/components/ads/AdSlotMount.jsx'))}
import { registerSiteRoutes } from ${JSON.stringify(at('src/lib/sitePages.js'))}
import {
  preloadAdSlotBanners,
  resetAdSlotBannerCache,
} from ${JSON.stringify(at('src/hooks/useAdSlotBanners.js'))}

registerSiteRoutes(${JSON.stringify(ROUTES)})

// The ONLY substitution in this harness: the page's own relative /api address
// is sent to the LIVE server. Every byte of the answer is the server's.
const nativeFetch = globalThis.fetch
export const asked = []
globalThis.fetch = async (url, init) => {
  const address = String(url)
  // Only the page's own relative address is redirected; an absolute URL (this
  // very check asking the server a question of its own) passes untouched.
  if (address.startsWith('/api')) {
    asked.push(address)
    return nativeFetch(${JSON.stringify(BASE)} + address, init)
  }
  return nativeFetch(url, init)
}

// React prints a server-render warning for every <Link>; it is about an effect
// only a browser runs, and this harness renders real pages on the server.
const nativeError = console.error
console.error = (...args) => {
  if (String(args[0]).includes('useLayoutEffect')) return
  nativeError(...args)
}

/** Stands on a page of the site — the address in the bar, nothing else. */
function stand(path) {
  const [pathname, query = ''] = String(path).split('?')
  globalThis.window = { location: { pathname: pathname || '/', search: query ? '?' + query : '' } }
}

/** One page load: nothing held, then one read of the route. */
export async function open(path) {
  stand(path)
  resetAdSlotBannerCache()
  await preloadAdSlotBanners()
}

export function page(name, path) {
  stand(path)
  const PAGES = { home: HomePage, catalog: CatalogPage, faq: FaqPage, jobs: JobsPage }
  const Component = PAGES[name] || CatalogPage
  return renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      { initialEntries: [path] },
      React.createElement(Providers, null, React.createElement(Component))
    )
  )
}

export function mount(slotKey, variant = 'page') {
  return renderToStaticMarkup(
    React.createElement(MemoryRouter, null, React.createElement(AdSlotMount, { slotKey, variant }))
  )
}

export function reset() {
  resetAdSlotBannerCache()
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

/**
 * The strips in one page of markup.
 *
 * Counted by the label's own class signature — the backing the advertising
 * strip wears in BOTH drawing components (src/components/ads/AdSlotMount.jsx and
 * src/features/home/AdSlot.jsx) — and not by the word «Реклама», which also
 * stands on the front page's «your advert here» card. A card is not a paid strip.
 */
const STRIP_LABEL = 'uppercase tracking-[0.16em] text-white/85'
const strips = (html) => (String(html).match(new RegExp(STRIP_LABEL.replace(/[[\]]/g, '\\$&'), 'g')) || []).length
/** The <img> tag of one picture, as the browser will read it. */
const imgTag = (html, src) => {
  const found = String(html).match(new RegExp(`<img[^>]*src="${src.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"[^>]*>`))
  return found ? found[0] : ''
}
const attr = (tag, name) => {
  const found = String(tag).match(new RegExp(`${name}="([^"]*)"`))
  return found ? found[1] : ''
}

// ── The server, the panel's own token ─────────────────────────────────────

const serverLog = []
const server = spawn('node', ['server.js'], {
  env: { ...process.env, PORT, TELEGRAM_DISABLE: '1' },
  stdio: ['ignore', 'pipe', 'pipe'],
})
server.stdout.on('data', (chunk) => serverLog.push(String(chunk)))
server.stderr.on('data', (chunk) => serverLog.push(String(chunk)))

const restore = () => {
  writeFileSync(DB_PATH, BACKUP)
  try {
    server.kill('SIGTERM')
  } catch {
    /* already gone */
  }
}
process.on('exit', restore)
process.on('SIGINT', () => {
  restore()
  process.exit(130)
})

let ready = false
for (let i = 0; i < 140 && !ready; i += 1) {
  try {
    ready = (await fetch(`${BASE}/api/adSlots`)).ok
  } catch {
    ready = false
  }
  if (!ready) await sleep(150)
}

const readJson = async (url, init) => {
  const response = await fetch(url, init)
  const body = await response.json().catch(() => null)
  return { status: response.status, body }
}

try {
  check('сервер піднявся', ready, serverLog.join(' ').slice(0, 400))
  if (!ready) throw new Error('сервер не піднявся')

  // ── The sign-in, exactly as the owner's browser does it ──────────────────
  const captcha = await readJson(`${BASE}/api/captcha`)
  const login = await readJson(`${BASE}/api/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      password: CONFIG.password,
      captchaId: captcha.body?.id,
      captchaAnswer: '1',
    }),
  })
  const token = login.body?.token || ''
  check('власник увійшов у панель (справжній токен)', Boolean(token))
  if (!token) throw new Error('немає токена')

  const auth = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }
  const admin = {
    get: (path) => readJson(`${BASE}${path}`, { headers: auth }),
    post: (path, body = {}) => readJson(`${BASE}${path}`, { method: 'POST', headers: auth, body: JSON.stringify(body) }),
    patch: (path, body = {}) => readJson(`${BASE}${path}`, { method: 'PATCH', headers: auth, body: JSON.stringify(body) }),
    del: (path) => readJson(`${BASE}${path}`, { method: 'DELETE', headers: auth }),
  }

  const ask = async (path, target) => {
    const query = new URLSearchParams({ path, pageId: target.pageId, pageType: target.pageType })
    const answer = await readJson(`${BASE}/api/public/banners?${query}`)
    return answer.body || { slots: [], banners: {}, counts: {} }
  }
  const filledSlots = (answer) => Object.keys(answer.banners || {})

  // ── 1. The owner's base, before anything is written ─────────────────────
  console.log('\n1. База власника як є: інваріанти на його власних даних')

  const stored = Array.isArray(DB0.adBanners) ? DB0.adBanners : []
  note(`у базі власника ${stored.length} запис(ів) банерів, ${(DB0.adSlots || []).length} рекламних місць`)

  const PAGE_LIST = [
    ['/', HOME_TARGET, 'home'],
    ['/catalog', CATALOG_TARGET, 'catalog'],
    ['/catalog?category=boxes', BOXES_TARGET, 'catalog'],
    ['/faq', pageTargetOf('/faq') || { pageId: 'faq', pageType: 'content' }, 'faq'],
    ['/jobs', pageTargetOf('/jobs') || { pageId: 'jobs', pageType: 'jobs' }, 'jobs'],
  ]

  const ownerAnswers = {}
  for (const [path, target] of PAGE_LIST) ownerAnswers[path] = await ask(path, target)

  const byId = new Map(stored.map((row) => [String(row.id), row]))
  let foreign = 0
  let outOfWindow = 0
  let wrongSlot = 0
  Object.entries(ownerAnswers).forEach(([path, answer]) => {
    Object.entries(answer.banners || {}).forEach(([key, banner]) => {
      const row = byId.get(String(banner.id))
      if (!row) foreign += 1
      else {
        const start = Date.parse(row.startsAt || '')
        const end = Date.parse(row.endsAt || '')
        if (Number.isFinite(start) && Date.now() < start) outOfWindow += 1
        if (Number.isFinite(end) && Date.now() > end) outOfWindow += 1
      }
      if (String(banner.slotKey) !== key) wrongSlot += 1
      if (!Object.values(answer.slots || []).some((slot) => slot.slotKey === key)) wrongSlot += 1
    })
  })
  check('кожна смуга відповідає збереженому банеру', foreign === 0, `${foreign} чужих`)
  check('кожна смуга в межах свого строку', outOfWindow === 0, `${outOfWindow}`)
  check('кожна смуга в місці, яке справді стоїть на своїй сторінці', wrongSlot === 0, `${wrongSlot}`)

  for (const [path, , name] of PAGE_LIST) {
    const answer = ownerAnswers[path]
    await app.open(path)
    const html = app.page(name, path)
    check(
      `«${path}» малює рівно стільки смуг, скільки місць зайнято (${filledSlots(answer).length})`,
      strips(html) === filledSlots(answer).length,
      `розмітка: ${strips(html)}, відповідь: ${filledSlots(answer).length}`
    )
  }

  // ── 2. A draft cannot reach the shop ────────────────────────────────────
  console.log('\n2. Чернетка: власник зберіг — на сайті її немає')

  /** Every banner this check created — the base must come back without them. */
  const createdIds = []

  const now = Date.now()
  const draftOf = (patch = {}) => ({
    title: `${MARK} — каталог`,
    pageId: CATALOG_TARGET.pageId,
    pageType: CATALOG_TARGET.pageType,
    pagePath: '/catalog',
    pageLabel: 'Каталог',
    slotKey: 'catalog',
    imageUrl: PICTURE_CATALOG,
    imageWidth: 1200,
    imageHeight: 150,
    href: '/catalog?category=boxes',
    startsAt: iso(now - 60 * 1000),
    endsAt: iso(now + 7 * DAY),
    ...patch,
  })

  const created = await admin.post('/api/banner-form/banners', { ...draftOf(), publish: false })
  const bannerId = created.body?.banner?.id || ''
  if (bannerId) createdIds.push(bannerId)
  check('панель зберегла чернетку', created.status === 201 && Boolean(bannerId), `HTTP ${created.status}`)

  const afterDraft = await ask('/catalog', CATALOG_TARGET)
  check('чернетки немає у відповіді сайту', !filledSlots(afterDraft).includes('catalog'), filledSlots(afterDraft).join(','))
  await app.open('/catalog')
  const draftPage = app.page('catalog', '/catalog')
  check('і немає в розмітці сторінки каталогу', strips(draftPage) === 0 && !draftPage.includes(PICTURE_CATALOG))

  // ── 3. Publication: its own page, its own place ─────────────────────────
  console.log('\n3. Публікація через панель → смуга на своїй сторінці у своєму місці')

  const published = await admin.post(`/api/banner-form/banners/${bannerId}/actions/publish`)
  check('дія «Опублікувати» виконана', published.status === 200, `HTTP ${published.status}`)

  const onCatalog = await ask('/catalog', CATALOG_TARGET)
  const drawn = onCatalog.banners?.catalog
  check('банер прийшов у своєму місці', Boolean(drawn), filledSlots(onCatalog).join(','))
  check('з тією самою картинкою', drawn?.imageUrl === PICTURE_CATALOG, drawn?.imageUrl)
  check('з тим самим посиланням', drawn?.href === '/catalog?category=boxes', drawn?.href)
  check('у розмірі свого місця (1240 × 155)', drawn?.width === 1240 && drawn?.height === 155, `${drawn?.width}×${drawn?.height}`)
  check('без ціни й номера замовлення', drawn && !('price' in drawn) && !('orderId' in drawn), JSON.stringify(Object.keys(drawn || {})))

  await app.open('/catalog')
  const pageCatalog = app.page('catalog', '/catalog')
  const tagCatalog = imgTag(pageCatalog, PICTURE_CATALOG)
  check('сторінка каталогу малює рівно одну смугу', strips(pageCatalog) === 1, String(strips(pageCatalog)))
  check('це саме той файл', Boolean(tagCatalog))
  check('підпис «Реклама» на місці', pageCatalog.includes('>Реклама</span>'))
  check('посилання рекламодавця збережене', pageCatalog.includes('href="/catalog?category=boxes"'))
  check(
    'рамка має пропорцію свого місця (1240 / 155)',
    pageCatalog.includes('aspect-ratio:1240 / 155'),
    (pageCatalog.match(/aspect-ratio:[^;"]*/) || ['—'])[0]
  )
  check('ширина й висота картинки з місця', attr(tagCatalog, 'width') === '1240' && attr(tagCatalog, 'height') === '155', `${attr(tagCatalog, 'width')}×${attr(tagCatalog, 'height')}`)

  // ── 4. Neighbouring pages and neighbouring places ───────────────────────
  console.log('\n4. Сусідні сторінки й сусідні місця: там його немає')

  const onBoxes = await ask('/catalog?category=boxes', BOXES_TARGET)
  check('на сторінці «Каталог — Бокси» його немає', !filledSlots(onBoxes).includes('catalog'), filledSlots(onBoxes).join(','))
  await app.open('/catalog?category=boxes')
  const pageBoxes = app.page('catalog', '/catalog?category=boxes')
  check('і в розмітці цієї сторінки смуги немає', strips(pageBoxes) === 0, String(strips(pageBoxes)))

  const onHome = await ask('/', HOME_TARGET)
  check('на головній його немає', !filledSlots(onHome).includes('catalog'), filledSlots(onHome).join(','))
  await app.open('/')
  const pageHome = app.page('home', '/')
  check('і в розмітці головної його немає', !pageHome.includes(PICTURE_CATALOG))
  check('порожнє місце не малює ні рамки, ні заглушки', !pageHome.includes('тут може бути ваша реклама'))

  check('сусідні місця каталогу вільні', !filledSlots(onCatalog).includes('catalog_grid') && !filledSlots(onCatalog).includes('catalog_bottom'), filledSlots(onCatalog).join(','))

  // ── 4b. Another KIND of page: an informational page ─────────────────────
  //
  // The places of the informational pages (`content_top` / `content_bottom`) are
  // served by a different page type and drawn by a different mount variant, so
  // the same route is proved once more on a page of that kind.
  console.log('\n4b. Інформаційна сторінка: своє місце на своїй сторінці')

  const FAQ_TARGET = pageTargetOf('/faq') || { pageId: 'faq', pageType: 'content' }
  const faqBanner = await admin.post('/api/banner-form/banners', {
    ...draftOf({
      title: `${MARK} — часті питання`,
      pageId: FAQ_TARGET.pageId,
      pageType: FAQ_TARGET.pageType,
      pagePath: '/faq',
      pageLabel: 'Часті питання',
      slotKey: 'content_top',
      imageUrl: PICTURE_HOME,
      href: '/faq',
    }),
    publish: true,
  })
  check('банер для інформаційної сторінки опубліковано', faqBanner.status === 201, `HTTP ${faqBanner.status}`)

  const onFaq = await ask('/faq', FAQ_TARGET)
  check('банер прийшов у місце інформаційних сторінок', Boolean(onFaq.banners?.content_top), filledSlots(onFaq).join(','))
  await app.open('/faq')
  const pageFaq = app.page('faq', '/faq')
  check('сторінка «Часті питання» його малює', pageFaq.includes(`src="${PICTURE_HOME}"`))
  check('рівно однією смугою', strips(pageFaq) === 1, String(strips(pageFaq)))

  await app.open('/catalog')
  check('на каталозі його немає', !app.page('catalog', '/catalog').includes(`src="${PICTURE_HOME}"`))
  const faqId = faqBanner.body?.banner?.id || ''
  if (faqId) createdIds.push(faqId)
  await admin.post(`/api/banner-form/banners/${faqId}/actions/unpublish`)

  // ── 5. The place is moved ───────────────────────────────────────────────
  console.log('\n5. Переїзд місця через панель: смуга переїжджає, не дублюється')

  const moved = await admin.patch(`/api/banner-form/banners/${bannerId}`, { slotKey: 'catalog_grid' })
  check('панель прийняла нове місце', moved.status === 200, `HTTP ${moved.status}`)

  const afterMove = await ask('/catalog', CATALOG_TARGET)
  check('банер у новому місці', filledSlots(afterMove).includes('catalog_grid'), filledSlots(afterMove).join(','))
  check('у старому місці його більше немає', !filledSlots(afterMove).includes('catalog'), filledSlots(afterMove).join(','))

  await app.open('/catalog')
  // The place itself, drawn by its own mount: the row inside the grid carries
  // the size of that place (600 × 150), and the place it left is empty.
  const mountedGrid = app.mount('catalog_grid', 'grid')
  const mountedOld = app.mount('catalog')
  check('смуга малюється в новому місці', mountedGrid.includes(PICTURE_CATALOG) && strips(mountedGrid) === 1)
  check(
    'у рамці нового місця (600 / 150)',
    mountedGrid.includes('aspect-ratio:600 / 150'),
    (mountedGrid.match(/aspect-ratio:[^;"]*/) || ['—'])[0]
  )
  const tagGrid = imgTag(mountedGrid, PICTURE_CATALOG)
  check('картинка отримала розмір нового місця', attr(tagGrid, 'width') === '600' && attr(tagGrid, 'height') === '150', `${attr(tagGrid, 'width')}×${attr(tagGrid, 'height')}`)
  check('старе місце порожнє — не дубль', mountedOld === '', mountedOld.slice(0, 80))

  const pageMoved = app.page('catalog', '/catalog')
  check('і на сторінці більше немає двох смуг', strips(pageMoved) <= 1, String(strips(pageMoved)))

  await admin.patch(`/api/banner-form/banners/${bannerId}`, { slotKey: 'catalog_bottom' })
  const backToBand = await ask('/catalog', CATALOG_TARGET)
  check('переїзд ще раз — у нижню смугу', filledSlots(backToBand).includes('catalog_bottom'), filledSlots(backToBand).join(','))
  check('і жодного накладання: у місці один банер', Object.values(backToBand.banners || {}).filter((one) => one.slotKey === 'catalog_bottom').length === 1)

  await app.open('/catalog')
  const pageBottom = app.page('catalog', '/catalog')
  check('на сторінці рівно одна смуга, у нижньому місці', strips(pageBottom) === 1, String(strips(pageBottom)))
  check('з пропорцією цього місця (1240 / 155)', pageBottom.includes('aspect-ratio:1240 / 155'))

  // ── 6. The paid window ──────────────────────────────────────────────────
  console.log('\n6. Строк показу: майбутній не видно, минулий зникає, повернення — повертає')

  const future = await admin.patch(`/api/banner-form/banners/${bannerId}`, {
    startsAt: iso(now + 2 * DAY),
    endsAt: iso(now + 9 * DAY),
  })
  check('панель прийняла майбутній строк', future.status === 200, `HTTP ${future.status}`)
  const scheduled = await ask('/catalog', CATALOG_TARGET)
  check('запланований банер на сайті не показується', !filledSlots(scheduled).includes('catalog_bottom'), filledSlots(scheduled).join(','))
  await app.open('/catalog')
  check('і в розмітці його немає', strips(app.page('catalog', '/catalog')) === 0)

  await admin.patch(`/api/banner-form/banners/${bannerId}`, {
    startsAt: iso(now - DAY),
    endsAt: iso(now + 6 * DAY),
  })
  const runningAgain = await ask('/catalog', CATALOG_TARGET)
  check('повернений строк повертає банер', filledSlots(runningAgain).includes('catalog_bottom'), filledSlots(runningAgain).join(','))

  // The record's own window moved into the past — the harness walks the clock
  // forward instead of waiting a week. Part 7.4 will do this itself; the site
  // must already drop the banner by its own clock today.
  const ended = await admin.patch(`/api/adBanners/${bannerId}`, {
    startsAt: iso(now - 9 * DAY),
    endsAt: iso(now - DAY),
  })
  check('строк пересунуто в минуле', ended.status === 200, `HTTP ${ended.status}`)
  const expired = await ask('/catalog', CATALOG_TARGET)
  check('прострочений банер на сайті зникає сам', !filledSlots(expired).includes('catalog_bottom'), filledSlots(expired).join(','))
  await app.open('/catalog')
  check('і в розмітці його немає', strips(app.page('catalog', '/catalog')) === 0)

  // ── 7. Two banners, one place ───────────────────────────────────────────
  console.log('\n7. Два банери в одному місці: одна смуга, другий у черзі')

  await admin.patch(`/api/banner-form/banners/${bannerId}`, {
    startsAt: iso(now - DAY),
    endsAt: iso(now + 6 * DAY),
  })

  const second = await admin.post('/api/banner-form/banners', {
    ...draftOf({ title: `${MARK} — другий`, imageUrl: PICTURE_HOME, sortOrder: 5, slotKey: 'catalog_bottom' }),
    publish: true,
  })
  const secondId = second.body?.banner?.id || ''
  if (secondId) createdIds.push(secondId)
  check('другий банер у те саме місце опубліковано', second.status === 201 && Boolean(secondId), `HTTP ${second.status}`)

  const twoInOne = await ask('/catalog', CATALOG_TARGET)
  const holders = (twoInOne.slots || []).filter((slot) => slot.slotKey === 'catalog_bottom' && slot.banner)
  check('сервер віддав у місце рівно один банер', holders.length === 1, String(holders.length))
  const holderId = holders[0]?.banner?.id || ''

  await app.open('/catalog')
  const pageTwo = app.page('catalog', '/catalog')
  check('у розмітці рівно одна смуга', strips(pageTwo) === 1, String(strips(pageTwo)))
  const bannerPictures =
    (pageTwo.match(new RegExp(`src="${PICTURE_CATALOG}"`, 'g')) || []).length +
    (pageTwo.match(new RegExp(`src="${PICTURE_HOME}"`, 'g')) || []).length
  check('і рівно одна картинка банера в розмітці', bannerPictures === 1, String(bannerPictures))
  note(`місце тримає банер ${holderId === bannerId ? 'перший' : holderId === secondId ? 'другий' : holderId}`)
  check('переміг один із двох, а не обидва', holderId === bannerId || holderId === secondId, holderId)

  // The owner pauses the holder through the panel: the queued banner takes the
  // place. There is no rotation system in this project — this is the queue the
  // resolution already implements, seen from the visitor's side.
  const paused = await admin.post(`/api/banner-form/banners/${holderId}/actions/pause`)
  check('пауза через панель виконана', paused.status === 200, `HTTP ${paused.status}`)
  const afterPause = await ask('/catalog', CATALOG_TARGET)
  const newHolder = (afterPause.slots || []).find((slot) => slot.slotKey === 'catalog_bottom' && slot.banner)?.banner?.id || ''
  check('місце віддано другому банеру з черги', Boolean(newHolder) && newHolder !== holderId, newHolder)
  await app.open('/catalog')
  check('і сторінка малює саме його', strips(app.page('catalog', '/catalog')) === 1)

  // ── 8. Payment ──────────────────────────────────────────────────────────
  console.log('\n8. Оплата: без підтвердження банер не видно')

  // The place is left to the second banner alone, so the money question is the
  // only one being asked.
  await admin.post(`/api/banner-form/banners/${bannerId}/actions/unpublish`)
  const onlySecond = await ask('/catalog', CATALOG_TARGET)
  check('другий банер стоїть у місці сам', (onlySecond.banners?.catalog_bottom?.id || '') === secondId, onlySecond.banners?.catalog_bottom?.id)

  const order = await admin.post('/api/bannerOrders', {
    orderNumber: 'TBN-CHECK-72',
    status: 'pending_payment',
    totalPrice: 900,
    bannerId: secondId,
  })
  const orderId = order.body?.id || order.body?.order?.id || ''
  check('тестове замовлення створено (у копії бази)', order.status < 300 && Boolean(orderId), `HTTP ${order.status}`)

  // The relationship lives on the ORDER: the order names the banner it was
  // bought for, and the banner carries no order number at all — a card cannot
  // have somebody else's payment typed into it. Both halves are checked.
  const linked = await admin.patch(`/api/banner-form/banners/${secondId}`, { orderId })
  const storedRows = (await readJson(`${BASE}/api/adBanners`)).body || []
  const linkedRow = Array.isArray(storedRows) ? storedRows.find((row) => String(row.id) === secondId) : null
  check(
    'номер замовлення не вписується в картку банера',
    linked.status === 200 && !String(linkedRow?.orderId || ''),
    `${linked.status} · ${linkedRow?.orderId || '—'}`
  )

  const storedOrders = (await readJson(`${BASE}/api/bannerOrders`, { headers: auth })).body || []
  const linkedOrder = Array.isArray(storedOrders) ? storedOrders.find((row) => String(row.id) === orderId) : null
  check('замовлення називає свій банер', String(linkedOrder?.bannerId || '') === secondId, linkedOrder?.bannerId || '—')

  const unpaidAnswer = await ask('/catalog', CATALOG_TARGET)
  const unpaidIds = Object.values(unpaidAnswer.banners || {}).map((one) => one.id)
  check('неоплачений банер на сайт не потрапляє', !unpaidIds.includes(secondId), unpaidIds.join(','))
  await app.open('/catalog')
  check('і в розмітці його немає', !app.page('catalog', '/catalog').includes(`src="${PICTURE_HOME}"`))

  const paidOrder = await admin.patch(`/api/bannerOrders/${orderId}`, { status: 'paid', paidAt: iso(now) })
  check('оплату замовлення підтверджено', paidOrder.status === 200, `HTTP ${paidOrder.status}`)
  const paidAnswer = await ask('/catalog', CATALOG_TARGET)
  const paidIds = Object.values(paidAnswer.banners || {}).map((one) => one.id)
  check('підтверджена оплата повертає банер у своє місце', paidIds.includes(secondId), paidIds.join(','))
  await app.open('/catalog')
  check('і сторінка його малює', app.page('catalog', '/catalog').includes(`src="${PICTURE_HOME}"`))

  // ── 9. The owner's own data is intact ───────────────────────────────────
  console.log('\n9. Дані власника цілі')

  check('картинка банера справді лежить у проєкті', existsSync(`public${PICTURE_CATALOG}`), PICTURE_CATALOG)
  check('і друга теж', existsSync(`public${PICTURE_HOME}`), PICTURE_HOME)

  const duringRun = JSON.parse(readFileSync(DB_PATH, 'utf8'))
  check(
    'тестові записи справді лягли в базу (перевірка не була порожньою)',
    (duringRun.adBanners || []).length === (DB0.adBanners || []).length + createdIds.length,
    `${(duringRun.adBanners || []).length} vs ${(DB0.adBanners || []).length}+${createdIds.length}`
  )
  note(`історія дій за час перевірки: ${(duringRun.bannerHistory || []).length} рядків`)
  check(
    'історія дій записана справжніми маршрутами панелі',
    (duringRun.bannerHistory || []).some((row) => String(row.bannerId) === bannerId)
  )

  await admin.del(`/api/bannerOrders/${orderId}`)
  await admin.del(`/api/banner-form/banners/${secondId}`)
  await admin.del(`/api/banner-form/banners/${bannerId}`)
} catch (error) {
  failures += 1
  console.log(`\nПеревірка зупинилася: ${error?.message || error}`)
} finally {
  restore()
}

// The restore is proved by the file itself, not by the code that wrote it.
const after = readFileSync(DB_PATH, 'utf8')
check('файл бази після перевірки побайтово той самий', after === BACKUP, `${after.length} vs ${BACKUP.length} байт`)
check('жодного тестового банера не лишилось', !after.includes(MARK))
const leftovers = JSON.parse(after)
check(
  'кількість банерів повернулась до вихідної',
  (leftovers.adBanners || []).length === (DB0.adBanners || []).length,
  `${(leftovers.adBanners || []).length} vs ${(DB0.adBanners || []).length}`
)
check(
  'тестового замовлення не лишилось',
  !(leftovers.bannerOrders || []).some((row) => String(row.orderNumber) === 'TBN-CHECK-72')
)

console.log(failures ? `\nПРОВАЛЕНО: ${failures}` : '\nУсі перевірки пройдено')
process.exit(failures ? 1 : 0)
