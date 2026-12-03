// ── ВІД СТОРІНКИ ДО БАНЕРА НА САЙТІ — НАСКРІЗНА ПЕРЕВІРКА ─────────────────
//
//   node scripts/banner-publish-e2e.mjs
//
// Останній крок програми «Банерна реклама» — це вкладка «Усі банери», з якої
// власник керує всім, що вже створено. Ця перевірка проходить той самий шлях,
// який проходить він, і доводить, що кожна ланка справжня:
//
//   A. ФІЛЬТРИ СПИСКУ (чиста логіка, bannerAds/bannerStatusActions.js)
//      пошук знаходить банер за назвою й за ID; сторінка, місце й період
//      звужують той самий список; «В архіві» — окремий стан, і «усі стани»
//      означає робочий список без архіву; лічильники збігаються з рядками.
//
//   B. ЩО НАМАЛЬОВАНО (esbuild + react-dom/server, справжній компонент)
//      на телефоні — картки (`md:hidden`), на комп'ютері — таблиця в
//      `table-scroll` (жодної горизонтальної прокрутки сторінки); у рядку є ID,
//      стан, вартість і повний набір кнопок: «Редагувати», рухи кампанії,
//      «Історія», «Архівувати» (або «Повернути з архіву») і «Видалити» — лише
//      там, де сервер справді видаляє.
//
//   C. ПОВНИЙ ОБІГ НА СПРАВЖНЬОМУ СЕРВЕРІ
//      сторінка → місце → розмір із налаштувань місця → один файл через
//      справжній /api/banner-form/image → чернетка (сайт її не показує) →
//      публікація (сайт показує саме на цій сторінці й саме в цьому місці) →
//      архів (зникає з сайту й з робочого списку, лишається в «В архіві» з
//      історією) → повернення з архіву → відмова видалити банер з історією →
//      справжнє видалення чернетки → строк показу минув — сайт зняв сам.
//
//   D. НІЧОГО ІНШОГО НЕ ЗРУШИЛОСЯ: рекламні місця, категорії, ціни, акції,
//      замовлення й квитанції побайтово ті самі; завантажений тестовий файл
//      видалено; db.json повернуто назад.
//
// db.json копіюється перед запуском і повертається назад, тому тестових рядків
// у базі власника не лишається.

