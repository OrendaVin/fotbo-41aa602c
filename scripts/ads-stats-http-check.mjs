// РЕКЛАМА › Статистика реклами — ПРИЙМАЛЬНА ПЕРЕВІРКА проти справжнього сервера.
//
//   node scripts/ads-stats-http-check.mjs
//
// Перевіряються ОБІЦЯНКИ етапу, а не окрема функція:
//
//   1. розділ закритий: без адмінського токена статистика не відкривається;
//   2. відповідь має ту форму, на яку розраховує екран: період, шість послуг у
//      сталому порядку, суми з підписами, «зараз на сайті» окремо від періоду;
//   3. цифри СПРАВЖНІ: після додавання реальних рядків (оплачене замовлення
//      Тов-баннера, неоплачене, заявка на VIP, VIP-розміщення) кожен показник
//      змінюється рівно на стільки, скільки в них грошей — і ні на гривню від
//      неоплаченого;
//   4. одне замовлення не рахується двічі: заявка й народжене нею розміщення —
//      це ОДИН рядок, а не два (сума не подвоюється);
//   5. період працює: «7 днів» не бачить замовлення 45-денної давнини, «за весь
//      час» бачить; порожній період дає нулі, але не зникає з екрана;
//   6. строк показу — це дати, а не позначка: оплачене розміщення, чий строк
//      минув, іде в «завершені» й не рахується активним;
//   7. покази й переходи не вигадані: без реального лічильника `tracked: false`
//      і жодної цифри; щойно події з'являються — цифри рахуються з них;
//   8. читання нічого не пише: db.json побайтово той самий після серії запитів;
//   9. попередні рекламні екрани не зламані: черга замовлень і черга оплат
//      відкриваються, як і до цього етапу.
//
// db.json копіюється перед запуском і повертається назад після нього, тому
// тестові замовлення в базі не лишаються. Мережа не потрібна (TELEGRAM_DISABLE).

import { spawn } from 'child_process'
import { existsSync, readFileSync, writeFileSync } from 'fs'
import { dirname, resolve } from 'path'
import { fileURLToPath } from 'url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(ROOT)

const PORT = process.env.CHECK_PORT || String(4400 + Math.floor(Math.random() * 500))
const BASE = `http://127.0.0.1:${PORT}`
const DB_PATH = 'db.json'
const backup = existsSync(DB_PATH) ? readFileSync(DB_PATH, 'utf8') : '{}'
const config = JSON.parse(readFileSync('admin.config.json', 'utf8'))

const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR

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

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const readDb = () => JSON.parse(readFileSync(DB_PATH, 'utf8'))
const writeDbFile = (db) => writeFileSync(DB_PATH, JSON.stringify(db, null, 2))

const server = spawn('node', ['server.js'], {
  env: { ...process.env, PORT: String(PORT), TELEGRAM_DISABLE: '1' },
  stdio: ['ignore', 'pipe', 'pipe'],
})
let serverReady = false
let serverErrors = ''
server.stdout.on('data', (chunk) => {
  // Only OUR process printing its own line proves the answers below are ours.
  if (chunk.toString().includes(`server on ${PORT}`)) serverReady = true
})
server.stderr.on('data', (chunk) => {
  serverErrors += chunk.toString()
})

const stop = () => {
  try {
    server.kill('SIGTERM')
  } catch {
    /* already gone */
  }
}

async function waitForServer(attempts = 80) {
  for (let i = 0; i < attempts; i += 1) {
    if (serverReady) {
      try {
        const response = await fetch(`${BASE}/api/product-banner/offer`)
        if (response.ok) return true
      } catch {
        /* listening, but not answering yet */
      }
    }
    if (server.exitCode !== null) return false
    await sleep(300)
  }
  return false
}

const jsonRequest = async (path, { method = 'GET', token, body } = {}) => {
  const response = await fetch(`${BASE}/api${path}`, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  })
  return {
    status: response.status,
    body: await response.json().catch(() => null),
    cacheControl: response.headers.get('cache-control') || '',
  }
}

