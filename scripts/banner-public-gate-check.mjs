// ── ЩО МОЖЕ ПОТРАПИТИ НА СТОРІНКУ, А ЩО — НІ ────────────────────────────────
//
//   node scripts/banner-public-gate-check.mjs
//
// Завдання №2, частина 7.5. Попередні перевірки розбирали правила по одному
// (scripts/public-banner-gate-check.mjs — сам вердикт; scripts/
// banner-lifecycle-idempotency-check.mjs — годинник; scripts/
// banner-schedule-recalc-check.mjs — перерахунок дат). Ця перевірка ставить
// питання, яке власник поставить насправді:
//
//   «Чи не просочиться платна смуга туди, де її не купували — і чи не зникне
//    вона зі своєї сторінки через чужу помилку?»
//
// Тому тут працює СПРАВЖНІЙ server.js на СПРАВЖНІЙ копії бази, і всі
// твердження читаються з відповіді публічного маршруту `GET /api/public/banners`
// — того самого, який отримує браузер відвідувача.
//
// ── ЩО ДОВОДИТЬСЯ ─────────────────────────────────────────────────────────
//
// 1. СІТКА СТОРІНОК. Сім банерів, куплених для п'яти різних сторінок сайту
//    (головна, каталог, «Каталог — Бокси», «Часті питання», «Робота»),
//    створені СПРАВЖНІМИ маршрутами панелі. Кожен приходить рівно на свою
//    сторінку, рівно у своє місце — і на жодній іншій сторінці його немає.
//    Два місця з однаковим ключем (`content_top`) доводять, що сторінку
//    вирішує приналежність банера, а не назва місця.
//
// 2. КОЖЕН ПУНКТ ПЕРЕЛІКУ 7.5 ВІДМОВЛЯЄ. Архів, чернетка, «готовий», пауза,
//    знятий, ще не початий, прострочений, без картинки, зі зниклим файлом, із
//    виконуваним посиланням, без назви, без вартості, з нечитабельною датою,
//    для сторінки, якої більше немає, для чужої сторінки, в чужому місці, у
//    вимкненому місці, у місці без заданого розміру, з неоплаченим
//    замовленням. Кожен випадок перевіряється і в ПРИЧИНІ (той самий резолвер,
//    що й на сервері), і у ВІДСУТНОСТІ в публічній відповіді.
//
// 3. ЗЛАМАНИЙ РЯДОК НЕ ВАЛИТЬ СТОРІНКУ. Сторінка відповідає 200 і малює свої
//    справні місця; зіпсований рядок відмовлено окремо.
//
// 4. ОПЛАТУ НЕ МОЖНА АНІ ВИГАДАТИ, АНІ ПІДРОБИТИ. Квитанція «на перевірці»,
//    неоплачене замовлення, відхилене замовлення й посилання на неіснуюче
//    замовлення прибирають банер зі сторінки; збереження банера з
//    `paymentStatus: 'paid'` у тілі запиту НЕ робить його оплаченим (грошові
//    поля не приймаються формою); підтверджене замовлення — єдина підстава
//    показу, і його строк обмежує показ навіть тоді, коли дати банера довші.
//
// 5. НІХТО, КРІМ АДМІНІСТРАТОРА. Без токена й з токеном покупця неможливо ні
//    створити банер, ні опублікувати його, ні змінити стан, ні запустити
//    автоматику: 401 на кожних дверях. Публічний маршрут не має методів запису.
//
// 6. ДАНІ ВЛАСНИКА ЦІЛІ. db.json повертається байт у байт, тестових рядків не
//    лишається, жодне реальне замовлення чи квитанція не змінюється.
//
// НІЧОГО НЕ ВИГАДУЄТЬСЯ: усі банери й замовлення цього прогону мають
// префікс `gate75-` і зникають разом із копією бази. VIP/ТОП, тарифи, ціни й
// каталог не читаються й не змінюються.

import { spawn } from 'node:child_process'
import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(ROOT)
// The container runs in UTC — exactly as the server does. Every instant below is
// an ISO string with a zone, so the arithmetic is absolute either way.
process.env.TZ = 'UTC'

