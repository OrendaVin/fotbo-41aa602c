// The SIX business events of the Telegram bot — checked against the real server.
//
//   node scripts/telegram-events-selftest.mjs
//
// What it proves, one section per event the owner asked for:
//
//   1. VIP bought           👑  vip_purchase      — after the money is confirmed
//   2. ТОП bought           🚀  top_purchase      — same
//   3. listing bumped       🔼  listing_boost     — same (see the note in §5)
//   4. balance topped up    💰  balance_topup     — on the owner's approval only
//   5. new account          🆕  user_registered   — at once, once per account
//   6. banner bought        🖼️  banner_purchase   — on confirmation of the money
//
// around them, the rules the owner insisted on:
//
//   • an UNPAID order — a guest's banner waiting for a transfer, a VIP paid by
//     card, a pending top-up — produces no success message at all;
//   • a REJECTED banner and a REJECTED top-up produce none either;
//   • the same operation announced twice (a repeated confirmation, a second scan
//     pass, a re-processed payment) sends exactly ONE message — the dedupe key
//     is checked in the journal, not remembered in memory;
//   • a switched-off event type is not sent, but its notice still reaches the
//     panel, and it is marked «muted» rather than pretending to have been sent;
//   • every message carries the fields of the owner's list (order number, buyer,
//     service, term, amount, discount, date and time).
//
// The Telegram Bot API is replaced by a LOCAL STUB, so nothing leaves the machine
// and no real token is needed. db.json is copied before the run and put back
// afterwards: no test account, order, banner, notice or queue row survives it.

import { spawn } from 'child_process'
import { createServer } from 'http'
import { existsSync, readFileSync, renameSync, writeFileSync } from 'fs'
import { dirname, resolve } from 'path'
import { fileURLToPath } from 'url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(ROOT)

const PORT = Number(process.env.EVENTS_PORT || 4311 + Math.floor(Math.random() * 300))
const BASE = `http://127.0.0.1:${PORT}`
const DB_PATH = 'db.json'
const backup = readFileSync(DB_PATH, 'utf8')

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
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

const readDb = () => JSON.parse(readFileSync(DB_PATH, 'utf8'))
const writeDbFile = (db) => {
  const tmp = `${DB_PATH}.events-tmp`
  writeFileSync(tmp, JSON.stringify(db, null, 2))
  renameSync(tmp, DB_PATH)
}
/** Read → change → write, on the file itself (the server reads it per request). */
const patchDb = (mutate) => {
  const db = readDb()
  mutate(db)
  writeDbFile(db)
}

// --- A stub Telegram that records what it was asked to send -----------------
const calls = []
const stub = createServer((req, res) => {
  let body = ''
  req.on('data', (chunk) => (body += chunk))
  req.on('end', () => {
    const method = String(req.url || '').split('/').pop()
    let payload = {}
    try {
      payload = JSON.parse(body || '{}')
    } catch {
      payload = { raw: body.slice(0, 200) }
    }
    calls.push({ method, payload })
    res.writeHead(200, { 'Content-Type': 'application/json' })
    if (method === 'getMe') {
      return res.end(
        JSON.stringify({ ok: true, result: { id: 11, first_name: 'Market Bot', username: 'market_bot' } })
      )
    }
    res.end(JSON.stringify({ ok: true, result: { message_id: 1000 + calls.length } }))
  })
})
await new Promise((resolve) => stub.listen(0, '127.0.0.1', resolve))
const stubPort = stub.address().port

// --- The database the run starts from ---------------------------------------
const CHAT_ID = '987654'
const BOT_TOKEN = '555:EVENTS-TEST'
const startedAt = new Date(Date.now() - 60 * 60 * 1000).toISOString()

const seed = JSON.parse(backup)
seed.telegramSettings = [
  {
    id: 'telegram',
    enabled: true,
    adminChatId: CHAT_ID,
    retryLimit: 3,
    retryBackoffMs: 60000,
    notifyOnVip: true,
    notifyOnTop: true,
    notifyOnBoost: true,
    notifyOnTopup: true,
    notifyOnRegistration: true,
    notifyOnBanner: true,
    notifyOnOrder: true,
    notifyOnReceipt: true,
    notifyOnApprove: true,
    notifyOnReject: true,
    notifyOnExpiry: true,
  },
]
// A clean ledger and a scan that has been running for an hour: every event of
// this run is "new" for it, and the counts below belong to this run alone.
seed.telegramOutbox = []
seed.telegramNotification = []
seed.telegramErrorLog = []
seed.adminNotifications = (seed.adminNotifications || []).filter(
  (row) => !['user_registered', 'balance_topup'].includes(String(row.type || ''))
)
seed.adNotificationSync = [
  { id: 'ad_notifications', startedAt, baselineAt: startedAt, lastEmittedAt: '', emitted: 0 },
]
seed.bannerOrders = []
seed.productBanners = []
seed.paymentRequests = []
seed.promotions = (seed.promotions || []).filter((row) => !String(row.id).startsWith('selftest-'))
writeDbFile(seed)

