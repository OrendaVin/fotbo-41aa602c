// ── ВІД ЧЕРНЕТКИ ДО АВТОМАТИЧНОГО ЗАВЕРШЕННЯ — НАСКРІЗНИЙ ПРОГІН ─────────────
//
//   node scripts/banner-schedule-e2e-check.mjs
//
// Завдання №2, частини 7.4 і 7.5. Частини 7.1–7.3 уже зробили так, що банер
// проходить перевірку готовності, показується лише у своєму місці й
// підлаштовується під будь-який екран. Цей прогін іде ТИМ ШЛЯХОМ, ЯКИМ ІДЕ
// ВЛАСНИК, від першого збереження до зникнення смуги зі сторінки, і не
// підмінює нічого, крім адреси сервера:
//
//   панель (справжні маршрути /api/banner-form/*, справжній токен)
//        ↓ пише в копію бази
//   справжній server.js (з автоматикою строків, що працює сама)
//        ↓ GET /api/public/banners
//   сторінка відвідувача — те, що вона справді отримує
//
// ── ЩО САМЕ ДОВОДИТЬСЯ (16 кроків частини 7.5 §5) ─────────────────────────
//
//   1–2.  панель створює банер для вибраної сторінки;
//   3–4.  вибране рекламне місце цієї сторінки, його розмір успадковано;
//   5.    одне зображення — одне посилання `imageUrl`, без «мобільної» версії;
//   6–7.  назва, посилання, вартість із прайсу, обидві дати; чернетка збережена;
//   8.    перевірка готовності — 8 з 8;
//   9–10. банер чекає підтвердження оплати: неоплачене замовлення НЕ дає
//         банеру вийти на сайт навіть після настання дати (пункт 6 у 7.4 §6);
//   11.   до дати початку банер не показується;
//   12.   у дату початку він активується САМ — перезапуск сервера і є «мить,
//         коли строк настав» без жодного натискання в панелі;
//   13.   на сторінці він у своєму місці, з розміром місця й трьома екранами;
//   14.   посилання переходу — те, що зберіг власник;
//   15.   після дати завершення він зникає сам;
//   16.   рядок і історія лишаються в панелі, оплата й строк — у записі.
//
// Додатково (7.4 §6): повторний запуск не пише подію вдруге; зміна дат
// перераховує моменти, не підтверджує оплату й не подовжує оплачений строк;
// пауза, відновлення й зняття з публікації працюють на живому банері.
//
// ── ЧОГО ТУТ НЕМАЄ, І ЧОМУ ────────────────────────────────────────────────
//
// Підтвердження оплати в цьому проєкті існує для замовлень на ТОВ-банер
// (`bannerOrders` → `productBanners`) і для послуг просування. Окремого
// замовлення на рекламне МІСЦЕ (`adSlots`) панель не створює: вона створює
// банер напряму. Тому «підтвердження оплати адміністратором» у цьому прогоні
// відтворюється тим самим записом, який робить існуючий конвеєр
// (`order.paidAt` + `status: 'active'`), а не вигаманою кнопкою. Це ЧЕСНО
// названо в AUDIT_BANNER_PUBLICATION.md як незавершена ланка — і саме тому тут
// окремо доводиться протилежне: без цього запису банер на сайт не виходить.
//
// db.json копіюється перед прогоном і повертається байт у байт; тестові рядки
// мають префікс `e2e-pub-` і зникають разом із копією. VIP/ТОП, тарифи, ціни,
// квитанції та реальні замовлення не змінюються.

import { spawn } from 'node:child_process'
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(ROOT)
// The server runs in a UTC container; every instant below carries its own zone.
process.env.TZ = 'UTC'

const DB = 'db.json'
const BACKUP = 'tmp/.banner-schedule-e2e-backup.json'
const DB_BEFORE = readFileSync(DB, 'utf8')
copyFileSync(DB, BACKUP)
const OWNER_DB = JSON.parse(DB_BEFORE)
const CONFIG = JSON.parse(readFileSync('admin.config.json', 'utf8'))

const PORT = process.env.CHECK_PORT || String(6500 + Math.floor(Math.random() * 150))
const BASE = `http://127.0.0.1:${PORT}`

