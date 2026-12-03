/* Купівля «Тов-баннера» від першого кліка до кінця оплаченого строку —
 * наскрізна перевірка проти СПРАВЖНЬОГО сервера й справжніх сервісів сайту.
 *
 *   node scripts/banner-order-e2e.mjs
 *
 * Сценарій іде тим самим шляхом, що й живий покупець, і після кожного кроку
 * питає СЕРВЕР, а не власну памʼять. Виклики йдуть через
 * src/services/bannerOrdersApi.js та src/services/authApi.js — тобто через той
 * самий код, який кличуть форма замовлення, сторінка оплати, кабінет і панель.
 * Браузерні можливості (localStorage для сесії відвідувача) підставлені
 * маленькою заглушкою: для сервісів це невидимо.
 *
 * ЩО ПЕРЕВІРЯЄТЬСЯ:
 *
 *   1. прайс: строки 1, 2, 3, 4, 5, 15, 30 продаються за цінами з
 *      РЕКЛАМА › Ціни та тарифи (звіряємо з promotionTariffs, не з константою);
 *   2. ГОСТЬ купує без жодного акаунта: номер, сума з прайса, ключ доступу,
 *      пошук замовлення номером і телефоном або поштою;
 *   3. неоплачене замовлення НІЧОГО не показує — ні до квитанції, ні після неї;
 *   4. панель бачить замовлення так, як його бачить власник (дані замовника,
 *      обидва малюнки, посилання, строк, сума, стан оплати);
 *   5. підтвердження оплати активує банер рівно на куплений строк, і саме він
 *      зʼявляється на сторінці оголошення;
 *   6. ЗАРЕЄСТРОВАНИЙ покупець купує через свою сесію, бачить замовлення в
 *      кабінеті (ціна, стан, дата завершення), і його оплата теж активує банер;
 *   7. коли строк минає, замовлення саме стає «термін минув», банер зникає зі
 *      сторінки оголошення, а покупець отримує одне повідомлення — не два;
 *   8. ніде немає дублів: одне замовлення — один банер, один номер — один рядок,
 *      а ключ доступу гостя не лежить у базі відкритим текстом.
 *
 * db.json копіюється перед запуском і повертається назад після нього, тому
 * жодне тестове замовлення не лишається в базі. Завантажені під час тесту
 * зображення й квитанції прибираються — чужі файли не зачіпаються. Сервер
 * стартує з вимкненим Telegram: тест не надсилає повідомлень.
 */
import { spawn } from 'child_process'
import { existsSync, readFileSync, readdirSync, renameSync, unlinkSync, writeFileSync } from 'fs'
import { build } from 'esbuild'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(ROOT)

const PORT = process.env.E2E_PORT || 4193
const BASE = `http://127.0.0.1:${PORT}`
const DB_PATH = 'db.json'
const backup = existsSync(DB_PATH) ? readFileSync(DB_PATH, 'utf8') : '{"{}":[]}'
const config = JSON.parse(readFileSync('admin.config.json', 'utf8'))
const DAY = 24 * 60 * 60 * 1000

const DESKTOP_PHOTO = 'public/uploads/1794154690737-e4860fd7.jpg'
const MOBILE_PHOTO = 'public/uploads/1794154711606-6f2388e3.jpg'
const RECEIPT_PHOTO = 'public/uploads/1795540446614-1920b6b2.png'

/** Знімок диска до запуску: тест прибирає лише СВОЇ файли. */
const uploadsBefore = existsSync('public/uploads') ? readdirSync('public/uploads') : []
const receiptsBefore = existsSync('storage/receipts') ? readdirSync('storage/receipts') : []
const baselineBanners = (JSON.parse(backup).productBanners || []).length

