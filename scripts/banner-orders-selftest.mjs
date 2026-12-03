// Самоперевірка покупки «Тов-баннера» проти СПРАВЖНЬОГО сервера.
//
//   node scripts/banner-orders-selftest.mjs
//
// Проходить шлях покупця так, як його пройде живий відвідувач, і після кожного
// кроку питає сервер, а не власну памʼять:
//
//   1. прайс: строки 1, 2, 3, 4, 5, 15, 30 днів із цінами з
//      РЕКЛАМА › Ціни та тарифи;
//   2. ГОСТЬ оформлює замовлення без жодного акаунта — номер, сума, реквізити;
//   3. доки грошей немає, на сайті НІЧОГО не показується (банерів у базі нуль);
//   4. гостя не пускає чужою сторінкою: без ключа — відмова, з ключем — своє
//      замовлення; загублений ключ повертається номером і телефоном;
//   5. квитанція прикріплюється, замовлення стає «на перевірці»;
//   6. власник підтверджує оплату — і тоді, тільки тоді, банер зʼявляється на
//      сторінці оголошення з купленим строком;
//   7. повторна відправка форми не створює друге замовлення;
//   8. акція на «Тов-баннер» змінює ціну в прайсі, у замовленні й у базі цін;
//   9. зареєстрований покупець бачить своє замовлення в кабінеті, і його оплата
//      теж активує банер;
//  10. коли строк минає, замовлення саме стає «термін минув», а банер зникає зі
//      сторінки оголошення;
//  11. відхилена оплата нічого не активує, і квитанцію можна надіслати знову;
//  12. кожен крок лишає рядок у журналі (auditLog).
//
// db.json копіюється перед запуском і повертається назад після нього, тому
// жодне тестове замовлення не залишається в базі. Сервер стартує з вимкненим
// Telegram: тест не надсилає повідомлень.

import { spawn } from 'child_process'
import { existsSync, readFileSync, readdirSync, renameSync, unlinkSync, writeFileSync } from 'fs'
import { dirname, resolve } from 'path'
import { fileURLToPath } from 'url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(ROOT)

const PORT = process.env.CHECK_PORT || 4171
const BASE = `http://127.0.0.1:${PORT}`
const DB_PATH = 'db.json'
const backup = existsSync(DB_PATH) ? readFileSync(DB_PATH, 'utf8') : '{}'
const config = JSON.parse(readFileSync('admin.config.json', 'utf8'))
const DAY = 24 * 60 * 60 * 1000