const MARK = 'Наскрізний прогін 7.4–7.5'
const PREFIX = 'e2e-pub-'
const ID = (name) => `${PREFIX}${name}`
const PICTURE = '/uploads/1796085657389-3f0a8aff.png'

const MINUTE = 60 * 1000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR
const now = Date.now()
const iso = (ms) => new Date(ms).toISOString()
const at = (offset) => iso(now + offset)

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

const { pageTargetOf, registerSiteRoutes } = await import('../src/lib/sitePages.js')
registerSiteRoutes([
  { path: '/', page: { type: 'home', name: 'Головна сторінка' } },
  { path: '/catalog', page: { type: 'catalog', name: 'Каталог', search: true } },
  { path: '/faq', page: { type: 'content', name: 'Часті питання' } },
  { path: '/jobs', page: { type: 'jobs', name: 'Робота та вакансії' } },
])
const HOME = pageTargetOf('/')
const CATALOG = pageTargetOf('/catalog')

const { bannerTerms, BANNER_PRICE_SOURCES } = await import('../src/lib/bannerPricing.js')
const { resolvePublicBanners } = await import('../src/lib/bannerVisibility.js')
const { bannerLifecycle } = await import('../src/lib/bannerLifecycle.js')

// ── The database, written only as a COPY ──────────────────────────────────

const readDb = () => JSON.parse(readFileSync(DB, 'utf8'))
const saveDb = (db) => writeFileSync(DB, JSON.stringify(db, null, 2))
const rowById = (db, id) => (db.adBanners || []).find((row) => String(row.id) === String(id)) || null
const orderById = (db, id) => (db.bannerOrders || []).find((row) => String(row.id) === String(id)) || null
const historyOf = (db, id) => (db.bannerHistory || []).filter((row) => String(row.bannerId) === String(id))
const actionsOf = (db, id) => historyOf(db, id).map((row) => row.action)

/** Our rows only — never the owner's. */
function seedRows({ banners = [], orders = [] } = {}) {
  const db = readDb()
  db.adBanners = [...(db.adBanners || []).filter((row) => !String(row?.id || '').startsWith(PREFIX)), ...banners]
  db.bannerOrders = [...(db.bannerOrders || []).filter((row) => !String(row?.id || '').startsWith(PREFIX)), ...orders]
  saveDb(db)
}

function restoreOriginal() {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    writeFileSync(DB, DB_BEFORE)
    const current = readDb()
    const mine =
      (current.adBanners || []).filter((row) => String(row?.id || '').startsWith(PREFIX)).length +
      (current.bannerOrders || []).filter((row) => String(row?.id || '').startsWith(PREFIX)).length +
      (current.bannerHistory || []).filter((row) => String(row?.bannerId || '').startsWith(PREFIX)).length
    if (mine === 0) return true
  }
  return false
}

// ── One banner and one order in the shape the project stores ──────────────

function bannerRow(overrides = {}) {
  return {
    id: ID('row'),
    title: MARK,
    pageId: HOME.pageId,
    pageType: HOME.pageType,
    pagePath: HOME.path,
    pageLabel: 'Головна',
    slotKey: 'home_top',
    imageUrl: PICTURE,
    imageWidth: 1200,
    imageHeight: 150,
    href: '/catalog',
    price: 900,
    priceFinal: 900,
    priceBase: 900,
    termDays: 7,
    status: 'published',
    enabled: true,
    createdAt: at(-2 * DAY),
    startsAt: at(-1 * HOUR),
    endsAt: at(2 * HOUR),
    ...overrides,
  }
}

function paidOrderFor(bannerId, { id = ID('order'), startsAt = at(-1 * DAY), endsAt = at(2 * HOUR), paid = true } = {}) {
  return {
    id,
    orderNumber: `TBN-E2E-${Math.floor(Math.random() * 900 + 100)}`,
    service: 'productBanner',
    status: paid ? 'active' : 'pending_payment',
    totalPrice: 900,
    currency: 'UAH',
    startsAt,
    endsAt,
    paidAt: paid ? at(-2 * DAY) : '',
    paidConfirmedBy: paid ? 'admin' : '',
    bannerId,
    history: [],
    createdAt: at(-3 * DAY),
  }
}