let failures = 0
let section = ''
const check = (name, ok, extra = '') => {
  if (ok) {
    console.log(`  ✓ ${name}`)
    return
  }
  failures += 1
  console.log(`  ✗ ${name}${extra ? ` — ${extra}` : ''}`)
}
const heading = (title) => {
  section = title
  console.log(`\n${title}`)
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const readDb = () => JSON.parse(readFileSync(DB_PATH, 'utf8'))
const writeDbFile = (db) => {
  const temp = `${DB_PATH}.e2e-tmp`
  writeFileSync(temp, JSON.stringify(db, null, 2))
  renameSync(temp, DB_PATH)
}
const bannersOf = (orderId) =>
  (readDb().productBanners || []).filter((row) => String(row.orderId || '') === String(orderId))
const ordersOf = () => readDb().bannerOrders || []
const money = (value) => Number(value) || 0

// ---------------------------------------------------------------------------
// Сервер
// ---------------------------------------------------------------------------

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
      if ((await fetch(`${BASE}/api/product-banner/offer`)).ok) return true
    } catch {
      /* not up yet */
    }
    await sleep(300)
  }
  return false
}

/** Справжній fetch — потрібен там, де сервіс не має своєї функції. */
const realFetch = globalThis.fetch

const raw = async (path, { method = 'GET', token, body } = {}) => {
  const response = await realFetch(`${BASE}/api${path}`, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  })
  return { status: response.status, body: await response.json().catch(() => null) }
}

// ---------------------------------------------------------------------------
// Сервіси сайту з браузерною заглушкою
// ---------------------------------------------------------------------------

const HARNESS = `
import * as bannerOrders from './src/services/bannerOrdersApi.js'
import * as auth from './src/services/authApi.js'
import { login as adminLogin } from './src/services/api.js'
export { bannerOrders, auth, adminLogin }
`

/** Показати, що покупець уже ввійшов (або вийшов) — як це робить браузер. */
const signedInAs = (token) =>
  token ? globalThis.localStorage.setItem('bp_user_token', token) : globalThis.localStorage.removeItem('bp_user_token')

let services = null

async function loadServices() {
  const dir = mkdtempSync(join(tmpdir(), 'banner-order-e2e-'))
  const bundlePath = join(dir, 'harness.mjs')
  await build({
    stdin: { contents: HARNESS, resolveDir: ROOT, loader: 'js', sourcefile: 'banner-e2e-harness.js' },
    bundle: true,
    format: 'esm',
    platform: 'node',
    target: 'node18',
    packages: 'external',
    outfile: bundlePath,
    logLevel: 'silent',
  })
  return import(pathToFileURL(bundlePath).href)
}

const jpeg = (path, name) => new File([readFileSync(path)], name, { type: 'image/jpeg' })

// ---------------------------------------------------------------------------