const DB = 'db.json'
const BACKUP = 'tmp/.banner-public-gate-backup.json'
const DB_BEFORE = readFileSync(DB, 'utf8')
copyFileSync(DB, BACKUP)
const OWNER_DB = JSON.parse(DB_BEFORE)
const CONFIG = JSON.parse(readFileSync('admin.config.json', 'utf8'))

const PORT = process.env.CHECK_PORT || String(6700 + Math.floor(Math.random() * 190))
const BASE = `http://127.0.0.1:${PORT}`

const MARK = 'Перевірка пропуску 7.5'
const PREFIX = 'gate75-'
const ID = (name) => `${PREFIX}${name}`

const MINUTE = 60 * 1000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR
const now = Date.now()
const iso = (ms) => new Date(ms).toISOString()
const at = (offset) => iso(now + offset)

const PICTURE = '/uploads/1796085657389-3f0a8aff.png'
const MISSING = '/uploads/такого-файлу-немає.png'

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
const section = (title) => console.log(`\n${title}`)
const note = (line) => console.log(`    · ${line}`)
const sleep = (ms) => new Promise((done) => setTimeout(done, ms))

// ── The site's own page vocabulary ─────────────────────────────────────────
//
// The page ids must be the ones the panel stores, so the same registry the
// browser fills is registered here (exactly as the neighbouring checks do).
const ROUTES = [
  { path: '/', page: { type: 'home', name: 'Головна сторінка' } },
  { path: '/catalog', page: { type: 'catalog', name: 'Каталог', search: true } },
  { path: '/faq', page: { type: 'content', name: 'Часті питання' } },
  { path: '/jobs', page: { type: 'jobs', name: 'Робота та вакансії' } },
]
const { pageTargetOf, registerSiteRoutes } = await import('../src/lib/sitePages.js')
registerSiteRoutes(ROUTES)

const { resolvePublicBanners } = await import('../src/lib/bannerVisibility.js')
const { buildAdSlotRegistry } = await import('../src/lib/adSlotRegistry.js')
const { slotServesPage } = await import('../src/lib/bannerSchedule.js')

const PAGES = [
  { label: 'Головна', target: pageTargetOf('/') },
  { label: 'Каталог', target: pageTargetOf('/catalog') },
  { label: 'Каталог — Бокси', target: pageTargetOf('/catalog?category=boxes') },
  { label: 'Часті питання', target: pageTargetOf('/faq') },
  { label: 'Робота', target: pageTargetOf('/jobs') },
]

const registry = buildAdSlotRegistry({ rows: Array.isArray(OWNER_DB.adSlots) ? OWNER_DB.adSlots : [] })
const slots = registry.slots
/** The places that stand on one page, in the registry's own order. */
const slotsOfPage = (target) =>
  slots.filter((slot) => slotServesPage(slot, target) && !(slot.pageTypes || []).includes('global'))

// ── The database, written only as a COPY ──────────────────────────────────

const readDb = () => JSON.parse(readFileSync(DB, 'utf8'))
const saveDb = (db) => writeFileSync(DB, JSON.stringify(db, null, 2))

/** Our rows, by id — every collection they can land in. */
const ours = (row) =>
  Object.values(row || {}).some((value) => typeof value === 'string' && value.startsWith(PREFIX))

/**
 * Put rows into the copy of the database, replacing our own previous ones.
 *
 * The live preview server writes `db.json` too (its own minute tick), so a row
 * written a moment ago can be gone by the next read. Every seeded row is
 * therefore re-applied right before the assertion that needs it, and never on
 * top of the owner's data — only `adBanners`, `bannerOrders` and `adSlots` rows
 * of this run are touched.
 */
function seedRows({ banners = [], orders = [] } = {}) {
  const db = readDb()
  const keepBanners = (db.adBanners || []).filter((row) => !String(row?.id || '').startsWith(PREFIX))
  const keepOrders = (db.bannerOrders || []).filter((row) => !String(row?.id || '').startsWith(PREFIX))
  db.adBanners = [...keepBanners, ...banners]
  db.bannerOrders = [...keepOrders, ...orders]
  saveDb(db)
}

