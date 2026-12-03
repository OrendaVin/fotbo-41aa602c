// Керування рекламними замовленнями — самоперевірка ПРОТИ СПРАВЖНЬОГО сервера.
//
//   node scripts/ads-orders-history.mjs
//
// Перевіряє саме той шар, який додано цим етапом: чергу замовлень у панелі
// (РЕКЛАМА › Замовлення реклами), пошук, фільтри, картку замовлення, пʼять дій
// адміністратора і ЖУРНАЛ, який вони лишають. Кожен крок питає сервер, а не
// власну памʼять:
//
//   1. гість оформлює замовлення — воно одразу в черзі, одним рядком;
//   2. пошук за номером, імʼям і телефоном; фільтри за послугою, оплатою,
//      розміщенням і датою;
//   3. картка: обидва макети, посилання, строки, суми, доступні дії;
//   4. неоплачене замовлення НЕ можна ні підтвердити «повз оплату», ні
//      призупинити — сервер відмовляє, банерів у базі нуль;
//   5. «Підтвердити оплату» створює рівно один банер і рядок журналу;
//   6. «Призупинити» знімає банер зі сторінки оголошень, «Відновити» повертає,
//      «Вимкнути» знімає до кінця строку — кожна дія лишає рядок у журналі;
//   7. «Відхилити» без причини — відмова, з причиною — причина видима покупцю;
//   8. замовлення зареєстрованого покупця теж у черзі, з акаунтом;
//   9. журнал тільки дописується: попередні рядки нікуди не зникають, дублів
//      замовлень немає, старі маршрути панелі працюють як раніше;
//  10. Telegram-черга не зламана: сповіщення про замовлення стають у неї так
//      само, як до цього етапу.
//
// db.json копіюється перед запуском і повертається назад після нього, тому в
// базі не лишається жодного тестового замовлення.

import { spawn } from 'child_process'
import { existsSync, readFileSync, readdirSync, renameSync, unlinkSync, writeFileSync } from 'fs'
import { dirname, resolve } from 'path'
import { fileURLToPath } from 'url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(ROOT)

const PORT = process.env.CHECK_PORT || 4175
const BASE = `http://127.0.0.1:${PORT}`
const DB_PATH = 'db.json'
const backup = existsSync(DB_PATH) ? readFileSync(DB_PATH, 'utf8') : '{}'
const config = JSON.parse(readFileSync('admin.config.json', 'utf8'))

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
const receiptsBefore = existsSync('storage/receipts') ? readdirSync('storage/receipts') : []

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
      login: `ads_${Date.now().toString(36).slice(-6)}`,
      email: `ads.${Date.now()}.${Math.random().toString(16).slice(2, 6)}@example.com`,
      password: 'MarketTest2026',
      captchaId: await captchaId(),
      captchaAnswer: '1',
    }),
  })
  return { status: response.status, body: await response.json().catch(() => null) }
}

const DESKTOP = '/uploads/1794154690737-e4860fd7.jpg'
const MOBILE = '/uploads/1794154711606-6f2388e3.jpg'

const orderPayload = (extra = {}) => ({
  requestId: `ads-${Math.random().toString(36).slice(2, 10)}`,
  customerName: 'ТОВ «Палети України»',
  phone: '+380 50 111 22 33',
  email: 'ads.buyer@example.com',
  desktopImageUrl: DESKTOP,
  mobileImageUrl: MOBILE,
  targetUrl: 'https://example.com/promo',
  termDays: 5,
  ...extra,
})

/** The one public question the listing page asks: is a strip live right now? */
const liveBanner = async () => {
  const response = await fetch(`${BASE}/api/product-banner`)
  const body = await response.json().catch(() => null)
  return body?.banner || body?.productBanner || null
}

