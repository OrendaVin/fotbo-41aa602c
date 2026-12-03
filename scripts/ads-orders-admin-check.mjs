// Рекламні замовлення в панелі — ПРИЙМАЛЬНА ПЕРЕВІРКА проти справжнього сервера.
//
//   node scripts/ads-orders-admin-check.mjs
//
// Цей скрипт не перевіряє окрему функцію — він перевіряє ОБІЦЯНКИ етапу
// «керування рекламними замовленнями» на живій базі й живому сервері:
//
//   1. гість без акаунта оформлює Тов-баннер — замовлення одразу в черзі
//      панелі, одним рядком, з контактами, строком і ціною з прайсу;
//   2. та сама форма, надіслана ще раз (і з тим самим ключем, і без нього),
//      НЕ створює другого замовлення: ні в базі, ні в черзі;
//   3. зареєстрований покупець оформлює таке саме замовлення — воно в тій самій
//      черзі, з акаунтом, і його бачить лише він у своєму кабінеті;
//   4. неоплачене замовлення не активується: ні «повз оплату», ні призупиненням —
//      банерів у базі нуль, на сторінці оголошень нічого;
//   5. «Підтвердити оплату» створює рівно ОДИН банер на куплений строк; повторна
//      спроба відхиляється й другого банера не додає;
//   6. Telegram не зламаний: сповіщення власнику народжується на кожен крок, а
//      коли бот налаштований — на кожне сповіщення стає РІВНО ОДИН рядок у черзі
//      відправки (перевіряється на копії бази, без жодного запиту в мережу);
//   7. журнал і аудит тільки дописуються: у кожного кроку свій id, «оплачено»
//      буває один раз, номери замовлень не повторюються, зайвих банерів немає.
//
// Нічого не вигадується: кожна перевірка питає сервер (або читає db.json, який
// сервер щойно записав). db.json копіюється перед запуском і повертається назад
// після нього, а налаштування бота в справжній базі НЕ змінюються: гілка «бот
// увімкнений» перевіряється на копії бази в памʼяті, тому в мережу не йде
// жодного повідомлення й ніщо не заважає живому сайту.

import { spawn } from 'child_process'
import { existsSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from 'fs'
import { dirname, resolve } from 'path'
import { fileURLToPath } from 'url'

import {
  activateBannerOrder,
  createBannerOrder,
  adOrderEventsOf,
  sweepBannerOrders,
} from '../server-product-banner-orders.js'
import { liveProductBanner } from '../src/lib/productBanner.js'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(ROOT)

// The bot's token is environment-only: the in-memory copies of the database
// below rely on this to behave like a configured bot.
process.env.TELEGRAM_BOT_TOKEN = '555000111:AACheckTokenNotReal'

const PORT = process.env.CHECK_PORT || 4183
const BASE = `http://127.0.0.1:${PORT}`
const DB_PATH = 'db.json'
const backup = existsSync(DB_PATH) ? readFileSync(DB_PATH, 'utf8') : '{}'
const config = JSON.parse(readFileSync('admin.config.json', 'utf8'))
const startDb = JSON.parse(backup)

const startOrders = Array.isArray(startDb.bannerOrders) ? startDb.bannerOrders.length : 0
const startBanners = Array.isArray(startDb.productBanners) ? startDb.productBanners.length : 0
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
  const stamp = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`
  const response = await fetch(`${BASE}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name,
      login: `adchk_${stamp}`,
      email: `adchk.${stamp}@example.com`,
      password: 'MarketCheck2026',
      captchaId: await captchaId(),
      captchaAnswer: '1',
    }),
  })
  return { status: response.status, body: await response.json().catch(() => null) }
}

const DESKTOP = '/uploads/1794154690737-e4860fd7.jpg'
const MOBILE = '/uploads/1794154711606-6f2388e3.jpg'
const TARGET = 'https://example.com/promo'

const orderPayload = (extra = {}) => ({
  requestId: `chk-${Math.random().toString(36).slice(2, 10)}`,
  customerName: 'ТОВ «Палети України»',
  phone: '+380 50 111 22 33',
  email: 'chk.buyer@example.com',
  desktopImageUrl: DESKTOP,
  mobileImageUrl: MOBILE,
  targetUrl: TARGET,
  ...extra,
})