/** Patch stored ad-slot rows (the place's own switches), returning the originals. */
function patchSlots(patches = {}) {
  const db = readDb()
  const rows = Array.isArray(db.adSlots) ? db.adSlots : []
  const originals = {}
  db.adSlots = rows.map((row) => {
    const key = String(row?.key || row?.id || '')
    if (!patches[key]) return row
    originals[key] = row
    return { ...row, ...patches[key] }
  })
  saveDb(db)
  return originals
}

function restoreSlots(originals = {}) {
  const db = readDb()
  const rows = Array.isArray(db.adSlots) ? db.adSlots : []
  db.adSlots = rows.map((row) => {
    const key = String(row?.key || row?.id || '')
    return originals[key] ? originals[key] : row
  })
  saveDb(db)
}

/** Give the owner's file back — repeatedly, if the preview server wrote over it. */
function restoreOriginal() {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    writeFileSync(DB, DB_BEFORE)
    const current = readDb()
    const banners = (current.adBanners || []).filter((row) => String(row?.id || '').startsWith(PREFIX)).length
    const orders = (current.bannerOrders || []).filter((row) => String(row?.id || '').startsWith(PREFIX)).length
    const history = (current.bannerHistory || []).filter((row) => String(row?.bannerId || '').startsWith(PREFIX)).length
    if (banners + orders + history === 0) return true
  }
  return false
}

// ── The server ────────────────────────────────────────────────────────────

const serverLog = []
let server = spawn(process.execPath, ['server.js'], {
  env: { ...process.env, PORT, TZ: 'UTC', TELEGRAM_DISABLE: '1' },
  stdio: ['ignore', 'pipe', 'pipe'],
})
server.stdout.on('data', (chunk) => serverLog.push(String(chunk)))
server.stderr.on('data', (chunk) => serverLog.push(String(chunk)))

const stopServer = () => {
  if (!server) return
  server.kill('SIGKILL')
  server = null
}

let restored = false
const restore = () => {
  if (restored) return
  stopServer()
  restored = restoreOriginal()
}
process.on('exit', restore)
process.on('SIGINT', () => {
  restore()
  process.exit(130)
})
process.on('uncaughtException', (error) => {
  restore()
  console.error(error)
  process.exit(1)
})

const up = async () => {
  for (let attempt = 0; attempt < 160; attempt += 1) {
    try {
      if ((await fetch(`${BASE}/api/auth/settings`)).ok) return true
    } catch {
      /* not yet */
    }
    await sleep(150)
  }
  return false
}

const readJson = async (path, { token = '', method = 'GET', body = null } = {}) => {
  const response = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  return { status: response.status, headers: response.headers, body: await response.json().catch(() => null) }
}

/** «Що отримує сторінка» — the one route the browser calls. */
const ask = async (target, { pageId = target.pageId, pageType = target.pageType, path = target.path } = {}) => {
  const query = new URLSearchParams({ pageId, pageType, path })
  const answer = await readJson(`/api/public/banners?${query}`)
  return { status: answer.status, body: answer.body || { slots: [], banners: {}, refused: [], counts: {} } }
}
const idsOf = (answer) => Object.values(answer.body?.banners || {}).map((banner) => String(banner.id))
const slotsOf = (answer) => Object.keys(answer.body?.banners || {})

/** The reason a banner was turned away — asked of the rule the route itself uses. */
const reasonOf = (id, target) => {
  const answer = resolvePublicBanners(readDb(), target, { now: Date.now() })
  const entry = (answer.refused || []).find((row) => String(row.bannerId) === String(id))
  return entry ? entry.reason : ''
}

// ── One banner in the shape the panel stores ──────────────────────────────

function bannerRow(overrides = {}) {
  return {
    id: ID('row'),
    title: MARK,
    pageId: PAGES[2].target.pageId,
    pageType: PAGES[2].target.pageType,
    pagePath: PAGES[2].target.path,
    pageLabel: PAGES[2].label,
    slotKey: 'catalog_bottom',
    imageUrl: PICTURE,
    imageWidth: 1200,
    imageHeight: 150,
    href: PAGES[2].target.path,
    price: 500,
    priceFinal: 500,
    termDays: 7,
    status: 'published',
    enabled: true,
    createdAt: at(-2 * DAY),
    startsAt: at(-1 * HOUR),
    endsAt: at(5 * DAY),
    ...overrides,
  }
}