// --- The real server, pointed at the stub ----------------------------------
const server = spawn('node', ['server.js'], {
  env: {
    ...process.env,
    PORT: String(PORT),
    TELEGRAM_API_BASE: `http://127.0.0.1:${stubPort}`,
    TELEGRAM_BOT_TOKEN: BOT_TOKEN,
    TELEGRAM_ADMIN_CHAT_ID: CHAT_ID,
    // The background sender stays out of the way: this run drains the queue on
    // demand (POST /api/admin/telegram/flush), so every delivery is observable.
    TELEGRAM_DISABLE: '1',
  },
  stdio: ['ignore', 'ignore', 'pipe'],
})
let serverErrors = ''
server.stderr.on('data', (chunk) => (serverErrors += chunk.toString()))
const stopServer = () => {
  try {
    server.kill('SIGTERM')
  } catch {
    /* already gone */
  }
}

async function waitForServer(attempts = 100) {
  for (let i = 0; i < attempts; i += 1) {
    try {
      const response = await fetch(`${BASE}/api/tariffs/plans`)
      if (response.ok) return true
    } catch {
      /* not up yet */
    }
    await sleep(300)
  }
  return false
}

// --- Small HTTP helpers ----------------------------------------------------
const api = async (path, { method = 'GET', token, body, admin } = {}) => {
  const bearer = admin ? adminToken : token
  const response = await fetch(`${BASE}/api${path}`, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  })
  const text = await response.text()
  let parsed = null
  try {
    parsed = text ? JSON.parse(text) : null
  } catch {
    parsed = { raw: text.slice(0, 300) }
  }
  return { status: response.status, body: parsed }
}

const captchaId = async () => {
  const response = await fetch(`${BASE}/api/captcha`)
  const body = await response.json()
  return body.id
}

let adminToken = ''

const flush = async () => api('/admin/telegram/flush', { method: 'POST', admin: true, body: {} })

const journal = () => readDb().telegramNotification || []
const notices = () => readDb().adminNotifications || []
const outbox = () => readDb().telegramOutbox || []

const journalOf = (eventType, entityId) =>
  journal().filter(
    (row) => String(row.eventType) === eventType && String(row.entityId) === String(entityId)
  )

const messageTexts = () =>
  calls.filter((call) => call.method === 'sendMessage').map((call) => String(call.payload.text || ''))

const messageWith = (needle) => messageTexts().filter((text) => text.includes(needle))

/**
 * Wait for the advertising scan (it runs every 15 s inside the server) to record
 * one journal row. Returns that row, or null when nothing arrived in time.
 */
async function waitForAdJournal(eventType, entityId, timeoutMs = 32000) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    const rows = journalOf(eventType, entityId)
    if (rows.length) return rows[0]
    await sleep(700)
  }
  return null
}

// --- Shared expectations ---------------------------------------------------
const EVENT_FIELDS = {
  vip_purchase: [
    '👑 Куплено VIP-розміщення',
    'Замовлення: №',
    'Користувач:',
    'Оголошення:',
    'ID оголошення:',
    'Сума оплати:',
    'Строк розміщення VIP:',
    'Дата й час операції:',
  ],
  top_purchase: [
    '🚀 Куплено ТОП-розміщення',
    'Замовлення: №',
    'Користувач:',
    'Оголошення:',
    'ID оголошення:',
    'Сума оплати:',
    'Строк просування ТОП:',
    'Дата й час операції:',
  ],
  listing_boost: [
    '🔼 Оголошення піднято в ТОП',
    'Замовлення: №',
    'Користувач:',
    'Оголошення:',
    'ID оголошення:',
    'Сума оплати:',
    'Строк підняття:',
    'Дата й час операції:',
  ],
  balance_topup: [
    '💰',
    'Користувач:',
    'ID акаунта:',
    'Сума поповнення:',
    'Новий баланс:',
    'ID операції:',
    'Дата та час:',
  ],
  user_registered: [
    '🆕 На сайті новий користувач',
    'Нікнейм:',
    'ID акаунта:',
    'Дата та час реєстрації:',
    'Профіль:',
  ],
  banner_purchase: [
    '🖼️ Куплено рекламний банер',
    'Замовлення: №',
    'Рекламодавець:',
    'Рекламна кампанія:',
    'Місце розміщення:',
    'Строк розміщення:',
    'Сума оплати:',
    'Дата й час операції:',
  ],
}

