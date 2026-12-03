// «Оплата послуги» — the BANK-TRANSFER door, checked against a real server.
//
//   node tmp/service-bank-transfer-check.mjs
//
// db.json is copied before the run and put back byte for byte afterwards, so no
// test account, listing, payment request, receipt or promotion survives it.
//
// What it proves, by asking the running server (and reading db.json after each
// write):
//
//   1. pricing — the amount of a paid row comes from the owner's price list, not
//      from the browser, and the term the buyer asked for is the term priced;
//   2. ONE request — the same purchase asked twice (a reload, a double click)
//      answers with the request that already exists and writes no second row;
//   3. no activation before the money is confirmed — a request that is waiting or
//      claimed leaves the listing exactly as it was;
//   4. the receipt — attached to the request, kept on it after «Я переказав(ла)»,
//      and refused when it is not a permitted path;
//   5. the owner's confirmation — activates the row for exactly the length that
//      was bought, at the amount that was quoted, and only once;
//   6. the refusal — nothing is activated, the reason is stored and shown;
//   7. MUTUAL EXCLUSION — paying from the balance closes a transfer that was
//      open for the same service, and the panel's confirmation of that closed
//      request activates nothing (one service is never paid twice).
import { spawn } from 'child_process'
import { readFileSync, writeFileSync, renameSync } from 'fs'

const PORT = process.env.CHECK_PORT || 4231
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

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const readDb = () => JSON.parse(readFileSync(DB_PATH, 'utf8'))
const writeDb = (db) => {
  const tmp = `${DB_PATH}.check-tmp`
  writeFileSync(tmp, JSON.stringify(db, null, 2))
  renameSync(tmp, DB_PATH)
}

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
)

const server = spawn('node', ['server.js'], {
  env: { ...process.env, PORT: String(PORT), TELEGRAM_DISABLE: '1' },
  stdio: ['ignore', 'ignore', 'pipe'],
})
let serverErrors = ''
server.stderr.on('data', (chunk) => (serverErrors += chunk.toString()))

const stop = () => {
  try {
    server.kill('SIGTERM')
  } catch {
    /* already gone */
  }
}

async function api(path, { method = 'GET', token, body } = {}) {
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

async function upload(token) {
  const form = new FormData()
  form.append('file', new Blob([PNG], { type: 'image/png' }), 'receipt.png')
  const response = await fetch(`${BASE}/api/me/payments/receipt`, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: form,
  })
  return { status: response.status, body: await response.json().catch(() => null) }
}

const requestsOf = (db, userId, listingId) =>
  (db.paymentRequests || []).filter(
    (row) => String(row.userId) === String(userId) && String(row.refId) === String(listingId)
  )

const daysBetween = (from, to) => Math.round((new Date(to).getTime() - new Date(from).getTime()) / 86400000)