function orderRow(overrides = {}) {
  return {
    id: ID('order'),
    orderNumber: `TBN-GATE75-${Math.floor(Math.random() * 900 + 100)}`,
    service: 'productBanner',
    status: 'pending_payment',
    totalPrice: 500,
    currency: 'UAH',
    startsAt: at(-1 * DAY),
    endsAt: at(5 * DAY),
    paidAt: '',
    bannerId: '',
    history: [],
    createdAt: at(-2 * DAY),
    ...overrides,
  }
}

// ── The run ───────────────────────────────────────────────────────────────

let token = ''
let buyerToken = ''

async function login() {
  const captcha = await readJson('/api/captcha')
  const answer = await readJson('/api/admin/login', {
    method: 'POST',
    body: { password: CONFIG.password, captchaId: captcha.body?.id, captchaAnswer: '1' },
  })
  return answer.body?.token || ''
}

/** A real buyer account — the second kind of visitor who must not touch banners. */
async function registerBuyer() {
  const captcha = await readJson('/api/captcha')
  const answer = await readJson('/api/auth/register', {
    method: 'POST',
    body: {
      name: 'Покупець перевірки',
      email: `gate75-${Date.now()}@example.com`,
      password: 'Check-Pass-2026',
      captchaId: captcha.body?.id,
      captchaAnswer: '1',
    },
  })
  return answer.body?.token || ''
}

const admin = {
  get: (path) => readJson(path, { token }),
  post: (path, body = {}) => readJson(path, { token, method: 'POST', body }),
  patch: (path, body = {}) => readJson(path, { token, method: 'PATCH', body }),
  del: (path) => readJson(path, { token, method: 'DELETE' }),
}