const checkFields = (label, text, eventType) => {
  const missing = EVENT_FIELDS[eventType].filter((needle) => !String(text || '').includes(needle))
  check(`${label}: усі поля на місці`, missing.length === 0, missing.join(' · '))
}

const checkDeliveredOnce = (label, needle, expected = 1) => {
  const hits = messageWith(needle)
  check(
    `${label}: у Telegram рівно ${expected} повідомлення`,
    hits.length === expected,
    `знайдено ${hits.length}`
  )
  return hits[0] || ''
}

/**
 * The PAID-ads message of one order — the purchase heading AND the number.
 *
 * A banner order is mentioned twice on the owner's phone by design: «📥 Нове
 * замовлення» when it is placed (money not in yet) and «🖼️ Куплено рекламний
 * банер» after the confirmation. Searching by the number alone would find the
 * first one and check the wrong text, so every purchase assertion names its
 * heading too.
 */
const purchaseMessage = (heading, number) =>
  messageTexts().filter((text) => text.includes(heading) && text.includes(number))[0] || ''

const purchaseCount = (heading, number) =>
  messageTexts().filter((text) => text.includes(heading) && text.includes(number)).length

const restore = () => {
  stopServer()
  writeFileSync(DB_PATH, backup)
}

try {
  if (!(await waitForServer())) {
    console.log('  ✗ сервер не піднявся')
    console.log(serverErrors.slice(0, 1500))
    restore()
    process.exit(1)
  }

  const config = JSON.parse(readFileSync('admin.config.json', 'utf8'))
  const login = await api('/admin/login', {
    method: 'POST',
    body: { password: config.password, captchaId: await captchaId(), captchaAnswer: '1' },
  })
  adminToken = login.body?.token || ''
  check('власник увійшов у панель', Boolean(adminToken), JSON.stringify(login.body).slice(0, 200))

  // =========================================================================
  console.log('\n1. Новий користувач (🆕 user_registered)')
  // =========================================================================
  const stamp = Date.now().toString(36).slice(-5)
  const nickname = `ads_buyer_${stamp}`
  const registered = await api('/auth/register', {
    method: 'POST',
    body: {
      name: 'Олег Рекламний',
      login: nickname,
      email: `ads.buyer.${stamp}@example.com`,
      password: 'MarketTest2026',
      captchaId: await captchaId(),
      captchaAnswer: '1',
    },
  })
  const buyerToken = registered.body?.token || ''
  const buyerId = String(registered.body?.user?.id || '')
  check('акаунт створено', registered.status === 201 && Boolean(buyerId), JSON.stringify(registered.body).slice(0, 200))

  const regRows = journalOf('user_registered', buyerId)
  check('подія в журналі рівно одна', regRows.length === 1, `знайдено ${regRows.length}`)
  check('подія поставлена в чергу', String(regRows[0]?.status) === 'queued', String(regRows[0]?.status))
  check(
    'ключ дублювання — ID акаунта',
    String(regRows[0]?.dedupeKey) === `user_registered:${buyerId}`,
    String(regRows[0]?.dedupeKey)
  )
  await flush()
  const regText = messageWith(`@${nickname}`)[0] || ''
  checkFields('реєстрація', regText, 'user_registered')
  check('реєстрація: доставлено в чат адміністратора', messageWith(`@${nickname}`).length === 1)

  // A second pass over the same account must add nothing: the journal owns it.
  const { notifyNewUser } = await import('../server-telegram.js')
  const againUser = (readDb().users || []).find((row) => String(row.id) === buyerId)
  const again = notifyNewUser({ readDb, writeDb: writeDbFile }, { user: againUser, baseUrl: BASE })
  check('повторне сповіщення про той самий акаунт не створюється', again.duplicate === true)
  check('рядок у журналі досі один', journalOf('user_registered', buyerId).length === 1)

  // =========================================================================
  console.log('\n2. Поповнення балансу (💰 balance_topup)')
  // =========================================================================
  const topup = await api('/me/wallet/topup', {
    method: 'POST',
    token: buyerToken,
    body: { amount: 500, method: 'card' },
  })
  const requestId = String(topup.body?.request?.id || '')
  check('заявку на поповнення створено', topup.status === 201 && Boolean(requestId), JSON.stringify(topup.body).slice(0, 200))
  check('непідтверджене поповнення не сповіщається', journalOf('balance_topup', requestId).length === 0)
  check('на телефоні про нього нічого немає', messageWith(requestId).length === 0)

  await api(`/me/wallet/topup-requests/${requestId}/claim`, { method: 'POST', token: buyerToken, body: {} })
  const approved = await api(`/admin/topup-requests/${requestId}/approve`, {
    method: 'POST',
    admin: true,
    body: {},
  })
  check('власник підтвердив поповнення', approved.status === 200, JSON.stringify(approved.body).slice(0, 200))
  const topupRows = journalOf('balance_topup', requestId)
  check('подія поповнення в журналі одна', topupRows.length === 1, `знайдено ${topupRows.length}`)
  check(
    'ключ — ID заявки',
    String(topupRows[0]?.dedupeKey) === `balance_topup:${requestId}`,
    String(topupRows[0]?.dedupeKey)
  )
  await flush()
  const topupText = messageWith(requestId)[0] || ''
  checkFields('поповнення', topupText, 'balance_topup')
  const walletAfter = (readDb().wallets || []).find((row) => String(row.userId) === buyerId) || {}
  check(
    'у повідомленні новий баланс із гаманця',
    topupText.includes(`Новий баланс: ${Math.round(Number(walletAfter.balance) || 0)} ₴`),
    topupText
  )

  // Approving the same request again is refused and announces nothing new.
  const secondApprove = await api(`/admin/topup-requests/${requestId}/approve`, {
    method: 'POST',
    admin: true,
    body: {},
  })
  check('повторне підтвердження відхилено', secondApprove.status === 400, String(secondApprove.status))
  check('повідомлень про поповнення досі одне', journalOf('balance_topup', requestId).length === 1)
  checkDeliveredOnce('поповнення', requestId, 1)

  // A REFUSED top-up is not money and is never announced as one.
  const refusedTopup = await api('/me/wallet/topup', {
    method: 'POST',
    token: buyerToken,
    body: { amount: 100, method: 'card' },
  })
  const refusedId = String(refusedTopup.body?.request?.id || '')
  await api(`/admin/topup-requests/${refusedId}/reject`, {
    method: 'POST',
    admin: true,
    body: { reason: 'Переказ не надійшов' },
  })
  check('відхилене поповнення не сповіщається', journalOf('balance_topup', refusedId).length === 0)

  // =========================================================================
  console.log('\n3. Підготовка: баланс і власне оголошення покупця')
  // =========================================================================
  const LISTING_ID = 'seed-electronics-samsung-galaxy-s23-256'
  patchDb((db) => {
    db.wallets = (db.wallets || []).map((row) =>
      String(row.userId) === buyerId ? { ...row, balance: 400 } : row
    )
    if (!(db.wallets || []).some((row) => String(row.userId) === buyerId)) {
      db.wallets = [...(db.wallets || []), { id: `wallet-${buyerId}`, userId: buyerId, balance: 400, currency: 'UAH' }]
    }
    db.electronics = (db.electronics || []).map((row) =>
      String(row.id) === LISTING_ID
        ? {
            ...row,
            userId: buyerId,
            moderationStatus: 'approved',
            promotionTier: '',
            promotionExpiresAt: '',
            promotedUntil: '',
            promotionAllocationId: '',
            promotionSubscriptionId: '',
          }
        : row
    )
  })
  check('гаманець покупця наповнено (фікстура)', (readDb().wallets || []).some((row) => String(row.userId) === buyerId))

  // =========================================================================
  console.log('\n4. VIP і ТОП (👑 vip_purchase, 🚀 top_purchase)')
  // =========================================================================
  const vip = await api('/me/wallet/promote', {
    method: 'POST',
    token: buyerToken,
    body: { tier: 'vip', days: 3, listingId: LISTING_ID },
  })
  const vipPromotion = vip.body?.promotion || null
  check('VIP оплачено з балансу', vip.status === 201 && Boolean(vipPromotion?.id), JSON.stringify(vip.body).slice(0, 250))

  const vipRow = vipPromotion?.id
    ? await waitForAdJournal('vip_purchase', `promotion:${vipPromotion.id}`)
    : null
  check('скан помітив оплачений VIP без запиту з браузера', Boolean(vipRow), 'події немає')
  await flush()
  const vipText = messageWith('👑 Куплено VIP-розміщення')[0] || ''
  checkFields('VIP', vipText, 'vip_purchase')
  check('VIP: сума — та, що списано', vipText.includes(`Сума оплати: ${vipPromotion?.price ?? -1} ₴`), vipText)
  check('VIP: ID оголошення збігається', vipText.includes(`ID оголошення: ${LISTING_ID}`), vipText)
  checkDeliveredOnce('VIP', '👑 Куплено VIP-розміщення', 1)

  const top = await api('/me/wallet/promote', {
    method: 'POST',
    token: buyerToken,
    body: { tier: 'top', days: 3, listingId: LISTING_ID },
  })
  const topPromotion = top.body?.promotion || null
  check('ТОП оплачено з балансу', top.status === 201 && Boolean(topPromotion?.id), JSON.stringify(top.body).slice(0, 250))
  const topRow = topPromotion?.id
    ? await waitForAdJournal('top_purchase', `promotion:${topPromotion.id}`)
    : null
  check('скан помітив оплачений ТОП', Boolean(topRow), 'події немає')
  await flush()
  const topText = messageWith('🚀 Куплено ТОП-розміщення')[0] || ''
  checkFields('ТОП', topText, 'top_purchase')
  checkDeliveredOnce('ТОП', '🚀 Куплено ТОП-розміщення', 1)

  // A muted event type: the notice reaches the panel, the phone stays silent.
  const topMessagesBefore = messageWith('🚀 Куплено ТОП-розміщення').length
  patchDb((db) => {
    db.telegramSettings = (db.telegramSettings || []).map((row) => ({ ...row, notifyOnTop: false }))
  })
  const mutedTop = await api('/me/wallet/promote', {
    method: 'POST',
    token: buyerToken,
    body: { tier: 'top', days: 3, listingId: LISTING_ID },
  })
  const mutedPromotion = mutedTop.body?.promotion || null
  const mutedRow = mutedPromotion?.id
    ? await waitForAdJournal('top_purchase', `promotion:${mutedPromotion.id}`)
    : null
  check('вимкнений тип усе одно потрапляє в журнал панелі', Boolean(mutedRow), 'події немає')
  check('вимкнений тип позначено як «muted»', String(mutedRow?.status) === 'muted', String(mutedRow?.status))
  check(
    'вимкнений тип не ставиться в чергу',
    !outbox().some((row) => String(row.dedupeKey) === `top_purchase:promotion:${mutedPromotion?.id}`)
  )
  await flush()
  check(
    'вимкнений тип не додає жодного повідомлення на телефон',
    messageWith('🚀 Куплено ТОП-розміщення').length === topMessagesBefore,
    `${messageWith('🚀 Куплено ТОП-розміщення').length} / ${topMessagesBefore}`
  )
  patchDb((db) => {
    db.telegramSettings = (db.telegramSettings || []).map((row) => ({ ...row, notifyOnTop: true }))
  })

  // =========================================================================
  console.log('\n5. Підняття оголошення (🔼 listing_boost)')
  // =========================================================================
  // NOTE: the site prices «Підняття об’явлення» (РЕКЛАМА › Ціни), but no screen
  // sells it yet — there is no purchase route that writes a bump order. So the
  // wiring is checked on a paid bump row written straight into the COPY of the
  // database (a fixture, never the shop's own data). When a purchase flow is
  // added, it will be announced by this very rule, with no change here.
  const bumpId = `selftest-bump-${stamp}`
  patchDb((db) => {
    const now = new Date()
    db.promotions = [
      {
        id: bumpId,
        listingId: LISTING_ID,
        listingName: 'Смартфон Samsung Galaxy S23, 256 ГБ',
        collection: 'electronics',
        userId: buyerId,
        placement: 'bump',
        days: 1,
        price: 29,
        basePrice: 29,
        discountAmount: 0,
        paidFrom: 'wallet',
        paymentMethod: 'balance',
        paymentStatus: 'paid',
        status: 'active',
        startAt: now.toISOString(),
        endAt: new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString(),
        createdAt: now.toISOString(),
      },
      ...(db.promotions || []),
    ]
  })
  const bumpRow = await waitForAdJournal('listing_boost', `promotion:${bumpId}`)
  check('оплачене підняття сповіщено', Boolean(bumpRow), 'події немає')
  await flush()
  const bumpText = messageWith('🔼 Оголошення піднято в ТОП')[0] || ''
  checkFields('підняття', bumpText, 'listing_boost')
  checkDeliveredOnce('підняття', '🔼 Оголошення піднято в ТОП', 1)

  // =========================================================================
  console.log('\n6. Рекламний банер (🖼️ banner_purchase)')
  // =========================================================================
  const bannerImage = (readDb().banners || [])[0]?.imageUrl || '/uploads/1794154690737-e4860fd7.jpg'

  // THE LENGTHS COME FROM THE OWNER'S PRICE LIST, not from this file: he may
  // have switched terms on and off since the check was written, and a length he
  // does not sell must not be ordered here. Two of them are needed — one that
  // costs money (so the order really waits for the transfer) and, when a
  // campaign makes one free, one that costs nothing.
  const offer = await api('/product-banner/offer')
  const sellable = Array.isArray(offer.body?.offer?.terms) ? offer.body.offer.terms : []
  const paidTerm = sellable.find((term) => Math.round(Number(term.finalPrice) || 0) > 0) || null
  const freeTerm = sellable.find((term) => Math.round(Number(term.finalPrice) || 0) === 0) || null
  check(
    'прайс Тов-баннера має строк, який коштує гроші',
    Boolean(paidTerm),
    JSON.stringify(sellable.map((term) => `${term.days}:${term.finalPrice}`))
  )
  const guestDays = paidTerm?.days || sellable[0]?.days || 0

  const guestOrder = await api('/product-banner/orders', {
    method: 'POST',
    body: {
      customerName: 'Галина Рекламна',
      phone: '+380501234567',
      email: `ads.guest.${stamp}@example.com`,
      desktopImageUrl: bannerImage,
      targetUrl: 'https://example.com/promo',
      termDays: guestDays,
    },
  })
  const guestOrderId = String(guestOrder.body?.order?.id || '')
  const guestNumber = String(guestOrder.body?.order?.orderNumber || '')
  check('гість оформив Тов-баннер', guestOrder.status === 201 && Boolean(guestOrderId), JSON.stringify(guestOrder.body).slice(0, 250))
  check('невідомий платіж не сповіщається', journalOf('banner_purchase', `banner-order:${guestOrderId}`).length === 0)
  check('на телефоні про неоплачений банер нічого немає', messageWith(guestNumber).length === 0)

  const guestConfirm = await api(`/admin/banner-orders/${guestOrderId}/confirm`, {
    method: 'POST',
    admin: true,
    body: { note: 'Переказ надійшов' },
  })
  check('власник підтвердив оплату банера', guestConfirm.status === 200, JSON.stringify(guestConfirm.body).slice(0, 250))
  const guestRows = journalOf('banner_purchase', `banner-order:${guestOrderId}`)
  check('подія банера в журналі одна', guestRows.length === 1, `знайдено ${guestRows.length}`)
  check(
    'ключ банера — ID замовлення',
    String(guestRows[0]?.dedupeKey) === `banner_purchase:banner-order:${guestOrderId}`,
    String(guestRows[0]?.dedupeKey)
  )
  await flush()
  const guestText = purchaseMessage('🖼️ Куплено рекламний банер', guestNumber)
  checkFields('банер гостя', guestText, 'banner_purchase')
  check('банер гостя: ім’я та телефон у повідомленні', guestText.includes('Галина Рекламна') && guestText.includes('+380 50 123 45 67'), guestText)
  check('банер гостя: сказано, що акаунта немає', guestText.includes('гість сайту, без акаунта'), guestText)
  check(
    'банер гостя: у Telegram рівно 1 повідомлення',
    purchaseCount('🖼️ Куплено рекламний банер', guestNumber) === 1,
    `знайдено ${purchaseCount('🖼️ Куплено рекламний банер', guestNumber)}`
  )

  // Confirming the same money twice is refused and produces no second message.
  const guestAgain = await api(`/admin/banner-orders/${guestOrderId}/confirm`, {
    method: 'POST',
    admin: true,
    body: {},
  })
  check('повторне підтвердження банера відхилено', guestAgain.status === 400, String(guestAgain.status))
  check('рядків у журналі досі один', journalOf('banner_purchase', `banner-order:${guestOrderId}`).length === 1)
  check(
    'банер гостя після повтору: у Telegram рівно 1 повідомлення',
    purchaseCount('🖼️ Куплено рекламний банер', guestNumber) === 1,
    `знайдено ${purchaseCount('🖼️ Куплено рекламний банер', guestNumber)}`
  )

  // A REFUSED banner is not a purchase.
  const refusedOrder = await api('/product-banner/orders', {
    method: 'POST',
    body: {
      customerName: 'Петро Відмовний',
      phone: '+380671112233',
      email: `ads.refused.${stamp}@example.com`,
      desktopImageUrl: bannerImage,
      targetUrl: 'https://example.com/refused',
      termDays: guestDays,
    },
  })
  const refusedOrderId = String(refusedOrder.body?.order?.id || '')
  const refusedNumber = String(refusedOrder.body?.order?.orderNumber || '')
  const refused = await api(`/admin/banner-orders/${refusedOrderId}/reject`, {
    method: 'POST',
    admin: true,
    body: { reason: 'Кошти не надійшли' },
  })
  check('банер відхилено', refused.status === 200, JSON.stringify(refused.body).slice(0, 200))
  check('відхилений банер не сповіщається', journalOf('banner_purchase', `banner-order:${refusedOrderId}`).length === 0)
  check(
    'відхилений банер: у Telegram 0 повідомлень про покупку',
    purchaseCount('🖼️ Куплено рекламний банер', refusedNumber) === 0,
    `знайдено ${purchaseCount('🖼️ Куплено рекламний банер', refusedNumber)}`
  )

  // A registered advertiser. When a campaign makes the chosen term free, the
  // message must say so instead of pretending money was taken.
  const userDays = paidTerm?.days || guestDays
  const userOrder = await api('/product-banner/orders', {
    method: 'POST',
    token: buyerToken,
    body: {
      customerName: 'Олег Рекламний',
      phone: '+380931234567',
      email: `ads.buyer.${stamp}@example.com`,
      desktopImageUrl: bannerImage,
      targetUrl: 'https://example.com/user',
      termDays: userDays,
    },
  })
  const userOrderId = String(userOrder.body?.order?.id || '')
  const userNumber = String(userOrder.body?.order?.orderNumber || '')
  check('зареєстрований користувач оформив банер', userOrder.status === 201 && Boolean(userOrderId), JSON.stringify(userOrder.body).slice(0, 250))
  const userOrderRow = (readDb().bannerOrders || []).find((row) => String(row.id) === userOrderId) || {}
  const coveredByCampaign = Number(userOrderRow.totalPrice) === 0
  if (!coveredByCampaign) {
    await api(`/admin/banner-orders/${userOrderId}/confirm`, { method: 'POST', admin: true, body: {} })
  }
  // A campaign-covered order settles itself when the form is submitted; a paid
  // one is announced by the scan, so give it its few seconds.
  const userRow =
    journalOf('banner_purchase', `banner-order:${userOrderId}`)[0] ||
    (await waitForAdJournal('banner_purchase', `banner-order:${userOrderId}`))
  check('банер користувача сповіщено', Boolean(userRow), 'події немає')
  await flush()
  const userText = purchaseMessage('🖼️ Куплено рекламний банер', userNumber)
  checkFields('банер користувача', userText, 'banner_purchase')
  check('банер користувача: акаунт названо', userText.includes('зареєстрований користувач'), userText)
  if (coveredByCampaign) {
    check('акція покрила вартість — так і сказано', userText.includes('Акція покрила всю вартість'), userText)
  }
  check(
    'банер користувача: у Telegram рівно 1 повідомлення',
    purchaseCount('🖼️ Куплено рекламний банер', userNumber) === 1,
    `знайдено ${purchaseCount('🖼️ Куплено рекламний банер', userNumber)}`
  )

  // =========================================================================
  console.log('\n7. VIP карткою: сповіщення лише після підтвердження грошей')
  // =========================================================================
  patchDb((db) => {
    db.wallets = (db.wallets || []).map((row) =>
      String(row.userId) === buyerId ? { ...row, balance: 0 } : row
    )
  })
  const cardVip = await api('/me/wallet/promote', {
    method: 'POST',
    token: buyerToken,
    body: { tier: 'vip', days: 3, listingId: LISTING_ID },
  })
  const cardRequestId = String(cardVip.body?.request?.id || '')
  check('відкрито карткову оплату VIP', cardVip.status === 202 && Boolean(cardRequestId), JSON.stringify(cardVip.body).slice(0, 250))
  check('неоплачений VIP не сповіщується', journalOf('vip_purchase', `payment-request:${cardRequestId}`).length === 0)
  check('на телефоні про нього нічого немає', messageWith(String(cardVip.body?.request?.reference || 'zzz')).length === 0)

  const cardConfirm = await api(`/admin/payment-requests/${cardRequestId}/confirm`, {
    method: 'POST',
    admin: true,
    body: { note: 'Переказ надійшов' },
  })
  check('власник підтвердив карткову оплату', cardConfirm.status === 200, JSON.stringify(cardConfirm.body).slice(0, 250))
  const cardPromotionId = String(cardConfirm.body?.promotion?.id || '')
  const cardRow = cardPromotionId
    ? await waitForAdJournal('vip_purchase', `promotion:${cardPromotionId}`)
    : null
  check('оплачений карткою VIP сповіщено', Boolean(cardRow), 'події немає')
  check(
    'одна покупка — одне повідомлення (немає й другого ключа)',
    journalOf('vip_purchase', `payment-request:${cardRequestId}`).length === 0
  )
  await flush()
  const vipSent = journal().filter(
    (row) => String(row.eventType) === 'vip_purchase' && String(row.status) === 'sent'
  ).length
  check(
    'VIP карткою: кожна оплачена покупка — рівно одне повідомлення',
    messageWith('👑 Куплено VIP-розміщення').length === vipSent && vipSent === 2,
    `повідомлень ${messageWith('👑 Куплено VIP-розміщення').length}, оплачених покупок ${vipSent}`
  )

  // =========================================================================
  console.log('\n8. Підсумок журналу: дублів немає, все доставлено')
  // =========================================================================
  const finalJournal = journal()
  const keys = finalJournal.map((row) => String(row.dedupeKey))
  check('жоден ключ не повторюється', new Set(keys).size === keys.length, `рядків ${keys.length}, ключів ${new Set(keys).size}`)
  check(
    'немає рядків, що застрягли в черзі',
    !outbox().some((row) => ['queued', 'retry', 'failed', 'sending'].includes(String(row.status))),
    JSON.stringify(outbox().map((row) => row.status))
  )
  check(
    'кожна подія доставлена (status=sent)',
    finalJournal.every((row) => ['sent', 'muted'].includes(String(row.status))),
    JSON.stringify(finalJournal.map((row) => `${row.eventType}:${row.status}`))
  )
  const deliveredTexts = messageTexts()
  const duplicatedTexts = deliveredTexts.filter(
    (text, index) => deliveredTexts.indexOf(text) !== index && text.length > 40
  )
  check('жодне повідомлення не надіслано двічі', duplicatedTexts.length === 0, duplicatedTexts[0] || '')
  const types = [...new Set(finalJournal.map((row) => row.eventType))]
  const required = [
    'vip_purchase',
    'top_purchase',
    'listing_boost',
    'balance_topup',
    'user_registered',
    'banner_purchase',
  ]
  check(
    'усі шість подій власника в журналі',
    required.every((type) => types.includes(type)),
    JSON.stringify(types)
  )
  // The banner desk's own notices (a new order, a slip) ride the same journal.
  // They are not the six, and they must never stand in for one of them.
  check(
    'сторонні типи — лише замовлення й квитанції банера',
    types.filter((type) => !required.includes(type)).every((type) => type.startsWith('banner_')),
    JSON.stringify(types)
  )
  check('сервер не писав помилок', !/Error:/.test(serverErrors), serverErrors.slice(0, 400))
} catch (err) {
  failures += 1
  console.log(`\n  ✗ перевірка впала: ${err?.stack || err}`)
} finally {
  restore()
}

console.log('')
if (failures === 0) console.log('Усі перевірки пройдено. db.json повернено до початкового стану.')
else console.log(`Провалено перевірок: ${failures}. db.json повернено до початкового стану.`)
stub.close()
process.exit(failures === 0 ? 0 : 1)