try {
  if (!(await waitForServer())) throw new Error(`сервер не піднявся\n${serverErrors.slice(0, 1500)}`)

  // Браузерна памʼять сесії: сервіси читають із неї токен відвідувача, як у
  // справжньому браузері. Це не дані сайту — лише ключ сесії.
  const store = new Map()
  globalThis.localStorage = {
    getItem: (key) => (store.has(String(key)) ? store.get(String(key)) : null),
    setItem: (key, value) => store.set(String(key), String(value)),
    removeItem: (key) => store.delete(String(key)),
    clear: () => store.clear(),
  }

  // Сервіси кличуть «/api/…»; у Node така адреса без origin, тож підставляємо
  // базу. Вхід у панель вимагає капчі — її додає сама заглушка, як це робить
  // екран входу.
  globalThis.fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input.url
    if (url === '/api/admin/login') {
      const { password } = JSON.parse(init?.body || '{}')
      const captcha = await (await realFetch(`${BASE}/api/captcha`)).json()
      return realFetch(`${BASE}/api/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password, captchaId: captcha.id, captchaAnswer: '1' }),
      })
    }
    return realFetch(url.startsWith('/api') ? `${BASE}${url}` : url, init)
  }

  services = await loadServices()
  const { bannerOrders, auth, adminLogin } = services

  // ── 1. Прайс ─────────────────────────────────────────────────────────────
  heading('1. Прайс місця береться з РЕКЛАМА › Ціни та тарифи')
  const offerPayload = await bannerOrders.fetchBannerOffer()
  const offer = offerPayload?.offer || {}
  const terms = offer.terms || []
  const priceList = (readDb().promotionTariffs || [])
    .filter((row) => row.serviceCode === 'tv_banner' && row.active !== false)
    .sort((a, b) => Number(a.days) - Number(b.days))

  check('прайс віддається публічно', terms.length > 0, `${terms.length} строків`)
  check(
    'продаються саме 1, 2, 3, 4, 5, 15 і 30 днів',
    terms.map((row) => Number(row.days)).join(',') === '1,2,3,4,5,15,30',
    terms.map((row) => Number(row.days)).join(','),
  )
  check(
    'кожна ціна в прайсі — та сама, що в РЕКЛАМА › Ціни та тарифи',
    priceList.length === terms.length &&
      terms.every((term) => money(term.basePrice) === money(priceList.find((row) => Number(row.days) === Number(term.days))?.price)),
    priceList.map((row) => `${row.days}:${row.price}`).join(' '),
  )
  check('послуга продається (вимикач увімкнений)', offer.onSale === true)
  check('реквізити оплати — наявні, без другої платіжної системи', Boolean(offerPayload?.payment?.cardNumber))

  const fiveDays = terms.find((row) => Number(row.days) === 5)
  const twoDays = terms.find((row) => Number(row.days) === 2)
  check('строк 5 днів має ціну', money(fiveDays?.finalPrice) > 0, String(fiveDays?.finalPrice))
  check('строк 2 дні має ціну', money(twoDays?.finalPrice) > 0, String(twoDays?.finalPrice))

  // ── 2. Гість купує без акаунта ───────────────────────────────────────────
  heading('2. ГОСТЬ оформлює замовлення без реєстрації')
  signedInAs(null) // жодної сесії — це гість

  const desktopUpload = await bannerOrders.uploadBannerImage(jpeg(DESKTOP_PHOTO, 'banner-desktop.jpg'))
  const mobileUpload = await bannerOrders.uploadBannerImage(jpeg(MOBILE_PHOTO, 'banner-mobile.jpg'))
  check('зображення для ПК завантажено', /^\/uploads\/[\w.-]+$/.test(desktopUpload?.url || ''), desktopUpload?.url)
  check('зображення для телефона завантажено', /^\/uploads\/[\w.-]+$/.test(mobileUpload?.url || ''), mobileUpload?.url)

  const guestRequest = {
    requestId: `e2e-guest-${Date.now()}`,
    customerName: 'ТОВ «Палети Плюс»',
    phone: '+380 (67) 123-45-67',
    email: 'banner.guest@example.com',
    desktopImageUrl: desktopUpload?.url,
    mobileImageUrl: mobileUpload?.url,
    targetUrl: 'https://example.com/promo',
    termDays: 5,
  }
  const guestCreated = await bannerOrders.createBannerOrder(guestRequest)
  const guestOrder = guestCreated?.order || {}
  const guestKey = guestCreated?.accessToken || ''

  check('замовлення створено', /^TBN-\d{6}$/.test(guestOrder.orderNumber || ''), guestOrder?.orderNumber)
  check('ключ доступу гостя видано', guestKey.length > 16)
  check('акаунта не запитано — замовлення без userId', !guestOrder.userId, String(guestOrder.userId))
  check(
    'сума — з прайса, а не з форми',
    money(guestOrder.totalPrice) === money(fiveDays?.finalPrice),
    `${guestOrder?.totalPrice} проти ${fiveDays?.finalPrice}`,
  )
  check('строк записано', Number(guestOrder.termDays) === 5, String(guestOrder?.termDays))
  check(
    'обидва зображення й посилання — у замовленні',
    guestOrder.desktopImageUrl === desktopUpload.url &&
      guestOrder.mobileImageUrl === mobileUpload.url &&
      guestOrder.targetUrl === 'https://example.com/promo',
  )
  check('стан — «Очікує оплати»', guestOrder.status === 'pending_payment', guestOrder?.status)
  check('номер рахунку читається людиною', Boolean(guestOrder.orderNumber))

  const guestCabinet = await raw('/me/banner-orders')
  check('гостю кабінет не потрібен і не відкривається', guestCabinet.status === 401, String(guestCabinet.status))

  const byPhone = await bannerOrders.lookupBannerOrder({
    orderNumber: guestOrder.orderNumber,
    contact: '067 123 45 67',
  })
  check('номер + телефон відкривають замовлення', byPhone?.order?.orderNumber === guestOrder.orderNumber)
  const byEmail = await bannerOrders.lookupBannerOrder({
    orderNumber: `№${guestOrder.orderNumber.toLowerCase()}`,
    contact: 'BANNER.GUEST@EXAMPLE.COM',
  })
  check('номер + пошта (у будь-якому регістрі) теж працюють', byEmail?.order?.orderNumber === guestOrder.orderNumber)
  let strangerRefused = false
  try {
    await bannerOrders.lookupBannerOrder({ orderNumber: guestOrder.orderNumber, contact: '+380 50 000 00 00' })
  } catch (error) {
    strangerRefused = error?.status === 404
  }
  check('чужий контакт замовлення не відкриває', strangerRefused)

  const guestView = await bannerOrders.fetchBannerOrder(guestOrder.orderNumber, byPhone?.accessToken || guestKey)
  check('покупець бачить своє замовлення за ключем', guestView?.order?.orderNumber === guestOrder.orderNumber)
  check('у відповіді є реквізити для оплати', Boolean(guestView?.payment?.cardNumber))

  const duplicate = await bannerOrders.createBannerOrder({ ...guestRequest })
  check(
    'повторна відправка форми не створює друге замовлення',
    duplicate?.order?.orderNumber === guestOrder.orderNumber && duplicate?.reused === true,
    `${duplicate?.order?.orderNumber} reused=${duplicate?.reused}`,
  )
  check(
    'у базі — один рядок на це замовлення',
    ordersOf().filter((row) => row.orderNumber === guestOrder.orderNumber).length === 1,
  )

  // ── 3. Неоплачене замовлення нічого не показує ───────────────────────────
  heading('3. Неоплачене замовлення на сайті не показується')
  const liveBeforePayment = await raw('/product-banner')
  check('місце на сторінці оголошення порожнє', liveBeforePayment.body?.banner === null, JSON.stringify(liveBeforePayment.body?.banner))
  check('банера в базі немає', bannersOf(guestOrder.id).length === 0)
  check(
    'кількість банерів у базі не змінилася',
    (readDb().productBanners || []).length === baselineBanners,
    `${(readDb().productBanners || []).length} проти ${baselineBanners}`,
  )

  const claimed = await bannerOrders.claimBannerPayment(guestOrder.orderNumber, {
    token: guestKey,
    note: 'Переказала з картки',
  })
  check('«я оплатив» переводить замовлення на перевірку', claimed?.order?.paymentState === 'review', claimed?.order?.paymentState)

  const receiptUploaded = await bannerOrders.uploadBannerReceipt(
    guestOrder.orderNumber,
    new File([readFileSync(RECEIPT_PHOTO)], 'receipt.png', { type: 'image/png' }),
    { token: guestKey },
  )
  check('квитанцію прикріплено', receiptUploaded?.order?.hasReceipt === true)
  check('квитанція не в public/ — файл поза сайтом', !existsSync(`public/${receiptUploaded?.order?.receiptFileName || 'x'}`))
  check('після квитанції банер усе ще не створено', bannersOf(guestOrder.id).length === 0)
  const liveAfterReceipt = await raw('/product-banner')
  check('і на сайті досі нічого', liveAfterReceipt.body?.banner === null)

  // ── 4. Панель бачить замовлення ──────────────────────────────────────────
  heading('4. РЕКЛАМА › Замовлення реклами бачить гостьове замовлення')
  await adminLogin(config.password)
  const panel = await bannerOrders.fetchAdminBannerOrders()
  const panelRow = (panel?.orders || []).find((row) => row.orderNumber === guestOrder.orderNumber)
  check('замовлення у списку панелі', Boolean(panelRow))
  check('видно замовника й контакти', panelRow?.customerName === 'ТОВ «Палети Плюс»' && Boolean(panelRow?.phone) && Boolean(panelRow?.email))
  check(
    'видно обидва макети й посилання',
    panelRow?.desktopImageUrl === desktopUpload.url &&
      panelRow?.mobileImageUrl === mobileUpload.url &&
      panelRow?.targetUrl === 'https://example.com/promo',
  )
  check('видно строк, ціну й суму', Number(panelRow?.termDays) === 5 && money(panelRow?.totalPrice) === money(fiveDays.finalPrice))
  check('видно стан оплати — «Квитанція на перевірці»', panelRow?.paymentState === 'review', panelRow?.paymentState)
  check('видно, що квитанція є', panelRow?.hasReceipt === true)
  check('ключ доступу гостя в панель не потрапляє', panelRow && !('accessToken' in panelRow) && !('accessHashes' in panelRow))

  // ── 5. Підтвердження оплати активує банер ────────────────────────────────
  heading('5. Власник підтверджує оплату — банер зʼявляється на куплений строк')
  const confirmedGuest = await bannerOrders.confirmBannerOrderPayment(panelRow.id, 'Кошти надійшли')
  const guestPaidOrder = confirmedGuest?.order || {}
  check('оплату підтверджено', guestPaidOrder.status === 'active', guestPaidOrder?.status)
  check('банер створено й привʼязано до замовлення', Boolean(guestPaidOrder.bannerId))
  check('у банера рівно один рядок', bannersOf(guestOrder.id).length === 1)

  const liveAfterPayment = await raw('/product-banner')
  const liveBanner = liveAfterPayment.body?.banner || null
  check('банер показується на сторінці оголошення', Boolean(liveBanner))
  check('посилання переходу — те, що купив замовник', liveBanner?.linkUrl === 'https://example.com/promo', liveBanner?.linkUrl)
  check('зображення для ПК — своє', liveBanner?.imageDesktopUrl === desktopUpload.url)
  check('зображення для телефона — своє', liveBanner?.imageMobileUrl === mobileUpload.url)
  const guestEnds = new Date(liveBanner?.endsAt || 0).getTime()
  check(
    'строк показу — рівно 5 днів від підтвердження',
    Math.abs(guestEnds - (Date.now() + 5 * DAY)) < 10 * 60 * 1000,
    liveBanner?.endsAt,
  )

  let secondConfirmRefused = false
  try {
    await bannerOrders.confirmBannerOrderPayment(panelRow.id, '')
  } catch (error) {
    secondConfirmRefused = Boolean(error?.message)
  }
  check('повторне підтвердження відхилено', secondConfirmRefused)
  check('дубля банера не зʼявилося', bannersOf(guestOrder.id).length === 1)

  const guestPaidView = await bannerOrders.fetchBannerOrder(guestOrder.orderNumber, guestKey)
  check('покупець бачить «Показується» й дату завершення', guestPaidView?.order?.status === 'active' && Boolean(guestPaidView?.order?.endsAtLabel))

  // ── 6. Зареєстрований покупець ───────────────────────────────────────────
  heading('6. ЗАРЕЄСТРОВАНИЙ покупець купує через свою сесію')
  const captcha = await (await realFetch(`${BASE}/api/captcha`)).json()
  const account = await auth.register({
    name: 'Ірина Замовник',
    login: `banner_e2e_${Date.now().toString(36).slice(-6)}`,
    email: `banner.e2e.${Date.now()}@example.com`,
    phone: '+380 93 333 44 55',
    password: 'MarketTest2026',
    captchaId: captcha.id,
    captchaAnswer: '1',
  })
  const userToken = globalThis.localStorage.getItem('bp_user_token')
  check('акаунт створено й покупець увійшов', Boolean(account?.id))
  check('сесія збережена, як у браузері', Boolean(userToken))

  const userCreated = await bannerOrders.createBannerOrder({
    requestId: `e2e-user-${Date.now()}`,
    customerName: 'Ірина Замовник',
    phone: '+380 93 333 44 55',
    email: account.email,
    desktopImageUrl: desktopUpload.url,
    mobileImageUrl: mobileUpload.url,
    targetUrl: '/catalog',
    termDays: 2,
  })
  const userOrder = userCreated?.order || {}
  check('замовлення від акаунта створено', /^TBN-\d{6}$/.test(userOrder.orderNumber || ''), userOrder?.orderNumber)
  check('замовлення привʼязане до акаунта', String(userOrder.userId) === String(account.id))
  check(
    'сума — з прайса (той самий строк, що обрано)',
    money(userOrder.totalPrice) === money(twoDays?.finalPrice),
    `${userOrder?.totalPrice} проти ${twoDays?.finalPrice}`,
  )
  check('посилання всередині сайту приймається', userOrder.targetUrl === '/catalog', userOrder?.targetUrl)

  const myOrders = await bannerOrders.fetchMyBannerOrders()
  const myRow = (myOrders?.orders || []).find((row) => row.orderNumber === userOrder.orderNumber)
  check('кабінет показує моє замовлення', Boolean(myRow))
  check('кабінет показує ціну й строк', Boolean(myRow?.totalPriceLabel) && Number(myRow?.termDays) === 2)
  check('кабінет показує стан замовлення', myRow?.statusLabel === 'Очікує оплати', myRow?.statusLabel)
  check(
    'у кабінеті — лише власні замовлення, без гостьового',
    (myOrders?.orders || []).every((row) => String(row.userId) === String(account.id)) &&
      !(myOrders?.orders || []).some((row) => row.orderNumber === guestOrder.orderNumber),
  )

  const sessionView = await bannerOrders.fetchBannerOrder(userOrder.orderNumber)
  check('своє замовлення відкривається сесією, без ключа', sessionView?.order?.orderNumber === userOrder.orderNumber)

  signedInAs(null) // вийшли з акаунта — далі перевіряємо, що чужому замовлення не видно
  let noSessionRefused = false
  try {
    await bannerOrders.fetchBannerOrder(userOrder.orderNumber)
  } catch (error) {
    noSessionRefused = error?.status === 403
  }
  check('без сесії й без ключа замовлення закрите', noSessionRefused)

  const userRow = (await bannerOrders.fetchAdminBannerOrders())?.orders?.find(
    (row) => row.orderNumber === userOrder.orderNumber,
  )
  const confirmedUser = await bannerOrders.confirmBannerOrderPayment(userRow?.id, 'Оплата карткою')
  check('оплату акаунта підтверджено', confirmedUser?.order?.status === 'active', confirmedUser?.order?.status)
  check('для замовлення акаунта створено один банер', bannersOf(userOrder.id).length === 1)

  // Повертаємо сесію покупця: вхід у панель її не чіпає, але тест виходив з акаунта.
  signedInAs(userToken)

  // ── 7. Строк минає ───────────────────────────────────────────────────────
  heading('7. Оплачений строк минає — показ і замовлення закриваються самі')
  const userEndsAt = confirmedUser?.order?.endsAt
  check('замовлення акаунта має дату завершення', Boolean(userEndsAt), String(userEndsAt))

  // Час іде: переносимо вікно цього замовлення в минуле (як це зробив би
  // календар) і питаємо сервер, що він тепер думає.
  const past = new Date(Date.now() - 60 * 60 * 1000).toISOString()
  const aged = readDb()
  aged.bannerOrders = (aged.bannerOrders || []).map((row) =>
    String(row.id) === String(userOrder.id)
      ? { ...row, startsAt: new Date(Date.now() - 3 * DAY).toISOString(), endsAt: past }
      : row,
  )
  aged.productBanners = (aged.productBanners || []).map((row) =>
    String(row.orderId || '') === String(userOrder.id) ? { ...row, endsAt: past } : row,
  )
  writeDbFile(aged)

  const panelAfterExpiry = await bannerOrders.fetchAdminBannerOrders()
  const expiredRow = (panelAfterExpiry?.orders || []).find((row) => row.orderNumber === userOrder.orderNumber)
  check('замовлення саме стало «Термін минув»', expiredRow?.status === 'expired', expiredRow?.status)
  const liveAfterExpiry = (await raw('/product-banner')).body?.banner || null
  const userBannerId = confirmedUser?.order?.bannerId || ''
  check(
    'банер цього замовлення вже не показується',
    Boolean(userBannerId) && liveAfterExpiry?.id !== userBannerId,
    `${liveAfterExpiry?.id} / ${userBannerId}`,
  )

  const liveWithOther = (await raw('/product-banner')).body?.banner
  check(
    'інший, ще оплачений банер показується далі',
    liveWithOther?.linkUrl === 'https://example.com/promo',
    String(liveWithOther?.linkUrl),
  )

  signedInAs(userToken)
  const expiredForBuyer = await bannerOrders.fetchMyBannerOrders()
  const expiredMine = (expiredForBuyer?.orders || []).find((row) => row.orderNumber === userOrder.orderNumber)
  check('кабінет показує «Термін минув»', expiredMine?.statusLabel === 'Термін минув', expiredMine?.statusLabel)
  check('кабінет показує дату, до якої показували', Boolean(expiredMine?.endsAtLabel))
  check('днів показу не лишилося', Number(expiredMine?.daysLeft) === 0, String(expiredMine?.daysLeft))

  const notices = (readDb().userNotifications || []).filter(
    (row) => row.type === 'banner_expired' && String(row.userId) === String(account.id),
  )
  check('покупцеві надіслано рівно одне повідомлення про завершення', notices.length === 1, `${notices.length}`)
  await bannerOrders.fetchAdminBannerOrders()
  const noticesAgain = (readDb().userNotifications || []).filter(
    (row) => row.type === 'banner_expired' && String(row.userId) === String(account.id),
  )
  check('повторний погляд у панель не повторює повідомлення', noticesAgain.length === 1, `${noticesAgain.length}`)

  // Тепер минає і другий строк: місце мусить лишитися ПОРОЖНІМ.
  const allAged = readDb()
  allAged.productBanners = (allAged.productBanners || []).map((row) => ({ ...row, endsAt: past }))
  allAged.bannerOrders = (allAged.bannerOrders || []).map((row) =>
    row.paidAt ? { ...row, endsAt: past } : row,
  )
  writeDbFile(allAged)
  check('порожнє місце не заповнюється нічим', (await raw('/product-banner')).body?.banner === null)

  // ── 8. Жодних дублів ─────────────────────────────────────────────────────
  heading('8. Дублів немає: одне замовлення — один банер')
  const finalDb = readDb()
  const confirmedOrders = (finalDb.bannerOrders || []).filter((row) => row.paidAt)
  const banners = finalDb.productBanners || []
  check('банерів рівно стільки, скільки оплачених замовлень', banners.length === confirmedOrders.length, `${banners.length} / ${confirmedOrders.length}`)
  check(
    'на кожне замовлення — щонайбільше один банер',
    new Set(banners.map((row) => String(row.orderId))).size === banners.length,
    JSON.stringify(banners.map((row) => row.orderId)),
  )
  check(
    'неоплачених банерів немає',
    banners.every((row) => confirmedOrders.some((order) => String(order.id) === String(row.orderId))),
  )
  check(
    'номери замовлень унікальні',
    new Set((finalDb.bannerOrders || []).map((row) => row.orderNumber)).size === (finalDb.bannerOrders || []).length,
  )
  check(
    'ключ доступу гостя не лежить у базі відкритим',
    !readFileSync(DB_PATH, 'utf8').includes(guestKey),
  )
  const auditActions = new Set((finalDb.auditLog || []).map((row) => String(row.action || '')))
  check('журнал памʼятає створення замовлення', auditActions.has('banner_order_created'))
  check('журнал памʼятає підтвердження оплати', auditActions.has('banner_order_paid'))
  check('журнал памʼятає завершення строку', auditActions.has('banner_order_expired'))
} catch (error) {
  failures += 1
  console.log(`\n✗ перевірка впала на кроці «${section || 'підготовка'}»: ${error?.message || error}`)
  if (serverErrors) console.log(serverErrors.slice(0, 1500))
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
  if (existsSync('public/uploads')) {
    for (const name of readdirSync('public/uploads')) {
      if (uploadsBefore.includes(name)) continue
      try {
        unlinkSync(`public/uploads/${name}`)
      } catch {
        /* файл уже зник */
      }
    }
  }
}

console.log(
  failures === 0
    ? '\n✅ Наскрізний шлях Тов-баннера пройдено: гість, акаунт, неоплачене, оплачене, строк минув'
    : `\n❌ Провалено перевірок: ${failures}`,
)
process.exit(failures === 0 ? 0 : 1)
