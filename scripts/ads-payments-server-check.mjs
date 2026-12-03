// РЕКЛАМА › Оплати та квитанції — ПРИЙМАЛЬНА ПЕРЕВІРКА проти справжнього сервера.
//
//   node scripts/ads-payments-server-check.mjs
//
// Перевіряються ОБІЦЯНКИ етапу, а не окрема функція:
//
//   1. розділ закритий: без адмінського токена список і квитанція не відкриваються;
//   2. замовлення Тов-баннера гостя з'являється в черзі ОДНИМ рядком — з номером,
//      контактами, строком, сумою, знижкою, квитанцією і статусом платежу;
//   3. пошук працює за номером, іменем і телефоном; фільтри — за послугою,
//      статусом і датою;
//   4. підтвердження оплати Тов-баннера активує рівно один банер на куплений
//      строк і пише журнал; повторне підтвердження відхиляється;
//   5. відхилення БЕЗ причини неможливе; з причиною — нічого не активується,
//      причина зберігається;
//   6. карткова оплата VIP (та сама черга `paymentRequests`) підтверджується
//      через новий розділ: просування вмикається, дубля немає, сума зі знижкою
//      зберігається;
//   7. квитанція віддається лише власнику (файл із `storage/receipts` і
//      завантажений у `public/uploads`);
//   8. журнал рішень `adsPaymentEvents` тільки дописується: свій id на кожен
//      крок, жодного переписування, жодного дубля;
//   9. чужі механізми цілі: журнал замовлень, сповіщення, налаштування Telegram,
//      замовлення й тарифи не змінюються поза самою дією.
//
// db.json копіюється перед запуском і повертається назад після нього; завантажені
// під час перевірки файли видаляються. Мережа не використовується (TELEGRAM_DISABLE).

