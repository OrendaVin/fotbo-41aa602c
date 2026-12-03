// End-to-end check of the ORDER LIFECYCLE, against the REAL server.
//
//   node scripts/tariff-order-e2e.mjs
//
// It walks the whole money path the blueprint describes, in one run:
//
//   «Купити» → the server freezes the package into an order (the amount in the
//   request is ignored) → the journal records the creation → the buyer attaches
//   a receipt (the same file twice changes nothing) → the order waits for review
//   → the owner confirms ONCE: the package, the publications, the VIP/ТОП
//   placements and the allowance credit are all written together → confirming
//   again credits nothing → a rejected payment can be re-submitted without a
//   second order → an invoice can be cancelled, and a cancelled or paid order
//   can never be activated afterwards → an expired package takes its unspent
//   placements with it.
//
// db.json is copied before the run and put back afterwards, and every receipt
// file the run created is removed, so no test row survives it.
import { spawn } from 'child_process'
import { readFileSync, writeFileSync, renameSync, readdirSync, unlinkSync, existsSync } from 'fs'

const PORT = process.env.E2E_PORT || 4129
const BASE = `http://127.0.0.1:${PORT}`
const DB_PATH = 'db.json'
const backup = readFileSync(DB_PATH, 'utf8')

const beforeReceipts = new Set(
  existsSync('storage/receipts') ? readdirSync('storage/receipts') : []
)

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
)

let failures = 0
const check = (name, condition, detail = '') => {
  if (condition) {
    console.log(`  ✓ ${name}`)
    return
  }
  failures += 1
  console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`)
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

const server = spawn('node', ['server.js'], {
  // The sender's clock is switched off for this run: section 7 turns the bot on
  // with a throwaway token to inspect what gets QUEUED, and a real Telegram call
  // from a test would only hang or fail. The tariff sweep keeps running — it is
  // the other clock, and section 6 depends on it.
  // The bot's token is environment-only: the fake one below is what lets
  // section 7 watch the QUEUE being filled instead of a network call.
  env: {
    ...process.env,
    PORT: String(PORT),
    TELEGRAM_DISABLE: '1',
    TELEGRAM_BOT_TOKEN: '123456789:AAtest-token-for-e2e',
  },
  stdio: ['ignore', 'ignore', 'pipe'],
})
let serverErrors = ''
server.stderr.on('data', (chunk) => {
  serverErrors += chunk.toString()
})

const stop = () => {
  try {
    server.kill('SIGTERM')
  } catch (error) {
    /* already gone */
  }
}

async function waitForServer(attempts = 60) {
  for (let i = 0; i < attempts; i += 1) {
    try {
      const response = await fetch(`${BASE}/api/tariffs/plans`)
      if (response.ok) return true
    } catch (error) {
      /* not up yet */
    }
    await sleep(300)
  }
  return false
}

const readDbFile = () => JSON.parse(readFileSync(DB_PATH, 'utf8'))
const writeDbFile = (db) => {
  const tmp = `${DB_PATH}.e2e-tmp`
  writeFileSync(tmp, JSON.stringify(db, null, 2))
  renameSync(tmp, DB_PATH)
}

const captchaId = async () => {
  const response = await fetch(`${BASE}/api/captcha`)
  const body = await response.json()
  return body.id
}

const register = async (name) => {
  const response = await fetch(`${BASE}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name,
      email: `order.${Date.now()}.${Math.random().toString(16).slice(2, 6)}@example.com`,
      password: 'MarketTest2026',
      phone: '+380 (67) 123 45 67',
      captchaId: await captchaId(),
      captchaAnswer: '1',
    }),
  })
  const body = await response.json().catch(() => null)
  return { status: response.status, body }
}

const upload = async (orderId, token, { name, type, bytes }) => {
  const form = new FormData()
  form.append('file', new Blob([bytes], { type }), name)
  const response = await fetch(`${BASE}/api/tariffs/orders/${orderId}/receipt`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  })
  return { status: response.status, body: await response.json().catch(() => null) }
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