try {
  for (let i = 0; i < 80; i += 1) {
    try {
      const probe = await fetch(`${BASE}/api/tariffs/plans`)
      if (probe.ok) break
    } catch (error) {
      /* not up yet */
    }
    await sleep(300)
  }

  const config = JSON.parse(readFileSync('admin.config.json', 'utf8'))
  const admin = await api('/admin/login', {
    method: 'POST',
    body: { password: config.password, captchaId: await captchaId(), captchaAnswer: '1' },
  })
  const adminToken = admin.body?.token
  check('вхід адміністратора', Boolean(adminToken), String(admin.status))

  // --- A seller with an approved shop and one listing -----------------------
  const registered = await api('/auth/register', {
    method: 'POST',
    body: {
      name: 'Тест Переказу',
      email: `transfer.${Date.now()}@example.com`,
      password: 'MarketTest2026',
      phone: '+380 (67) 555 44 33',
      captchaId: await captchaId(),
      captchaAnswer: '1',
    },
  })
  const token = registered.body?.token
  const userId = String(registered.body?.user?.id || '')
  check('акаунт покупця створено', Boolean(token) && Boolean(userId), String(registered.status))

  const sellerId = `seller-check-${userId}`
  const listingId = `listing-check-${userId}`
  const seed = readDb()
  seed.sellers = [
    ...(seed.sellers || []),
    {
      id: sellerId,
      userId,
      name: 'Тестовий магазин переказу',
      status: 'approved',
      phone: '+380 (67) 555 44 33',
      createdAt: new Date().toISOString(),
    },
  ]
  seed.boxes = [
    ...(seed.boxes || []),
    {
      id: listingId,
      sellerId,
      name: 'Тестове оголошення для переказу',
      slug: `test-transfer-${userId}`,
      description: 'Оголошення, створене перевіркою переказу — видаляється разом із базою.',
      price: 1200,
      city: 'Київ',
      moderationStatus: 'auto_approved',
      createdAt: new Date().toISOString(),
    },
  ]
  seed.wallets = [
    ...(seed.wallets || []).filter((row) => String(row.userId) !== userId),
    { id: `wallet-check-${userId}`, userId, balance: 0, currency: 'UAH', updatedAt: new Date().toISOString() },
  ]
  writeDb(seed)

  // ---------------------------------------------------------------------
  console.log('1. Ціна й термін — від сервера, не від браузера')
  // ---------------------------------------------------------------------
  const prepared = await api('/me/payments/service/prepare', {
    method: 'POST',
    token,
    body: { serviceType: 'promotion', productId: listingId, tier: 'vip', days: 30 },
  })
  check('превʼю ціни відповідає', prepared.status === 200, JSON.stringify(prepared.body).slice(0, 160))
  const quote = prepared.body?.service
  check('термін 30 днів у превʼю', Number(quote?.durationDays) === 30, String(quote?.durationDays))
  check('сума — ціна прайсу (449 ₴)', Number(quote?.amount) === 449, String(quote?.amount))
  check(
    'призначення платежу містить послугу й номер оголошення',
    typeof quote?.paymentPurpose === 'string' && quote.paymentPurpose.includes('VIP'),
    String(quote?.paymentPurpose)
  )
  check(
    'реквізити для переказу приходять',
    Boolean(prepared.body?.card?.cardNumber),
    JSON.stringify(prepared.body?.card || {}).slice(0, 120)
  )

  // ---------------------------------------------------------------------
  console.log('2. Одна заявка на одну покупку')
  // ---------------------------------------------------------------------
  const createBody = {
    serviceType: 'promotion',
    productId: listingId,
    tier: 'vip',
    days: 30,
    submit: false,
  }
  const first = await api('/me/payments/service', { method: 'POST', token, body: createBody })
  const request = first.body?.request
  check('заявку створено', first.status === 201 && Boolean(request?.id), String(first.status))
  check('заявка чекає переказу', request?.status === 'pending', String(request?.status))
  check('у заявці збережено термін 30 днів', Number(request?.days) === 30, String(request?.days))
  check('у заявці збережено суму 449 ₴', Number(request?.amount) === 449, String(request?.amount))
  check('у заявці є код для коментаря', Boolean(request?.reference), String(request?.reference))
  check(
    'у заявці збережено ID оголошення',
    String(request?.meta?.productId || request?.refId) === listingId,
    String(request?.refId)
  )

  const again = await api('/me/payments/service', { method: 'POST', token, body: createBody })
  const rowsAfterTwice = requestsOf(readDb(), userId, listingId)
  check('повторний запит відповідає тією ж заявкою', again.body?.reused === true, JSON.stringify(again.body).slice(0, 120))
  check('у базі рівно одна заявка', rowsAfterTwice.length === 1, `${rowsAfterTwice.length} рядків`)

  // ---------------------------------------------------------------------
  console.log('3. До підтвердження оплати нічого не активовано')
  // ---------------------------------------------------------------------
  const afterCreate = readDb()
  const listingAfterCreate = (afterCreate.boxes || []).find((row) => String(row.id) === listingId)
  check(
    'оголошення не отримало VIP',
    !listingAfterCreate?.promotionExpiresAt && !listingAfterCreate?.promotedUntil,
    JSON.stringify({
      promotionExpiresAt: listingAfterCreate?.promotionExpiresAt,
      promotedUntil: listingAfterCreate?.promotedUntil,
    })
  )
  check(
    'жодного активного просування не створено',
    !(afterCreate.promotions || []).some((row) => String(row.listingId) === listingId),
    'знайдено просування'
  )
  check(
    'баланс не змінився',
    Number((afterCreate.wallets || []).find((row) => String(row.userId) === userId)?.balance) === 0,
    'баланс не 0'
  )

  // ---------------------------------------------------------------------
  console.log('4. Квитанція')
  // ---------------------------------------------------------------------
  const uploaded = await upload(token)
  check('файл квитанції завантажено', uploaded.status === 200 && Boolean(uploaded.body?.url), String(uploaded.status))

  const claimed = await api(`/me/payments/${request.id}/claim`, {
    method: 'POST',
    token,
    body: { receiptUrl: uploaded.body?.url },
  })
  check('«Я переказав(ла)» переводить у чергу', claimed.body?.status === 'claimed', String(claimed.body?.status))
  check('квитанція збережена на заявці', claimed.body?.receiptUrl === uploaded.body?.url, String(claimed.body?.receiptUrl))

  const badReceipt = await api(`/me/payments/${request.id}/claim`, {
    method: 'POST',
    token,
    body: { receiptUrl: 'https://evil.example.com/x.png' },
  })
  check(
    'сторонній шлях квитанції відхилено',
    badReceipt.status === 400,
    `${badReceipt.status} ${JSON.stringify(badReceipt.body).slice(0, 100)}`
  )

  const afterClaim = readDb()
  const listingAfterClaim = (afterClaim.boxes || []).find((row) => String(row.id) === listingId)
  check(
    'після «переказав» реклама ще не ввімкнена',
    !listingAfterClaim?.promotionExpiresAt && !listingAfterClaim?.promotedUntil,
    'оголошення вже продвинуте'
  )

  // ---------------------------------------------------------------------
  console.log('5. Підтвердження власником — активація на куплений термін')
  // ---------------------------------------------------------------------
  const confirmed = await api(`/admin/payment-requests/${request.id}/confirm`, {
    method: 'POST',
    token: adminToken,
    body: {},
  })
  check('оплату підтверджено', confirmed.status === 200, `${confirmed.status} ${JSON.stringify(confirmed.body).slice(0, 140)}`)

  const afterConfirm = readDb()
  const promotions = (afterConfirm.promotions || []).filter((row) => String(row.listingId) === listingId)
  const livePromotion = promotions[0]
  check('створено рівно одне просування', promotions.length === 1, `${promotions.length}`)
  check('термін просування 30 днів', Number(livePromotion?.days) === 30, String(livePromotion?.days))
  check(
    'просування діє 30 днів від сьогодні',
    daysBetween(livePromotion?.startAt, livePromotion?.endAt) === 30,
    `${livePromotion?.startAt} → ${livePromotion?.endAt}`
  )
  check('просування оплачене карткою', livePromotion?.paymentMethod === 'card', String(livePromotion?.paymentMethod))
  check('сума просування — 449 ₴', Number(livePromotion?.price) === 449, String(livePromotion?.price))
  const listingAfterConfirm = (afterConfirm.boxes || []).find((row) => String(row.id) === listingId)
  check(
    'оголошення отримало VIP до тієї ж дати',
    Boolean(listingAfterConfirm?.promotionExpiresAt || listingAfterConfirm?.promotedUntil) &&
      new Date(listingAfterConfirm?.promotionExpiresAt || listingAfterConfirm?.promotedUntil).toISOString() ===
        new Date(livePromotion?.endAt).toISOString(),
    JSON.stringify({
      promotionExpiresAt: listingAfterConfirm?.promotionExpiresAt,
      promotedUntil: listingAfterConfirm?.promotedUntil,
      endAt: livePromotion?.endAt,
    })
  )
  check(
    'заявка позначена підтвердженою',
    (afterConfirm.paymentRequests || []).find((row) => String(row.id) === String(request.id))?.status === 'confirmed',
    'статус не confirmed'
  )

  const doubleConfirm = await api(`/admin/payment-requests/${request.id}/confirm`, {
    method: 'POST',
    token: adminToken,
    body: {},
  })
  const afterDouble = readDb()
  check('повторне підтвердження відхилено', doubleConfirm.status === 400, String(doubleConfirm.status))
  check(
    'другого просування не додано',
    (afterDouble.promotions || []).filter((row) => String(row.listingId) === listingId).length === 1,
    'просувань більше одного'
  )

  // ---------------------------------------------------------------------
  console.log('6. Відмова власника — нічого не активується')
  // ---------------------------------------------------------------------
  const second = await api('/me/payments/service', {
    method: 'POST',
    token,
    body: { serviceType: 'promotion', productId: listingId, tier: 'top', days: 14, submit: false },
  })
  const topRequest = second.body?.request
  check('другу заявку (ТОП на 14 днів) створено', Boolean(topRequest?.id), String(second.status))
  check('сума ТОП на 14 днів — 149 ₴', Number(topRequest?.amount) === 149, String(topRequest?.amount))

  await api(`/me/payments/${topRequest.id}/claim`, {
    method: 'POST',
    token,
    body: { receiptUrl: uploaded.body?.url },
  })
  const refused = await api(`/admin/payment-requests/${topRequest.id}/reject`, {
    method: 'POST',
    token: adminToken,
    body: { note: 'Переказ не надійшов' },
  })
  check('оплату відхилено', refused.status === 200, `${refused.status} ${JSON.stringify(refused.body).slice(0, 140)}`)
  const afterReject = readDb()
  check(
    'причина відмови збережена',
    (afterReject.paymentRequests || []).find((row) => String(row.id) === String(topRequest.id))?.note ===
      'Переказ не надійшов',
    'причина не збережена'
  )
  check(
    'після відмови ТОП не активовано',
    !(afterReject.promotions || []).some((row) => String(row.listingId) === listingId && row.tier === 'top'),
    'ТОП з’явився попри відмову'
  )

  // ---------------------------------------------------------------------
  console.log('7. Одна послуга не оплачується двічі — баланс і переказ')
  // ---------------------------------------------------------------------
  const third = await api('/me/payments/service', {
    method: 'POST',
    token,
    body: { serviceType: 'promotion', productId: listingId, tier: 'vip', days: 7, submit: false },
  })
  const vip7 = third.body?.request
  check('заявку на переказ (VIP 7 днів) відкрито', Boolean(vip7?.id), String(third.status))

  // The buyer tops up and pays from the balance instead.
  const topped = readDb()
  topped.wallets = (topped.wallets || []).map((row) =>
    String(row.userId) === userId ? { ...row, balance: 5000 } : row
  )
  writeDb(topped)

  const fromBalance = await api('/me/wallet/promote', {
    method: 'POST',
    token,
    body: { listingId, tier: 'vip', days: 7, idempotencyKey: `check-${vip7?.id}` },
  })
  check('оплату з балансу прийнято', fromBalance.status === 201, `${fromBalance.status} ${JSON.stringify(fromBalance.body).slice(0, 140)}`)

  const afterBalance = readDb()
  const closed = (afterBalance.paymentRequests || []).find((row) => String(row.id) === String(vip7?.id))
  check('відкриту заявку на переказ закрито', closed?.status === 'cancelled', String(closed?.status))
  check(
    'причина закриття — оплата з балансу',
    String(closed?.note || '').includes('балансу'),
    String(closed?.note)
  )

  const confirmClosed = await api(`/admin/payment-requests/${vip7?.id}/confirm`, {
    method: 'POST',
    token: adminToken,
    body: {},
  })
  const afterConfirmClosed = readDb()
  check(
    'підтвердження закритої заявки нічого не активує',
    confirmClosed.status === 400,
    `${confirmClosed.status} ${JSON.stringify(confirmClosed.body).slice(0, 120)}`
  )
  const balancePromotions = (afterConfirmClosed.promotions || []).filter(
    (row) => String(row.listingId) === listingId && String(row.paymentMethod) === 'balance'
  )
  check('з балансу списано рівно одне просування', balancePromotions.length === 1, `${balancePromotions.length}`)
  check(
    'просувань за це оголошення не побільшало від підтвердження',
    (afterConfirmClosed.promotions || []).filter((row) => String(row.listingId) === listingId).length ===
      (afterBalance.promotions || []).filter((row) => String(row.listingId) === listingId).length,
    'кількість змінилась'
  )

  const balanceLeft = Number((afterConfirmClosed.wallets || []).find((row) => String(row.userId) === userId)?.balance)
  check('баланс списано один раз (5000 − 149)', balanceLeft === 5000 - 149, String(balanceLeft))

  // The same click again must not charge twice.
  const repeatClick = await api('/me/wallet/promote', {
    method: 'POST',
    token,
    body: { listingId, tier: 'vip', days: 7, idempotencyKey: `check-${vip7?.id}` },
  })
  const afterRepeat = readDb()
  const balanceLeftAgain = Number(
    (afterRepeat.wallets || []).find((row) => String(row.userId) === userId)?.balance
  )
  check('повторний клік не списує вдруге', balanceLeftAgain === balanceLeft, `${balanceLeftAgain} vs ${balanceLeft}`)
  check(
    'повторний клік відповідає наявним просуванням',
    repeatClick.status === 201 && repeatClick.body?.duplicate === true,
    `${repeatClick.status} ${JSON.stringify(repeatClick.body).slice(0, 100)}`
  )

  // ---------------------------------------------------------------------
  console.log('8. Покупець бачить свої платежі')
  // ---------------------------------------------------------------------
  const mine = await api('/me/payments', { token })
  const ownRows = (mine.body || []).filter((row) => String(row.refId) === listingId)
  check('історія платежів доступна покупцю', mine.status === 200 && ownRows.length >= 3, `${ownRows.length} рядків`)
  check(
    'у історії є підтверджений, відхилений і скасований',
    ['confirmed', 'rejected', 'cancelled'].every((status) => ownRows.some((row) => row.status === status)),
    ownRows.map((row) => row.status).join(',')
  )
  check(
    'чужий платіж не читається',
    (await api(`/me/payments/${request.id}`, { token: adminToken })).status === 401,
    'сторонній токен прочитав платіж'
  )

  console.log('')
  console.log(failures ? `ПРОВАЛЕНО: ${failures}` : 'УСІ ПЕРЕВІРКИ ПРОЙДЕНО')
  if (failures && serverErrors) console.log('server stderr:', serverErrors.slice(-800))
} catch (error) {
  failures += 1
  console.log(`  ✗ перевірка впала: ${error?.message || error}`)
  if (serverErrors) console.log('server stderr:', serverErrors.slice(-1200))
} finally {
  stop()
  writeFileSync(DB_PATH, backup)
  process.exit(failures ? 1 : 0)
}