let failures = 0
const check = (name, ok, extra = '') => {
  if (ok) {
    console.log(`  ✓ ${name}`)
    return
  }
  failures += 1
  console.log(`  ✗ ${name}${extra ? ` — ${extra}` : ''}`)
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const readDb = () => JSON.parse(readFileSync(DB_PATH, 'utf8'))
// Квитанції, які вже лежали на диску: тест прибирає лише СВОЇ файли.
const receiptsBefore = existsSync('storage/receipts') ? readdirSync('storage/receipts') : []
// Зображення, завантажені під час тесту, прибираються в кінці.
const testUploads = []
const writeDbFile = (db) => {
  const temp = `${DB_PATH}.test-tmp`
  writeFileSync(temp, JSON.stringify(db, null, 2))
  renameSync(temp, DB_PATH)
}

const server = spawn('node', ['server.js'], {
  env: { ...process.env, PORT: String(PORT), TELEGRAM_DISABLE: '1' },
  stdio: ['ignore', 'ignore', 'pipe'],
})
let serverErrors = ''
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
    try {
      const response = await fetch(`${BASE}/api/product-banner/offer`)
      if (response.ok) return true
    } catch {
      /* not up yet */
    }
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

const registerUser = async (name) => {
  const response = await fetch(`${BASE}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name,
      login: `banner_${Date.now().toString(36).slice(-6)}`,
      email: `banner.${Date.now()}.${Math.random().toString(16).slice(2, 6)}@example.com`,
      password: 'MarketTest2026',
      captchaId: await captchaId(),
      captchaAnswer: '1',
    }),
  })
  return { status: response.status, body: await response.json().catch(() => null) }
}

const DESKTOP = '/uploads/1794154690737-e4860fd7.jpg'
const MOBILE = '/uploads/1794154711606-6f2388e3.jpg'
const PHONE = '+380 50 111 22 33'
const EMAIL = 'banner.buyer@example.com'

const orderPayload = (extra = {}) => ({
  requestId: `test-${Math.random().toString(36).slice(2, 10)}`,
  customerName: 'ТОВ «Палети України»',
  phone: PHONE,
  email: EMAIL,
  desktopImageUrl: DESKTOP,
  mobileImageUrl: MOBILE,
  targetUrl: 'https://example.com/promo',
  termDays: 5,
  ...extra,
})

try {
  if (!(await waitForServer())) {
    console.log('  ✗ сервер не піднявся')
    console.log(serverErrors.slice(0, 2000))
    stop()
    process.exit(1)
  }

  // ── 1. Прайс місця ───────────────────────────────────────────────────────
  console.log('1. Ціни та строки Тов-баннера')
  const offer = await jsonRequest('/product-banner/offer')
  const terms = offer.body?.offer?.terms || []
  check('публічний прайс відповідає', offer.status === 200 && Boolean(offer.body?.offer))
  check(
    'строки 1, 2, 3, 4, 5, 15, 30 днів',
    terms.map((row) => row.days).join(',') === '1,2,3,4,5,15,30',
    terms.map((row) => row.days).join(','),
  )
  const fiveDays = terms.find((row) => row.days === 5)
  check('ціна 5 днів — з прайсу (640 ₴)', fiveDays?.finalPrice === 640, JSON.stringify(fiveDays || {}))
  check('послуга продається', offer.body?.offer?.onSale === true)
  check('реквізити оплати в відповіді', Boolean(offer.body?.payment?.cardNumber))

  // ── 2. Гість оформлює замовлення ─────────────────────────────────────────
  console.log('2. Гостьове замовлення без акаунта')
  const guestRequest = orderPayload()
  const guest = await jsonRequest('/product-banner/orders', { method: 'POST', body: guestRequest })
  const order = guest.body?.order || {}
  check('замовлення створено', guest.status === 201 && Boolean(order.orderNumber), JSON.stringify(guest.body).slice(0, 300))
  check('номер у форматі TBN-100001', /^TBN-\d{6}$/.test(order.orderNumber || ''), order.orderNumber)
  check('сума — з прайсу сервера', order.totalPrice === 640, String(order.totalPrice))
  check('строк записано', order.termDays === 5, String(order.termDays))
  check('обидва зображення збережено', order.desktopImageUrl === DESKTOP && order.mobileImageUrl === MOBILE)
  check('статус — очікує оплати', order.status === 'pending_payment', order.status)
  check('ключ доступу видано', Boolean(guest.body?.accessToken))
  check('акаунта немає (гість)', !order.userId)
  const guestToken = guest.body?.accessToken || ''

  // ── 2b. Завантаження зображення банера ───────────────────────────────────
  console.log('2b. Зображення для банера завантажує сам покупець')
  const uploadForm = new FormData()
  uploadForm.append(
    'file',
    new Blob([readFileSync('public/uploads/1795540446614-1920b6b2.png')], { type: 'image/png' }),
    'banner.png',
  )
  const uploaded = await fetch(`${BASE}/api/product-banner/upload`, {
    method: 'POST',
    body: uploadForm,
  }).then(async (response) => ({ status: response.status, body: await response.json().catch(() => null) }))
  check('зображення прийнято', uploaded.status === 201 && /^\/uploads\/[\w.-]+$/.test(uploaded.body?.url || ''), JSON.stringify(uploaded.body))
  if (uploaded.body?.url) testUploads.push(uploaded.body.url.replace('/uploads/', ''))

  const fakeForm = new FormData()
  fakeForm.append('file', new Blob(['<html><script>alert(1)</script></html>'], { type: 'image/png' }), 'evil.png')
  const fakeUpload = await fetch(`${BASE}/api/product-banner/upload`, {
    method: 'POST',
    body: fakeForm,
  }).then(async (response) => ({ status: response.status, body: await response.json().catch(() => null) }))
  check('файл, що не є зображенням, відхилено', fakeUpload.status === 400, JSON.stringify(fakeUpload.body))

  // ── 3. Нічого не показано до оплати ──────────────────────────────────────
  console.log('3. Неоплачене замовлення на сайті не показується')
  const liveBefore = await jsonRequest('/product-banner')
  check('на сторінці оголошення банера немає', liveBefore.body?.banner === null, JSON.stringify(liveBefore.body?.banner))
  check('банерів у базі нуль', (readDb().productBanners || []).length === 0)

  // ── 4. Доступ гостя ──────────────────────────────────────────────────────
  console.log('4. Гість бачить лише своє замовлення')
  const noKey = await jsonRequest(`/product-banner/orders/${order.orderNumber}`)
  check('без ключа — відмова', noKey.status === 403, String(noKey.status))
  const wrongKey = await jsonRequest(
    `/product-banner/orders/${order.orderNumber}?token=${'0'.repeat(48)}`,
  )
  check('з чужим ключем — відмова', wrongKey.status === 403, String(wrongKey.status))
  const ownKey = await jsonRequest(
    `/product-banner/orders/${order.orderNumber}?token=${encodeURIComponent(guestToken)}`,
  )
  check('зі своїм ключем — замовлення', ownKey.status === 200 && ownKey.body?.order?.orderNumber === order.orderNumber)

  const wrongContact = await jsonRequest('/product-banner/order-status', {
    method: 'POST',
    body: { orderNumber: order.orderNumber, contact: '+380 67 000 00 00' },
  })
  check('чужий телефон не відкриває замовлення', wrongContact.status === 404, String(wrongContact.status))
  const lookup = await jsonRequest('/product-banner/order-status', {
    method: 'POST',
    body: { orderNumber: order.orderNumber, contact: PHONE },
  })
  check('номер + телефон відкривають замовлення', lookup.status === 200 && Boolean(lookup.body?.accessToken))
  const lookupEmail = await jsonRequest('/product-banner/order-status', {
    method: 'POST',
    body: { orderNumber: order.orderNumber.toLowerCase(), contact: EMAIL.toUpperCase() },
  })
  check('номер + пошта (у будь-якому регістрі) теж працюють', lookupEmail.status === 200)
  const guestKey2 = lookup.body?.accessToken || ''

  // ── 4b. Дублікат ще неоплаченого замовлення ──────────────────────────────
  console.log('4b. Повторна відправка форми не створює друге замовлення')
  const ordersBeforeRepeat = (readDb().bannerOrders || []).length
  const repeatSameRequest = await jsonRequest('/product-banner/orders', {
    method: 'POST',
    body: { ...guestRequest },
  })
  check(
    'те саме замовлення повернуто за requestId',
    repeatSameRequest.status === 200 &&
      repeatSameRequest.body?.reused === true &&
      repeatSameRequest.body?.order?.orderNumber === order.orderNumber,
    `${repeatSameRequest.status} ${repeatSameRequest.body?.order?.orderNumber}`,
  )
  const repeatNoRequestId = await jsonRequest('/product-banner/orders', {
    method: 'POST',
    body: { ...guestRequest, requestId: '' },
  })
  check(
    'телефон, пошта, строк і малюнки ті самі — теж те саме замовлення',
    repeatNoRequestId.status === 200 &&
      repeatNoRequestId.body?.order?.orderNumber === order.orderNumber,
    `${repeatNoRequestId.status} ${repeatNoRequestId.body?.order?.orderNumber}`,
  )
  check(
    'нових рядків у базі немає',
    (readDb().bannerOrders || []).length === ordersBeforeRepeat,
    `${(readDb().bannerOrders || []).length} проти ${ordersBeforeRepeat}`,
  )

  // ── 5. Квитанція ─────────────────────────────────────────────────────────
  console.log('5. Квитанція та перевірка оплати')
  const pngBytes = readFileSync('public/uploads/1795540446614-1920b6b2.png')
  const form = new FormData()
  form.append('file', new Blob([pngBytes], { type: 'image/png' }), 'receipt.png')
  const receiptResponse = await fetch(
    `${BASE}/api/product-banner/orders/${order.orderNumber}/receipt?token=${encodeURIComponent(guestKey2)}`,
    { method: 'POST', body: form },
  )
  const receiptBody = await receiptResponse.json().catch(() => null)
  check('квитанцію прийнято', receiptResponse.status === 200, JSON.stringify(receiptBody).slice(0, 200))
  check('статус оплати — на перевірці', receiptBody?.order?.paymentState === 'review', receiptBody?.order?.paymentState)
  check('файл квитанції поза public/', (readDb().orderReceipts || []).some((row) => row.kind === 'banner'))
  check('банер усе ще не створено', (readDb().productBanners || []).length === 0)

  // ── 6. Підтвердження оплати активує банер ────────────────────────────────
  console.log('6. Власник підтверджує оплату — банер зʼявляється')
  const adminToken = await adminLogin()
  check('власник увійшов у панель', Boolean(adminToken))
  check(
    'колекція bannerOrders закрита без токена',
    (await jsonRequest('/bannerOrders')).status === 401,
  )
  check(
    '«мої замовлення» без входу — відмова',
    (await jsonRequest('/me/banner-orders')).status === 401,
  )
  check(
    'підтвердити оплату без токена не можна',
    (await jsonRequest('/admin/banner-orders/any/confirm', { method: 'POST', body: {} })).status === 401,
  )

  const adminListBefore = await jsonRequest('/admin/banner-orders', { token: adminToken })
  const listed = (adminListBefore.body?.orders || []).find((row) => row.orderNumber === order.orderNumber)
  check('замовлення у списку панелі', Boolean(listed), String(adminListBefore.status))
  check('панель бачить квитанцію', Boolean(listed?.hasReceipt))
  check(
    'без токена панель закрита',
    (await jsonRequest('/admin/banner-orders')).status === 401,
  )

  const confirmed = await jsonRequest(`/admin/banner-orders/${listed.id}/confirm`, {
    method: 'POST',
    token: adminToken,
    body: { note: 'Оплату знайдено' },
  })
  check('оплату підтверджено', confirmed.status === 200, JSON.stringify(confirmed.body).slice(0, 300))
  check('замовлення показується', confirmed.body?.order?.status === 'active', confirmed.body?.order?.status)
  check('банер створено', Boolean(confirmed.body?.order?.bannerId))

  const liveAfter = await jsonRequest('/product-banner')
  const liveBanner = liveAfter.body?.banner || null
  check('банер на сторінці оголошення', Boolean(liveBanner))
  check('посилання переходу збережено', liveBanner?.linkUrl === 'https://example.com/promo', liveBanner?.linkUrl)
  check('зображення для компʼютера', liveBanner?.imageDesktopUrl === DESKTOP)
  check('зображення для телефона', liveBanner?.imageMobileUrl === MOBILE)
  const endsAt = new Date(liveBanner?.endsAt || 0).getTime()
  check(
    'строк — рівно 5 днів від підтвердження',
    Math.abs(endsAt - (Date.now() + 5 * DAY)) < 5 * 60 * 1000,
    liveBanner?.endsAt,
  )
  check('у базі рівно один банер', (readDb().productBanners || []).length === 1)

  const confirmedTwice = await jsonRequest(`/admin/banner-orders/${listed.id}/confirm`, {
    method: 'POST',
    token: adminToken,
    body: {},
  })
  check('повторне підтвердження нічого не дублює', confirmedTwice.status === 400)
  check('банер усе ще один', (readDb().productBanners || []).length === 1)

  // ── 7. Нове замовлення після оплаченого ──────────────────────────────────
  console.log('7. Оплачене замовлення не блокує нову покупку')
  const ordersBefore = (readDb().bannerOrders || []).length
  const secondBuy = await jsonRequest('/product-banner/orders', {
    method: 'POST',
    body: orderPayload({ phone: PHONE, email: EMAIL }),
  })
  check(
    'покупець може замовити ще раз те саме',
    secondBuy.status === 201 && Boolean(secondBuy.body?.order?.orderNumber),
    `${secondBuy.status}`,
  )
  check('друге замовлення — окремий рядок', (readDb().bannerOrders || []).length === ordersBefore + 1)

  // ── 8. Акція на Тов-баннер ───────────────────────────────────────────────
  console.log('8. Акція змінює ціну, і саме її платить покупець')
  const campaign = await jsonRequest('/admin/ad-promotions', {
    method: 'POST',
    token: adminToken,
    body: {
      serviceKey: 'tv_banner',
      title: 'Тестова акція на Тов-баннер',
      discountType: 'percent',
      discountValue: 50,
      planIds: ['tv_banner-3'],
      startsAt: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
      endsAt: new Date(Date.now() + 3 * DAY).toISOString(),
      note: 'selftest',
    },
  })
  check('акцію створено', campaign.status === 201, JSON.stringify(campaign.body).slice(0, 200))

  const offerWithPromo = await jsonRequest('/product-banner/offer')
  const threeDays = (offerWithPromo.body?.offer?.terms || []).find((row) => row.days === 3)
  check('акційна ціна у прайсі', threeDays?.finalPrice === 200, JSON.stringify(threeDays || {}))
  check('базова ціна поруч', threeDays?.basePrice === 400, String(threeDays?.basePrice))
  check('розмір економії', threeDays?.discountAmount === 200, String(threeDays?.discountAmount))
  check('дата завершення акції у прайсі', Boolean(threeDays?.endsAtLabel), threeDays?.endsAtLabel)
  const fourDays = (offerWithPromo.body?.offer?.terms || []).find((row) => row.days === 4)
  check('інші строки акція не зачіпає', fourDays?.finalPrice === 520, String(fourDays?.finalPrice))

  const promoOrder = await jsonRequest('/product-banner/orders', {
    method: 'POST',
    body: orderPayload({
      requestId: `promo-${Date.now()}`,
      phone: '+380 67 222 33 44',
      email: 'promo.buyer@example.com',
      termDays: 3,
    }),
  })
  check('замовлення за акційною ціною', promoOrder.status === 201, String(promoOrder.status))
  check('базова ціна збережена', promoOrder.body?.order?.basePrice === 400, String(promoOrder.body?.order?.basePrice))
  check('знижка збережена', promoOrder.body?.order?.discountAmount === 200, String(promoOrder.body?.order?.discountAmount))
  check('до сплати — акційна', promoOrder.body?.order?.totalPrice === 200, String(promoOrder.body?.order?.totalPrice))
  check('назва акції в замовленні', Boolean(promoOrder.body?.order?.promotionTitle))

  // ── 9. Зареєстрований покупець ───────────────────────────────────────────
  console.log('9. Зареєстрований покупець')
  const registered = await registerUser('Ірина Замовник')
  const userToken = registered.body?.token || ''
  check('акаунт створено', registered.status === 201 && Boolean(userToken), String(registered.status))

  const userOrder = await jsonRequest('/product-banner/orders', {
    method: 'POST',
    token: userToken,
    body: orderPayload({
      requestId: `user-${Date.now()}`,
      phone: '+380 93 333 44 55',
      email: registered.body?.user?.email || 'user@example.com',
      termDays: 2,
    }),
  })
  check('замовлення від акаунта створено', userOrder.status === 201, JSON.stringify(userOrder.body).slice(0, 200))
  check(
    'замовлення привʼязане до акаунта',
    String(userOrder.body?.order?.userId || '') === String(registered.body?.user?.id || 'x'),
    String(userOrder.body?.order?.userId),
  )
  const mine = await jsonRequest('/me/banner-orders', { token: userToken })
  check('кабінет показує моє замовлення', (mine.body?.orders || []).length === 1, String((mine.body?.orders || []).length))

  const bySession = await jsonRequest(
    `/product-banner/orders/${userOrder.body?.order?.orderNumber}`,
    { token: userToken },
  )
  check('своє замовлення відкривається сесією, без ключа', bySession.status === 200, String(bySession.status))
  const stranger = await registerUser('Чужий Покупець')
  const strangerView = await jsonRequest(
    `/product-banner/orders/${userOrder.body?.order?.orderNumber}`,
    { token: stranger.body?.token || '' },
  )
  check('чужий акаунт замовлення не бачить', strangerView.status === 403, String(strangerView.status))
  const adminForUser = await jsonRequest('/admin/banner-orders', { token: adminToken })
  const userOrderRow = (adminForUser.body?.orders || []).find(
    (row) => row.orderNumber === userOrder.body?.order?.orderNumber,
  )
  const userConfirmed = await jsonRequest(`/admin/banner-orders/${userOrderRow?.id}/confirm`, {
    method: 'POST',
    token: adminToken,
    body: {},
  })
  check('оплату акаунта підтверджено', userConfirmed.status === 200 && userConfirmed.body?.order?.status === 'active')
  const mineAfter = await jsonRequest('/me/banner-orders', { token: userToken })
  check(
    'кабінет бачить активний показ і дату завершення',
    mineAfter.body?.orders?.[0]?.status === 'active' && Boolean(mineAfter.body?.orders?.[0]?.endsAtLabel),
    JSON.stringify(mineAfter.body?.orders?.[0] || {}).slice(0, 200),
  )
  check(
    'на кожне підтверджене замовлення — рівно один банер',
    (() => {
      const rows = readDb().productBanners || []
      const byOrder = rows.filter((row) => row.orderId).map((row) => String(row.orderId))
      return (
        rows.length === 2 &&
        byOrder.length === 2 &&
        new Set(byOrder).size === 2
      )
    })(),
    JSON.stringify((readDb().productBanners || []).map((row) => row.orderId)),
  )

  // ── 10. Строк минув ──────────────────────────────────────────────────────
  console.log('10. Строк минає — замовлення й показ закриваються самі')
  const dbNow = readDb()
  const userOrderNumber = userOrder.body?.order?.orderNumber
  const past = new Date(Date.now() - 60 * 60 * 1000).toISOString()
  dbNow.bannerOrders = (dbNow.bannerOrders || []).map((row) =>
    row.orderNumber === userOrderNumber
      ? { ...row, startsAt: new Date(Date.now() - 3 * DAY).toISOString(), endsAt: past }
      : row,
  )
  dbNow.productBanners = (dbNow.productBanners || []).map((row) =>
    String(row.orderId || '') === String(userOrderRow?.id) ? { ...row, endsAt: past } : row
  )
  writeDbFile(dbNow)

  const afterExpiry = await jsonRequest('/admin/banner-orders', { token: adminToken })
  const expiredRow = (afterExpiry.body?.orders || []).find((row) => row.orderNumber === userOrderNumber)
  check('замовлення стало «термін минув»', expiredRow?.status === 'expired', expiredRow?.status)
  const liveNow = await jsonRequest('/product-banner')
  check(
    'прострочений банер не показується',
    !liveNow.body?.banner || liveNow.body?.banner?.endsAt !== past,
    JSON.stringify(liveNow.body?.banner || null).slice(0, 200),
  )

  // Усі банери прострочені — місце має лишитися порожнім, без підстановок.
  const dbAllExpired = readDb()
  dbAllExpired.productBanners = (dbAllExpired.productBanners || []).map((row) => ({
    ...row,
    endsAt: past,
  }))
  writeDbFile(dbAllExpired)
  const liveEmpty = await jsonRequest('/product-banner')
  check('порожнє місце не заповнюється нічим', liveEmpty.body?.banner === null)

  // ── 11. Відхилення оплати ────────────────────────────────────────────────
  console.log('11. Відхилена оплата нічого не активує')
  const rejectTarget = (await jsonRequest('/admin/banner-orders', { token: adminToken })).body?.orders?.find(
    (row) => row.orderNumber === promoOrder.body?.order?.orderNumber,
  )
  const rejected = await jsonRequest(`/admin/banner-orders/${rejectTarget?.id}/reject`, {
    method: 'POST',
    token: adminToken,
    body: { reason: 'Кошти не надійшли' },
  })
  check('замовлення відхилено', rejected.status === 200, JSON.stringify(rejected.body).slice(0, 200))
  const rejectedRow = (rejected.body?.orders || []).find((row) => row.id === rejectTarget?.id)
  check('статус — відхилено', rejectedRow?.status === 'rejected', rejectedRow?.status)
  check(
    'банер для відхиленого замовлення не створено',
    !(readDb().productBanners || []).some((row) => String(row.orderId) === String(rejectTarget?.id)),
  )

  const rejectedOrder = await jsonRequest(
    `/product-banner/orders/${promoOrder.body?.order?.orderNumber}?token=${encodeURIComponent(
      promoOrder.body?.accessToken || '',
    )}`,
  )
  check('покупець бачить причину відмови', Boolean(rejectedOrder.body?.order?.rejectReason))
  const retry = await jsonRequest(
    `/product-banner/orders/${promoOrder.body?.order?.orderNumber}/claim?token=${encodeURIComponent(
      promoOrder.body?.accessToken || '',
    )}`,
    { method: 'POST', body: { method: 'card', note: 'Переказала повторно' } },
  )
  check('квитанцію можна надіслати знову', retry.status === 200 && retry.body?.order?.paymentState === 'review')

  // ── 12. Журнал ───────────────────────────────────────────────────────────
  console.log('12. Журнал подій')
  const audit = readDb().auditLog || []
  const actions = new Set(audit.map((row) => String(row.action || '')))
  ;['banner_order_created', 'banner_order_receipt', 'banner_order_paid', 'banner_order_rejected', 'banner_order_expired'].forEach(
    (action) => check(`журнал: ${action}`, actions.has(action)),
  )
  check(
    'у журналі немає ключів доступу',
    !JSON.stringify(audit).includes(String(guestToken).slice(0, 12)),
  )
} catch (error) {
  failures += 1
  console.log(`  ✗ тест впав: ${error?.message || error}`)
  console.log(serverErrors.slice(0, 2000))
} finally {
  stop()
  writeFileSync(DB_PATH, backup)
  // Прибираємо лише ті квитанції, що зʼявилися під час тесту.
  if (existsSync('storage/receipts')) {
    for (const name of readdirSync('storage/receipts')) {
      if (receiptsBefore.includes(name)) continue
      try {
        unlinkSync(`storage/receipts/${name}`)
      } catch {
        /* файл уже зник */
      }
    }
  }
  for (const name of testUploads) {
    try {
      unlinkSync(`public/uploads/${name}`)
    } catch {
      /* файл уже зник */
    }
  }
}

console.log(
  failures === 0
    ? '\n✅ Усі перевірки покупки Тов-баннера пройдено'
    : `\n❌ Провалено перевірок: ${failures}`,
)
process.exit(failures === 0 ? 0 : 1)