/** The queue as the panel reads it: one page big enough to hold every order. */
const queue = async (token, query = '') => {
  const answer = await jsonRequest(`/admin/ad-orders?perPage=100${query ? `&${query}` : ''}`, { token })
  return { status: answer.status, body: answer.body, rows: answer.body?.orders || [] }
}

const rowsFor = (rows, orderNumber) => rows.filter((row) => row.orderNumber === orderNumber)

/** The one public question the listing page asks: is a strip live right now? */
const liveBanner = async () => {
  const response = await fetch(`${BASE}/api/product-banner`)
  const body = await response.json().catch(() => null)
  return body?.banner || body?.productBanner || null
}

const noticesOf = (db, orderId, type = '') =>
  (db.adminNotifications || []).filter(
    (notice) =>
      String(notice.orderId || '') === String(orderId) &&
      (!type || String(notice.type || '') === type),
  )

const notifyRows = (db, noticeId) =>
  (db.telegramOutbox || []).filter((row) => String(row.noticeId || '') === String(noticeId))

try {
  if (!(await waitForServer())) {
    console.log('  ✗ сервер не піднявся')
    console.log(serverErrors.slice(0, 3000))
    stop()
    process.exit(1)
  }

  // ── 1. Сервер і двері панелі ─────────────────────────────────────────────
  console.log('1. Сервер і доступ до панелі')
  const adminToken = await adminLogin()
  check('вхід у панель за паролем власника', Boolean(adminToken))
  check('черга замовлень закрита відвідувачам', (await jsonRequest('/admin/ad-orders')).status === 401)
  check(
    'картка замовлення закрита відвідувачам',
    (await jsonRequest('/admin/ad-orders/any-id')).status === 401,
  )
  check(
    'журнал замовлення закритий відвідувачам',
    (await jsonRequest('/admin/ad-orders/any-id/events')).status === 401,
  )
  check(
    'кабінет «мої замовлення» закритий без входу',
    (await jsonRequest('/me/banner-orders')).status === 401,
  )

  // Прайс Тов-баннера — те, що бачить покупець у формі.
  const offerAnswer = await jsonRequest('/product-banner/offer')
  const offer = offerAnswer.body?.offer || {}
  const term = (offer.terms || []).find((row) => row.days === 5) || (offer.terms || [])[0] || null
  if (!check('Тов-баннер продається, ціни доступні', Boolean(offer.onSale && term))) {
    throw new Error('прайс Тов-баннера порожній — перевірку неможливо продовжити')
  }

  // ── 2. Гостьове замовлення ───────────────────────────────────────────────
  console.log('2. Гість без акаунта оформлює замовлення')
  const guestCreate = await jsonRequest('/product-banner/orders', {
    method: 'POST',
    body: orderPayload({ termDays: term.days }),
  })
  const guest = guestCreate.body?.order || {}
  const guestKey = guestCreate.body?.accessToken || ''
  check(
    'замовлення створено без входу',
    guestCreate.status === 201 && Boolean(guest.orderNumber),
    String(guestCreate.status),
  )
  check('покупцеві видано ключ доступу до замовлення', Boolean(guestKey))

  const firstQueue = await queue(adminToken)
  const guestRows = rowsFor(firstQueue.rows, guest.orderNumber)
  check('замовлення в черзі рівно одним рядком', guestRows.length === 1, String(guestRows.length))
  const guestRow = guestRows[0] || {}
  check('покупець позначений гостем', guestRow.isGuest === true && !guestRow.userId)
  check(
    'контакти, строк і посилання на місці',
    guestRow.customerName === 'ТОВ «Палети України»' &&
      guestRow.phone === '+380 50 111 22 33' &&
      guestRow.email === 'chk.buyer@example.com' &&
      Number(guestRow.termDays) === term.days,
    JSON.stringify({ name: guestRow.customerName, phone: guestRow.phone, term: guestRow.termDays }),
  )
  check(
    'сума взята з прайсу, а не з форми',
    Number(guestRow.basePrice) === Number(term.basePrice) &&
      Number(guestRow.totalPrice) === Number(term.finalPrice),
    JSON.stringify({ base: guestRow.basePrice, total: guestRow.totalPrice, price: term.finalPrice }),
  )
  check(
    'дві осі: гроші «не оплачено», розміщення «ще не розміщено»',
    guestRow.paymentStatus === 'unpaid' && guestRow.placementStatus === 'none',
    `${guestRow.paymentStatus}/${guestRow.placementStatus}`,
  )
  check('банерів у базі не побільшало', (readDb().productBanners || []).length === startBanners)
  const liveBeforePayment = await liveBanner()
  check(
    'на сторінці оголошень банера за цим замовленням немає',
    !liveBeforePayment || String(liveBeforePayment.linkUrl || '') !== TARGET,
    JSON.stringify(liveBeforePayment?.linkUrl || null),
  )

  const guestLookup = await jsonRequest('/product-banner/order-status', {
    method: 'POST',
    body: { orderNumber: guest.orderNumber, contact: '+380 50 111 22 33' },
  })
  check(
    'гість бачить стан свого замовлення за номером і телефоном',
    guestLookup.status === 200 && guestLookup.body?.order?.orderNumber === guest.orderNumber,
    String(guestLookup.status),
  )
  const strangerLookup = await jsonRequest('/product-banner/order-status', {
    method: 'POST',
    body: { orderNumber: guest.orderNumber, contact: '+380 67 000 00 00' },
  })
  check('чужий телефон не відкриває замовлення', strangerLookup.status === 404, String(strangerLookup.status))

  // ── 3. Повторне надсилання форми не створює друге замовлення ─────────────
  console.log('3. Повторна форма не створює друге замовлення')
  const resentSame = await jsonRequest('/product-banner/orders', {
    method: 'POST',
    body: orderPayload({ requestId: guest.requestId, termDays: term.days }),
  })
  check(
    'той самий ключ форми — те саме замовлення',
    resentSame.status === 200 &&
      resentSame.body?.reused === true &&
      resentSame.body?.order?.orderNumber === guest.orderNumber,
    `${resentSame.status}/${resentSame.body?.order?.orderNumber}`,
  )

  const resentNew = await jsonRequest('/product-banner/orders', {
    method: 'POST',
    body: orderPayload({ termDays: term.days }),
  })
  check(
    'подвійний клік без ключа — теж те саме замовлення',
    resentNew.status === 200 &&
      resentNew.body?.reused === true &&
      resentNew.body?.order?.orderNumber === guest.orderNumber,
    `${resentNew.status}/${resentNew.body?.order?.orderNumber}`,
  )

  const dupDb = readDb()
  check(
    'у базі одна копія замовлення, а не три',
    (dupDb.bannerOrders || []).filter((row) => row.orderNumber === guest.orderNumber).length === 1,
  )
  check(
    'усього замовлень побільшало рівно на одне',
    (dupDb.bannerOrders || []).length === startOrders + 1,
    `${(dupDb.bannerOrders || []).length} проти ${startOrders + 1}`,
  )
  const guestEventsAfterDup = (dupDb.adOrderEvents || []).filter(
    (event) => String(event.orderId) === String(guestRow.id),
  )
  check(
    'у журналі одне «створено» і по рядку на кожну повторну відправку',
    guestEventsAfterDup.filter((event) => event.action === 'created').length === 1 &&
      guestEventsAfterDup.filter((event) => event.action === 'repeated').length === 2,
    guestEventsAfterDup.map((event) => event.action).join(','),
  )

  const numbers = (dupDb.bannerOrders || []).map((row) => String(row.orderNumber))
  check('номери замовлень не повторюються', new Set(numbers).size === numbers.length)
  const paged = await queue(adminToken, `q=${encodeURIComponent(guest.orderNumber)}&page=2`)
  check(
    'сторінка за межами списку повертає останню й не дублює рядки в ній',
    paged.body?.page === 1 && new Set(paged.rows.map((row) => row.id)).size === paged.rows.length,
    `сторінка ${paged.body?.page}, рядків ${paged.rows.length}`,
  )

  // ── 4. Сповіщення власнику: бот вимкнений — рядок у панелі ───────────────
  console.log('4. Бот не налаштований — сповіщення лишається в панелі')
  const offDb = readDb()
  const offNotice = noticesOf(offDb, guestRow.id, 'banner_order')[0] || null
  check('сповіщення власнику про замовлення створено', Boolean(offNotice))
  check(
    'у сповіщенні є номер замовлення',
    `${offNotice?.title || ''} ${offNotice?.body || ''}`.includes(guest.orderNumber),
  )
  check('сповіщення позначене «пропущено»', String(offNotice?.telegram || 'skipped') === 'skipped')
  check('у черзі Telegram для нього нічого немає', Boolean(offNotice) && notifyRows(offDb, offNotice.id).length === 0)
  const tgScreen = await jsonRequest('/admin/telegram/status', { token: adminToken })
  check(
    'екран Telegram показує справжній стан бота, а не вигаданий',
    tgScreen.status === 200 &&
      tgScreen.body?.settings?.enabled === Boolean((offDb.telegramSettings || [])[0]?.enabled),
    String(tgScreen.status),
  )
  check('токен ніколи не повертається браузеру', !JSON.stringify(tgScreen.body || {}).includes('botToken":'))

  // ── 5. Зареєстрований покупець ───────────────────────────────────────────
  console.log('5. Покупець з акаунтом оформлює те саме замовлення')
  const buyer = await registerUser('Олена Перевірко')
  const buyerToken = buyer.body?.token || ''
  const buyerId = String(buyer.body?.user?.id || '')
  check(
    'акаунт покупця створено',
    buyer.status === 201 && Boolean(buyerToken) && Boolean(buyerId),
    String(buyer.status),
  )

  const stranger = await registerUser('Інший Покупець')
  const strangerToken = stranger.body?.token || ''

  const userCreate = await jsonRequest('/product-banner/orders', {
    method: 'POST',
    token: buyerToken,
    body: orderPayload({
      phone: '+380 93 333 44 55',
      email: 'chk.account@example.com',
      termDays: term.days,
    }),
  })
  const userOrder = userCreate.body?.order || {}
  check(
    'замовлення з акаунта створено',
    userCreate.status === 201 && Boolean(userOrder.orderNumber),
    String(userCreate.status),
  )

  const userRow =
    rowsFor(
      (await queue(adminToken, `q=${encodeURIComponent(userOrder.orderNumber)}`)).rows,
      userOrder.orderNumber,
    )[0] || {}
  check('замовлення акаунта в тій самій черзі', Boolean(userRow.id))
  check(
    'видно, що покупець зареєстрований',
    userRow.isGuest === false && String(userRow.userId) === buyerId,
    `${userRow.isGuest}/${userRow.userId}`,
  )

  const myOrders = await jsonRequest('/me/banner-orders', { token: buyerToken })
  const mine = (myOrders.body?.orders || []).filter((row) => row.orderNumber === userOrder.orderNumber)
  check('покупець бачить своє замовлення в кабінеті', myOrders.status === 200 && mine.length === 1, String(mine.length))
  check(
    'у кабінеті немає чужого гостьового замовлення',
    !(myOrders.body?.orders || []).some((row) => row.orderNumber === guest.orderNumber),
  )
  const strangerOrders = await jsonRequest('/me/banner-orders', { token: strangerToken })
  check(
    'чужий акаунт не бачить цього замовлення',
    !(strangerOrders.body?.orders || []).some((row) => row.orderNumber === userOrder.orderNumber),
  )

  // Панель показує, хто перед нею: гість чи власник акаунта.
  const panelSource = readFileSync('src/features/admin/AdsOrdersPanel.jsx', 'utf8')
  const dialogSource = readFileSync('src/features/admin/AdOrderDetailDialog.jsx', 'utf8')
  check(
    'у черзі гість і акаунт підписані по-різному',
    panelSource.includes('order.isGuest') && panelSource.includes('Гість'),
  )
  check(
    'картка замовлення називає покупця гостем або власником акаунта',
    dialogSource.includes('order?.isGuest') && dialogSource.includes('Зареєстрований'),
  )

  // ── 6. Неоплачене не активується ─────────────────────────────────────────
  console.log('6. Неоплачене замовлення не активується')
  const beforePay = readDb()
  check(
    'жодного банера за обома замовленнями',
    !(beforePay.productBanners || []).some(
      (banner) =>
        String(banner.orderId || '') === String(userRow.id) ||
        String(banner.orderId || '') === String(guestRow.id),
    ),
  )
  const pauseUnpaid = await jsonRequest(`/admin/ad-orders/${userRow.id}/action`, {
    method: 'POST',
    token: adminToken,
    body: { action: 'pause' },
  })
  check('призупинити неоплачене не можна', pauseUnpaid.status === 400, String(pauseUnpaid.status))
  const resumeUnpaid = await jsonRequest(`/admin/ad-orders/${userRow.id}/action`, {
    method: 'POST',
    token: adminToken,
    body: { action: 'resume' },
  })
  check('увімкнути неоплачене не можна', resumeUnpaid.status === 400, String(resumeUnpaid.status))
  check(
    'після відмов банера все ще немає',
    !(readDb().productBanners || []).some((banner) => String(banner.orderId || '') === String(userRow.id)),
  )
  const userDetailBefore = await jsonRequest(`/admin/ad-orders/${userRow.id}`, { token: adminToken })
  check(
    'картка пропонує лише «підтвердити» або «відхилити»',
    (userDetailBefore.body?.actions || []).map((action) => action.id).sort().join(',') ===
      'confirm_payment,reject',
    JSON.stringify((userDetailBefore.body?.actions || []).map((action) => action.id)),
  )

  // ── 7. Підтвердження оплати: рівно один банер ────────────────────────────
  console.log('7. Підтвердження оплати активує рівно один банер')
  const confirmGuest = await jsonRequest(`/admin/ad-orders/${guestRow.id}/action`, {
    method: 'POST',
    token: adminToken,
    body: { action: 'confirm_payment', note: 'Квитанція збігається' },
  })
  check('оплату гостя підтверджено', confirmGuest.status === 200, String(confirmGuest.status))
  const paidGuest = confirmGuest.body?.moved?.order || {}
  check(
    'замовлення стало «оплачено · показується»',
    paidGuest.paymentStatus === 'paid' && paidGuest.placementStatus === 'active',
    `${paidGuest.paymentStatus}/${paidGuest.placementStatus}`,
  )
  const guestBanners = (readDb().productBanners || []).filter(
    (banner) => String(banner.orderId || '') === String(guestRow.id),
  )
  check('створено один банер на замовлення', guestBanners.length === 1, String(guestBanners.length))
  check(
    'строк показу дорівнює купленому',
    Math.round(
      (new Date(paidGuest.endsAt).getTime() - new Date(paidGuest.startsAt).getTime()) / 86400000,
    ) === Number(term.days),
    `${paidGuest.startsAt} → ${paidGuest.endsAt}`,
  )
  const liveAfterConfirm = await liveBanner()
  check(
    'банер живий на сторінці оголошень і веде за купленою адресою',
    Boolean(liveAfterConfirm) &&
      liveAfterConfirm.imageDesktopUrl === DESKTOP &&
      liveAfterConfirm.linkUrl === TARGET,
    JSON.stringify(liveAfterConfirm || null),
  )
  check(
    'публічна відповідь не видає ні покупця, ні замовлення',
    Boolean(liveAfterConfirm) &&
      !('orderId' in liveAfterConfirm) &&
      !('phone' in liveAfterConfirm) &&
      !('email' in liveAfterConfirm),
  )

  const confirmAgain = await jsonRequest(`/admin/ad-orders/${guestRow.id}/action`, {
    method: 'POST',
    token: adminToken,
    body: { action: 'confirm_payment' },
  })
  check('повторне підтвердження відхиляється', confirmAgain.status === 400, String(confirmAgain.status))
  check(
    'другого банера не зʼявилося',
    (readDb().productBanners || []).filter((banner) => String(banner.orderId || '') === String(guestRow.id))
      .length === 1,
  )
  const paidEvents = (readDb().adOrderEvents || []).filter(
    (event) => String(event.orderId) === String(guestRow.id) && event.action === 'paid',
  )
  check('у журналі «оплачено» один раз', paidEvents.length === 1, String(paidEvents.length))

  const confirmUser = await jsonRequest(`/admin/ad-orders/${userRow.id}/action`, {
    method: 'POST',
    token: adminToken,
    body: { action: 'confirm_payment' },
  })
  check('оплату покупця з акаунтом підтверджено', confirmUser.status === 200, String(confirmUser.status))
  const afterBoth = readDb()
  const userBanners = (afterBoth.productBanners || []).filter(
    (banner) => String(banner.orderId || '') === String(userRow.id),
  )
  check('у кожного замовлення свій один банер', userBanners.length === 1, String(userBanners.length))
  check(
    'банерів побільшало рівно на два',
    (afterBoth.productBanners || []).length === startBanners + 2,
    `${(afterBoth.productBanners || []).length} проти ${startBanners + 2}`,
  )
  check(
    'у базі немає двох банерів з одним id',
    new Set((afterBoth.productBanners || []).map((banner) => String(banner.id))).size ===
      (afterBoth.productBanners || []).length,
  )
  const userNotice = (afterBoth.userNotifications || []).filter(
    (notice) => String(notice.orderId || '') === String(userRow.id) && notice.type === 'banner_paid',
  )
  check('покупець з акаунтом отримав сповіщення в кабінет', userNotice.length === 1, String(userNotice.length))
  check(
    'у гостьового замовлення сповіщень у кабінет немає',
    !(afterBoth.userNotifications || []).some(
      (notice) => String(notice.orderId || '') === String(guestRow.id),
    ),
  )
  check(
    'на «оплачено» власнику теж створено сповіщення (по одному на замовлення)',
    noticesOf(afterBoth, guestRow.id, 'banner_paid').length === 1 &&
      noticesOf(afterBoth, userRow.id, 'banner_paid').length === 1,
  )

  // ── 8. Telegram увімкнений: одне сповіщення — один рядок у черзі ─────────
  //
  // Перевіряється на КОПІЇ бази в памʼяті: справжні налаштування бота не
  // змінюються, у мережу нічого не йде, і живий сайт цього не помічає. Код —
  // той самий, що викликають маршрути (createBannerOrder / activateBannerOrder).
  console.log('8. Бот налаштований — на кожне сповіщення рівно один рядок у черзі')
  const memDb = JSON.parse(readFileSync(DB_PATH, 'utf8'))
  memDb.telegramSettings = [
    {
      ...((memDb.telegramSettings || [])[0] || { id: 'telegram' }),
      enabled: true,
      adminChatId: '100200300',
      notifyOnOrder: true,
      notifyOnReceipt: true,
      notifyOnApprove: true,
      notifyOnReject: true,
      notifyOnExpiry: true,
    },
  ]
  delete memDb.telegramSettings[0].botToken
  memDb.telegramOutbox = []
  memDb.adminNotifications = []

  const memInput = orderPayload({
    phone: '+380 44 000 11 22',
    email: 'mem.check@example.com',
    termDays: term.days,
  })
  const memCreated = createBannerOrder(memDb, memInput)
  check('копія бази приймає замовлення', Boolean(memCreated?.order?.orderNumber), memCreated?.error || '')
  const memNotices = memDb.adminNotifications || []
  check('сповіщення про замовлення одне', memNotices.length === 1, String(memNotices.length))
  const memNoticeId = String(memNotices[0]?.id || '')
  check(
    'на нього створено рівно один рядок у черзі',
    notifyRows(memDb, memNoticeId).length === 1,
    String(notifyRows(memDb, memNoticeId).length),
  )
  const memRow = notifyRows(memDb, memNoticeId)[0] || {}
  check('рядок чекає відправки, а не «надісланий»', String(memRow.status || 'queued') === 'queued')
  check('рядок адресований чату власника', String(memRow.chatId || '') === '100200300')
  check(
    'у повідомленні є номер замовлення',
    String(memRow.text || '').includes(memCreated.order.orderNumber),
  )

  const memRepeat = createBannerOrder(memDb, { ...memInput, requestId: 'chk-mem-repeat' })
  check('повторна відправка — те саме замовлення', memRepeat?.reused === true)
  check(
    'і жодного другого повідомлення',
    (memDb.adminNotifications || []).length === 1 &&
      (memDb.telegramOutbox || []).length === 1,
    `${(memDb.adminNotifications || []).length}/${(memDb.telegramOutbox || []).length}`,
  )

  const memActivated = activateBannerOrder(memDb, memDb.bannerOrders[0])
  check('оплата активує банер у копії бази', Boolean(memActivated?.banner?.id), memActivated?.error || '')
  check(
    'для замовлення створено один банер, а не два',
    (memDb.productBanners || []).filter(
      (banner) => String(banner.orderId || '') === String(memCreated.order.id),
    ).length === 1,
  )

  // ── 9. Підсумок: дублів немає ніде ───────────────────────────────────────
  console.log('9. Підсумок: одна копія замовлення, один запис на крок')
  const finalQueue = await queue(adminToken)
  const finalDb = readDb()
  const queueIds = finalQueue.rows.map((row) => String(row.id))
  check('у черзі немає двох рядків з одним id', new Set(queueIds).size === queueIds.length, `${queueIds.length} рядків`)
  check(
    'рядків у черзі стільки ж, скільки замовлень у базі',
    finalQueue.rows.length === (finalDb.bannerOrders || []).length,
    `${finalQueue.rows.length} проти ${(finalDb.bannerOrders || []).length}`,
  )
  const paidFilter = (await queue(adminToken, 'payment=paid')).rows
  check(
    'обидва замовлення видно у фільтрі «оплачено»',
    rowsFor(paidFilter, guest.orderNumber).length === 1 &&
      rowsFor(paidFilter, userOrder.orderNumber).length === 1,
  )
  const eventIds = (finalDb.adOrderEvents || []).map((event) => String(event.id))
  check('у журналі немає двох рядків з одним id', new Set(eventIds).size === eventIds.length)
  const auditPaid = (finalDb.auditLog || []).filter((row) => row.action === 'banner_order_paid')
  check(
    'аудит: «оплачено» по одному запису на замовлення',
    auditPaid.filter((row) => String(row.entityId) === String(guestRow.id)).length === 1 &&
      auditPaid.filter((row) => String(row.entityId) === String(userRow.id)).length === 1,
    String(auditPaid.length),
  )
  const eventsAnswer = await jsonRequest(`/admin/ad-orders/${userRow.id}/events`, { token: adminToken })
  const eventList = eventsAnswer.body?.events || []
  check(
    'журнал замовлення віддається найновішим першим',
    eventsAnswer.status === 200 &&
      eventList.length >= 2 &&
      String(eventList[0].at).localeCompare(String(eventList[1].at)) >= 0,
    String(eventList.length),
  )
  check(
    'кожен крок журналу має автора, час і свій id',
    adOrderEventsOf(finalDb, (finalDb.bannerOrders || []).find((row) => String(row.id) === String(userRow.id)))
      .every((event) => Boolean(event.actor && event.at && event.id)),
  )
  check(
    'старі маршрути панелі працюють як раніше',
    (await jsonRequest('/admin/banner-orders', { token: adminToken })).status === 200 &&
      (await jsonRequest(`/admin/banner-orders/${guestRow.id}`, { token: adminToken })).status === 200,
  )
  // Строк, що минув, прибирає банер сам — без дій адміністратора.
  const sweepDb = JSON.parse(readFileSync(DB_PATH, 'utf8'))
  const sweepOrder = (sweepDb.bannerOrders || []).find((row) => String(row.id) === String(guestRow.id))
  if (sweepOrder) sweepOrder.endsAt = new Date(Date.now() - 60 * 1000).toISOString()
  sweepBannerOrders(sweepDb, Date.now())
  const sweptOrder = (sweepDb.bannerOrders || []).find((row) => String(row.id) === String(guestRow.id))
  check(
    'замовлення саме перейшло в «термін минув»',
    String(sweptOrder?.status || '') === 'expired',
    String(sweptOrder?.status),
  )
  const stillLive = liveProductBanner(sweepDb.productBanners, Date.now())
  check(
    'банера цього замовлення більше немає у видачі',
    !stillLive || String(stillLive.orderId || '') !== String(guestRow.id),
    JSON.stringify(stillLive?.orderId || null),
  )
  check('сервер не скаржився під час перевірки', serverErrors.trim() === '', serverErrors.slice(0, 400))
} catch (error) {
  failures += 1
  console.log(`  ✗ перевірка впала: ${error?.message || error}`)
  console.log(serverErrors.slice(0, 3000))
} finally {
  stop()
  writeDbFile(JSON.parse(backup))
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
}

console.log(
  failures === 0
    ? '\n✅ Рекламні замовлення: гість і акаунт у черзі, дублів немає, Telegram цілий'
    : `\n❌ Провалено перевірок: ${failures}`,
)
process.exit(failures === 0 ? 0 : 1)