try {
  if (!(await waitForServer())) {
    console.log('  ✗ сервер не піднявся')
    console.log(serverErrors.slice(0, 1500))
    stop()
    process.exit(1)
  }

  const config = JSON.parse(readFileSync('admin.config.json', 'utf8'))
  const login = await jsonRequest('/admin/login', {
    method: 'POST',
    body: { password: config.password, captchaId: await captchaId(), captchaAnswer: '1' },
  })
  check('власник увійшов у панель', Boolean(login.body?.token), JSON.stringify(login.body).slice(0, 200))
  const adminToken = login.body?.token

  const buyer = await register('Тест Замовлення')
  check('акаунт покупця створено', buyer.status === 201 && Boolean(buyer.body?.token), JSON.stringify(buyer.body).slice(0, 200))
  const buyerToken = buyer.body?.token
  const buyerId = String(buyer.body?.user?.id || '')
  check('у покупця є id', Boolean(buyerId))

  const catalog = await jsonRequest('/tariffs/plans')
  const plan = (catalog.body?.plans || []).find((row) => row.slug === 'business') || (catalog.body?.plans || [])[3]
  check('є пакет BUSINESS для купівлі', Boolean(plan && plan.price > 0), JSON.stringify(catalog.body?.plans || []).slice(0, 200))

  // ---------------------------------------------------------------------
  console.log('1. Замовлення і зафіксовані умови')
  // ---------------------------------------------------------------------
  const created = await jsonRequest('/tariffs/orders', {
    method: 'POST',
    token: buyerToken,
    body: { planId: plan.id, price: 1, publications: 9999, durationDays: 9999, vipCount: 99 },
  })
  const order = created.body?.order
  check('замовлення створено', created.status === 201 && Boolean(order?.id), JSON.stringify(created.body).slice(0, 250))
  check('ціна — з пакета, не з запиту', Number(order?.price) === Number(plan.price), `${order?.price} vs ${plan.price}`)
  check('публікації — з пакета', Number(order?.publications) === Number(plan.listings), `${order?.publications}`)
  check('строк — з пакета', Number(order?.durationDays) === Number(plan.durationDays))
  check('VIP/ТОП — з пакета', Number(order?.vipCount) === Number(plan.vipCount) && Number(order?.topCount) === Number(plan.topCount))
  check('статус — очікує оплату', order?.status === 'awaiting_payment', String(order?.status))

  let db = readDbFile()
  const storedOrder = (db.tariffOrders || []).find((row) => String(row.id) === String(order?.id))
  check('замовлення збережено в базі', Boolean(storedOrder))
  check('умови зафіксовано знімком пакета', storedOrder?.planSnapshot?.id === plan.id && Number(storedOrder?.planSnapshot?.price) === Number(plan.price))
  check('призначення платежу створено на сервері', String(storedOrder?.paymentPurpose || '').includes(plan.name) && String(storedOrder?.paymentPurpose || '').includes(storedOrder?.number))
  check('користувач у замовленні — покупець', String(storedOrder?.userId) === buyerId)

  const createdEvents = (db.tariffOrderEvents || []).filter((row) => String(row.orderId) === String(order.id))
  check('журнал: створення зафіксовано', createdEvents.some((row) => row.type === 'created'), JSON.stringify(createdEvents.map((e) => e.type)))

  // ---------------------------------------------------------------------
  console.log('2. Квитанція і повторна відправка')
  // ---------------------------------------------------------------------
  const withoutReceipt = await jsonRequest(`/admin/tariff-orders/${order.id}/confirm`, {
    method: 'POST',
    token: adminToken,
    body: {},
  })
  check('без квитанції підтвердити не можна', withoutReceipt.status === 400, String(withoutReceipt.status))

  const noAdmin = await jsonRequest(`/admin/tariff-orders/${order.id}/confirm`, { method: 'POST', body: {} })
  check('без токена власника підтвердження закрите', noAdmin.status === 401, String(noAdmin.status))

  const stranger = await register('Тест Чужий Замовлення')
  const strangerUpload = await upload(order.id, stranger.body?.token, {
    name: 'receipt.png',
    type: 'image/png',
    bytes: PNG,
  })
  check('чужий акаунт не прикріплює квитанцію', strangerUpload.status === 403, String(strangerUpload.status))

  const uploaded = await upload(order.id, buyerToken, { name: 'transfer.png', type: 'image/png', bytes: PNG })
  check('квитанцію прийнято', uploaded.status === 201, JSON.stringify(uploaded.body).slice(0, 200))
  check('замовлення на перевірці', uploaded.body?.order?.status === 'on_review', String(uploaded.body?.order?.status))
  check('квитанція прив’язана до цього замовлення', uploaded.body?.receipt?.orderId === order.id)
  const receiptId = uploaded.body?.receipt?.id

  // The same slip again — a double click, a retried request.
  const twice = await upload(order.id, buyerToken, { name: 'transfer.png', type: 'image/png', bytes: PNG })
  check('повторна відправка того ж файлу — 200', twice.status === 200, String(twice.status))
  check('повторна відправка не додає квитанцію', twice.body?.receipt?.id === receiptId, `${twice.body?.receipt?.id} vs ${receiptId}`)
  check('повторна відправка позначена як повтор', twice.body?.reused === true)

  db = readDbFile()
  const receiptRows = (db.orderReceipts || []).filter((row) => String(row.orderId) === String(order.id))
  check('у базі рівно одна квитанція', receiptRows.length === 1, `rows=${receiptRows.length}`)
  const orderStoredAfterUpload = (db.tariffOrders || []).find((row) => String(row.id) === String(order.id))
  check('замовлення не дублюється', (db.tariffOrders || []).filter((row) => String(row.id) === String(order.id)).length === 1)
  check('квитанція належить замовленню', String(orderStoredAfterUpload?.receiptId) === String(receiptId))
  check('замовлення не створює другого номера', Boolean(orderStoredAfterUpload?.number))

  const journal = (db.tariffOrderEvents || []).filter((row) => String(row.orderId) === String(order.id))
  check('журнал: квитанцію зафіксовано', journal.some((row) => row.type === 'receipt_uploaded'), JSON.stringify(journal.map((e) => e.type)))
  check('журнал: відправку на перевірку зафіксовано', journal.some((row) => row.type === 'submitted'))

  // ---------------------------------------------------------------------
  console.log('3. Підтвердження оплати — атомарне нарахування')
  // ---------------------------------------------------------------------
  const confirmed = await jsonRequest(`/admin/tariff-orders/${order.id}/confirm`, {
    method: 'POST',
    token: adminToken,
    body: {},
  })
  check('оплату підтверджено', confirmed.status === 200 && confirmed.body?.order?.status === 'paid', JSON.stringify(confirmed.body).slice(0, 250))
  const subscriptionId = confirmed.body?.subscription?.id
  check('тариф активовано', Boolean(subscriptionId))
  check('публікації нараховано', Number(confirmed.body?.subscription?.publicationsTotal) === Number(plan.listings), `${confirmed.body?.subscription?.publicationsTotal}`)
  check('строк тарифу пораховано', Boolean(confirmed.body?.subscription?.endsAt))
  check('датa початку записана', Boolean(confirmed.body?.subscription?.startsAt))

  const allocations = confirmed.body?.allocations || []
  check('VIP-розміщення нараховано', allocations.filter((row) => row.kind === 'vip').length === Number(plan.vipCount), JSON.stringify(allocations).slice(0, 200))
  check('ТОП-розміщення нараховано', allocations.filter((row) => row.kind === 'top').length === Number(plan.topCount))
  check('розміщення вільні — продавець обирає сам', allocations.every((row) => row.status === 'available' && !row.listingId))

  db = readDbFile()
  const ledger = (db.listingQuotaLedger || []).filter(
    (row) => String(row.orderId) === String(order.id) && row.kind === 'credit'
  )
  check('публікації зараховано в журнал квот', ledger.length === 1 && Number(ledger[0].publications) === Number(plan.listings), JSON.stringify(ledger).slice(0, 200))
  const confirmedEvents = (db.tariffOrderEvents || []).filter(
    (row) => String(row.orderId) === String(order.id) && row.type === 'confirmed'
  )
  check('журнал: підтвердження зафіксовано', confirmedEvents.length === 1, `count=${confirmedEvents.length}`)
  const paidReceipt = (db.orderReceipts || []).find((row) => String(row.id) === String(receiptId))
  check('квитанція позначена як підтверджена', paidReceipt?.status === 'approved', String(paidReceipt?.status))

  // Pressing «Підтвердити» again must not credit anything a second time.
  const again = await jsonRequest(`/admin/tariff-orders/${order.id}/confirm`, {
    method: 'POST',
    token: adminToken,
    body: {},
  })
  check('повторне підтвердження — відмова', again.status === 400, String(again.status))

  db = readDbFile()
  const subsForOrder = (db.tariffSubscriptions || []).filter(
    (row) => String(row.orderId) === String(order.id) || (row.orderIds || []).includes(order.id)
  )
  check('тариф нараховано рівно один раз', subsForOrder.length === 1, `subs=${subsForOrder.length}`)
  check(
    'публікації не нараховано вдруге',
    Number(subsForOrder[0]?.publicationsTotal) === Number(plan.listings),
    `${subsForOrder[0]?.publicationsTotal}`
  )
  const allocationRows = (db.promotionAllocations || []).filter((row) => String(row.orderId) === String(order.id))
  check('розміщення не нараховано вдруге', allocationRows.length === Number(plan.vipCount) + Number(plan.topCount), `alloc=${allocationRows.length}`)
  const creditRows = (db.listingQuotaLedger || []).filter(
    (row) => String(row.orderId) === String(order.id) && row.kind === 'credit'
  )
  check('зарахування в журнал не подвоїлось', creditRows.length === 1)

  const cabinet = await jsonRequest('/me/tariff', { token: buyerToken })
  check('кабінет показує активний тариф', cabinet.body?.subscription?.planName === plan.name, JSON.stringify(cabinet.body?.subscription || {}).slice(0, 200))

  // ---------------------------------------------------------------------
  console.log('4. Відхилення і повторна оплата без дублювання')
  // ---------------------------------------------------------------------
  const rejected = await jsonRequest('/tariffs/orders', {
    method: 'POST',
    token: buyerToken,
    body: { planId: plan.id === 'business' ? 'standard' : 'business' },
  })
  const secondOrder = rejected.body?.order
  check('друге замовлення створено', rejected.status === 201 && Boolean(secondOrder?.id), JSON.stringify(rejected.body).slice(0, 200))

  const noReason = await jsonRequest(`/admin/tariff-orders/${secondOrder.id}/reject`, {
    method: 'POST',
    token: adminToken,
    body: {},
  })
  check('без причини відхилити не можна', noReason.status === 400, String(noReason.status))

  await upload(secondOrder.id, buyerToken, { name: 'slip.png', type: 'image/png', bytes: PNG })
  const reject = await jsonRequest(`/admin/tariff-orders/${secondOrder.id}/reject`, {
    method: 'POST',
    token: adminToken,
    body: { reason: 'На картку не надійшла сума за цим замовленням' },
  })
  check('оплату відхилено', reject.status === 200 && reject.body?.order?.status === 'rejected', JSON.stringify(reject.body).slice(0, 200))
  check('причина збережена', String(reject.body?.order?.rejectReason || '').includes('не надійшла'))

  db = readDbFile()
  const secondSubs = (db.tariffSubscriptions || []).filter((row) => String(row.orderId) === String(secondOrder.id))
  check('відхилене замовлення тариф не активувало', secondSubs.length === 0)
  const rejectedEvents = (db.tariffOrderEvents || []).filter(
    (row) => String(row.orderId) === String(secondOrder.id) && row.type === 'rejected'
  )
  check('журнал: відхилення зафіксовано', rejectedEvents.length === 1)

  const resubmitted = await upload(secondOrder.id, buyerToken, { name: 'slip-2.png', type: 'image/png', bytes: PNG })
  check('після відхилення квитанцію прийнято знову', resubmitted.status === 201, String(resubmitted.status))
  check('замовлення знову на перевірці', resubmitted.body?.order?.status === 'on_review', String(resubmitted.body?.order?.status))

  db = readDbFile()
  const ordersOfBuyer = (db.tariffOrders || []).filter((row) => String(row.userId) === buyerId)
  check('дублюючого замовлення не створено', ordersOfBuyer.length === 2, `orders=${ordersOfBuyer.length}`)
  check('номер замовлення не змінився', (db.tariffOrders || []).find((row) => String(row.id) === String(secondOrder.id))?.number === secondOrder.number)

  // ---------------------------------------------------------------------
  console.log('5. Скасування замовлення')
  // ---------------------------------------------------------------------
  const third = await jsonRequest('/tariffs/orders', {
    method: 'POST',
    token: buyerToken,
    body: { planId: plan.id === 'premium' ? 'start' : 'premium' },
  })
  const thirdOrder = third.body?.order
  check('третє замовлення створено', third.status === 201 && Boolean(thirdOrder?.id), JSON.stringify(third.body).slice(0, 200))

  const cancel = await jsonRequest(`/admin/tariff-orders/${thirdOrder.id}/cancel`, {
    method: 'POST',
    token: adminToken,
    body: { reason: 'Покупець обрав інший пакет' },
  })
  check('замовлення скасовано', cancel.status === 200 && cancel.body?.order?.status === 'cancelled', JSON.stringify(cancel.body).slice(0, 200))

  const confirmCancelled = await jsonRequest(`/admin/tariff-orders/${thirdOrder.id}/confirm`, {
    method: 'POST',
    token: adminToken,
    body: {},
  })
  check('скасоване замовлення не активується', confirmCancelled.status === 400, String(confirmCancelled.status))

  const uploadCancelled = await upload(thirdOrder.id, buyerToken, { name: 'late.png', type: 'image/png', bytes: PNG })
  check('квитанція до скасованого замовлення не приймається', uploadCancelled.status === 400, String(uploadCancelled.status))

  const cancelPaid = await jsonRequest(`/admin/tariff-orders/${order.id}/cancel`, {
    method: 'POST',
    token: adminToken,
    body: { reason: 'спроба' },
  })
  check('оплачене замовлення скасувати не можна', cancelPaid.status === 400, String(cancelPaid.status))

  // ---------------------------------------------------------------------
  console.log('6. Розміщення і строк дії тарифу')
  // ---------------------------------------------------------------------
  const promos = await jsonRequest('/me/promotions', { token: buyerToken })
  const availableVip = (promos.body?.availableAllocations || []).filter((row) => row.kind === 'vip').length
  check('кабінет бачить вільні VIP-розміщення', availableVip === Number(plan.vipCount), `${availableVip} vs ${plan.vipCount}`)

  // The package runs out: the sweep on the next read must end it and expire the
  // placements nobody spent — never auto-apply them to a random listing.
  db = readDbFile()
  const liveSub = (db.tariffSubscriptions || []).find((row) => String(row.id) === String(subscriptionId))
  liveSub.endsAt = new Date(Date.now() - 60 * 60 * 1000).toISOString()
  writeDbFile(db)

  const afterExpiry = await jsonRequest('/me/promotions', { token: buyerToken })
  check('після завершення тарифу вільних розміщень немає', (afterExpiry.body?.availableAllocations || []).length === 0, JSON.stringify(afterExpiry.body?.availableAllocations || []).slice(0, 200))

  db = readDbFile()
  const expiredSub = (db.tariffSubscriptions || []).find((row) => String(row.id) === String(subscriptionId))
  check('тариф позначено завершеним', expiredSub?.status === 'expired', String(expiredSub?.status))
  const expiredAllocations = (db.promotionAllocations || []).filter(
    (row) => String(row.entitlementId) === String(subscriptionId)
  )
  check('невикористані розміщення завершено', expiredAllocations.every((row) => row.status !== 'available'), JSON.stringify(expiredAllocations.map((r) => r.status)))
  check(
    'розміщення не застосовано до випадкових об’явлень',
    expiredAllocations.every((row) => !row.listingId)
  )

  const tariffAfterExpiry = await jsonRequest('/me/tariff', { token: buyerToken })
  check('кабінет показує, що тариф завершився', !tariffAfterExpiry.body?.subscription, JSON.stringify(tariffAfterExpiry.body?.subscription || {}).slice(0, 200))

  // ---------------------------------------------------------------------
  console.log('7. Сповіщення власнику: панель і Telegram')
  // ---------------------------------------------------------------------
  // The owner switches the bot on the way he really does it — from the panel,
  // with a token and the chat id. From that moment every step of a purchase has
  // to leave BOTH a row the panel lists and a row the bot sends out with the
  // receipt attached.
  const bot = await jsonRequest('/admin/telegram-settings', {
    method: 'PATCH',
    token: adminToken,
    body: { enabled: true, adminChatId: '112233445' },
  })
  check('бот увімкнено з панелі', bot.status === 200 && bot.body?.enabled === true, JSON.stringify(bot.body || {}).slice(0, 200))
  check('токен бота у відповідь не потрапляє', !JSON.stringify(bot.body || {}).includes('AAtest-token'))
  check('панель бачить, що токен задано', bot.body?.tokenSet === true)

  const startPlan = (catalog.body?.plans || []).find((row) => row.slug === 'start')
  check('є пакет START для перевірки сповіщень', Boolean(startPlan && startPlan.price > 0))

  const notified = await jsonRequest('/tariffs/orders', {
    method: 'POST',
    token: buyerToken,
    body: { planId: startPlan.id },
  })
  const notifyOrder = notified.body?.order
  check('четверте замовлення створено', notified.status === 201 && Boolean(notifyOrder?.id), JSON.stringify(notified.body || {}).slice(0, 200))

  db = readDbFile()
  const orderNotices = (db.adminNotifications || []).filter((row) => String(row.orderId) === String(notifyOrder.id))
  check('панель: нове замовлення у сповіщеннях', orderNotices.some((row) => row.type === 'tariff_order'))
  const orderQueue = (db.telegramOutbox || []).filter((row) => String(row.orderId) === String(notifyOrder.id))
  check(
    'Telegram: замовлення поставлено в чергу',
    orderQueue.some((row) => row.status === 'queued' && String(row.chatId) === '112233445'),
    JSON.stringify(orderQueue.map((row) => row.status))
  )

  const notifiedReceipt = await upload(notifyOrder.id, buyerToken, { name: 'bot-slip.png', type: 'image/png', bytes: PNG })
  check('квитанцію до нового замовлення прийнято', notifiedReceipt.status === 201, JSON.stringify(notifiedReceipt.body || {}).slice(0, 200))
  const notifyReceiptId = String(notifiedReceipt.body?.receipt?.id || '')

  db = readDbFile()
  const receiptNotice = (db.adminNotifications || []).find(
    (row) => row.type === 'tariff_receipt' && String(row.orderId) === String(notifyOrder.id)
  )
  check('панель: квитанція у сповіщеннях', Boolean(receiptNotice))
  check('сповіщення в панелі позначене як відправлене в Telegram', receiptNotice?.telegram === 'queued', String(receiptNotice?.telegram))

  const receiptQueue = (db.telegramOutbox || []).find((row) => String(row.receiptId) === String(notifyReceiptId))
  check(
    'Telegram: квитанція прикріплена до повідомлення',
    Boolean(receiptQueue) && String(receiptQueue.orderId) === String(notifyOrder.id),
    JSON.stringify(receiptQueue || {}).slice(0, 200)
  )

  const queueText = String(receiptQueue?.text || '')
  check('Telegram: у тексті номер замовлення', queueText.includes(`№${notifyOrder.number}`), queueText.slice(0, 160))
  check(
    'Telegram: у тексті тариф і вартість',
    queueText.includes(startPlan.name) && queueText.includes(String(startPlan.price)),
    queueText.slice(0, 200)
  )
  check(
    'Telegram: у тексті кількість публікацій і строк',
    queueText.includes('Кількість публікацій:') && queueText.includes('Термін дії:')
  )
  check(
    'Telegram: у тексті статус і прикріплена квитанція',
    queueText.includes('Статус:') && queueText.includes('Квитанція: прикріплена')
  )
  check('Telegram: токен бота не потрапляє в повідомлення', !queueText.includes('AAtest-token'))

  // Every other step of the money path left a line for the owner as well: the
  // confirmation, the rejection and the package that ran out of time (section 6
  // expired it, and the sweep noticed without a visitor).
  check(
    'панель: підтвердження оплати у сповіщеннях',
    (db.adminNotifications || []).some((row) => row.type === 'tariff_paid' && String(row.orderId) === String(order.id))
  )
  check(
    'панель: відхилення оплати у сповіщеннях',
    (db.adminNotifications || []).some((row) => row.type === 'tariff_rejected' && String(row.orderId) === String(secondOrder.id))
  )
  check(
    'панель: завершення тарифу у сповіщеннях',
    (db.adminNotifications || []).some((row) => row.type === 'tariff_expired')
  )
  check(
    'покупець отримав повідомлення про активацію',
    (db.userNotifications || []).some(
      (row) => row.type === 'tariff_activated' && String(row.userId) === buyerId
    )
  )

  const journalOfNotified = (db.tariffOrderEvents || []).filter((row) => String(row.orderId) === String(notifyOrder.id))
  check(
    'журнал: у замовлення є створення, квитанція і відправка',
    ['created', 'receipt_uploaded', 'submitted'].every((type) => journalOfNotified.some((row) => row.type === type)),
    JSON.stringify(journalOfNotified.map((row) => row.type))
  )

  check('сервер не писав помилок', !/Unhandled|TypeError|ReferenceError/.test(serverErrors), serverErrors.slice(0, 400))
} finally {
  stop()
  writeFileSync(DB_PATH, backup)
  try {
    for (const file of readdirSync('storage/receipts')) {
      if (!beforeReceipts.has(file)) unlinkSync(`storage/receipts/${file}`)
    }
  } catch (error) {
    /* nothing to clean */
  }
}

console.log(
  failures === 0
    ? '\nЗамовлення тарифу: усі сценарії пройдено'
    : `\nЗамовлення тарифу: ${failures} перевірок не пройдено`
)
process.exit(failures === 0 ? 0 : 1)