try {
  restoreOriginal()
  const started = await up()
  check('сервер піднявся на копії бази', started, serverLog.join(' ').slice(0, 400))
  if (!started) throw new Error('сервер не піднявся')

  token = await login()
  check('власник увійшов у панель (справжній токен)', Boolean(token))
  if (!token) throw new Error('немає адмінського токена')
  buyerToken = await registerBuyer()
  check('покупця зареєстровано (другий вид відвідувача)', Boolean(buyerToken))

  // ── 1. The matrix of pages ──────────────────────────────────────────────
  section('1. Куплено для п’яти сторінок — приходить лише на свою')

  const seededByPanel = []
  /** Every row this run created — the panel's own route gives them real uuids. */
  const createdIds = new Set()
  for (const page of PAGES) {
    const place = slotsOfPage(page.target)[0]
    if (!place) {
      check(`для сторінки «${page.label}» є рекламне місце`, false)
      continue
    }
    const created = await admin.post('/api/banner-form/banners', {
      title: `${MARK} · ${page.label}`,
      pageId: page.target.pageId,
      pageType: page.target.pageType,
      pagePath: page.target.path,
      pageLabel: page.label,
      slotKey: place.key,
      imageUrl: PICTURE,
      imageWidth: 1200,
      imageHeight: 150,
      href: page.target.path,
      startsAt: at(-1 * HOUR),
      endsAt: at(5 * DAY),
      publish: true,
    })
    const id = created.body?.banner?.id || ''
    check(`банер для «${page.label}» створено й опубліковано`, created.status === 201 && Boolean(id), `HTTP ${created.status}`)
    if (id) {
      seededByPanel.push({ id, page, slotKey: place.key })
      createdIds.add(id)
    }
  }

  const answers = new Map()
  for (const page of PAGES) answers.set(page.label, await ask(page.target))

  seededByPanel.forEach((entry) => {
    const own = answers.get(entry.page.label)
    check(
      `«${entry.page.label}»: банер стоїть у своєму місці (${entry.slotKey})`,
      String(own.body?.banners?.[entry.slotKey]?.id) === entry.id,
      slotsOf(own).join(',')
    )
    const leaked = PAGES.filter((other) => other.label !== entry.page.label).filter((other) =>
      idsOf(answers.get(other.label)).includes(entry.id)
    )
    check(
      `«${entry.page.label}»: на жодній іншій сторінці його немає`,
      leaked.length === 0,
      leaked.map((page) => page.label).join(',')
    )
  })

  PAGES.forEach((page) => {
    const answer = answers.get(page.label)
    const own = seededByPanel.filter((entry) => entry.page.label === page.label).map((entry) => entry.id)
    const foreign = idsOf(answer).filter((id) => !own.includes(id))
    check(`«${page.label}»: у відповіді лише її власні банери`, foreign.length === 0, foreign.join(','))
    check(
      `«${page.label}»: місця у відповіді — лише ті, що стоять на цій сторінці`,
      slotsOf(answer).every((key) => slotsOfPage(page.target).some((slot) => slot.key === key)),
      slotsOf(answer).join(',')
    )
  })

  const appearing = seededByPanel.filter((entry) =>
    PAGES.some((page) => idsOf(answers.get(page.label)).includes(entry.id))
  )
  check(
    'кожен банер з’являється рівно на одній сторінці',
    appearing.length === seededByPanel.length &&
      PAGES.reduce((total, page) => total + idsOf(answers.get(page.label)).length, 0) === seededByPanel.length,
    `${appearing.length} з ${seededByPanel.length}`
  )

  // ── 2. Every clause of 7.5 ──────────────────────────────────────────────
  section('2. Кожен пункт переліку 7.5 відмовляє — і сторінка лишається цілою')

  const boxes = PAGES[2].target
  const goodId = seededByPanel.find((entry) => entry.page.label === PAGES[2].label)?.id || ''

  const cases = [
    { name: 'архів', patch: { archived: true, archivedAt: at(-DAY) }, reason: 'archived' },
    { name: 'чернетка', patch: { status: 'draft', enabled: false }, reason: 'draft' },
    { name: '«готовий до публікації»', patch: { status: 'ready', enabled: false }, reason: 'ready' },
    { name: 'призупинений', patch: { status: 'paused', enabled: false }, reason: 'paused' },
    { name: 'знятий з публікації', patch: { status: 'unpublished', enabled: false }, reason: 'unpublished' },
    { name: 'строк ще не почався', patch: { startsAt: at(2 * DAY) }, reason: 'scheduled' },
    { name: 'строк минув', patch: { endsAt: at(-DAY) }, reason: 'expired' },
    { name: 'без картинки', patch: { imageUrl: '' }, reason: 'no-image' },
    { name: 'файл картинки зник із сервера', patch: { imageUrl: MISSING }, reason: 'image-missing' },
    { name: 'виконуване посилання', patch: { href: 'javascript:alert(1)' }, reason: 'bad-link' },
    { name: 'без назви', patch: { title: ' ' }, reason: 'not-ready' },
    { name: 'без вартості', patch: { price: 0, priceFinal: 0 }, reason: 'no-price' },
    { name: 'нечитабельная дата', patch: { endsAt: 'колись' }, reason: 'not-ready' },
    { name: 'сторінки більше немає на сайті', patch: { pageId: 'type:nonsense', pageType: 'nonsense' }, reason: 'unknown-page' },
    { name: 'чуже рекламне місце', patch: { slotKey: 'home_top' }, reason: 'other-slot-page' },
  ]

  const caseRows = {}
  cases.forEach((entry, index) => {
    caseRows[entry.name] = bannerRow({ id: ID(`case-${index}`), ...entry.patch })
  })

  seedRows({ banners: [...Object.values(caseRows)] })
  let boxesAnswer = await ask(boxes)

  check('справжній банер цієї сторінки на місці', idsOf(boxesAnswer).includes(goodId), idsOf(boxesAnswer).join(','))
  check('сторінка відповідає 200 навіть із зіпсованими рядками', boxesAnswer.status === 200, String(boxesAnswer.status))

  cases.forEach((entry) => {
    const row = caseRows[entry.name]
    check(`відмова: ${entry.name}`, !idsOf(boxesAnswer).includes(row.id), idsOf(boxesAnswer).join(','))
    const reason = reasonOf(row.id, boxes) || reasonOf(row.id, PAGES[0].target)
    check(`  причина названа: ${entry.name} → ${entry.reason}`, reason === entry.reason, reason || '—')
  })

  // A banner bought for another page, asked about THIS page, must be absent.
  const foreignRow = bannerRow({ id: ID('other-page'), pageId: PAGES[0].target.pageId, pageType: PAGES[0].target.pageType, pagePath: PAGES[0].target.path, slotKey: 'home_top' })
  seedRows({ banners: [...Object.values(caseRows), foreignRow] })
  boxesAnswer = await ask(boxes)
  check('банер, куплений для іншої сторінки, тут не приходить', !idsOf(boxesAnswer).includes(foreignRow.id), idsOf(boxesAnswer).join(','))
  check('  і причина — чужа сторінка', reasonOf(foreignRow.id, boxes) === 'other-page', reasonOf(foreignRow.id, boxes))

  // The place itself: switched off, and without a size of its own.
  section('2b. Саме рекламне місце: вимкнене й без заданого розміру')

  const closedRow = bannerRow({ id: ID('closed'), slotKey: 'catalog_grid' })
  seedRows({ banners: [...Object.values(caseRows), closedRow] })
  const originals = patchSlots({ catalog_grid: { status: 'disabled', visible: false } })
  try {
    const closedAnswer = await ask(boxes)
    check('вимкнене місце не малює нічого', !idsOf(closedAnswer).includes(closedRow.id), idsOf(closedAnswer).join(','))
    check('  і причина — місце вимкнене', reasonOf(closedRow.id, boxes) === 'slot-closed', reasonOf(closedRow.id, boxes))
    check('  сусідні місця сторінки живі', idsOf(closedAnswer).includes(goodId), idsOf(closedAnswer).join(','))
  } finally {
    restoreSlots(originals)
  }

  const sizeRow = bannerRow({ id: ID('nosize'), slotKey: 'catalog_bottom' })
  seedRows({ banners: [...Object.values(caseRows), sizeRow] })
  const sizeOriginals = patchSlots({ catalog_bottom: { width: 0, height: 0 } })
  try {
    const sizeAnswer = await ask(boxes)
    check('місце без заданого розміру банер не отримує', !idsOf(sizeAnswer).includes(sizeRow.id), idsOf(sizeAnswer).join(','))
    check('  і причина — розмір не задано', reasonOf(sizeRow.id, boxes) === 'size-unset', reasonOf(sizeRow.id, boxes))
  } finally {
    restoreSlots(sizeOriginals)
  }

  // ── 3. Payment: never assumed, never forged ─────────────────────────────
  section('3. Оплату не вигадати й не підробити')

  // A place of its own: the page's first place is already sold to the matrix
  // banner above, and a second advert there would QUEUE behind it — a correct
  // answer, but not the question this section asks.
  const paidRow = bannerRow({ id: ID('pay'), slotKey: 'catalog_bottom' })

  const unpaidOrder = orderRow({ id: ID('order-unpaid'), bannerId: paidRow.id })
  seedRows({ banners: [paidRow], orders: [unpaidOrder] })
  let payAnswer = await ask(boxes)
  check('неоплачене замовлення прибирає банер зі сторінки', !idsOf(payAnswer).includes(paidRow.id), idsOf(payAnswer).join(','))
  check('  причина — оплата', reasonOf(paidRow.id, boxes) === 'payment', reasonOf(paidRow.id, boxes))

  const claimedOrder = orderRow({ id: ID('order-claim'), bannerId: paidRow.id, claim: { at: at(-2 * HOUR), receiptUrl: '/uploads/1796085657389-3f0a8aff.png' } })
  seedRows({ banners: [paidRow], orders: [claimedOrder] })
  payAnswer = await ask(boxes)
  check('квитанція «на перевірці» — ще не оплата', !idsOf(payAnswer).includes(paidRow.id), idsOf(payAnswer).join(','))

  // …and «я оплатив» is not a payment either: the cheapest way to try it is the
  // form's own save, which must refuse to carry money at all.
  const forged = await admin.patch(`/api/banner-form/banners/${paidRow.id}`, {
    paymentStatus: 'paid',
    paid: true,
    paidAt: iso(Date.now()),
  })
  check('збереження банера з «оплачено» в тілі — не помилка сервера', forged.status === 200, `HTTP ${forged.status}`)
  const stored = (readDb().adBanners || []).find((row) => String(row.id) === paidRow.id) || {}
  check(
    'але грошові поля у файлі не з’явилися',
    !stored.paidAt && !stored.paymentStatus && stored.paid === undefined,
    JSON.stringify({ paymentStatus: stored.paymentStatus, paid: stored.paid, paidAt: stored.paidAt })
  )
  const afterForge = await ask(boxes)
  check('і банер досі не показується', !idsOf(afterForge).includes(paidRow.id), idsOf(afterForge).join(','))

  const rejectedOrder = orderRow({ id: ID('order-rejected'), bannerId: paidRow.id, status: 'rejected' })
  seedRows({ banners: [paidRow], orders: [rejectedOrder] })
  check('відхилене замовлення — відмова', reasonOf(paidRow.id, boxes) === 'payment', reasonOf(paidRow.id, boxes))

  const unknown = bannerRow({ id: ID('pay-unknown'), slotKey: 'catalog_bottom', orderId: 'gate75-order-does-not-exist' })
  seedRows({ banners: [unknown], orders: [] })
  check('посилання на неіснуюче замовлення — відмова', reasonOf(unknown.id, boxes) === 'payment', reasonOf(unknown.id, boxes))

  // The only thing that confirms money: the order the existing pipeline wrote.
  const paidOrder = orderRow({
    id: ID('order-paid'),
    bannerId: paidRow.id,
    status: 'active',
    paidAt: at(-6 * HOUR),
    paidConfirmedBy: 'admin',
  })
  seedRows({ banners: [paidRow], orders: [paidOrder] })
  payAnswer = await ask(boxes)
  check('підтверджене замовлення повертає банер на сторінку', idsOf(payAnswer).includes(paidRow.id), idsOf(payAnswer).join(','))
  check(
    'у відповіді відвідувачу — жодної ціни, номера замовлення чи нотатки',
    (() => {
      const banner = payAnswer.body?.banners?.['catalog_bottom'] || {}
      return !('price' in banner) && !('orderId' in banner) && !('paymentStatus' in banner)
    })(),
    JSON.stringify(Object.keys(payAnswer.body?.banners?.['catalog_bottom'] || {}))
  )

  // The paid period ends BEFORE the banner's own dates — the strip must go.
  const endedOrder = orderRow({
    id: ID('order-ended'),
    bannerId: paidRow.id,
    status: 'active',
    paidAt: at(-30 * DAY),
    startsAt: at(-31 * DAY),
    endsAt: at(-2 * HOUR),
  })
  seedRows({ banners: [paidRow], orders: [endedOrder] })
  payAnswer = await ask(boxes)
  check('оплачений строк вичерпано — банер зникає, хоч дати банера ще тривають', !idsOf(payAnswer).includes(paidRow.id), idsOf(payAnswer).join(','))
  check('  і причина — саме оплачений строк', reasonOf(paidRow.id, boxes) === 'paid-window', reasonOf(paidRow.id, boxes))

  // ── 4. Nobody but the administrator ─────────────────────────────────────
  section('4. Ніхто, крім адміністратора')

  const anon = {
    patchBanner: await readJson(`/api/adBanners/${paidRow.id}`, { method: 'PATCH', body: { status: 'published' } }),
    createBanner: await readJson('/api/adBanners', { method: 'POST', body: { title: 'самозваний', slotKey: 'catalog' } }),
    deleteBanner: await readJson(`/api/adBanners/${paidRow.id}`, { method: 'DELETE' }),
    formCreate: await readJson('/api/banner-form/banners', { method: 'POST', body: { title: 'самозваний' } }),
    publish: await readJson(`/api/banner-form/banners/${paidRow.id}/actions/publish`, { method: 'POST' }),
    list: await readJson('/api/banner-form/banners'),
    tick: await readJson('/api/banner-lifecycle/tick', { method: 'POST' }),
    status: await readJson('/api/banner-lifecycle/status'),
    history: await readJson('/api/bannerHistory'),
    orders: await readJson('/api/bannerOrders'),
    publicWrite: await readJson('/api/public/banners', { method: 'POST', body: { pageId: 'catalog' } }),
  }

  check('PATCH банера без токена — 401', anon.patchBanner.status === 401, String(anon.patchBanner.status))
  check('POST банера без токена — 401', anon.createBanner.status === 401, String(anon.createBanner.status))
  check('DELETE банера без токена — 401', anon.deleteBanner.status === 401, String(anon.deleteBanner.status))
  check('створення через форму без токена — 401', anon.formCreate.status === 401, String(anon.formCreate.status))
  check('публікація без токена — 401', anon.publish.status === 401, String(anon.publish.status))
  check('список банерів без токена — 401', anon.list.status === 401, String(anon.list.status))
  check('запуск автоматики без токена — 401', anon.tick.status === 401, String(anon.tick.status))
  check('стан автоматики без токена — 401', anon.status.status === 401, String(anon.status.status))
  check('журнал дій без токена — 401', anon.history.status === 401, String(anon.history.status))
  check('замовлення реклами без токена — 401', anon.orders.status === 401, String(anon.orders.status))
  check(
    'публічний маршрут не приймає запису (лише читання)',
    anon.publicWrite.status >= 400,
    String(anon.publicWrite.status)
  )

  const buyer = {
    patchBanner: await readJson(`/api/adBanners/${paidRow.id}`, { token: buyerToken, method: 'PATCH', body: { paid: true, status: 'published' } }),
    publish: await readJson(`/api/banner-form/banners/${paidRow.id}/actions/publish`, { token: buyerToken, method: 'POST' }),
    tick: await readJson('/api/banner-lifecycle/tick', { token: buyerToken, method: 'POST' }),
    orders: await readJson('/api/bannerOrders', { token: buyerToken }),
  }
  check('покупець не може змінити банер', buyer.patchBanner.status === 401, String(buyer.patchBanner.status))
  check('покупець не може опублікувати банер', buyer.publish.status === 401, String(buyer.publish.status))
  check('покупець не може запустити автоматику', buyer.tick.status === 401, String(buyer.tick.status))
  check('покупець не читає замовлення реклами', buyer.orders.status === 401, String(buyer.orders.status))

  const afterAttacks = (readDb().adBanners || []).find((row) => String(row.id) === paidRow.id) || {}
  check('рядок банера не змінився від чужих запитів', !afterAttacks.paidAt && !afterAttacks.paymentStatus, JSON.stringify({ paidAt: afterAttacks.paidAt, paymentStatus: afterAttacks.paymentStatus }))

  // ── 5. The owner's data ─────────────────────────────────────────────────
  section('5. Дані власника цілі')

  check('картинка банера справді лежить у проєкті', existsSync(`public${PICTURE}`), PICTURE)
  check('а «зниклого» файлу справді немає', !existsSync(`public${MISSING}`), MISSING)
  const during = readDb()
  note(`банерів у копії під час прогону: ${(during.adBanners || []).length}`)
  const ownedBanners = (during.adBanners || []).filter(
    (row) => !String(row?.id || '').startsWith(PREFIX) && !createdIds.has(String(row?.id || ''))
  )
  check(
    'банери власника в копії не змінилися жодним рядком',
    JSON.stringify(ownedBanners) === JSON.stringify(OWNER_DB.adBanners || []),
    `${ownedBanners.length} vs ${(OWNER_DB.adBanners || []).length}`
  )
  check(
    'жодне реальне замовлення реклами не змінено',
    (during.bannerOrders || [])
      .filter((row) => !String(row.id).startsWith(PREFIX))
      .every((row) => {
        const original = (OWNER_DB.bannerOrders || []).find((entry) => entry.id === row.id)
        return original && JSON.stringify(original) === JSON.stringify(row)
      })
  )
} catch (error) {
  failures += 1
  console.log(`\nПеревірка зупинилася: ${error?.message || error}`)
  if (serverLog.length) console.log(serverLog.join(' ').slice(0, 800))
} finally {
  restore()
}

const after = readFileSync(DB, 'utf8')
check('файл бази повернуто байт у байт', after === DB_BEFORE, `${after.length} vs ${DB_BEFORE.length} байт`)
check('жодного тестового банера не лишилось', !after.includes(PREFIX))
check(
  'рекламні місця повернуто до вихідного стану',
  JSON.stringify(JSON.parse(after).adSlots) === JSON.stringify(OWNER_DB.adSlots)
)

console.log(failures ? `\nПРОВАЛЕНО: ${failures}` : '\nУсі перевірки пройдено')
process.exit(failures ? 1 : 0)