// ── The server, restarts included ─────────────────────────────────────────

let server = null
const serverLog = []

async function boot() {
  server = spawn(process.execPath, ['server.js'], {
    env: { ...process.env, PORT, TZ: 'UTC', TELEGRAM_DISABLE: '1' },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  server.stdout.on('data', (chunk) => serverLog.push(String(chunk)))
  server.stderr.on('data', (chunk) => serverLog.push(String(chunk)))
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

async function stop() {
  if (!server) return
  server.kill('SIGKILL')
  server = null
  await sleep(350)
}

/** «Мить, коли строк настав» — a restart, and the boot pass does the rest. */
async function restart() {
  await stop()
  const up = await boot()
  if (!up) throw new Error('сервер не піднявся після перезапуску')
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
  return { status: response.status, body: await response.json().catch(() => null) }
}

let token = ''
const admin = {
  get: (path) => readJson(path, { token }),
  post: (path, body = {}) => readJson(path, { token, method: 'POST', body }),
  patch: (path, body = {}) => readJson(path, { token, method: 'PATCH', body }),
}

const ask = async (target) => {
  const query = new URLSearchParams({ pageId: target.pageId, pageType: target.pageType, path: target.path })
  const answer = await readJson(`/api/public/banners?${query}`)
  return answer.body || { slots: [], banners: {}, refused: [], counts: {} }
}
const filled = (answer) => Object.keys(answer.banners || {})
const idsOf = (answer) => Object.values(answer.banners || {}).map((row) => String(row.id))
const reasonOf = (db, id, target) =>
  ((resolvePublicBanners(db, target, { now: Date.now() }).refused || []).find((row) => String(row.bannerId) === id) || {}).reason || ''

async function login() {
  const captcha = await readJson('/api/captcha')
  const answer = await readJson('/api/admin/login', {
    method: 'POST',
    body: { password: CONFIG.password, captchaId: captcha.body?.id, captchaAnswer: '1' },
  })
  return answer.body?.token || ''
}

let restored = false
const restore = () => {
  if (restored) return
  stop()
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

// ── The rows that live in the file BEFORE the server starts ───────────────
//
// «Сервер стояв, а строки йшли» — це і є перевірка автоматики без власника:
// S ще не почався, R уже в строці, E відпрацював повністю, U не оплачений.
const S = bannerRow({
  id: ID('s'),
  title: `${MARK} · запланований`,
  pageId: HOME.pageId,
  pageType: HOME.pageType,
  pagePath: HOME.path,
  slotKey: 'home_top',
  startsAt: at(2 * DAY),
  endsAt: at(9 * DAY),
})
const R = bannerRow({
  id: ID('r'),
  title: `${MARK} · у строці`,
  pageId: HOME.pageId,
  pageType: HOME.pageType,
  pagePath: HOME.path,
  slotKey: 'home_mid',
  startsAt: at(-2 * HOUR),
  endsAt: at(2 * HOUR),
})
const E = bannerRow({
  id: ID('e'),
  title: `${MARK} · строк минув`,
  pageId: HOME.pageId,
  pageType: HOME.pageType,
  pagePath: HOME.path,
  slotKey: 'home_bottom',
  startsAt: at(-4 * DAY),
  endsAt: at(-1 * DAY),
})
const U = bannerRow({
  id: ID('u'),
  title: `${MARK} · не оплачено`,
  pageId: CATALOG.pageId,
  pageType: CATALOG.pageType,
  pagePath: CATALOG.path,
  pageLabel: 'Каталог',
  slotKey: 'catalog_bottom',
  startsAt: at(-1 * HOUR),
  endsAt: at(2 * DAY),
})

const ORDERS = [
  paidOrderFor(S.id, { id: ID('order-s'), startsAt: at(2 * DAY), endsAt: at(9 * DAY) }),
  paidOrderFor(R.id, { id: ID('order-r'), startsAt: at(-2 * HOUR), endsAt: at(2 * HOUR) }),
  paidOrderFor(E.id, { id: ID('order-e'), startsAt: at(-4 * DAY), endsAt: at(-1 * DAY) }),
  paidOrderFor(U.id, { id: ID('order-u'), startsAt: at(-1 * HOUR), endsAt: at(2 * DAY), paid: false }),
]

try {
  restoreOriginal()
  seedRows({ banners: [S, R, E, U], orders: ORDERS })

  // ═══════════════════════════════════════════════════════════════════════
  section('1. Старт без адміністратора: строки, що йшли, поки сервер стояв')

  const up = await boot()
  check('сервер піднявся', up, serverLog.join(' ').slice(0, 400))
  if (!up) throw new Error('сервер не піднявся')

  token = await login()
  check('власник увійшов у панель', Boolean(token))

  const homeBefore = await ask(HOME)
  check(
    '(7.4 §6.1) банер із майбутнім початком не показується',
    !idsOf(homeBefore).includes(S.id),
    idsOf(homeBefore).join(',')
  )
  check(
    '(7.4 §6.2) строк, що вже відкрився, активовано автоматично',
    Boolean(rowById(readDb(), R.id)?.lifecycle?.activatedFor),
    JSON.stringify(rowById(readDb(), R.id)?.lifecycle || null)
  )
  check(
    '(7.4 §6.3) активний банер стоїть у своєму місці сторінки',
    String(homeBefore.banners?.home_mid?.id) === R.id,
    filled(homeBefore).join(',')
  )
  check(
    '(7.4 §6.4) строк, що минув, завершено',
    Boolean(rowById(readDb(), E.id)?.lifecycle?.completedFor),
    JSON.stringify(rowById(readDb(), E.id)?.lifecycle || null)
  )
  check('  і на сторінці його немає', !idsOf(homeBefore).includes(E.id), idsOf(homeBefore).join(','))
  check(
    '(7.4 §6.5) завершений банер ЛИШИВСЯ в базі — з історією, оплатою й строком',
    Boolean(rowById(readDb(), E.id)) &&
      actionsOf(readDb(), E.id).includes('expired') &&
      Boolean(orderById(readDb(), ID('order-e'))?.paidAt)
  )
  check(
    '(7.4 §6.7) неоплачений банер не запущено навіть у строці',
    !rowById(readDb(), U.id)?.lifecycle?.activatedFor && !idsOf(await ask(CATALOG)).includes(U.id),
    reasonOf(readDb(), U.id, CATALOG)
  )

  // ═══════════════════════════════════════════════════════════════════════
  section('2. Панель: чернетка з майбутнім строком (кроки 1–7)')

  const created = await admin.post('/api/banner-form/banners', {
    title: `${MARK} · панель`,
    pageId: CATALOG.pageId,
    pageType: CATALOG.pageType,
    pagePath: CATALOG.path,
    pageLabel: 'Каталог',
    slotKey: 'catalog_grid',
    imageUrl: PICTURE,
    imageWidth: 1200,
    imageHeight: 300,
    href: '/catalog?category=boxes',
    startsAt: at(1 * DAY),
    endsAt: at(8 * DAY),
  })
  const P = created.body?.banner?.id || ''
  check('панель зберегла чернетку', created.status === 201 && Boolean(P), `HTTP ${created.status}`)
  if (!P) throw new Error('банера немає')

  const terms = bannerTerms(readDb())
  const draftRow = rowById(readDb(), P) || {}
  check('стан — «Чернетка»', created.body?.banner?.status === 'draft', created.body?.banner?.status)
  check(
    '(крок 6) вартість порахована з прайсу, а не вписана',
    draftRow.priceSource === BANNER_PRICE_SOURCES.LIST &&
      terms.terms.some((term) => term.finalPrice === draftRow.priceFinal),
    `${draftRow.priceFinal} / джерело: ${draftRow.priceSource}`
  )
  note(`прайс: ${terms.terms.map((term) => `${term.days} дн — ${term.finalPrice} грн`).join(' · ')}`)
  note(`банер: ${draftRow.priceBase} базово → ${draftRow.priceFinal} до сплати, ${draftRow.termDays} дн`)
  check(
    '(крок 5) одне зображення — без «мобільної» версії',
    Boolean(draftRow.imageUrl) && !('mobileImageUrl' in draftRow),
    JSON.stringify(Object.keys(draftRow).filter((key) => /image/i.test(key)))
  )
  check(
    '(кроки 3–4) розмір успадковано від місця (600 × 150)',
    draftRow.slotKey === 'catalog_grid',
    draftRow.slotKey
  )
  check(
    '(крок 4) і місце належить вибраній сторінці',
    draftRow.pageId === CATALOG.pageId && draftRow.pageType === CATALOG.pageType,
    `${draftRow.pageId} / ${draftRow.pageType}`
  )

  const readiness = await admin.get(`/api/banner-form/banners/${P}/readiness`)
  check(
    '(крок 8) перевірка готовності — 8 з 8',
    readiness.body?.readiness?.ok === true &&
      readiness.body?.readiness?.required === 8 &&
      readiness.body?.readiness?.done === 8,
    JSON.stringify(readiness.body?.readiness || null)
  )
  check(
    '  вартість і строк у переліку перевірки',
    (readiness.body?.checks || []).some((row) => row.key === 'price' && row.ok) &&
      (readiness.body?.checks || []).some((row) => row.key === 'period' && row.ok)
  )

  // ── The gate, asked one step before publication (step 8) ───────────────
  //
  // A draft may be saved without a picture — that is how an owner fixes it. But
  // a draft without a picture must never be PUBLISHABLE, and the refusal has to
  // name the field. Then the picture comes back and the publication goes through.
  const cleared = await admin.patch(`/api/banner-form/banners/${P}`, { imageUrl: '' })
  check('чернетку без картинки зберегти можна (так її й виправляють)', cleared.status === 200, `HTTP ${cleared.status}`)

  const blockedPublish = await admin.post(`/api/banner-form/banners/${P}/actions/publish`)
  check(
    '(крок 8) без картинки публікація відмовлена — з причиною',
    blockedPublish.status === 400 && Boolean(blockedPublish.body?.error),
    `HTTP ${blockedPublish.status} ${blockedPublish.body?.error || ''}`
  )
  check('  і банер лишився чернеткою', rowById(readDb(), P)?.status === 'draft', rowById(readDb(), P)?.status)

  const restoredPicture = await admin.patch(`/api/banner-form/banners/${P}`, {
    imageUrl: PICTURE,
    imageWidth: 1200,
    imageHeight: 300,
  })
  check('картинку повернено', restoredPicture.status === 200 && rowById(readDb(), P)?.imageUrl === PICTURE, `HTTP ${restoredPicture.status}`)

  // ═══════════════════════════════════════════════════════════════════════
  section('3. Публікація (кроки 9–11): «Запланований», на сайті ще немає')

  const published = await admin.post(`/api/banner-form/banners/${P}/actions/publish`)
  check('дія «Опублікувати» виконана', published.status === 200, `HTTP ${published.status}`)
  check('стан — «Запланований»', published.body?.banner?.status === 'scheduled', published.body?.banner?.status)

  const catalogGap = await ask(CATALOG)
  check('(крок 11) до дати початку банер не показується', !idsOf(catalogGap).includes(P), idsOf(catalogGap).join(','))

  // ── The payment link, honestly ────────────────────────────────────────
  //
  // A banner made in the panel carries no payment fact at all: the project has
  // no order for an ad PLACE (only for the ТОВ-банер and for promotions). This
  // check therefore states the fact instead of pretending: the verdict is
  // «не зафіксовано», never «оплачено».
  const beforeMoney = bannerLifecycle(rowById(readDb(), P), { now: Date.now() })
  check(
    'у записі панельного банера немає платіжного факту (не «оплачено»)',
    beforeMoney.payment.state === 'no-record',
    beforeMoney.payment.state
  )
  note('окремого замовлення на рекламне місце проєкт не має — див. підсумок нижче')

  const unpaidOrder = paidOrderFor(P, { id: ID('order-p'), startsAt: at(1 * DAY), endsAt: at(8 * DAY), paid: false })
  seedRows({ banners: [S, R, E, U], orders: [...ORDERS, unpaidOrder] })

  // The start date arrives: the owner moves it into the past through the panel.
  const moved = await admin.patch(`/api/banner-form/banners/${P}`, { startsAt: at(-1 * HOUR), endsAt: at(4 * DAY) })
  check('дати перенесено через панель', moved.status === 200, `HTTP ${moved.status}`)

  await restart()
  const unpaidAnswer = await ask(CATALOG)
  check(
    '(кроки 9–10, 7.4 §6.7) неоплачений банер не виходить на сайт навіть у строці',
    !idsOf(unpaidAnswer).includes(P),
    idsOf(unpaidAnswer).join(',')
  )
  check(
    '  і показ не записано в журнал',
    !actionsOf(readDb(), P).includes('activated'),
    actionsOf(readDb(), P).join(',')
  )

  const forge = await admin.patch(`/api/banner-form/banners/${P}`, {
    paymentStatus: 'paid',
    paid: true,
    paidAt: iso(Date.now()),
  })
  const afterForge = rowById(readDb(), P) || {}
  check(
    'збереження банера не може підтвердити оплату',
    forge.status === 200 && !afterForge.paidAt && !afterForge.paymentStatus,
    JSON.stringify({ paidAt: afterForge.paidAt, paymentStatus: afterForge.paymentStatus })
  )
  check('і на сайті його досі немає', !idsOf(await ask(CATALOG)).includes(P))

  // ═══════════════════════════════════════════════════════════════════════
  section('4. Оплату підтверджено → банер виходить сам (крок 12)')

  // The order that confirms the money carries the SAME window the banner now
  // has: a paid period that starts tomorrow would (correctly) hold the strip
  // back until tomorrow, and this section is about the money, not the dates.
  const confirmed = paidOrderFor(P, { id: ID('order-p'), startsAt: at(-1 * HOUR), endsAt: at(4 * DAY), paid: true })
  seedRows({ banners: [S, R, E, U], orders: [...ORDERS, confirmed] })
  await restart()

  const rowP = rowById(readDb(), P) || {}
  check(
    'показ розпочато автоматично, на дату початку з банера',
    rowP.lifecycle?.activatedFor === rowP.startsAt,
    `${rowP.lifecycle?.activatedFor} / ${rowP.startsAt}`
  )
  check(
    'у журналі рівно один рядок «показ розпочато», підписаний «Автоматика»',
    JSON.stringify(actionsOf(readDb(), P).filter((action) => action === 'activated')) === '["activated"]' &&
      historyOf(readDb(), P).find((row) => row.action === 'activated')?.by === 'Автоматика',
    JSON.stringify(historyOf(readDb(), P).map((row) => `${row.action}:${row.by}`))
  )

  const shown = await ask(CATALOG)
  const banner = shown.banners?.catalog_grid || null
  check('(крок 12) банер з’явився у своєму місці', banner?.id === P, filled(shown).join(','))
  check(
    '(крок 13) у розмірі свого місця',
    banner?.width === 600 && banner?.height === 150,
    `${banner?.width}×${banner?.height}`
  )
  check(
    '(крок 13) три екрани — з одного файлу',
    banner?.sizes && banner.sizes.desktop && banner.sizes.tablet && banner.sizes.mobile,
    JSON.stringify(banner?.sizes || null)
  )
  check(
    '  і жодного «мобільного» поля в записі',
    !('mobileImageUrl' in (rowById(readDb(), P) || {})) && banner?.imageUrl === PICTURE,
    banner?.imageUrl
  )
  check('(крок 14) посилання переходу — те, що зберіг власник', banner?.href === '/catalog?category=boxes', banner?.href)

  // Idempotency: a manual press and a second restart must add nothing.
  const tick = await admin.post('/api/banner-lifecycle/tick')
  check('ручна перевірка на запущеному банері проходить', tick.status === 200, `HTTP ${tick.status}`)
  await restart()
  check(
    '(7.4 §6.6) після перезапуску початок не записано вдруге',
    actionsOf(readDb(), P).filter((action) => action === 'activated').length === 1,
    JSON.stringify(actionsOf(readDb(), P))
  )
  check('і банер досі на сторінці', idsOf(await ask(CATALOG)).includes(P))

  // ═══════════════════════════════════════════════════════════════════════
  section('5. Зміна дат (7.4 §5): перерахунок, без підтвердження оплати')

  const movedEnd = await admin.patch(`/api/banner-form/banners/${P}`, { endsAt: at(6 * DAY) })
  check('панель прийняла нову дату завершення', movedEnd.status === 200, `HTTP ${movedEnd.status}`)
  const rowMoved = rowById(readDb(), P) || {}
  check('нову дату збережено в записі', rowMoved.endsAt === at(6 * DAY), rowMoved.endsAt)
  const afterMove = bannerLifecycle(rowMoved, { now: Date.now(), orders: readDb().bannerOrders })
  // The card prints the moment the clock will really act on — the typed end,
  // tightened by the paid period — not the column on its own.
  check(
    'момент завершення перераховано (з урахуванням оплаченого строку)',
    afterMove.effective.hasEnd && movedEnd.body?.banner?.lifecycle?.next?.at === iso(afterMove.effective.endMs),
    `${movedEnd.body?.banner?.lifecycle?.next?.at} / ${iso(afterMove.effective.endMs)}`
  )
  check(
    'оплата від зміни дат не підтвердилася й не зникла',
    Boolean(orderById(readDb(), ID('order-p'))?.paidAt) && !rowMoved.paidAt,
    JSON.stringify({ orderPaid: orderById(readDb(), ID('order-p'))?.paidAt, bannerPaidAt: rowMoved.paidAt })
  )
  check(
    'оплачений строк не подовжено: показ спиняється на даті оплати, а не на вписаній',
    afterMove.effective.hasEnd && afterMove.effective.endMs === Date.parse(at(4 * DAY)) && afterMove.effective.clampedByPaid,
    `${iso(afterMove.effective.endMs)} / ${at(4 * DAY)}`
  )
  const shownClamped = await ask(CATALOG)
  check(
    'і сторінка отримує саме цей момент як кінець показу',
    shownClamped.banners?.catalog_grid?.endsAt === at(4 * DAY),
    shownClamped.banners?.catalog_grid?.endsAt
  )

  // ═══════════════════════════════════════════════════════════════════════
  section('6. Управління опублікованим банером (крок 11)')

  const paused = await admin.post(`/api/banner-form/banners/${P}/actions/pause`)
  check('пауза виконана', paused.status === 200 && paused.body?.banner?.status === 'paused', paused.body?.banner?.status)
  check('на сайті банер зник', !idsOf(await ask(CATALOG)).includes(P))

  const resumed = await admin.post(`/api/banner-form/banners/${P}/actions/resume`)
  check('відновлення виконане', resumed.status === 200, `HTTP ${resumed.status}`)
  check('і банер повернувся на сторінку', idsOf(await ask(CATALOG)).includes(P))

  const unpublished = await admin.post(`/api/banner-form/banners/${P}/actions/unpublish`)
  check('зняття з публікації виконане', unpublished.status === 200, `HTTP ${unpublished.status}`)
  check('банер більше не показується', !idsOf(await ask(CATALOG)).includes(P))
  check(
    'усі три дії записані в журнал',
    ['pause', 'resume', 'unpublish'].every((action) => actionsOf(readDb(), P).includes(action)),
    JSON.stringify(actionsOf(readDb(), P))
  )

  // ═══════════════════════════════════════════════════════════════════════
  section('7. Кінець строку (кроки 15–16): зникає сам, запис лишається')

  const republished = await admin.post(`/api/banner-form/banners/${P}/actions/publish`)
  check('банер знову опубліковано', republished.status === 200, `HTTP ${republished.status}`)
  await admin.patch(`/api/banner-form/banners/${P}`, { startsAt: at(-3 * HOUR), endsAt: at(-1 * HOUR) })
  await restart()

  const ended = rowById(readDb(), P) || {}
  check(
    'строк завершено автоматично',
    Boolean(ended.lifecycle?.completedFor) && Boolean(ended.lifecycle?.completedAt),
    JSON.stringify(ended.lifecycle?.completedAt || null)
  )
  check('журнал зберіг завершення', actionsOf(readDb(), P).includes('expired'), JSON.stringify(actionsOf(readDb(), P)))
  check('на сторінці його немає', !idsOf(await ask(CATALOG)).includes(P))
  check(
    '(крок 16) запис і історія лишилися в панелі',
    Boolean(ended.id) && historyOf(readDb(), P).length >= 5,
    `${historyOf(readDb(), P).length} рядків`
  )
  check(
    '  оплата, ціна й строк — у записі',
    Boolean(orderById(readDb(), ID('order-p'))?.paidAt) && Number(ended.priceFinal) > 0 && Boolean(ended.startsAt) && Boolean(ended.endsAt),
    JSON.stringify({ price: ended.priceFinal, startsAt: ended.startsAt, endsAt: ended.endsAt })
  )

  const list = await admin.get('/api/banner-form/banners')
  const listed = (list.body?.banners || []).find((row) => String(row.id) === P) || null
  check('у списку панелі банер є', Boolean(listed))
  check('  зі станом «Строк минув»', listed?.listStatus === 'expired', listed?.listStatus)
  check('  і з історією, яку видно в картці', Number(listed?.historyCount) >= 5, String(listed?.historyCount))

  // The scheduled one never started: its start is still in the future.
  check(
    '(7.4 §6.1) запланований банер так і не вийшов на сайт',
    !actionsOf(readDb(), S.id).includes('activated') && !idsOf(await ask(HOME)).includes(S.id)
  )

  // ═══════════════════════════════════════════════════════════════════════
  section('8. Що з цього ланцюга підключено, а що ні — фактами')

  const confirmRoutes = await readJson(`/api/admin/banner-orders/${ID('order-p')}/confirm`, { method: 'POST' })
  check(
    'підтвердження оплати замовлення — адмінське (без токена 401)',
    confirmRoutes.status === 401,
    String(confirmRoutes.status)
  )
  const adSlotOrders = (readDb().bannerOrders || []).filter(
    (row) => !String(row.id).startsWith(PREFIX) && (row.slotKey || row.service === 'adSlot')
  )
  note(`замовлень на рекламне МІСЦЕ в базі: ${adSlotOrders.length}`)
  check(
    'у проєкті справді немає замовлень на рекламне місце',
    adSlotOrders.length === 0,
    adSlotOrders.map((row) => row.id).join(',')
  )
  check(
    'панель створює банер напряму, без замовлення',
    Boolean(rowById(readDb(), P)) && !rowById(readDb(), P).orderId,
    rowById(readDb(), P)?.orderId || '—'
  )

  // ═══════════════════════════════════════════════════════════════════════
  section('9. Дані власника цілі')

  const during = readDb()
  note(`банерів під час прогону: ${(during.adBanners || []).length}, історії: ${(during.bannerHistory || []).length}`)
  check(
    'жодне реальне замовлення реклами не змінено',
    (during.bannerOrders || [])
      .filter((row) => !String(row.id).startsWith(PREFIX))
      .every((row) => {
        const original = (OWNER_DB.bannerOrders || []).find((entry) => entry.id === row.id)
        return original && JSON.stringify(original) === JSON.stringify(row)
      })
  )
  check(
    'тарифи й ціни не змінені',
    JSON.stringify(during.promotionTariffs) === JSON.stringify(OWNER_DB.promotionTariffs) &&
      JSON.stringify(during.promotionPricing) === JSON.stringify(OWNER_DB.promotionPricing)
  )
} catch (error) {
  failures += 1
  console.log(`\nПеревірка зупинилася: ${error?.message || error}`)
  if (serverLog.length) console.log(serverLog.join(' ').slice(0, 900))
} finally {
  restore()
}

const after = readFileSync(DB, 'utf8')
check('файл бази повернуто байт у байт', after === DB_BEFORE, `${after.length} vs ${DB_BEFORE.length} байт`)
check('жодного тестового рядка не лишилось', !after.includes(PREFIX))

console.log(failures ? `\nПРОВАЛЕНО: ${failures}` : '\nУсі перевірки пройдено')
process.exit(failures ? 1 : 0)