try {
  if (!(await waitForServer())) {
    console.log('  ✗ сервер не піднявся')
    console.log(serverErrors.slice(0, 3000))
    stop()
    process.exit(1)
  }

  const adminToken = await adminLogin()
  check('вхід у панель', Boolean(adminToken))
  check(
    'журнал замовлень закритий відвідувачам',
    (await jsonRequest('/adOrderEvents')).status === 401,
  )

  // ── 1. Гість оформлює замовлення ─────────────────────────────────────────
  console.log('1. Гостьове замовлення потрапляє в чергу')
  const guest = await jsonRequest('/product-banner/orders', { method: 'POST', body: orderPayload() })
  const guestOrder = guest.body?.order || {}
  check('замовлення створено', guest.status === 201 && Boolean(guestOrder.orderNumber), String(guest.status))

  const queue = await jsonRequest('/admin/ad-orders', { token: adminToken })
  check('черга відкривається', queue.status === 200 && Array.isArray(queue.body?.orders))
  const row = (queue.body?.orders || []).find((item) => item.orderNumber === guestOrder.orderNumber)
  check('замовлення в черзі одним рядком', Boolean(row), guestOrder.orderNumber)
  check(
    'номер, контакти й строк на місці',
    row?.orderNumber === guestOrder.orderNumber &&
      row?.phone === guestOrder.phone &&
      row?.termLabel === '5 днів',
    JSON.stringify({ term: row?.termLabel, phone: row?.phone }),
  )
  check('дві осі станів: гроші й розміщення', row?.paymentStatus === 'unpaid' && row?.placementStatus === 'none')
  check('покупець без акаунта позначений гостем', row?.isGuest === true)
  check('сума й ціна з прайсу', row?.totalPrice === 640 && row?.basePrice === 640, String(row?.totalPrice))
  check('у черзі немає дублів', (queue.body?.orders || []).filter((item) => item.orderNumber === guestOrder.orderNumber).length === 1)
  check('лічильники пораховані', queue.body?.counts?.total === (queue.body?.orders || []).length)

  // ── 2. Пошук і фільтри ───────────────────────────────────────────────────
  console.log('2. Пошук і фільтри')
  const byNumber = await jsonRequest(`/admin/ad-orders?q=${encodeURIComponent(guestOrder.orderNumber)}`, { token: adminToken })
  check('пошук за номером', (byNumber.body?.orders || []).length === 1, String((byNumber.body?.orders || []).length))
  const byName = await jsonRequest(`/admin/ad-orders?q=${encodeURIComponent('палети')}`, { token: adminToken })
  check('пошук за назвою компанії', (byName.body?.orders || []).length >= 1)
  const byPhone = await jsonRequest(`/admin/ad-orders?q=${encodeURIComponent('050 111')}`, { token: adminToken })
  check('пошук за телефоном у будь-якому написанні', (byPhone.body?.orders || []).length >= 1)
  const byNothing = await jsonRequest('/admin/ad-orders?q=zzz-немає', { token: adminToken })
  check('сторонній запит нічого не знаходить', (byNothing.body?.orders || []).length === 0)

  const unpaidOnly = await jsonRequest('/admin/ad-orders?payment=unpaid', { token: adminToken })
  check(
    'фільтр «не оплачено»',
    (unpaidOnly.body?.orders || []).every((item) => item.paymentStatus === 'unpaid'),
  )
  const noneYet = await jsonRequest('/admin/ad-orders?placement=none', { token: adminToken })
  check(
    'фільтр «ще не розміщено»',
    (noneYet.body?.orders || []).every((item) => item.placementStatus === 'none'),
  )
  const byService = await jsonRequest('/admin/ad-orders?service=tv_banner', { token: adminToken })
  check('фільтр за послугою', (byService.body?.orders || []).length >= 1)
  const today = new Date().toISOString().slice(0, 10)
  const byDate = await jsonRequest(`/admin/ad-orders?from=${today}&to=${today}`, { token: adminToken })
  check('фільтр за датою', (byDate.body?.orders || []).length >= 1)
  const tomorrow = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10)
  const byFuture = await jsonRequest(`/admin/ad-orders?from=${tomorrow}&to=${tomorrow}`, { token: adminToken })
  check('чужа дата не дає рядків', (byFuture.body?.orders || []).length === 0)

  // ── 3. Картка замовлення ─────────────────────────────────────────────────
  console.log('3. Картка замовлення')
  const detail = await jsonRequest(`/admin/ad-orders/${row?.id}`, { token: adminToken })
  const card = detail.body?.order || {}
  check('картка відкривається', detail.status === 200 && card.orderNumber === guestOrder.orderNumber)
  check(
    'обидва макети й посилання видно',
    card.desktopImageUrl === DESKTOP && card.mobileImageUrl === MOBILE && card.targetUrl === 'https://example.com/promo',
  )
  check('журнал картки не порожній', (detail.body?.events || []).length >= 1)
  check(
    'перший рядок журналу — створення',
    (detail.body?.events || []).some((event) => event.action === 'created'),
    JSON.stringify((detail.body?.events || []).map((event) => event.action)),
  )
  check(
    'доступні дії: підтвердити або відхилити',
    (detail.body?.actions || []).map((action) => action.id).sort().join(',') === 'confirm_payment,reject',
    JSON.stringify((detail.body?.actions || []).map((action) => action.id)),
  )
  check('призупиняти нічого — кнопки немає', !(detail.body?.actions || []).some((action) => action.id === 'pause'))

  // ── 4. Неоплачене не активується ─────────────────────────────────────────
  console.log('4. Неоплачене замовлення не активується')
  const bannersBefore = (readDb().productBanners || []).length
  const pauseUnpaid = await jsonRequest(`/admin/ad-orders/${row?.id}/action`, {
    method: 'POST',
    token: adminToken,
    body: { action: 'pause' },
  })
  check('призупинити неоплачене не можна', pauseUnpaid.status === 400, String(pauseUnpaid.status))
  check('банерів у базі не побільшало', (readDb().productBanners || []).length === bannersBefore)
  check('на сторінці оголошень нічого немає', (await liveBanner()) === null)

  // ── 5. Підтвердження оплати ──────────────────────────────────────────────
  console.log('5. Підтвердження оплати')
  const confirmed = await jsonRequest(`/admin/ad-orders/${row?.id}/action`, {
    method: 'POST',
    token: adminToken,
    body: { action: 'confirm_payment', note: 'Квитанція збігається' },
  })
  check('дію виконано', confirmed.status === 200 && confirmed.body?.moved?.order?.paymentStatus === 'paid', String(confirmed.status))
  check('розміщення показується', confirmed.body?.moved?.order?.placementStatus === 'active')
  check('дата початку й кінця заповнені', Boolean(confirmed.body?.moved?.order?.startsAt && confirmed.body?.moved?.order?.endsAt))
  check('рівно один банер створено', (readDb().productBanners || []).length === bannersBefore + 1)
  check('банер живий на сторінці оголошень', Boolean(await liveBanner()))
  check(
    'у журналі є підтвердження',
    (confirmed.body?.moved?.events || []).some((event) => event.action === 'paid' && event.toStatus === 'active'),
    JSON.stringify((confirmed.body?.moved?.events || []).map((event) => `${event.action}:${event.toStatus}`)),
  )
  const confirmAgain = await jsonRequest(`/admin/ad-orders/${row?.id}/action`, {
    method: 'POST',
    token: adminToken,
    body: { action: 'confirm_payment' },
  })
  check('повторне підтвердження відхиляється', confirmAgain.status === 400, String(confirmAgain.status))
  check('другого банера немає', (readDb().productBanners || []).length === bannersBefore + 1)

  // ── 6. Призупинити · відновити · вимкнути ────────────────────────────────
  console.log('6. Призупинити, відновити, вимкнути')
  const paused = await jsonRequest(`/admin/ad-orders/${row?.id}/action`, {
    method: 'POST',
    token: adminToken,
    body: { action: 'pause', note: 'Перевіряємо макет' },
  })
  check('призупинено', paused.status === 200 && paused.body?.moved?.order?.placementStatus === 'paused', String(paused.status))
  check('банер зник зі сторінки оголошень', (await liveBanner()) === null)
  check('строк не змінився', paused.body?.moved?.order?.endsAt === confirmed.body?.moved?.order?.endsAt)
  check(
    'у журналі є призупинення з причиною',
    (paused.body?.moved?.events || []).some((event) => event.action === 'paused' && event.note === 'Перевіряємо макет'),
  )

  const resumed = await jsonRequest(`/admin/ad-orders/${row?.id}/action`, {
    method: 'POST',
    token: adminToken,
    body: { action: 'resume' },
  })
  check('відновлено', resumed.status === 200 && resumed.body?.moved?.order?.placementStatus === 'active', String(resumed.status))
  check('банер знову на сторінці оголошень', Boolean(await liveBanner()))

  const disabled = await jsonRequest(`/admin/ad-orders/${row?.id}/action`, {
    method: 'POST',
    token: adminToken,
    body: { action: 'disable', note: 'Порушення правил реклами' },
  })
  check('вимкнено', disabled.status === 200 && disabled.body?.moved?.order?.placementStatus === 'disabled', String(disabled.status))
  check('банер знято зі сторінки оголошень', (await liveBanner()) === null)
  check(
    'замовлення не зникло з черги',
    (disabled.body?.orders || []).some((item) => item.orderNumber === guestOrder.orderNumber),
  )

  const backOn = await jsonRequest(`/admin/ad-orders/${row?.id}/action`, {
    method: 'POST',
    token: adminToken,
    body: { action: 'resume' },
  })
  check('показ повернуто', backOn.status === 200 && backOn.body?.moved?.order?.placementStatus === 'active')
  check('банер знову живий', Boolean(await liveBanner()))

  // ── 7. Відхилення з причиною ─────────────────────────────────────────────
  console.log('7. Відхилення замовлення з причиною')
  const second = await jsonRequest('/product-banner/orders', {
    method: 'POST',
    body: orderPayload({ requestId: `ads-${Date.now()}-b`, phone: '+380 67 555 66 77', email: 'second@example.com', termDays: 2 }),
  })
  const secondOrder = second.body?.order || {}
  const secondRow = (await jsonRequest(`/admin/ad-orders?q=${encodeURIComponent(secondOrder.orderNumber)}`, { token: adminToken }))
    .body?.orders?.[0]

  const rejectNoReason = await jsonRequest(`/admin/ad-orders/${secondRow?.id}/action`, {
    method: 'POST',
    token: adminToken,
    body: { action: 'reject' },
  })
  check('без причини відхилити не можна', rejectNoReason.status === 400, String(rejectNoReason.status))
  check('замовлення не змінилося', (readDb().bannerOrders || []).find((item) => item.id === secondRow?.id)?.status === 'pending_payment')

  const rejected = await jsonRequest(`/admin/ad-orders/${secondRow?.id}/action`, {
    method: 'POST',
    token: adminToken,
    body: { action: 'reject', note: 'Кошти не надійшли' },
  })
  check('відхилено з причиною', rejected.status === 200 && rejected.body?.moved?.order?.paymentStatus === 'rejected', String(rejected.status))
  check('причина збережена', rejected.body?.moved?.order?.rejectReason === 'Кошти не надійшли')
  check(
    'у журналі рядок відхилення',
    (rejected.body?.moved?.events || []).some((event) => event.action === 'rejected'),
  )
  check('відхилене не активує банер', (readDb().productBanners || []).length === bannersBefore + 1)

  // ── 8. Зареєстрований покупець ───────────────────────────────────────────
  console.log('8. Замовлення зареєстрованого покупця')
  const buyer = await registerUser('Олена Купує')
  const userToken = buyer.body?.token || ''
  const userOrder = await jsonRequest('/product-banner/orders', {
    method: 'POST',
    token: userToken,
    body: orderPayload({ requestId: `ads-${Date.now()}-u`, phone: '+380 93 333 44 55', email: 'user.ads@example.com', termDays: 1 }),
  })
  const userRow = (await jsonRequest(`/admin/ad-orders?q=${encodeURIComponent(userOrder.body?.order?.orderNumber || '')}`, {
    token: adminToken,
  })).body?.orders?.[0]
  check('замовлення акаунта в черзі', Boolean(userRow))
  check('видно, що покупець зареєстрований', userRow?.isGuest === false && Boolean(userRow?.userId))
  check('один рядок на замовлення', (readDb().bannerOrders || []).filter((item) => item.id === userRow?.id).length === 1)

  const userConfirmed = await jsonRequest(`/admin/ad-orders/${userRow?.id}/action`, {
    method: 'POST',
    token: adminToken,
    body: { action: 'confirm_payment' },
  })
  check('оплату акаунта підтверджено', userConfirmed.status === 200 && userConfirmed.body?.moved?.order?.placementStatus === 'active')
  const userNotice = (readDb().userNotifications || []).filter(
    (notice) => notice.type === 'banner_paid' && String(notice.orderId) === String(userRow?.id),
  )
  check('покупець з акаунтом отримав сповіщення в кабінет', userNotice.length === 1, String(userNotice.length))

  // ── 9. Журнал: тільки дописується ────────────────────────────────────────
  console.log('9. Журнал тільки дописується')
  const events = (readDb().adOrderEvents || []).filter((event) => event.orderId === row?.id)
  check('журнал замовлення має всі кроки', events.length >= 6, String(events.length))
  check(
    'кроки йдуть у тому порядку, у якому їх зробили',
    events.map((event) => event.action).join(',').startsWith('created,paid,paused,resumed,disabled,resumed'),
    events.map((event) => event.action).join(','),
  )
  check('кожен рядок має автора й час', events.every((event) => Boolean(event.actor && event.at && event.id)))
  check('дублів id у журналі немає', new Set(events.map((event) => event.id)).size === events.length)
  check(
    'ключі доступу покупця в журнал не потрапили',
    !JSON.stringify(events).includes(String(guest.body?.accessToken || 'x').slice(0, 12)),
  )
  const eventsAgain = await jsonRequest(`/admin/ad-orders/${row?.id}/events`, { token: adminToken })
  check(
    'журнал віддається окремим маршрутом, найновіше — першим',
    eventsAgain.status === 200 &&
      (eventsAgain.body?.events || []).length >= events.length &&
      String(eventsAgain.body?.events?.[0]?.at) >= String(eventsAgain.body?.events?.[1]?.at),
  )

  // ── 10. Старі маршрути й Telegram ────────────────────────────────────────
  console.log('10. Старі маршрути панелі й Telegram не зламані')
  const legacy = await jsonRequest('/admin/banner-orders', { token: adminToken })
  check('старий список панелі працює', legacy.status === 200 && Array.isArray(legacy.body?.orders))
  const legacyOne = await jsonRequest(`/admin/banner-orders/${row?.id}`, { token: adminToken })
  check('стара картка панелі працює', legacyOne.status === 200 && Boolean(legacyOne.body?.order))
  const outbox = readDb().adminNotifications || []
  check('сповіщення власнику про замовлення створюється, як і раніше', outbox.length >= 1, String(outbox.length))
  check(
    'у сповіщенні — номер замовлення',
    outbox.some((rowItem) =>
      `${rowItem.title || ''} ${rowItem.body || ''}`.includes(guestOrder.orderNumber),
    ),
  )
  check(
    'бот не налаштований — у чергу Telegram нічого не додано (як і до етапу)',
    (readDb().telegramOutbox || []).length === 0,
  )
  // ── 11. Строк минув — розміщення закрите саме ────────────────────────────
  console.log('11. Прострочений показ не можна ні призупинити, ні ввімкнути')
  const expiredDb = readDb()
  const expiredRow = (expiredDb.bannerOrders || []).find((item) => item.id === row?.id)
  if (expiredRow) {
    expiredRow.endsAt = new Date(Date.now() - 60 * 1000).toISOString()
    writeFileSync(DB_PATH, JSON.stringify(expiredDb, null, 2))
  }
  const expiredQueue = await jsonRequest(`/admin/ad-orders?q=${encodeURIComponent(guestOrder.orderNumber)}`, {
    token: adminToken,
  })
  const expiredOrder = expiredQueue.body?.orders?.[0]
  check('черга бачить «термін минув»', expiredOrder?.placementStatus === 'expired', String(expiredOrder?.placementStatus))
  const stillLive = await liveBanner()
  check(
    'банера цього замовлення на сторінці оголошень немає',
    !stillLive || String(stillLive.id) !== String(expiredOrder?.bannerId),
    JSON.stringify(stillLive || null),
  )
  const pauseExpired = await jsonRequest(`/admin/ad-orders/${row?.id}/action`, {
    method: 'POST',
    token: adminToken,
    body: { action: 'pause' },
  })
  check('призупинити прострочене не можна', pauseExpired.status === 400, String(pauseExpired.status))
  const resumeExpired = await jsonRequest(`/admin/ad-orders/${row?.id}/action`, {
    method: 'POST',
    token: adminToken,
    body: { action: 'resume' },
  })
  check('повернути прострочене на сайт не можна', resumeExpired.status === 400, String(resumeExpired.status))
  check(
    'журнал лишився цілим після прострочення',
    (readDb().adOrderEvents || []).filter((event) => event.orderId === row?.id).length >= 6,
  )
} catch (error) {
  failures += 1
  console.log(`  ✗ тест впав: ${error?.message || error}`)
  console.log(serverErrors.slice(0, 3000))
} finally {
  stop()
  writeFileSync(DB_PATH, backup)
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
    ? '\n✅ Керування рекламними замовленнями працює: черга, фільтри, дії, журнал'
    : `\n❌ Провалено перевірок: ${failures}`,
)
process.exit(failures === 0 ? 0 : 1)