import { spawn } from 'node:child_process'
import { mkdtempSync, readFileSync, unlinkSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { build } from 'esbuild'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(ROOT)

const PORT = process.env.CHECK_PORT || String(5900 + Math.floor(Math.random() * 200))
const BASE = `http://127.0.0.1:${PORT}`
const DB_PATH = 'db.json'
const BACKUP = readFileSync(DB_PATH, 'utf8')
const CONFIG = JSON.parse(readFileSync('admin.config.json', 'utf8'))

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
const sleep = (ms) => new Promise((done) => setTimeout(done, ms))
const url = (file) => pathToFileURL(resolve(ROOT, file)).href

const HOUR = 60 * 60 * 1000
const now = Date.parse('2026-12-01T12:00:00.000Z')
const iso = (ms) => new Date(ms).toISOString()

// ── A. The list's filters, as pure arithmetic ──────────────────────────────
const actions = await import(url('src/features/admin/bannerAds/bannerStatusActions.js'))
const {
  bannerCounts,
  bannerPageOptions,
  bannerRowSafeActions,
  bannerRowState,
  bannerSlotOptions,
  bannerStatusOptions,
  emptyFilters,
  filterBannerRows,
  filtersAreOn,
  sortBannerRows,
} = actions

const rows = [
  // running now, on the catalogue, in the wide strip
  { id: 'a1b2c3d4-running', title: 'Шини — грудень', status: 'published', enabled: true, imageUrl: '/uploads/a.png', pageId: 'catalog', pageType: 'catalog', pagePath: '/catalog', slotKey: 'catalog', slotName: 'Каталог — смуга', price: 900, startsAt: iso(now - 5 * 24 * HOUR), endsAt: iso(now + 5 * 24 * HOUR) },
  // a draft on the home page, never published — the only kind that may be deleted
  { id: 'e5f6a7b8-draft', title: 'Ноутбуки — січень', status: 'draft', pageId: 'home', pageType: 'home', pagePath: '/', slotKey: 'home_top', slotName: 'Головна — під банером', canDelete: true },
  // put away: it must never be drawn, counted as active or offered a move
  { id: 'c9d0e1f2-archived', title: 'Взуття — архів', status: 'published', enabled: false, archivedAt: iso(now - 2 * 24 * HOUR), imageUrl: '/uploads/c.png', pageId: 'catalog', pageType: 'catalog', pagePath: '/catalog', slotKey: 'catalog', slotName: 'Каталог — смуга', price: 700 },
  // waiting for its start date
  { id: 'aa11bb22-scheduled', title: 'Меблі — січень', status: 'published', enabled: true, imageUrl: '/uploads/d.png', pageId: 'catalog', pageType: 'catalog', pagePath: '/catalog', slotKey: 'catalog', slotName: 'Каталог — смуга', startsAt: iso(now + 3 * 24 * HOUR) },
  // finished long ago
  { id: 'cc33dd44-expired', title: 'Посуд — листопад', status: 'published', enabled: true, imageUrl: '/uploads/e.png', pageId: 'home', pageType: 'home', pagePath: '/', slotKey: 'home_top', slotName: 'Головна — під банером', startsAt: iso(now - 40 * 24 * HOUR), endsAt: iso(now - 10 * 24 * HOUR) },
]

console.log('Фільтри списку (чиста логіка)')

const ids = (list) => list.map((row) => row.id).join(',')

check(
  '«усі стани» — це робочий список: архів у нього не входить',
  filterBannerRows(rows, {}, now).length === 4 &&
    !filterBannerRows(rows, {}, now).some((row) => row.archivedAt),
  ids(filterBannerRows(rows, {}, now))
)
check(
  'стан «В архіві» показує лише архів',
  ids(filterBannerRows(rows, { status: 'archived' }, now)) === 'c9d0e1f2-archived',
  ids(filterBannerRows(rows, { status: 'archived' }, now))
)
check(
  'пошук знаходить банер за ID (як «#», так і без нього)',
  filterBannerRows(rows, { query: '#aa11bb22' }, now).length === 1 &&
    filterBannerRows(rows, { query: 'aa11bb22' }, now).length === 1
)
check(
  'пошук знаходить банер за назвою',
  filterBannerRows(rows, { query: 'ноутб' }, now).length === 1
)
check(
  'фільтр за сторінкою лишає банери саме цієї сторінки',
  ids(filterBannerRows(rows, { pageId: 'home' }, now)) === 'e5f6a7b8-draft,cc33dd44-expired',
  ids(filterBannerRows(rows, { pageId: 'home' }, now))
)
check(
  'фільтр за місцем лишає банери саме цього місця',
  filterBannerRows(rows, { slotKey: 'home_top' }, now).length === 2
)
check(
  'період — це ПЕРЕТИН: банер, що почався раніше, але ще йде, у вибірці',
  ids(filterBannerRows(rows, { from: '2026-12-03', to: '2026-12-04' }, now)).includes(
    'a1b2c3d4-running'
  )
)
check(
  'період у минулому не показує банер, що вже завершився',
  !ids(filterBannerRows(rows, { from: '2026-11-01', to: '2026-11-05' }, now)).includes(
    'a1b2c3d4-running'
  )
)
check(
  'сторінка + період працюють разом',
  ids(filterBannerRows(rows, { pageId: 'catalog', from: '2026-12-02', to: '2026-12-03' }, now)) ===
    'a1b2c3d4-running',
  ids(filterBannerRows(rows, { pageId: 'catalog', from: '2026-12-02', to: '2026-12-03' }, now))
)
check(
  'лічильники: робочий список і архів — окремо',
  bannerCounts(rows, now).total === 4 && bannerCounts(rows, now).archived === 1,
  JSON.stringify(bannerCounts(rows, now))
)
check(
  'у фільтрі станів архів має власну цифру',
  bannerStatusOptions(rows, {}, now).some((option) => option.id === 'archived' && option.count === 1)
)
check(
  'список сторінок для фільтра — з реальних рядків, без вигаданих',
  bannerPageOptions(rows).length === 2 &&
    bannerPageOptions(rows).every((option) => option.count > 0),
  bannerPageOptions(rows).map((option) => option.label).join(' | ')
)
check(
  'список місць для фільтра називає місце, а не ключ',
  bannerSlotOptions(rows).some((option) => option.label.includes('Каталог — смуга'))
)
check(
  'скидання повертає порожні фільтри',
  filtersAreOn({ ...emptyFilters() }) === false &&
    filtersAreOn({ ...emptyFilters(), pageId: 'home' }) === true
)
check(
  'сортування ставить те, що на сайті, вище за архів',
  sortBannerRows(rows, now).findIndex((row) => row.id === 'c9d0e1f2-archived') === rows.length - 1,
  sortBannerRows(rows, now).map((row) => row.id).join(',')
)
check(
  'архівний рядок називає себе «В архіві» й не пропонує рухів кампанії',
  bannerRowState(rows[2], now).label === 'В архіві' &&
    bannerRowState(rows[2], now).archived === true
)
check(
  'архівний рядок пропонує «Повернути з архіву»',
  bannerRowSafeActions(rows[2]).map((action) => action.id).join(',') === 'restore'
)
check(
  '«Видалити» є лише там, де сервер справді видаляє',
  bannerRowSafeActions(rows[1]).map((action) => action.id).join(',') === 'archive,delete' &&
    bannerRowSafeActions(rows[0]).map((action) => action.id).join(',') === 'archive'
)

// ── B. What is drawn ──────────────────────────────────────────────────────
const serverForm = await import(url('server-banner-form.js'))
const { buildBannerRow } = await import(url('src/lib/bannerSchedule.js'))

const db = JSON.parse(BACKUP)
const renderRows = [
  buildBannerRow(
    {
      title: 'Шини — грудень',
      pageId: 'catalog',
      pageType: 'catalog',
      pagePath: '/catalog',
      pageLabel: 'Каталог',
      slotKey: 'catalog',
      imageUrl: '/uploads/1796080728874-07791004.png',
      imageWidth: 1200,
      imageHeight: 200,
      href: '/catalog?category=cars',
      price: 900,
      startsAt: iso(now - HOUR),
      endsAt: iso(now + 5 * 24 * HOUR),
    },
    { id: 'render-running', publish: true, now }
  ),
  buildBannerRow(
    {
      title: 'Ноутбуки — чернетка',
      pageId: 'home',
      pageType: 'home',
      pagePath: '/',
      slotKey: 'home_top',
    },
    { id: 'render-draft', publish: false, now }
  ),
  {
    ...buildBannerRow(
      {
        title: 'Взуття — в архіві',
        pageId: 'catalog',
        pageType: 'catalog',
        pagePath: '/catalog',
        slotKey: 'catalog',
        imageUrl: '/uploads/1796080738704-278761fb.png',
        imageWidth: 1200,
        imageHeight: 200,
        price: 700,
      },
      { id: 'render-archived', publish: true, now }
    ),
    archivedAt: iso(now - 2 * 24 * HOUR),
    enabled: false,
  },
]

const dbCopy = { ...db, adBanners: renderRows, bannerHistory: [] }
const viewRows = serverForm.bannersView(dbCopy, now)

const bundleDir = mkdtempSync(join(tmpdir(), 'banner-e2e-'))
const entryFile = join(bundleDir, 'entry.jsx')
writeFileSync(
  entryFile,
  `
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { SITE_PAGES } from ${JSON.stringify(resolve(ROOT, 'src/app/router.jsx'))}
import { registerSiteRoutes, getSitePages } from ${JSON.stringify(resolve(ROOT, 'src/lib/sitePages.js'))}
import { BannerLedger, BannerListView } from ${JSON.stringify(resolve(ROOT, 'src/features/admin/bannerBannersTab.jsx'))}

registerSiteRoutes(SITE_PAGES)

const ROWS = ${JSON.stringify(viewRows)}
const wrap = (element) => renderToStaticMarkup(React.createElement(MemoryRouter, null, element))

export const ledger = wrap(
  React.createElement(BannerLedger, { rows: ROWS, now: ${now}, busyId: '', onAct: () => {}, onHistory: () => {} })
)

// The screen around the table, as the owner meets it before the read lands: the
// search, the four narrowings and the state chips are drawn at once, so their
// markup is real even while the rows are still on their way.
export const listScreen = wrap(React.createElement(BannerListView))

// The site's real pages, read through the SAME registry the form's picker uses —
// node cannot import the .jsx router, so the answer is produced inside the bundle.
export const sitePages = getSitePages()
`
)

const bundlePath = join(bundleDir, 'bundle.mjs')
await build({
  entryPoints: [entryFile],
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
const ledger = app.ledger

console.log('\nЩо намальовано (справжній рендер)')

check(
  'у розмітці є обидві розкладки — картки для телефона й таблиця для комп’ютера',
  ledger.includes('md:hidden') && ledger.includes('hidden md:block')
)
check(
  'таблиця прокручується всередині своєї рамки, а не тягне сторінку',
  ledger.includes('table-scroll') && ledger.includes('min-w-[50rem]')
)
check(
  'у рядку є ID у моноширинному вигляді',
  ledger.includes('#render-r'),
  ledger.match(/#render-\w+/)?.[0] || ''
)
check(
  'архівний банер підписаний «В архіві»',
  ledger.includes('В архіві')
)
check(
  'архівному банеру пропонують «Повернути з архіву», а не «Опублікувати»',
  ledger.includes('Повернути з архіву')
)
check(
  // Both layouts are in the markup and CSS decides which one is seen, so one
  // row prints its buttons twice: the draft is the ONLY row that may be removed.
  '«Видалити» є лише в рядку чернетки',
  (ledger.match(/>Видалити</g) || []).length === 2,
  String((ledger.match(/>Видалити</g) || []).length)
)
check(
  'банер, що стоїть на сайті, має «Призупинити» й «Архівувати»',
  ledger.includes('Призупинити') && ledger.includes('Архівувати')
)
check(
  // «Історія» appears once as a row of the phone card's table of facts, so the
  // button count is compared loosely — what matters is that every row has one
  // in both layouts.
  'у кожному рядку є «Редагувати» та «Історія» (у двох розкладках)',
  (ledger.match(/>Редагувати</g) || []).length === 6 &&
    (ledger.match(/>Історія</g) || []).length >= 6,
  `${(ledger.match(/>Редагувати</g) || []).length} / ${(ledger.match(/>Історія</g) || []).length}`
)
check('вартість у рядку — у гривні', ledger.includes('900 ₴'))

// ── The screen around the table: search, four narrowings, chips ────────────
const listScreen = app.listScreen || ''
check(
  'пошук обіцяє й пошук за ID',
  listScreen.includes('назва, ID, сторінка, місце'),
  listScreen.includes('Пошук') ? 'плейсхолдер інший' : 'пошуку немає'
)
check(
  'фільтри сторінки й місця — це списки з реальним першим пунктом',
  listScreen.includes('Усі сторінки') && listScreen.includes('Усі місця')
)
check(
  'період задається двома датами',
  (listScreen.match(/type="date"/g) || []).length === 2,
  String((listScreen.match(/type="date"/g) || []).length)
)
check('є кнопка «Скинути», поки нічого не звужено — неактивна', listScreen.includes('Скинути') && listScreen.includes('disabled'))
check(
  'фільтри розкладено сіткою на дві колонки — на телефоні нічого не виїжджає за екран',
  listScreen.includes('grid-cols-2') && listScreen.includes('sm:grid-cols-3')
)
check(
  'у фільтрів є підписи для читача екрана',
  (listScreen.match(/class="sr-only"/g) || []).length >= 4,
  String((listScreen.match(/class="sr-only"/g) || []).length)
)

// ── C. The whole way round, on the real server ────────────────────────────
const server = spawn(process.execPath, ['server.js'], {
  env: { ...process.env, PORT, TELEGRAM_DISABLE: '1' },
  stdio: ['ignore', 'pipe', 'pipe'],
})

let ready = false
let serverErrors = ''
server.stdout.on('data', (chunk) => {
  if (chunk.toString().includes(`server on ${PORT}`)) ready = true
})
server.stderr.on('data', (chunk) => {
  serverErrors += chunk.toString()
})

const uploaded = []

try {
  for (let i = 0; i < 160 && !ready; i += 1) await sleep(100)
  check('сервер піднявся', ready, serverErrors.slice(0, 300))

  if (ready) {
    const request = async (path, { token, method = 'GET', body } = {}) => {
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

    console.log('\nСервер: аудієнція й ключі')

    const captcha = await request('/captcha')
    const login = await request('/admin/login', {
      method: 'POST',
      body: { password: CONFIG.password, captchaId: captcha.body?.id, captchaAnswer: '1' },
    })
    const token = login.body?.token || ''
    check('адмінський токен отримано', Boolean(token), `код ${login.status}`)

    // ── The untouched collections, for the final comparison ──────────────
    const untouched = JSON.parse(BACKUP)
    const snapshot = (source) =>
      JSON.stringify({
        adSlots: source.adSlots,
        categories: source.categories,
        promotionPricing: source.promotionPricing,
        adPromotions: source.adPromotions,
        bannerOrders: source.bannerOrders,
        productBanners: source.productBanners,
        orderReceipts: source.orderReceipts,
        paymentRequests: source.paymentRequests,
        tariffPlans: source.tariffPlans,
      })
    const before = snapshot(untouched)

    console.log('\nСервер: сторінка → місце → розмір → файл')

    const options = await request('/banner-form/options', { token })
    const slots = Array.isArray(options.body?.slots) ? options.body.slots : []
    // A place that really carries a size of its own — the one fact a publish
    // cannot do without (task 3). The first one the owner's own data offers.
    const slot = slots.find((one) => one.sizeSet && one.size?.width > 0) || null
    check('у рекламних місцях є місце із заданим розміром', Boolean(slot), String(slots.length))

    // The pages come from the bundle: it registered the Router's own route list
    // and asked the same registry the form's page picker asks.
    const pages = app.sitePages || []
    check('реєстр сторінок сайту прочитано', pages.length > 0, String(pages.length))
    const kinds = slot?.pageTypes || []
    const page =
      kinds.includes('global')
        ? pages.find((one) => one.type === 'home' && one.adEnabled)
        : pages.find((one) => kinds.includes(one.type) && one.adEnabled) || null

    check(
      'до місця знайдено справжню сторінку сайту, де воно стоїть',
      Boolean(page),
      `${JSON.stringify(kinds)}`
    )

    // One file, through the door the form really uses.
    const png = readFileSync('public/uploads/1796080728874-07791004.png')
    const form = new FormData()
    form.append('file', new Blob([png], { type: 'image/png' }), 'e2e-banner.png')
    const upload = await fetch(`${BASE}/api/banner-form/image`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    })
    const uploadBody = await upload.json().catch(() => null)
    const imageUrl = uploadBody?.url || ''
    if (imageUrl) uploaded.push(imageUrl)
    check('один файл завантажено справжнім маршрутом', upload.status === 201 && Boolean(imageUrl), `код ${upload.status}`)
    check(
      'сервер виміряв файл і повернув його пікселі',
      Number(uploadBody?.width) > 0 && Number(uploadBody?.height) > 0,
      `${uploadBody?.width} × ${uploadBody?.height}`
    )

    const wall = Date.now()
    const body = {
      title: 'E2E — банер із форми',
      pageId: page.key,
      pageType: page.type,
      pagePath: page.path,
      pageLabel: page.name,
      slotKey: slot.key,
      imageUrl,
      imageWidth: Number(uploadBody?.width) || 0,
      imageHeight: Number(uploadBody?.height) || 0,
      href: 'https://example.com/e2e',
      price: 900,
      startsAt: iso(wall - HOUR),
      endsAt: iso(wall + 5 * 24 * HOUR),
    }

    console.log('\nСервер: чернетка → публікація → сайт')

    const draft = await request('/banner-form/banners', { token, method: 'POST', body: { ...body, publish: false } })
    const draftId = draft.body?.banner?.id || ''
    check('чернетку створено', draft.status === 201 && Boolean(draftId), JSON.stringify(draft.body?.errors || draft.status))
    check(
      'чернетка показує розмір САМЕ цього місця, а не свій',
      draft.body?.banner?.slotSize?.width === slot.size.width &&
        draft.body?.banner?.slotSize?.height === slot.size.height,
      JSON.stringify(draft.body?.banner?.slotSize)
    )

    const liveQuery = `/banner-form/live?pageId=${encodeURIComponent(page.key)}&pageType=${encodeURIComponent(page.type)}&path=${encodeURIComponent(page.path)}`
    check(
      'чернетки на сайті немає',
      (await request(liveQuery)).body?.banners?.[slot.key] == null
    )

    const published = await request(`/banner-form/banners/${draftId}/actions/publish`, { token, method: 'POST' })
    check('банер опубліковано', published.status === 200 && published.body?.banner?.status === 'active', `код ${published.status}`)

    const liveNow = await request(liveQuery)
    check(
      'сайт показує його саме на цій сторінці й саме в цьому місці',
      liveNow.body?.banners?.[slot.key]?.id === draftId,
      JSON.stringify(Object.keys(liveNow.body?.banners || {}))
    )
    check(
      'посилання банера доходить до сторінки',
      liveNow.body?.banners?.[slot.key]?.href === 'https://example.com/e2e'
    )
    const otherPage = pages.find((one) => one.key !== page.key && one.adEnabled && one.type === page.type)
    if (otherPage) {
      const otherLive = await request(
        `/banner-form/live?pageId=${encodeURIComponent(otherPage.key)}&pageType=${encodeURIComponent(otherPage.type)}&path=${encodeURIComponent(otherPage.path)}`
      )
      check(
        'на іншій сторінці того самого типу його немає',
        otherLive.body?.banners?.[slot.key]?.id !== draftId
      )
    }

    console.log('\nСервер: архів, повернення й видалення')

    const archived = await request(`/banner-form/banners/${draftId}/actions/archive`, { token, method: 'POST' })
    check('банер прибрано в архів', archived.status === 200 && archived.body?.banner?.archived === true)
    check(
      'архівний банер зникає з сайту',
      (await request(liveQuery)).body?.banners?.[slot.key] == null
    )

    const listing = await request('/banner-form/banners', { token })
    const archivedRow = (listing.body?.banners || []).find((row) => row.id === draftId)
    check(
      'у списку він лишається — як «В архіві», з історією',
      archivedRow?.listStatus === 'archived' && archivedRow?.historyCount >= 3,
      JSON.stringify({ status: archivedRow?.listStatus, history: archivedRow?.historyCount })
    )
    check(
      'лічильники списку тримають архів окремо',
      Number(listing.body?.counts?.archived) >= 1 &&
        (listing.body?.banners || []).some((row) => row.id === draftId && row.archived)
    )

    const restore = await request(`/banner-form/banners/${draftId}/actions/restore`, { token, method: 'POST' })
    check('банер повернуто з архіву', restore.status === 200 && !restore.body?.banner?.archived)
    check(
      'після повернення він знову на сайті',
      (await request(liveQuery)).body?.banners?.[slot.key]?.id === draftId
    )
    check(
      'поки банер в архіві, рухи кампанії не пропонуються',
      Array.isArray(archivedRow?.actions) && archivedRow.actions.length === 0
    )

    const refused = await request(`/banner-form/banners/${draftId}`, { token, method: 'DELETE' })
    check(
      'банер з історією не видаляється — сервер відмовляє',
      refused.status === 409 && refused.body?.refused === true,
      `код ${refused.status}`
    )
    check(
      'відмова каже прибрати в архів, а не «помилка»',
      /архів/i.test(String(refused.body?.error || '')),
      String(refused.body?.error || '')
    )
    check(
      'після відмови банер усе ще в базі',
      (await request('/banner-form/banners', { token })).body?.banners?.some((row) => row.id === draftId)
    )

    // A draft that never left the drafts carries no record — it may go.
    const spare = await request('/banner-form/banners', {
      token,
      method: 'POST',
      body: { ...body, title: 'E2E — чернетка на видалення', publish: false },
    })
    const spareId = spare.body?.banner?.id || ''
    const removed = await request(`/banner-form/banners/${spareId}`, { token, method: 'DELETE' })
    check('чернетку справді видалено', removed.status === 200 && removed.body?.deleted === true, `код ${removed.status}`)
    check(
      'видаленої чернетки немає ні в списку, ні в історії',
      !(await request('/banner-form/banners', { token })).body?.banners?.some((row) => row.id === spareId) &&
        ((await request(`/banner-form/banners/${spareId}/history`, { token })).body?.history || []).length === 0
    )

    console.log('\nСервер: строк показу сам знімає банер')

    // The live banner is taken off first: a place draws ONE banner, so a second
    // one would be hidden behind it and this step would prove nothing.
    await request(`/banner-form/banners/${draftId}/actions/unpublish`, { token, method: 'POST' })
    const shortBody = {
      ...body,
      title: 'E2E — короткий строк',
      startsAt: iso(Date.now() - HOUR),
      endsAt: iso(Date.now() + 2500),
    }
    const short = await request('/banner-form/banners', { token, method: 'POST', body: { ...shortBody, publish: true } })
    const shortId = short.body?.banner?.id || ''
    check('банер із коротким строком опубліковано', Boolean(shortId), JSON.stringify(short.body?.errors || short.status))
    check(
      'поки строк не минув — він на сторінці',
      (await request(liveQuery)).body?.banners?.[slot.key]?.id === shortId
    )

    await sleep(3000)

    check(
      'строк минув — сайт зняв його сам, без жодної дії власника',
      (await request(liveQuery)).body?.banners?.[slot.key] == null
    )
    const swept = await request('/banner-form/sweep', { token, method: 'POST' })
    check('прибирання записало «строк минув» в історію', Number(swept.body?.count) >= 1)

    const history = await request(`/banner-form/banners/${draftId}/history`, { token })
    const labels = (history.body?.history || []).map((row) => row.label)
    check(
      'історія банера містить створення, публікацію, архів і повернення',
      ['Створено', 'Опубліковано', 'Прибрано в архів', 'Повернуто з архіву'].every((label) =>
        labels.includes(label)
      ),
      labels.join(' · ')
    )
    check(
      'історія йде від найновішого до найстарішого',
      (history.body?.history || []).every(
        (row, index, all) => index === 0 || new Date(all[index - 1].at) >= new Date(row.at)
      )
    )

    const stillThere = JSON.parse(readFileSync(DB_PATH, 'utf8'))
    check(
      'місця, категорії, ціни, акції, замовлення й квитанції не зрушили',
      snapshot(stillThere) === before
    )
  }
} finally {
  server.kill()
  // The test pictures go back out of public/uploads — an upload nobody keeps.
  uploaded.forEach((url_) => {
    const path = join('public', String(url_).replace(/^\//, ''))
    if (existsSync(path)) {
      try {
        unlinkSync(path)
      } catch {
        /* already gone */
      }
    }
  })
  writeFileSync(DB_PATH, BACKUP)
  const restored = JSON.parse(readFileSync(DB_PATH, 'utf8'))
  check(
    'база повернута назад — тестових банерів не лишилося',
    !(restored.adBanners || []).some((row) => String(row.title || '').startsWith('E2E —'))
  )
  check('тестовий файл прибрано з public/uploads', uploaded.every((url_) => !existsSync(join('public', String(url_).replace(/^\//, '')))))
}

console.log(failures ? `\n${failures} перевірок не пройдено` : '\nУсі перевірки пройдено')
process.exit(failures ? 1 : 0)
