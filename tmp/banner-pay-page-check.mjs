/* Сторінка оплати «Тов-баннера» й пошук замовлення для гостя.
 *
 *   node tmp/banner-pay-page-check.mjs
 *
 * Дві частини:
 *
 *   A. Рендер (без браузера). Сторінка оплати й сторінка пошуку малюються на
 *      сервері з готовим замовленням у кожному стані — і перевіряється те, що
 *      бачить покупець: номер, строк, ціни зі знижкою, реквізити з призначенням
 *      платежу, квитанція, кнопка «Я переказав(ла)», скасування, а для вже
 *      оплаченого — «банер показується» без жодних кнопок оплати.
 *
 *   B. Справжній сервер. Той самий шлях, яким іде сторінка, виконується через
 *      src/services/bannerOrdersApi.js: завантаження зображень, оформлення,
 *      відкриття замовлення ключем гостя (і відмова чужому ключу), квитанція,
 *      «я переказав(ла)», пошук номером і контактом, підтвердження власником —
 *      і прострочення, після якого банер зникає з сайту.
 *
 * db.json копіюється перед запуском і повертається назад; завантажені тестові
 * файли видаляються. Сервер стартує з вимкненим Telegram.
 */
import { spawn } from 'child_process'
import { readFileSync, writeFileSync, renameSync, readdirSync, unlinkSync } from 'fs'
import { build } from 'esbuild'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(ROOT)

const PORT = process.env.PAY_CHECK_PORT || 4191
const BASE = `http://127.0.0.1:${PORT}`
const DB_PATH = 'db.json'
const UPLOADS = 'public/uploads'
const DAY = 24 * 60 * 60 * 1000

const PHOTO = 'public/uploads/1794154690737-e4860fd7.jpg'
const MOBILE_PHOTO = 'public/uploads/1794154711606-6f2388e3.jpg'
const RECEIPT = 'storage/receipts/seed-receipt-MKT-review.png'