import { spawn } from 'child_process'
import { existsSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from 'fs'
import { dirname, resolve } from 'path'
import { fileURLToPath } from 'url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(ROOT)

const PORT = process.env.CHECK_PORT || String(4300 + Math.floor(Math.random() * 600))
const BASE = `http://127.0.0.1:${PORT}`
const DB_PATH = 'db.json'
const backup = existsSync(DB_PATH) ? readFileSync(DB_PATH, 'utf8') : '{}'
const config = JSON.parse(readFileSync('admin.config.json', 'utf8'))
const startDb = JSON.parse(backup)

const uploadsBefore = existsSync('public/uploads') ? readdirSync('public/uploads') : []
const receiptsBefore = existsSync('storage/receipts') ? readdirSync('storage/receipts') : []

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
let serverErrors = ''
let serverReady = false
server.stdout.on('data', (chunk) => {
  // The server prints «server on <port>» once it is listening. Waiting for THAT
  // line is what proves the answers below come from OUR process — a leftover
  // server on a busy port would otherwise answer in its place.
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
  return { status: response.status, body: await response.json().catch(() => null) }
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

const DESKTOP = '/uploads/1794154690737-e4860fd7.jpg'
const MOBILE = '/uploads/1794154711606-6f2388e3.jpg'
const SLIP_UPLOAD = '/uploads/1794154711606-6f2388e3.jpg'

const orderPayload = (extra = {}) => ({
  requestId: `chk-${Math.random().toString(36).slice(2, 10)}`,
  customerName: 'ТОВ «Палети України»',
  phone: '+380 50 777 88 99',
  email: 'ads.pay@example.com',
  desktopImageUrl: DESKTOP,
  mobileImageUrl: MOBILE,
  targetUrl: 'https://example.com/ads-payments',
  termDays: 5,
  ...extra,
})

/** The whole queue, as the panel reads it. */
const queue = async (token, query = '') => {
  const answer = await jsonRequest(`/admin/ads-payments${query ? `?${query}` : ''}`, { token })
  return { status: answer.status, body: answer.body, rows: answer.body?.payments || [] }
}

const paymentOf = (rows, id) => rows.find((row) => row.id === id) || null
const rowsForOrder = (rows, orderNumber) => rows.filter((row) => row.orderNumber === orderNumber)

/** Kyiv day of «now», as the date filter spells it. */
const kyivToday = () =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Kyiv',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())

const kyivYesterday = () =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Kyiv',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(Date.now() - 24 * 60 * 60 * 1000))

/** A guest order through the real public API. */
const createGuestOrder = async (extra = {}) => {
  const response = await fetch(`${BASE}/api/product-banner/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(orderPayload(extra)),
  })
  const body = await response.json().catch(() => null)
  return { status: response.status, body, order: body?.order || null, token: body?.accessToken || '' }
}

/** «Я оплатив(ла)» + квитанція — the buyer's side, so the row is really «claimed». */
const claimWithSlip = async (orderNumber, key) => {
  const slot = existsSync(SLIP_UPLOAD.replace(/^\/uploads\//, 'public/uploads/'))
    ? SLIP_UPLOAD.replace(/^\/uploads\//, 'public/uploads/')
    : 'public/uploads/1794154690737-e4860fd7.jpg'
  const form = new FormData()
  form.append('file', new Blob([readFileSync(slot)], { type: 'image/jpeg' }), 'slip.jpg')
  const response = await fetch(
    `${BASE}/api/product-banner/orders/${encodeURIComponent(orderNumber)}/receipt`,
    { method: 'POST', headers: { 'x-order-token': key }, body: form },
  )
  return { status: response.status, body: await response.json().catch(() => null) }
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

  // The journal as it stands BEFORE any decision: it may only grow.
  const journalBefore = (readDb().adsPaymentEvents || []).map((row) => ({ ...row }))

  // ── 1. The door is locked ────────────────────────────────────────────────
  console.log('1. Розділ закритий для всіх, крім власника')
  const anonymous = await jsonRequest('/admin/ads-payments')
  check('без токена список не відкривається', anonymous.status === 401, String(anonymous.status))
  const wrongToken = await jsonRequest('/admin/ads-payments', { token: 'not-a-token' })
  check('чужий токен теж не відкриває', wrongToken.status === 401, String(wrongToken.status))

  // ── 2. A guest order arrives in the queue ────────────────────────────────
  console.log('2. Замовлення гостя з\'являється в черзі одним рядком')
  const guest = await createGuestOrder()
  check('замовлення Тов-баннера створено', guest.status === 201, String(guest.status))
  const guestOrder = guest.order || {}
  const guestNumber = String(guestOrder.orderNumber || '')
  check('номер замовлення видано', /^TBN-\d+/.test(guestNumber), guestNumber)

  const slip = await claimWithSlip(guestNumber, guest.token)
  check('квитанцію прикріплено покупцем', slip.status === 200, String(slip.status))

  const first = await queue(token)
  check('черга відкривається', first.status === 200, String(first.status))
  const guestRows = rowsForOrder(first.rows, guestNumber)
  check('замовлення в черзі рівно одним рядком', guestRows.length === 1, String(guestRows.length))

  const guestRow = guestRows[0] || {}
  check('рядок має свій id платежу', /^pb:/.test(String(guestRow.id || '')), String(guestRow.id))
  check('послуга — Тов-баннер', guestRow.serviceKey === 'product_banner', String(guestRow.serviceKey))
  check('номер, імʼя та телефон покупця на місці', Boolean(guestRow.customerName && guestRow.phone), JSON.stringify({ n: guestRow.customerName, p: guestRow.phone }))
  check('строк розміщення порахований', Number(guestRow.termDays) > 0, String(guestRow.termDays))
  check(
    'сума дорівнює сумі замовлення',
    Number(guestRow.amount) === Number(guestOrder.totalPrice),
    `${guestRow.amount} / ${guestOrder.totalPrice}`,
  )
  check(
    'знижка записана окремо від суми',
    Number(guestRow.discountAmount) === Number(guestOrder.discountAmount || 0),
    `${guestRow.discountAmount}`,
  )
  check('квитанція видно в рядку', Boolean(guestRow.receipt?.name), JSON.stringify(guestRow.receipt))
  check(
    'статус платежу — «на перевірці»',
    guestRow.status === 'claimed',
    String(guestRow.status),
  )
  check(
    'рядок не видає ключів доступу замовлення',
    !JSON.stringify(first.body).includes('accessHash'),
  )

  // ── 3. Search and filters ────────────────────────────────────────────────
  console.log('3. Пошук і фільтри')
  const byNumber = await queue(token, `q=${encodeURIComponent(guestNumber)}`)
  check('пошук за номером знаходить замовлення', byNumber.rows.length === 1, String(byNumber.rows.length))

  const byPhone = await queue(token, `q=${encodeURIComponent('050 777 88 99')}`)
  check(
    'пошук за телефоном знаходить замовлення',
    byPhone.rows.some((row) => row.orderNumber === guestNumber),
    String(byPhone.rows.length),
  )

  const byName = await queue(token, `q=${encodeURIComponent('палети україни')}`)
  check(
    'пошук за назвою компанії працює без урахування регістру',
    byName.rows.some((row) => row.orderNumber === guestNumber),
    String(byName.rows.length),
  )

  const onlyBanners = await queue(token, 'service=product_banner')
  check(
    'фільтр за послугою лишає тільки Тов-баннер',
    onlyBanners.rows.every((row) => row.serviceKey === 'product_banner') && onlyBanners.rows.length > 0,
    String(onlyBanners.rows.length),
  )

  const onlyClaimed = await queue(token, 'status=claimed')
  check(
    'фільтр за статусом лишає тільки «на перевірці»',
    onlyClaimed.rows.every((row) => row.status === 'claimed') &&
      onlyClaimed.rows.some((row) => row.orderNumber === guestNumber),
    String(onlyClaimed.rows.length),
  )

  const today = await queue(token, `from=${kyivToday()}&to=${kyivToday()}`)
  check(
    'фільтр за сьогоднішньою датою включає замовлення',
    today.rows.some((row) => row.orderNumber === guestNumber),
    String(today.rows.length),
  )

  const yesterday = await queue(token, `to=${kyivYesterday()}`)
  check(
    'фільтр «до вчора» замовлення не включає',
    !yesterday.rows.some((row) => row.orderNumber === guestNumber),
    String(yesterday.rows.length),
  )

  // ── 4. Confirmation activates exactly one banner ─────────────────────────
  console.log('4. Підтвердження оплати активує рівно один банер')
  const bannersBefore = (readDb().productBanners || []).length
  const confirmed = await jsonRequest(`/admin/ads-payments/${encodeURIComponent(guestRow.id)}/confirm`, {
    method: 'POST',
    token,
    body: {},
  })
  check('оплату підтверджено', confirmed.status === 200, `${confirmed.status} ${JSON.stringify(confirmed.body?.error || '')}`)
  check(
    'рядок у відповіді вже «оплачено»',
    confirmed.body?.decided?.payment?.status === 'confirmed',
    String(confirmed.body?.decided?.payment?.status),
  )

  const afterConfirm = readDb()
  const confirmedOrder = (afterConfirm.bannerOrders || []).find(
    (row) => row.orderNumber === guestNumber,
  )
  check('замовлення оплачене', Boolean(confirmedOrder?.paidAt), String(confirmedOrder?.paidAt || ''))
  const orderBanners = (afterConfirm.productBanners || []).filter(
    (row) => String(row.orderId || '') === String(confirmedOrder?.id || ''),
  )
  check('створено рівно один банер', orderBanners.length === 1, String(orderBanners.length))
  check(
    'банерів у базі побільшало на один',
    (afterConfirm.productBanners || []).length === bannersBefore + 1,
    `${(afterConfirm.productBanners || []).length} / ${bannersBefore}`,
  )

  const again = await jsonRequest(`/admin/ads-payments/${encodeURIComponent(guestRow.id)}/confirm`, {
    method: 'POST',
    token,
    body: {},
  })
  check('повторне підтвердження відхиляється', again.status === 400, String(again.status))
  const afterAgain = readDb()
  check(
    'другого банера не зʼявилося',
    (afterAgain.productBanners || []).filter(
      (row) => String(row.orderId || '') === String(confirmedOrder?.id || ''),
    ).length === 1,
  )

  const afterConfirmQueue = await queue(token, `q=${encodeURIComponent(guestNumber)}`)
  check(
    'у черзі замовлення досі одним рядком',
    afterConfirmQueue.rows.length === 1,
    String(afterConfirmQueue.rows.length),
  )
  check(
    'рядок показує «оплачено» й дату платежу',
    afterConfirmQueue.rows[0]?.status === 'confirmed' && Boolean(afterConfirmQueue.rows[0]?.paidAt),
    JSON.stringify({ s: afterConfirmQueue.rows[0]?.status, p: afterConfirmQueue.rows[0]?.paidAt }),
  )

  // ── 5. Refusal needs a reason and activates nothing ──────────────────────
  console.log('5. Відхилення: без причини не можна, з причиною нічого не вмикається')
  const second = await createGuestOrder({ customerName: 'ФОП Крамар', phone: '+380 67 123 45 67' })
  const secondNumber = String(second.order?.orderNumber || '')
  const secondRow = (await queue(token, `q=${encodeURIComponent(secondNumber)}`)).rows[0] || {}

  const noReason = await jsonRequest(`/admin/ads-payments/${encodeURIComponent(secondRow.id)}/reject`, {
    method: 'POST',
    token,
    body: {},
  })
  check('відхилення без причини відхилено', noReason.status === 400, String(noReason.status))
  check(
    'сервер просить саме причину',
    String(noReason.body?.error || '').includes('причину'),
    String(noReason.body?.error || ''),
  )

  const bannersBeforeReject = (readDb().productBanners || []).length
  const rejected = await jsonRequest(`/admin/ads-payments/${encodeURIComponent(secondRow.id)}/reject`, {
    method: 'POST',
    token,
    body: { reason: 'На картку не надійшла сума' },
  })
  check('відхилення з причиною прийнято', rejected.status === 200, String(rejected.status))

  const afterReject = readDb()
  const rejectedOrder = (afterReject.bannerOrders || []).find((row) => row.orderNumber === secondNumber)
  check('замовлення відхилено', rejectedOrder?.status === 'rejected', String(rejectedOrder?.status))
  check(
    'причина збережена в замовленні',
    String(rejectedOrder?.rejectReason || '').includes('не надійшла'),
    String(rejectedOrder?.rejectReason || ''),
  )
  check(
    'для відхиленого замовлення банер не створено',
    (afterReject.productBanners || []).length === bannersBeforeReject,
  )
  const rejectAgain = await jsonRequest(`/admin/ads-payments/${encodeURIComponent(secondRow.id)}/reject`, {
    method: 'POST',
    token,
    body: { reason: 'Ще раз' },
  })
  check('повторне відхилення відхиляється', rejectAgain.status === 400, String(rejectAgain.status))

  // ── 6. A card payment of VIP from the same queue ─────────────────────────
  console.log('6. Карткова оплата VIP підтверджується з нового розділу')
  const seedDb = readDb()
  const owner = (seedDb.users || []).find((row) => row.login === 'olena_k')
  const listing = (seedDb.pallets || []).find((row) => row.sellerId === 'ecdfd3d0-d8ac-4507-a673-27a85ffd80f5')
  check('знайдено покупця й оголошення для карткової оплати', Boolean(owner && listing))

  const vipRequestId = `chk-vip-${Date.now().toString(36)}`
  const vipAmount = 149
  const vipDiscount = 50
  const vipRequest = {
    id: vipRequestId,
    kind: 'promotion',
    kindLabel: 'Реклама об’явлення',
    reference: 'BA-CHKVIP',
    userId: owner.id,
    userName: owner.name,
    userEmail: owner.email,
    amount: vipAmount,
    title: listing.name,
    refId: listing.id,
    tier: 'vip',
    tierBadge: 'VIP-объявление',
    serviceLabel: 'VIP-размещение',
    durationDays: 7,
    basePrice: vipAmount + vipDiscount,
    discountAmount: vipDiscount,
    priceSnapshot: { basePrice: vipAmount + vipDiscount, discountAmount: vipDiscount, promotionId: 'chk-promo' },
    status: 'claimed',
    createdAt: new Date().toISOString(),
    claimedAt: new Date().toISOString(),
    receiptUrl: SLIP_UPLOAD,
    cardNumber: '',
    cardHolder: '',
    iban: '',
    decidedAt: null,
    decidedBy: '',
    note: '',
    meta: { collection: 'pallets', days: 7, sellerId: listing.sellerId },
  }
  const withVip = readDb()
  withVip.paymentRequests = [vipRequest, ...(withVip.paymentRequests || [])]
  writeDbFile(withVip)

  const vipQueue = await queue(token, 'service=vip')
  const vipRow = paymentOf(vipQueue.rows, `pr:${vipRequestId}`)
  check('карткова оплата VIP є в черзі', Boolean(vipRow), String(vipQueue.rows.length))
  check('послуга визначена як VIP', vipRow?.serviceKey === 'vip', String(vipRow?.serviceKey))
  check('номер замовлення/код платежу показано', Boolean(vipRow?.orderNumber), String(vipRow?.orderNumber))
  check('сума — зі знижкою', Number(vipRow?.amount) === vipAmount, String(vipRow?.amount))
  check(
    'звичайна ціна порахована від знижки',
    Number(vipRow?.basePrice) === vipAmount + vipDiscount,
    String(vipRow?.basePrice),
  )
  check('знижка показана', Number(vipRow?.discountAmount) === vipDiscount, String(vipRow?.discountAmount))
  check('покупець підписаний', Boolean(vipRow?.customerName), String(vipRow?.customerName))

  const vipDetail = await jsonRequest(`/admin/ads-payments/${encodeURIComponent(`pr:${vipRequestId}`)}`, { token })
  check('картка платежу відкривається', vipDetail.status === 200, String(vipDetail.status))
  const vipHistory = vipDetail.body?.history || []
  check(
    'історія показує створення і позначку покупця',
    vipHistory.some((row) => row.label.includes('створено')) &&
      vipHistory.some((row) => row.label.includes('позначив')),
    JSON.stringify(vipHistory.map((row) => row.label)),
  )

  const promotionCountBefore = (readDb().promotions || []).length
  const vipConfirm = await jsonRequest(`/admin/ads-payments/${encodeURIComponent(`pr:${vipRequestId}`)}/confirm`, {
    method: 'POST',
    token,
    body: {},
  })
  check(
    'оплату VIP підтверджено',
    vipConfirm.status === 200,
    `${vipConfirm.status} ${JSON.stringify(vipConfirm.body?.error || '')}`,
  )

  const afterVip = readDb()
  const vipRequestAfter = (afterVip.paymentRequests || []).find((row) => row.id === vipRequestId)
  check('платіж стало «підтверджено»', vipRequestAfter?.status === 'confirmed', String(vipRequestAfter?.status))
  const vipPromotions = (afterVip.promotions || []).filter((row) => row.paymentRequestId === vipRequestId)
  check('створено рівно одне просування', vipPromotions.length === 1, String(vipPromotions.length))
  check(
    'просування — саме VIP',
    String(vipPromotions[0]?.tier || '') === 'vip',
    String(vipPromotions[0]?.tier || ''),
  )
  check(
    'просувань побільшало рівно на одне',
    (afterVip.promotions || []).length === promotionCountBefore + 1,
    `${(afterVip.promotions || []).length} / ${promotionCountBefore}`,
  )
  const promotedListing = (afterVip.pallets || []).find((row) => row.id === listing.id) || {}
  check(
    'оголошення отримало VIP-строк',
    Boolean(promotedListing.promotionExpiresAt || promotedListing.promotedUntil),
    JSON.stringify({
      e: promotedListing.promotionExpiresAt || '',
      u: promotedListing.promotedUntil || '',
    }),
  )

  const vipAgain = await jsonRequest(`/admin/ads-payments/${encodeURIComponent(`pr:${vipRequestId}`)}/confirm`, {
    method: 'POST',
    token,
    body: {},
  })
  check('повторне підтвердження VIP відхиляється', vipAgain.status === 400, String(vipAgain.status))
  check(
    'другого просування не зʼявилося',
    (readDb().promotions || []).filter((row) => row.paymentRequestId === vipRequestId).length === 1,
  )

  const vipAfterQueue = await queue(token, 'service=vip')
  check(
    'у черзі VIP-платіж досі одним рядком',
    vipAfterQueue.rows.filter((row) => row.id === `pr:${vipRequestId}`).length === 1,
  )
  check(
    'рядок показує фактично оплачену суму',
    Number(paymentOf(vipAfterQueue.rows, `pr:${vipRequestId}`)?.paidAmount) === vipAmount,
    String(paymentOf(vipAfterQueue.rows, `pr:${vipRequestId}`)?.paidAmount),
  )

  // ── 7. The slip is served to the owner only ──────────────────────────────
  console.log('7. Квитанція віддається лише власнику')
  const slipNoToken = await fetch(`${BASE}/api/admin/ads-payments/${encodeURIComponent(guestRow.id)}/receipt`)
  check('без токена квитанція не відкривається', slipNoToken.status === 401, String(slipNoToken.status))

  const slipWithToken = await fetch(`${BASE}/api/admin/ads-payments/${encodeURIComponent(guestRow.id)}/receipt`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  check('з токеном квитанція відкривається', slipWithToken.status === 200, String(slipWithToken.status))
  check(
    'квитанція віддається як зображення',
    String(slipWithToken.headers.get('content-type') || '').startsWith('image/'),
    String(slipWithToken.headers.get('content-type') || ''),
  )

  const publicSlip = await fetch(`${BASE}/api/admin/ads-payments/${encodeURIComponent(`pr:${vipRequestId}`)}/receipt`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  check(
    'квитанція, завантажена покупцем, теж відкривається',
    publicSlip.status === 200,
    String(publicSlip.status),
  )

  const noSlipRow = (await queue(token, 'q=' + encodeURIComponent(secondNumber))).rows[0]
  const noSlip = await fetch(`${BASE}/api/admin/ads-payments/${encodeURIComponent(noSlipRow.id)}/receipt`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  check('без квитанції — чесне «немає»', noSlip.status === 404, String(noSlip.status))

  // ── 8. The journal is append-only ────────────────────────────────────────
  console.log('8. Журнал рішень тільки дописується')
  const journal = readDb().adsPaymentEvents || []
  const ids = journal.map((row) => String(row.id))
  check('у журналі немає двох рядків з одним id', new Set(ids).size === ids.length)

  const mine = journal.filter((row) =>
    [`${guestRow.id}`, `pr:${vipRequestId}`, `${secondRow.id}`].includes(String(row.paymentId)),
  )
  const confirmEvents = mine.filter((row) => row.action === 'confirmed')
  const rejectEvents = mine.filter((row) => row.action === 'rejected')
  check('підтверджень у журналі — два (банер і VIP)', confirmEvents.length === 2, String(confirmEvents.length))
  check('відхилення в журналі — одне', rejectEvents.length === 1, String(rejectEvents.length))
  check(
    'журнал знає, з якого стану в який перейшов платіж',
    mine.every((row) => row.fromStatus && row.toStatus && row.at),
  )
  check(
    'причина відхилення збережена в журналі',
    rejectEvents.some((row) => String(row.reason || '').includes('не надійшла')),
  )
  check(
    'журнал не містить персональних даних покупця',
    !JSON.stringify(journal).includes('050 777 88 99'),
  )
  check(
    'старіші рядки журналу не переписані',
    journalBefore.every((row) => {
      const now = journal.find((candidate) => candidate.id === row.id)
      return now && JSON.stringify(now) === JSON.stringify(row)
    }),
    `${journalBefore.length} → ${journal.length}`,
  )

  // ── 9. Nothing else was touched ──────────────────────────────────────────
  console.log('9. Чужі механізми цілі')
  const finalDb = readDb()
  check(
    'налаштування Telegram не змінилися',
    JSON.stringify(finalDb.telegramSettings) === JSON.stringify(startDb.telegramSettings),
  )
  check(
    'тарифи й ціни не змінилися',
    JSON.stringify(finalDb.promotionPricing) === JSON.stringify(startDb.promotionPricing) &&
      JSON.stringify(finalDb.promotionTariffs) === JSON.stringify(startDb.promotionTariffs),
  )
  check(
    'журнал замовлень отримав рядок про оплату',
    (finalDb.adOrderEvents || []).some(
      (row) => row.action === 'paid' && row.orderNumber === guestNumber,
    ),
  )
  check(
    'журнал замовлень отримав рядок про відхилення',
    (finalDb.adOrderEvents || []).some(
      (row) => row.action === 'rejected' && row.orderNumber === secondNumber,
    ),
  )
  const confirmedJournal = (finalDb.telegramNotification || []).filter(
    (row) => String(row.dedupeKey || '') === `banner_purchase:banner-order:${confirmedOrder?.id || ''}`,
  )
  check(
    'сповіщення власнику створено для підтвердження',
    confirmedJournal.length === 1 && String(confirmedJournal[0].status) === 'skipped',
    `${confirmedJournal.length} · ${confirmedJournal[0]?.status || '—'}`,
  )
  check(
    'сповіщення власнику — один рядок у журналі панелі',
    (finalDb.adminNotifications || []).filter(
      (row) => row.type === 'banner_purchase' && String(row.orderId || '') === String(confirmedOrder?.id || ''),
    ).length === 1,
  )
  check(
    'черга Telegram не отримала зайвих рядків',
    (finalDb.telegramOutbox || []).length === (startDb.telegramOutbox || []).length,
    `${(finalDb.telegramOutbox || []).length} / ${(startDb.telegramOutbox || []).length}`,
  )
  const allPayments = (await queue(token)).rows
  check(
    'жоден платіж не показано двічі',
    new Set(allPayments.map((row) => row.id)).size === allPayments.length,
  )
  check(
    'кожен рядок має номер, послугу й статус',
    allPayments.every((row) => row.orderNumber && row.serviceLabel && row.status),
    JSON.stringify(allPayments.map((row) => row.orderNumber).slice(0, 3)),
  )
  check('сервер не скаржився під час перевірки', serverErrors.trim() === '', serverErrors.slice(0, 400))
} catch (error) {
  failures += 1
  console.log(`  ✗ перевірка впала: ${error?.message || error}`)
  console.log(serverErrors.slice(0, 3000))
} finally {
  stop()
  writeDbFile(JSON.parse(backup))
  for (const [dir, before] of [
    ['public/uploads', uploadsBefore],
    ['storage/receipts', receiptsBefore],
  ]) {
    if (!existsSync(dir)) continue
    for (const name of readdirSync(dir)) {
      if (before.includes(name)) continue
      try {
        unlinkSync(`${dir}/${name}`)
      } catch {
        /* файл уже зник */
      }
    }
  }
}

console.log(
  failures === 0
    ? '\n✅ Оплати та квитанції: одна черга на всі рекламні платежі, дублів немає'
    : `\n❌ Провалено перевірок: ${failures}`,
)
process.exit(failures === 0 ? 0 : 1)