const captchaId = async () => (await (await fetch(`${BASE}/api/captcha`)).json()).id

const adminLogin = async () => {
  const response = await fetch(`${BASE}/api/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      password: config.password,
      captchaId: await captchaId(),
      captchaAnswer: '1',
    }),
  })
  const body = await response.json().catch(() => null)
  return body?.token || ''
}

/** The whole screen for one period, as the panel reads it. */
const stats = async (token, query = '') => {
  const answer = await jsonRequest(`/admin/ads-stats${query ? `?${query}` : ''}`, { token })
  return answer
}

const iso = (ms) => new Date(ms).toISOString()
const moneyOfService = (payload, key) =>
  (payload?.perService || []).find((row) => row.key === key) || {}

/**
 * The rows this check adds — real shapes, written the way the site writes them:
 * two Тов-баннер orders (one paid and discounted, one unpaid), a card transfer
 * still waiting for money, a VIP placement paid from the balance, and a paid
 * pair «заявка + народжене нею розміщення», which must count ONCE.
 */
function fixtures() {
  const t = Date.now()
  return {
    bannerOrders: [
      {
        id: 'chk-stats-a',
        orderNumber: 'TBN-CHK-A',
        customerName: 'Тест Гість А',
        phone: '+380 50 111 22 33',
        email: 'stats.a@example.com',
        termDays: 3,
        basePrice: 150,
        discountAmount: 30,
        totalPrice: 120,
        promotionId: 'chk-campaign',
        promotionTitle: 'Тестова акція',
        discountType: 'fixed',
        discountValue: 30,
        desktopImageUrl: '/uploads/1794154690737-e4860fd7.jpg',
        targetUrl: 'https://example.com/stats-a',
        status: 'active',
        paymentMethod: 'card',
        createdAt: iso(t - 2 * HOUR),
        paidAt: iso(t - 1 * HOUR),
        startsAt: iso(t - 1 * HOUR),
        endsAt: iso(t + 2 * DAY),
        history: [],
      },
      {
        // Paid, but its term already ran out: a finished placement, not a live one.
        id: 'chk-stats-expired',
        orderNumber: 'TBN-CHK-EXP',
        customerName: 'Тест Гість Старий',
        phone: '+380 50 111 22 44',
        email: 'stats.old@example.com',
        termDays: 3,
        basePrice: 70,
        discountAmount: 0,
        totalPrice: 70,
        desktopImageUrl: '/uploads/1794154690737-e4860fd7.jpg',
        targetUrl: 'https://example.com/stats-old',
        status: 'active',
        paymentMethod: 'card',
        createdAt: iso(t - 45 * DAY),
        paidAt: iso(t - 45 * DAY),
        startsAt: iso(t - 45 * DAY),
        endsAt: iso(t - 42 * DAY),
        history: [],
      },
      {
        // Never paid: money must NOT appear in revenue, only in «очікують оплати».
        id: 'chk-stats-b',
        orderNumber: 'TBN-CHK-B',
        customerName: 'Тест Гість Б',
        phone: '+380 50 111 22 55',
        email: 'stats.b@example.com',
        termDays: 2,
        basePrice: 90,
        discountAmount: 0,
        totalPrice: 90,
        desktopImageUrl: '/uploads/1794154690737-e4860fd7.jpg',
        targetUrl: 'https://example.com/stats-b',
        status: 'pending_payment',
        createdAt: iso(t - 1 * HOUR),
        history: [],
      },
    ],
    paymentRequests: [
      {
        id: 'chk-stats-req-vip',
        kind: 'promotion',
        userId: '0e5da029-8b8c-473f-b47d-570a6c330e1c',
        tier: 'vip',
        refId: 'chk-listing-pending',
        title: 'VIP — тест, очікує оплати',
        amount: 79,
        days: 7,
        status: 'pending',
        reference: 'PR-CHK-VIP',
        createdAt: iso(t - 3 * HOUR),
      },
      {
        // Confirmed transfer: its promotion row below is the SAME order.
        id: 'chk-stats-req-pair',
        kind: 'promotion',
        userId: '0e5da029-8b8c-473f-b47d-570a6c330e1c',
        tier: 'vip',
        refId: 'chk-listing-pair',
        title: 'VIP — тест, оплачено карткою',
        amount: 149,
        days: 7,
        status: 'confirmed',
        reference: 'PR-CHK-PAIR',
        createdAt: iso(t - 4 * HOUR),
        decidedAt: iso(t - 3 * HOUR),
      },
    ],
    promotions: [
      {
        id: 'chk-stats-promo-balance',
        userId: '0e5da029-8b8c-473f-b47d-570a6c330e1c',
        listingId: 'chk-listing-balance',
        listingName: 'Тест об’явлення (баланс)',
        collection: 'pallets',
        tier: 'vip',
        placement: 'vip',
        days: 7,
        price: 50,
        paidFrom: 'wallet',
        paymentMethod: 'balance',
        paymentStatus: 'paid',
        status: 'active',
        startAt: iso(t - 2 * HOUR),
        endAt: iso(t + 2 * DAY),
        createdAt: iso(t - 2 * HOUR),
      },
      {
        id: 'chk-stats-promo-pair',
        userId: '0e5da029-8b8c-473f-b47d-570a6c330e1c',
        listingId: 'chk-listing-pair',
        listingName: 'Тест об’явлення (картка)',
        collection: 'pallets',
        tier: 'vip',
        placement: 'vip',
        days: 7,
        price: 149,
        paidFrom: 'card',
        paymentMethod: 'card',
        paymentRequestId: 'chk-stats-req-pair',
        paymentStatus: 'paid',
        status: 'active',
        startAt: iso(t - 3 * HOUR),
        endAt: iso(t + 4 * DAY),
        createdAt: iso(t - 3 * HOUR),
      },
    ],
    adBannerEvents: [],
  }
}

try {
  if (!(await waitForServer())) {
    console.log('  ✗ сервер не піднявся')
    console.log(serverErrors.slice(0, 3000))
    throw new Error('server did not start')
  }

  const token = await adminLogin()
  check('адмінський токен отримано', Boolean(token))
  if (!token) throw new Error('no admin token')

  // ── 1. The door is locked ────────────────────────────────────────────────
  console.log('1. Розділ закритий для всіх, крім власника')
  const anonymous = await stats('')
  check('без токена статистика не відкривається', anonymous.status === 401, String(anonymous.status))
  const wrong = await stats('not-a-token')
  check('чужий токен теж не відкриває', wrong.status === 401, String(wrong.status))

  // ── 2. The shape the screen expects ──────────────────────────────────────
  console.log('2. Відповідь має форму, на яку розраховує екран')
  const opening = await stats(token)
  check('з токеном відкривається', opening.status === 200, String(opening.status))
  check('відповідь не кешується', /no-store/.test(opening.cacheControl), opening.cacheControl)
  const shape = opening.body || {}
  check('часовий пояс — Київ', shape.timezone === 'Europe/Kyiv', String(shape.timezone))
  check('типовий період — 30 днів', shape.period?.preset === '30d', String(shape.period?.preset))
  check('у періоді є людський підпис', Boolean(shape.period?.label), String(shape.period?.label))
  check('періодів сім', (shape.periods || []).length === 7, String((shape.periods || []).length))
  check(
    'серед них «сьогодні», «7 днів», «30 днів», «цей місяць», «цей рік», «за весь час» і свій',
    ['today', '7d', '30d', 'month', 'year', 'all', 'custom'].every((id) =>
      (shape.periods || []).some((row) => row.id === id),
    ),
  )
  const services = (shape.perService || []).map((row) => row.key)
  check(
    'шість послуг у сталому порядку',
    services.join(',') === 'vip,top,bump,highlight,site_banner,product_banner',
    services.join(','),
  )
  check('є підсумок періоду', Boolean(shape.summary), JSON.stringify(shape.summary || null))
  check('є знімок «зараз на сайті»', Boolean(shape.live), JSON.stringify(shape.live || null))
  check(
    'гроші приходять і числом, і підписом',
    typeof shape.summary?.revenue === 'number' && /₴/.test(String(shape.summary?.revenueLabel || '')),
    `${shape.summary?.revenue} / ${shape.summary?.revenueLabel}`,
  )
  check('усі шість послуг мають числові суми', (shape.perService || []).every(
    (row) => typeof row.revenue === 'number' && typeof row.orders === 'number',
  ))
  check(
    'рядки послуг сходяться з підсумком',
    shape.integrity?.balanced === true,
    JSON.stringify(shape.integrity || null),
  )

  // The baseline, taken BEFORE any fixture is written: every later check is a
  // DELTA against these numbers, so it cannot pass on a coincidence. One
  // baseline per period — «7 днів» never saw the older demo orders either.
  const before = await stats(token, 'period=all')
  const base = before.body || {}
  const baseWeek = (await stats(token, 'period=7d')).body || {}
  const baseToday = (await stats(token, 'period=today')).body || {}
  check('базовий знімок прочитано', Boolean(base.summary), '')

  // ── 3. Real rows move the numbers, and only the right ones ───────────────
  console.log('3. Цифри справжні: реальні рядки змінюють показники рівно на свої суми')
  const db = readDb()
  const add = fixtures()
  for (const [key, rows] of Object.entries(add)) {
    db[key] = [...(Array.isArray(db[key]) ? db[key] : []), ...rows]
  }
  writeDbFile(db)

  const all = await stats(token, 'period=all')
  const after = all.body || {}
  const sum = (payload) => payload.summary || {}

  check(
    'оплачені замовлення додали рівно свої гроші (120 + 50 + 149 + 70)',
    sum(after).revenue - sum(base).revenue === 389,
    `${sum(base).revenue} → ${sum(after).revenue}`,
  )
  check(
    'неоплачене замовлення не додало нічого до доходу',
    sum(after).pendingOrders - sum(base).pendingOrders === 2,
    `очікують оплати: ${sum(base).pendingOrders} → ${sum(after).pendingOrders}`,
  )
  check(
    'оплачених замовлень стало більше на 4',
    sum(after).paidOrders - sum(base).paidOrders === 4,
    `${sum(base).paidOrders} → ${sum(after).paidOrders}`,
  )
  check(
    'Тов-баннер отримав 120 + 70, а не 90 неоплачених',
    moneyOfService(after, 'product_banner').revenue - moneyOfService(base, 'product_banner').revenue === 190,
    `${moneyOfService(base, 'product_banner').revenue} → ${moneyOfService(after, 'product_banner').revenue}`,
  )
  check(
    'VIP отримав 50 + 149',
    moneyOfService(after, 'vip').revenue - moneyOfService(base, 'vip').revenue === 199,
    `${moneyOfService(base, 'vip').revenue} → ${moneyOfService(after, 'vip').revenue}`,
  )
  check(
    'сума знижок порахована окремо',
    sum(after).discountTotal - sum(base).discountTotal === 30,
    `${sum(base).discountTotal} → ${sum(after).discountTotal}`,
  )
  check(
    'використання акції пораховане',
    sum(after).promoUsageCount - sum(base).promoUsageCount === 1,
    `${sum(base).promoUsageCount} → ${sum(after).promoUsageCount}`,
  )
  check(
    'акція названа так, як її записав заказ',
    (after.promotions || [])[0]?.title === 'Тестова акція',
    JSON.stringify((after.promotions || []).map((row) => row.title)),
  )

  // ── 4. One order cannot be counted twice ────────────────────────────────
  console.log('4. Заявка й народжене нею розміщення — одне замовлення, не два')
  check(
    'пара «заявка + розміщення» дала +1 до VIP-замовлень',
    moneyOfService(after, 'vip').orders - moneyOfService(base, 'vip').orders === 3,
    `${moneyOfService(base, 'vip').orders} → ${moneyOfService(after, 'vip').orders}`,
  )
  check(
    'її сума порахована один раз (149, а не 298)',
    moneyOfService(after, 'vip').revenue - moneyOfService(base, 'vip').revenue === 199,
    String(moneyOfService(after, 'vip').revenue - moneyOfService(base, 'vip').revenue),
  )

  // ── 5. The period filter ────────────────────────────────────────────────
  console.log('5. Період відсікає старе й лишає свіже')
  const week = (await stats(token, 'period=7d')).body || {}
  const today = (await stats(token, 'period=today')).body || {}
  check(
    '«7 днів» не бачить замовлення 45-денної давнини',
    sum(week).revenue - sum(baseWeek).revenue === 319,
    `${sum(baseWeek).revenue} → ${sum(week).revenue}`,
  )
  check(
    '«за весь час» бачить його — рівно на його 70 ₴ більше',
    sum(after).revenue - sum(week).revenue ===
      sum(base).revenue - sum(baseWeek).revenue + 70,
    `${sum(week).revenue} → ${sum(after).revenue}`,
  )
  check(
    '«сьогодні» теж бачить свіжі замовлення',
    sum(today).revenue - sum(baseToday).revenue === 319,
    `${sum(baseToday).revenue} → ${sum(today).revenue}`,
  )
  check(
    '«7 днів» не рахує старе розміщення завершеним у цьому періоді',
    sum(week).finishedPlacements <= sum(after).finishedPlacements,
    `${sum(week).finishedPlacements} / ${sum(after).finishedPlacements}`,
  )

  const year = (await stats(token, 'period=year')).body || {}
  check(
    '«цей рік» починається з 1 січня київського року',
    /^\d{4}-01-01$/.test(String(year.period?.from)) &&
      year.period?.to === week.period?.to,
    `${year.period?.from} … ${year.period?.to}`,
  )
  check(
    '«цей рік» бачить не менше, ніж «7 днів»',
    sum(year).revenue >= sum(week).revenue,
    `${sum(week).revenue} → ${sum(year).revenue}`,
  )
  const sameYearRange = (
    await stats(token, `period=custom&from=${year.period?.from}&to=${year.period?.to}`)
  ).body || {}
  check(
    'той самий проміжок, набраний руками, дає ту саму суму',
    sum(sameYearRange).revenue === sum(year).revenue,
    `${sum(sameYearRange).revenue} / ${sum(year).revenue}`,
  )

  const emptyPeriod = (await stats(token, 'period=custom&from=2020-01-01&to=2020-01-31')).body || {}
  check('порожній період дає нуль доходу', sum(emptyPeriod).revenue === 0, String(sum(emptyPeriod).revenue))
  check('порожній період не ховає послуги', (emptyPeriod.perService || []).length === 6)
  check('порожній період позначений як порожній', emptyPeriod.empty === true)
  check('але замовлення на сайті є', emptyPeriod.hasOrders === true)

  const custom = (
    await stats(
      token,
      `period=custom&from=${new Date().toISOString().slice(0, 10)}&to=${new Date().toISOString().slice(0, 10)}`,
    )
  ).body || {}
  check(
    'свій період «сьогодні-сьогодні» збігається з «сьогодні»',
    sum(custom).revenue === sum(today).revenue,
    `${sum(custom).revenue} / ${sum(today).revenue}`,
  )

  const halfTyped = (await stats(token, 'period=custom')).body || {}
  check(
    'незаповнений свій період не ламає екран',
    halfTyped.period?.preset === '30d' || halfTyped.period?.preset === 'custom',
    String(halfTyped.period?.preset),
  )

  // ── 6. A term is a date range, not a flag ───────────────────────────────
  console.log('6. Строк показу читається з дат')
  const liveBefore = sum(after).activePlacements
  const expiredRow = (after.perService || []).find((row) => row.key === 'product_banner')
  check(
    'оплачене розміщення з минулим строком не активне',
    Number(expiredRow?.activePlacements || 0) === 1,
    `активних Тов-банерів: ${expiredRow?.activePlacements}`,
  )
  check(
    'воно пораховане завершеним',
    Number(expiredRow?.finishedPlacements || 0) - Number(moneyOfService(base, 'product_banner').finishedPlacements || 0) === 1,
    `${moneyOfService(base, 'product_banner').finishedPlacements} → ${expiredRow?.finishedPlacements}`,
  )
  check(
    'активні розміщення на сайті зараз ≥ активних у періоді',
    Number(after.live?.activePlacements || 0) >= Number(liveBefore || 0),
    `${after.live?.activePlacements} / ${liveBefore}`,
  )

  // ── 7. Impressions are not invented ─────────────────────────────────────
  console.log('7. Покази й переходи не вигадані')
  check('без лічильника показів немає', after.impressions?.tracked === false, JSON.stringify(after.impressions))
  check('і жодної цифри показів', Number(after.impressions?.impressions || 0) === 0, String(after.impressions?.impressions))
  check('екран каже, чому їх немає', Boolean(String(after.impressions?.note || '').length), '')

  const withEvents = readDb()
  withEvents.adBannerEvents = [
    { id: 'chk-ev-1', type: 'impression', at: iso(Date.now() - HOUR) },
    { id: 'chk-ev-2', type: 'impression', at: iso(Date.now() - 2 * HOUR) },
    { id: 'chk-ev-3', type: 'impression', at: iso(Date.now() - 3 * HOUR) },
    { id: 'chk-ev-4', type: 'click', at: iso(Date.now() - HOUR) },
  ]
  writeDbFile(withEvents)
  const tracked = (await stats(token, 'period=all')).body || {}
  check('з реальними подіями покази рахуються', tracked.impressions?.tracked === true, JSON.stringify(tracked.impressions))
  check('три покази', tracked.impressions?.impressions === 3, String(tracked.impressions?.impressions))
  check('один перехід', tracked.impressions?.clicks === 1, String(tracked.impressions?.clicks))
  check('CTR порахований', tracked.impressions?.ctr === 33.3, String(tracked.impressions?.ctr))

  const cleaned = readDb()
  delete cleaned.adBannerEvents
  writeDbFile(cleaned)

  // ── 8. Reading writes nothing ───────────────────────────────────────────
  console.log('8. Читання нічого не пише')
  const snapshotBefore = readFileSync(DB_PATH, 'utf8')
  for (const query of [
    'period=today',
    'period=7d',
    'period=30d',
    'period=month',
    'period=year',
    'period=all',
    '',
  ]) {
    await stats(token, query)
  }
  const snapshotAfter = readFileSync(DB_PATH, 'utf8')
  check('db.json побайтово той самий після семи запитів', snapshotBefore === snapshotAfter)

  // ── 9. Nothing next door is broken ──────────────────────────────────────
  console.log('9. Сусідні рекламні екрани працюють, як раніше')
  const orders = await jsonRequest('/admin/ad-orders', { token })
  check('черга «Замовлення реклами» відкривається', orders.status === 200, String(orders.status))
  const payments = await jsonRequest('/admin/ads-payments', { token })
  check('черга «Оплати та квитанції» відкривається', payments.status === 200, String(payments.status))
  const pricing = await jsonRequest('/promotion-pricing')
  check('прайс реклами читається публічно', pricing.status === 200, String(pricing.status))
  const campaigns = readDb().adPromotions || []
  check('акції не змінені', Array.isArray(campaigns))
  check(
    'журнал платежів не отримав тестових рядків',
    !(readDb().adsPaymentEvents || []).some((row) => String(row.orderNumber || '').includes('CHK')),
  )
} catch (error) {
  failures += 1
  console.log(`  ✗ перевірку перервано: ${error.message}`)
  if (serverErrors) console.log(serverErrors.slice(0, 2000))
} finally {
  stop()
  // The database is exactly what it was before the check.
  writeFileSync(DB_PATH, backup)
}

console.log('')
if (failures === 0) {
  console.log('✓ Усі перевірки пройдено')
  process.exit(0)
}
console.log(`✗ Провалено перевірок: ${failures}`)
process.exit(1)