let failures = 0
const check = (name, ok, extra = '') => {
  if (ok) {
    console.log(`✅ ${name}`)
    return
  }
  failures += 1
  console.log(`❌ ${name}${extra ? ` — ${extra}` : ''}`)
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const has = (markup, text) => String(markup || '').includes(text)

// ---------------------------------------------------------------------------
// A. Рендер сторінок
// ---------------------------------------------------------------------------

const HARNESS = `
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import Summary from './src/features/advertising/BannerOrderSummary.jsx'
import Pay from './src/features/advertising/ProductBannerPayPage.jsx'
import Status from './src/features/advertising/BannerOrderStatusPage.jsx'
import { AuthProvider } from './src/store/authStore.jsx'

const page = (node) => renderToStaticMarkup(React.createElement(MemoryRouter, null, node))

export const summaryMarkup = (order) => page(React.createElement(Summary, { order }))

export const payMarkup = (props) =>
  page(React.createElement(AuthProvider, null, React.createElement(Pay, props)))

export const statusMarkup = (props) =>
  page(React.createElement(AuthProvider, null, React.createElement(Status, props)))
`

const workDir = mkdtempSync(join(tmpdir(), 'banner-pay-check-'))
const bundlePath = join(workDir, 'harness.mjs')

await build({
  stdin: { contents: HARNESS, resolveDir: ROOT, loader: 'jsx', sourcefile: 'pay-harness.jsx' },
  bundle: true,
  format: 'esm',
  platform: 'node',
  jsx: 'automatic',
  target: 'node18',
  packages: 'external',
  outfile: bundlePath,
  logLevel: 'silent',
})

const quiet = console.error
console.error = (...args) => {
  if (String(args[0]).includes('useLayoutEffect')) return
  quiet(...args)
}
const ui = await import(pathToFileURL(bundlePath).href)
console.error = quiet

const NOW = Date.now()
const iso = (offset) => new Date(NOW + offset).toISOString()

const DESK = '/uploads/1794154690737-e4860fd7.jpg'
const MOB = '/uploads/1794154711606-6f2388e3.jpg'

const baseOrder = {
  id: 'bo-1',
  orderNumber: 'TBN-100123',
  serviceLabel: 'Тов-баннер',
  customerName: 'ТОВ «Паллет-Сервіс»',
  phone: '+380 (50) 532-45-61',
  email: 'buy@example.com',
  termDays: 7,
  basePrice: 900,
  discountAmount: 200,
  totalPrice: 700,
  promotionTitle: 'Осіння акція',
  desktopImageUrl: DESK,
  mobileImageUrl: MOB,
  targetUrl: 'https://example.com/promo',
  status: 'pending_payment',
  createdAt: iso(-60 * 60 * 1000),
}

const pendingOrder = { ...baseOrder }
const reviewOrder = { ...baseOrder, claim: { at: iso(-10 * 60 * 1000), method: 'card' } }
const activeOrder = {
  ...baseOrder,
  status: 'active',
  paidAt: iso(-2 * DAY),
  startsAt: iso(-2 * DAY),
  endsAt: iso(5 * DAY),
  claim: { at: iso(-3 * DAY), method: 'card' },
  receipt: {
    fileName: 'slip.png',
    originalName: 'kvitancya.png',
    mimeType: 'image/png',
    size: 204800,
    uploadedAt: iso(-3 * DAY),
  },
}
const expiredOrder = {
  ...activeOrder,
  status: 'expired',
  startsAt: iso(-10 * DAY),
  endsAt: iso(-DAY),
}
const rejectedOrder = {
  ...baseOrder,
  status: 'rejected',
  rejectReason: 'Надійшла інша сума',
  claim: null,
}

const PAYMENT = {
  cardNumber: '4441111122223333',
  cardHolder: 'ФОП Іваненко О. П.',
  bank: 'monobank',
  iban: '',
  instructions: '1. Перекажіть суму на картку\n2. Вкажіть призначення платежу',
  enabled: true,
}

const payPayload = (order) => ({ now: iso(0), order, payment: PAYMENT })

console.log('\nA. Що бачить покупець (рендер без браузера)')

// ── Підсумок замовлення ────────────────────────────────────────────────────
const summaryLive = ui.summaryMarkup(activeOrder)
check('підсумок: номер замовлення', has(summaryLive, 'TBN-100123'))
check('підсумок: назва послуги й строк', has(summaryLive, 'Тов-баннер · 7 днів'))
check('підсумок: стан «Показується»', has(summaryLive, 'Показується'))
check('підсумок: звичайна ціна закреслена', has(summaryLive, '<s') && has(summaryLive, '900 ₴'))
check('підсумок: знижка', has(summaryLive, '−200 ₴'))
check('підсумок: сума до сплати', has(summaryLive, '700 ₴'))
check('підсумок: оплачено', has(summaryLive, 'Сплачено'))
check('підсумок: назва акції', has(summaryLive, 'Осіння акція'))
check('підсумок: вікно показу', has(summaryLive, 'Реклама до') && has(summaryLive, 'Показ з'))
check('підсумок: лишилось днів', has(summaryLive, 'Залишилось') && has(summaryLive, '5 дн.'))
check('підсумок: обидва зображення', has(summaryLive, DESK) && has(summaryLive, MOB))
check('підсумок: посилання банера', has(summaryLive, 'https://example.com/promo'))
check('підсумок: дані замовника', has(summaryLive, 'ТОВ «Паллет-Сервіс»') && has(summaryLive, 'buy@example.com'))
check('підсумок: квитанція названа', has(summaryLive, 'kvitancya.png') && has(summaryLive, 'Зображення'))
check('підсумок: дата квитанції у київському часі', /\d{2}\.\d{2}\.\d{4}, \d{2}:\d{2}/.test(summaryLive))

const summaryNew = ui.summaryMarkup(pendingOrder)
check('неоплачене: «До сплати»', has(summaryNew, 'До сплати'))
check('неоплачене: «Не оплачено»', has(summaryNew, 'Не оплачено'))
check('неоплачене: показ ще не почався', has(summaryNew, 'після підтвердження оплати'))
check('неоплачене: квитанції немає', has(summaryNew, 'Квитанцію ще не прикріплено'))

// The server sends a buyer's slip as three flat fields (no `receipt` object) —
// the recap must still name the file and say what it is.
const flatReceiptOrder = {
  ...pendingOrder,
  hasReceipt: true,
  receiptFileName: 'kvitancya.png',
  receiptMimeType: 'image/png',
  receiptUploadedAt: iso(-5 * 60 * 1000),
}
const summaryFlat = ui.summaryMarkup(flatReceiptOrder)
check(
  'квитанція у «пласкій» відповіді сервера',
  has(summaryFlat, 'kvitancya.png') && has(summaryFlat, 'Зображення'),
)

// ── Сторінка оплати ────────────────────────────────────────────────────────
const payPending = ui.payMarkup({ initialPayload: payPayload(pendingOrder) })
check('оплата: заголовок з номером', has(payPending, 'Замовлення №TBN-100123'))
check('оплата: стан «чекає на оплату»', has(payPending, 'Замовлення чекає на оплату'))
check('оплата: реквізити на сторінці', has(payPending, 'Реквізити для оплати'))
check('оплата: отримувач з реквізитів', has(payPending, 'ФОП Іваненко О. П.'))
check('оплата: банк з реквізитів', has(payPending, 'monobank'))
check('оплата: номер картки', has(payPending, '4441'))
check('оплата: призначення платежу з номером замовлення', has(payPending, 'Оплата Тов-баннера №TBN-100123'))
check('оплата: сума в блоці реквізитів', has(payPending, 'До сплати') && has(payPending, '700'))
check('оплата: квитанція', has(payPending, 'Квитанція про оплату') && has(payPending, 'Вибрати файл'))
check('оплата: чесний підпис про активацію', has(payPending, 'Банер увімкнеться лише після того'))
check('оплата: кнопка «Я переказав(ла)»', has(payPending, 'Я переказав(ла)'))
check('оплата: скасування', has(payPending, 'Скасувати замовлення'))
check('оплата: немає «продовжити показ»', !has(payPending, 'Продовжити показ'))

const payReview = ui.payMarkup({ initialPayload: payPayload(reviewOrder) })
check('на перевірці: чесний стан', has(payReview, 'Оплату надіслано на перевірку'))

const payActive = ui.payMarkup({ initialPayload: payPayload(activeOrder) })
check('оплачено: «банер показується»', has(payActive, 'Оплату підтверджено — банер показується'))
check('оплачено: до якої дати', has(payActive, 'реклама до'))
check('оплачено: кнопка продовження', has(payActive, 'Продовжити показ'))
check('оплачено: немає реквізитів', !has(payActive, 'Реквізити для оплати'))
check('оплачено: немає «я переказав»', !has(payActive, 'Я переказав(ла)'))
check('оплачено: квитанція доступна', has(payActive, '/receipt'))

const payExpired = ui.payMarkup({ initialPayload: payPayload(expiredOrder) })
check('прострочено: стан', has(payExpired, 'Термін показу минув'))
check('прострочено: можна замовити знову', has(payExpired, 'Замовити'))

const payRejected = ui.payMarkup({ initialPayload: payPayload(rejectedOrder) })
check('відхилено: причина', has(payRejected, 'Оплату відхилено') && has(payRejected, 'Надійшла інша сума'))
check('відхилено: квитанцію можна прикріпити ще раз', has(payRejected, 'Квитанція про оплату'))

const payClosed = ui.payMarkup({
  initialPayload: null,
  initialError: 'Це замовлення не відкрито.',
  initialErrorStatus: 403,
})
check('чужий ключ: сторінка не відкривається', has(payClosed, 'Замовлення не відкрито'))
check('чужий ключ: дорога до пошуку', has(payClosed, 'Знайти за номером і телефоном'))
check('чужий ключ: дорога до нової форми', has(payClosed, 'Оформити нове замовлення'))

// ── Сторінка пошуку замовлення ─────────────────────────────────────────────
const statusEmpty = ui.statusMarkup({})
check('пошук: поле номера', has(statusEmpty, 'Номер замовлення'))
check('пошук: поле контакту', has(statusEmpty, 'Телефон або пошта'))
check('пошук: кнопка', has(statusEmpty, 'Показати замовлення'))
check('пошук: пояснення', has(statusEmpty, 'Що покаже ця сторінка'))
check('пошук: без акаунта', has(statusEmpty, 'без реєстрації'))

const foundOrder = {
  ...reviewOrder,
  receipt: {
    fileName: 'slip.png',
    originalName: 'kvitancya.png',
    mimeType: 'image/png',
    size: 204800,
    uploadedAt: iso(-10 * 60 * 1000),
  },
}

const statusFound = ui.statusMarkup({
  initialResult: { now: iso(0), order: pendingOrder, accessToken: 'guest-key-123' },
})

const statusFoundReceipt = ui.statusMarkup({
  initialResult: { now: iso(0), order: foundOrder, accessToken: 'guest-key-123' },
})
check('знайдено: підсумок замовлення', has(statusFound, 'TBN-100123') && has(statusFound, '7 днів'))
check('знайдено: стан оплати', has(statusFound, 'Очікує оплати'))
check('знайдено: кнопка оплати з ключем', has(statusFound, '/pay?token=guest-key-123'))
check('знайдено: сума в кнопці', has(statusFound, 'Оплатити 700 ₴'))
check('знайдено: квитанція за ключем', has(statusFoundReceipt, '/receipt?token=guest-key-123'))
check('знайдено: стан перевірки оплати', has(statusFoundReceipt, 'Квитанція на перевірці'))
check('знайдено: «Інше замовлення»', has(statusFound, 'Інше замовлення'))

const statusLive = ui.statusMarkup({
  initialResult: { now: iso(0), order: activeOrder, accessToken: 'guest-key-123' },
})
check('знайдено живе: показується', has(statusLive, 'Показується'))
check('знайдено живе: без кнопки оплати', !has(statusLive, 'Оплатити 700 ₴'))

// ---------------------------------------------------------------------------
// B. Справжній сервер і справжній шлях покупця
// ---------------------------------------------------------------------------

console.log('\nB. Шлях покупця через сервер')

const dbBackup = readFileSync(DB_PATH, 'utf8')
const config = JSON.parse(readFileSync('admin.config.json', 'utf8'))
const uploadsBefore = new Set(readdirSync(UPLOADS))

const server = spawn('node', ['server.js'], {
  env: { ...process.env, PORT: String(PORT), TELEGRAM_DISABLE: '1' },
  stdio: ['ignore', 'ignore', 'pipe'],
})
server.stderr.on('data', () => {})

async function waitForServer() {
  for (let i = 0; i < 80; i += 1) {
    try {
      if ((await fetch(`${BASE}/api/product-banner/offer`)).ok) return true
    } catch {
      /* not up yet */
    }
    await sleep(300)
  }
  return false
}

const freshDb = () => JSON.parse(readFileSync(DB_PATH, 'utf8'))
const writeDb = (data) => {
  const tmp = `${DB_PATH}.tmp`
  writeFileSync(tmp, JSON.stringify(data, null, 2))
  renameSync(tmp, DB_PATH)
}

const adminToken = async () => {
  const captcha = await (await fetch(`${BASE}/api/captcha`)).json()
  const response = await fetch(`${BASE}/api/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password: config.password, captchaId: captcha.id, captchaAnswer: '1' }),
  })
  const body = await response.json().catch(() => null)
  return body?.token || ''
}

const adminGet = async (path) => {
  const token = await adminToken()
  const response = await fetch(`${BASE}/api${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  return { status: response.status, body: await response.json().catch(() => null) }
}

try {
  if (!(await waitForServer())) throw new Error('сервер не піднявся')

  // The browser calls «/api/…»; a relative URL has no origin in Node, so this
  // stub gives it one. Everything else goes through untouched.
  const realFetch = globalThis.fetch
  globalThis.fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input.url
    return realFetch(url.startsWith('/api') ? `${BASE}${url}` : url, init)
  }

  const dir = mkdtempSync(join(tmpdir(), 'banner-pay-services-'))
  const servicesPath = join(dir, 'services.mjs')
  await build({
    stdin: {
      contents: `export * from './src/services/bannerOrdersApi.js'`,
      resolveDir: ROOT,
      loader: 'js',
      sourcefile: 'services-harness.js',
    },
    bundle: true,
    format: 'esm',
    platform: 'node',
    target: 'node18',
    packages: 'external',
    outfile: servicesPath,
    logLevel: 'silent',
  })
  const api = await import(pathToFileURL(servicesPath).href)

  const fileOf = (path, name) => {
    const bytes = readFileSync(path)
    return new File([bytes], name, { type: name.endsWith('.png') ? 'image/png' : 'image/jpeg' })
  }

  const desktop = await api.uploadBannerImage(fileOf(PHOTO, 'banner.jpg'))
  const mobile = await api.uploadBannerImage(fileOf(MOBILE_PHOTO, 'banner-mobile.jpg'))
  check('зображення завантажені', /^\/uploads\//.test(desktop.url) && /^\/uploads\//.test(mobile.url))

  const created = await api.createBannerOrder({
    customerName: 'ТОВ «Паллет-Сервіс»',
    phone: '+380 50 532 45 61',
    email: 'pay-check@example.com',
    desktopImageUrl: desktop.url,
    mobileImageUrl: mobile.url,
    targetUrl: 'https://example.com/promo',
    termDays: 5,
    requestId: `pay-check-${Date.now()}`,
  })
  const order = created?.order
  const key = created?.accessToken || ''
  check('замовлення створене гостем', Boolean(order?.orderNumber), order?.orderNumber)
  check('ключ доступу гостя видано', Boolean(key))

  // ── 1. Сторінка оплати читає своє замовлення ─────────────────────────────
  const opened = await api.fetchBannerOrder(order.orderNumber, key)
  check('сторінка оплати відкриває замовлення', opened?.order?.orderNumber === order.orderNumber)
  check('стан — «очікує оплати»', opened?.order?.status === 'pending_payment', opened?.order?.status)
  check('у відповіді є реквізити', Boolean(opened?.payment?.cardNumber || opened?.payment?.iban))
  check('показ ще не почався', !opened?.order?.startsAt && !opened?.order?.bannerId)

  const liveBeforePay = await (await realFetch(`${BASE}/api/product-banner`)).json()
  check('до оплати банер не показується', !liveBeforePay?.banner, JSON.stringify(liveBeforePay?.banner))

  let strangerRefused = false
  try {
    await api.fetchBannerOrder(order.orderNumber, 'not-the-key')
  } catch (err) {
    strangerRefused = Number(err?.status) === 403 || Number(err?.status) === 404
  }
  check('чужий ключ замовлення не відкриває', strangerRefused)

  // ── 2. Квитанція ─────────────────────────────────────────────────────────
  const withReceipt = await api.uploadBannerReceipt(
    order.orderNumber,
    fileOf(RECEIPT, 'kvitancya.png'),
    { token: key },
  )
  check('квитанцію прикріплено', withReceipt?.order?.hasReceipt === true)
  check('квитанція у відповіді названа', Boolean(withReceipt?.order?.receiptFileName), withReceipt?.order?.receiptFileName)
  check('формат квитанції відомий екрану', withReceipt?.order?.receiptMimeType === 'image/png', withReceipt?.order?.receiptMimeType)
  check(
    'квитанція переводить замовлення на перевірку',
    withReceipt?.order?.paymentState === 'review',
    withReceipt?.order?.paymentState,
  )

  const receiptUrl = api.bannerReceiptUrl(order.orderNumber, key)
  const receiptAnswer = await realFetch(`${BASE}${receiptUrl}`)
  check('квитанцію можна переглянути за ключем', receiptAnswer.status === 200, receiptAnswer.status)
  const receiptForbidden = await realFetch(
    `${BASE}${api.bannerReceiptUrl(order.orderNumber, 'not-the-key')}`,
  )
  check('без ключа квитанції не видно', receiptForbidden.status === 403, receiptForbidden.status)

  // ── 3. «Я переказав(ла)» ─────────────────────────────────────────────────
  const claimed = await api.claimBannerPayment(order.orderNumber, { token: key, method: 'card' })
  check('позначку оплати прийнято', claimed?.order?.paymentState === 'review')
  check('час позначки збережено', Boolean(claimed?.order?.claim?.at))

  // ── 4. Гість шукає замовлення номером і контактом ────────────────────────
  const found = await api.lookupBannerOrder({
    orderNumber: order.orderNumber,
    contact: '+380 50 532 45 61',
  })
  check('пошук номером і телефоном', found?.order?.orderNumber === order.orderNumber)
  check('пошук видає новий ключ', Boolean(found?.accessToken))

  let wrongContact = false
  try {
    await api.lookupBannerOrder({ orderNumber: order.orderNumber, contact: 'nobody@example.com' })
  } catch (err) {
    wrongContact = Number(err?.status) === 404
  }
  check('чужий контакт замовлення не відкриває', wrongContact)

  // ── 5. Власник підтверджує оплату ────────────────────────────────────────
  const listed = await adminGet('/admin/banner-orders')
  const row = (listed.body?.orders || []).find((item) => item.orderNumber === order.orderNumber)
  check('замовлення видно в панелі', Boolean(row?.id))

  const token = await adminToken()
  const confirmed = await fetch(`${BASE}/api/admin/banner-orders/${row.id}/confirm`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ note: 'pay-check' }),
  })
  const confirmedBody = await confirmed.json().catch(() => null)
  check('оплату підтверджено', confirmed.status === 200, `${confirmed.status}`)
  check('банер створено', Boolean(confirmedBody?.order?.bannerId))

  const afterConfirm = await api.fetchBannerOrder(order.orderNumber, key)
  check('сторінка оплати показує «показується»', afterConfirm?.order?.status === 'active', afterConfirm?.order?.status)
  check('сторінка знає дату завершення', Boolean(afterConfirm?.order?.endsAtLabel))
  const endsAt = Date.parse(afterConfirm?.order?.endsAt || '')
  check(
    'строк — куплені 5 днів',
    Math.abs(endsAt - (Date.now() + 5 * DAY)) < 10 * 60 * 1000,
    afterConfirm?.order?.endsAt,
  )

  const liveNow = await (await realFetch(`${BASE}/api/product-banner`)).json()
  check('банер показується на сайті', Boolean(liveNow?.banner))

  // ── 6. Строк минув — показ зникає сам ────────────────────────────────────
  const past = new Date(Date.now() - 60 * 60 * 1000).toISOString()
  const db = freshDb()
  db.bannerOrders = (db.bannerOrders || []).map((item) =>
    item.orderNumber === order.orderNumber
      ? { ...item, startsAt: new Date(Date.now() - 6 * DAY).toISOString(), endsAt: past }
      : item,
  )
  db.productBanners = (db.productBanners || []).map((item) =>
    String(item.orderId || '') === String(row.id) ? { ...item, endsAt: past } : item,
  )
  writeDb(db)

  const afterExpiry = await api.fetchBannerOrder(order.orderNumber, key)
  check('замовлення стало «термін минув»', afterExpiry?.order?.status === 'expired', afterExpiry?.order?.status)
  const liveAfter = await (await realFetch(`${BASE}/api/product-banner`)).json()
  check('після строку банер зникає', !liveAfter?.banner, JSON.stringify(liveAfter?.banner))
} catch (err) {
  failures += 1
  console.log(`❌ ${err?.message || err}`)
  if (err?.stack) console.log(String(err.stack).split('\n').slice(0, 4).join('\n'))
} finally {
  try {
    server.kill('SIGTERM')
  } catch {
    /* already gone */
  }
  writeFileSync(DB_PATH, dbBackup)
  // Тестові завантаження не мають лишатися в проєкті.
  readdirSync(UPLOADS)
    .filter((name) => !uploadsBefore.has(name))
    .forEach((name) => {
      try {
        unlinkSync(join(UPLOADS, name))
      } catch {
        /* already gone */
      }
    })
}

console.log(
  failures === 0 ? '\n✅ Усе гаразд — 0 помилок' : `\n❌ Помилок: ${failures}`,
)
process.exit(failures === 0 ? 0 : 1)
