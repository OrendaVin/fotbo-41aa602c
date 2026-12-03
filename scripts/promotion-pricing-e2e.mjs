// End-to-end check of the LIVE ADVERTISING PRICES, against the REAL server.
//
//   node scripts/promotion-pricing-e2e.mjs
//
// It walks the whole path the price list has to travel, in one run:
//
//   1. the public price list answers, with every length of VIP and ТОП;
//   2. the owner changes ONE price in one service (VIP, 7 днів → 199 ₴) and the
//      other lengths and the other five services do not move;
//   3. the receipt the seller sees is priced from that list — the amount in the
//      browser's request is ignored, so a request cannot name its own price;
//   4. a different LENGTH is charged its own price («VIP, 14 днів» → 249 ₴) and
//      the term recorded on the payment is that length;
//   5. a length the owner switched off cannot be bought at all;
//   6. a duplicate tariff is refused — the pair (service, days) is unique;
//   7. the «тов-баннер» keeps its seven fixed lengths, 1 / 2 / 3 / 4 / 5 / 15 / 30;
//   8. the same rule the browser uses (`tierQuote`) answers what the server
//      charges, so a seller is never quoted one amount and charged another.
//
// db.json is copied before the run and put back afterwards, so no test price
// survives it. The server runs with the Telegram clock switched off: a test does
// not send messages.
import { spawn } from 'child_process'
import { readFileSync, writeFileSync, renameSync } from 'fs'

import { normalizePricingState } from '../src/lib/promotionPricing.js'
import { normalizePromotionSettings } from '../src/lib/promotions.js'
import { tierQuote, tierOffers } from '../src/lib/tierPricing.js'

const PORT = process.env.E2E_PORT || 4137
const BASE = `http://127.0.0.1:${PORT}`
const DB_PATH = 'db.json'
const backup = readFileSync(DB_PATH, 'utf8')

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

async function waitForServer(attempts = 60) {
  for (let i = 0; i < attempts; i += 1) {
    try {
      const response = await fetch(`${BASE}/api/promotion-pricing`)
      if (response.ok) return true
    } catch {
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

const register = async (name) => {
  const response = await fetch(`${BASE}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name,
      email: `pricing.${Date.now()}.${Math.random().toString(16).slice(2, 6)}@example.com`,
      password: 'MarketTest2026',
      phone: '+380 (67) 123 45 67',
      captchaId: await captchaId(),
      captchaAnswer: '1',
    }),
  })
  return { status: response.status, body: await response.json().catch(() => null) }
}

/** The price of one tariff in the public list, or null. */
const priceOf = (data, code, days) =>
  (data?.tariffs || []).find((row) => row.serviceCode === code && Number(row.days) === Number(days))
    ?.price ?? null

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
  const adminToken = login.body?.token
  check('власник увійшов у панель', Boolean(adminToken), JSON.stringify(login.body).slice(0, 200))

  // ---------------------------------------------------------------------
  console.log('1. Публічний прайс')
  // ---------------------------------------------------------------------
  let pricing = await jsonRequest('/promotion-pricing')
  check('GET /api/promotion-pricing → 200', pricing.status === 200, String(pricing.status))
  const data = pricing.body
  check('шість рекламних послуг', (data?.services || []).length === 6, String((data?.services || []).length))
  check(
    'VIP продається на 3 / 7 / 14 / 30 днів',
    ['3', '7', '14', '30'].every((days) => priceOf(data, 'vip', days) !== null),
    JSON.stringify((data?.tariffs || []).filter((row) => row.serviceCode === 'vip').map((row) => row.days)),
  )
  const tvDays = (data?.tariffs || [])
    .filter((row) => row.serviceCode === 'tv_banner')
    .map((row) => Number(row.days))
    .sort((a, b) => a - b)
  check(
    'тов-баннер має рівно 1 / 2 / 3 / 4 / 5 / 15 / 30 днів',
    JSON.stringify(tvDays) === JSON.stringify([1, 2, 3, 4, 5, 15, 30]),
    JSON.stringify(tvDays),
  )

  // ---------------------------------------------------------------------
  console.log('2. Власник змінює одну ціну')
  // ---------------------------------------------------------------------
  const vipRows = (data.tariffs || [])
    .filter((row) => row.serviceCode === 'vip')
    .map((row) => ({ days: row.days, price: row.price, active: row.active }))
  const topBefore = priceOf(data, 'top', 7)
  const vipThreeBefore = priceOf(data, 'vip', 3)

  const saved = await jsonRequest('/admin/promotion-pricing/vip', {
    method: 'PATCH',
    token: adminToken,
    body: { tariffs: vipRows.map((row) => (row.days === 7 ? { ...row, price: 199 } : row)) },
  })
  check('PATCH однієї послуги → 200', saved.status === 200, JSON.stringify(saved.body).slice(0, 200))
  check('VIP, 7 днів → 199 ₴', priceOf(saved.body, 'vip', 7) === 199, String(priceOf(saved.body, 'vip', 7)))
  check(
    'інші терміни VIP не змінились',
    priceOf(saved.body, 'vip', 3) === vipThreeBefore,
    `${priceOf(saved.body, 'vip', 3)} vs ${vipThreeBefore}`,
  )
  check(
    'ціни ТОП не змінились',
    priceOf(saved.body, 'top', 7) === topBefore,
    `${priceOf(saved.body, 'top', 7)} vs ${topBefore}`,
  )

  const publicAfter = (await jsonRequest('/promotion-pricing')).body
  check('публічне читання бачить нову ціну', priceOf(publicAfter, 'vip', 7) === 199, String(priceOf(publicAfter, 'vip', 7)))

  // ---------------------------------------------------------------------
  console.log('3. Квитанція продавця — ціна з прайсу, не з запиту')
  // ---------------------------------------------------------------------
  const seller = await register('Тест Ціни')
  const sellerToken = seller.body?.token
  check('акаунт продавця створено', Boolean(sellerToken), JSON.stringify(seller.body).slice(0, 200))

  // A shop with one published listing, written straight into the test database
  // (the run restores db.json afterwards). Buying a real promotion requires a
  // listing that is already on the storefront.
  const db = readDbFile()
  const shopId = `e2e-shop-${Date.now()}`
  const listingId = `e2e-listing-${Date.now()}`
  db.sellers = [
    ...(db.sellers || []),
    {
      id: shopId,
      userId: String(seller.body?.user?.id || ''),
      name: 'Тест Ціни',
      slug: `e2e-shop-${Date.now()}`,
      status: 'active',
      createdAt: new Date().toISOString(),
    },
  ]
  db.electronics = [
    {
      id: listingId,
      name: 'Тестовий товар для перевірки цін',
      price: 1000,
      categoryId: '3',
      city: 'Київ',
      sellerId: shopId,
      createdAt: new Date().toISOString(),
    },
    ...(db.electronics || []),
  ]
  writeDbFile(db)

  const prepareVip7 = await jsonRequest('/me/payments/service/prepare', {
    method: 'POST',
    token: sellerToken,
    // A price in the body is IGNORED on purpose — the server must charge its own.
    body: { serviceType: 'promotion', productId: listingId, tier: 'vip', days: 7, amount: 1, price: 1 },
  })
  const service7 = prepareVip7.body?.service
  check('оплату підготовлено', prepareVip7.status === 200, JSON.stringify(prepareVip7.body).slice(0, 250))
  check('сума — нова ціна прайсу (199 ₴)', Number(service7?.amount) === 199, String(service7?.amount))
  check('термін — обраний (7 днів)', Number(service7?.durationDays) === 7, String(service7?.durationDays))

  // ---------------------------------------------------------------------
  console.log('4. Інший термін — інша ціна')
  // ---------------------------------------------------------------------
  const prepareVip14 = await jsonRequest('/me/payments/service/prepare', {
    method: 'POST',
    token: sellerToken,
    body: { serviceType: 'promotion', productId: listingId, tier: 'vip', days: 14 },
  })
  const service14 = prepareVip14.body?.service
  check('VIP, 14 днів → 249 ₴', Number(service14?.amount) === 249, String(service14?.amount))
  check('VIP, 14 днів → термін 14', Number(service14?.durationDays) === 14, String(service14?.durationDays))
  check(
    'термін записано в призначенні платежу',
    String(service14?.durationDays) === '14',
    String(service14?.durationDays),
  )

  const created = await jsonRequest('/me/payments/service', {
    method: 'POST',
    token: sellerToken,
    body: { serviceType: 'promotion', productId: listingId, tier: 'vip', days: 14, submit: false },
  })
  const request = created.body?.request
  check('заявку створено без оплати', created.status === 201, String(created.status))
  check('заявка: сума 249 ₴', Number(request?.amount) === 249, String(request?.amount))
  check('заявка: термін 14 днів', Number(request?.days) === 14, String(request?.days))

  // The same purchase through the /me/wallet/promote route (the balance pays
  // first, a card request opens when it is short). A seller with an empty wallet
  // gets the card request — priced and timed by the same price list.
  const walletBuy = await jsonRequest('/me/wallet/promote', {
    method: 'POST',
    token: sellerToken,
    body: { listingId, tier: 'vip', days: 14 },
  })
  check(
    'баланс: короткий баланс → картка (202)',
    walletBuy.status === 202 && Boolean(walletBuy.body?.request),
    `${walletBuy.status} ${JSON.stringify(walletBuy.body).slice(0, 160)}`,
  )
  check('баланс: сума 249 ₴', Number(walletBuy.body?.request?.amount) === 249, String(walletBuy.body?.request?.amount))
  check('баланс: термін 14 днів', Number(walletBuy.body?.request?.days) === 14, String(walletBuy.body?.request?.days))

  // ---------------------------------------------------------------------
  console.log('5. Вимкнений тариф купити не можна')
  // ---------------------------------------------------------------------
  const disable30 = await jsonRequest('/admin/promotion-pricing/vip', {
    method: 'PATCH',
    token: adminToken,
    body: {
      tariffs: vipRows.map((row) => ({
        days: row.days,
        price: row.days === 7 ? 199 : row.price,
        active: row.days !== 30,
      })),
    },
  })
  check('тариф VIP, 30 днів вимкнено', disable30.status === 200, JSON.stringify(disable30.body).slice(0, 200))

  const prepareOff = await jsonRequest('/me/payments/service/prepare', {
    method: 'POST',
    token: sellerToken,
    body: { serviceType: 'promotion', productId: listingId, tier: 'vip', days: 30 },
  })
  check('вимкнений термін → відмова', prepareOff.status === 400, String(prepareOff.status))
  check('відмова пояснює причину', /не продається/i.test(String(prepareOff.body?.error || '')), String(prepareOff.body?.error))

  const prepare7Still = await jsonRequest('/me/payments/service/prepare', {
    method: 'POST',
    token: sellerToken,
    body: { serviceType: 'promotion', productId: listingId, tier: 'vip', days: 7 },
  })
  check('інші терміни далі продаються', prepare7Still.status === 200 && Number(prepare7Still.body?.service?.amount) === 199, String(prepare7Still.body?.service?.amount))

  // ---------------------------------------------------------------------
  console.log('6. Дубль тарифу — відмова')
  // ---------------------------------------------------------------------
  const duplicate = await jsonRequest('/admin/promotion-pricing/vip', {
    method: 'PATCH',
    token: adminToken,
    body: {
      tariffs: [
        { days: 7, price: 199, active: true },
        { days: 7, price: 250, active: true },
      ],
    },
  })
  check('два тарифи на один термін → 400', duplicate.status === 400, String(duplicate.status))
  check('у базі досі один тариф на 7 днів', (() => {
    const rows = (readDbFile().promotionTariffs || []).filter(
      (row) => row.serviceCode === 'vip' && Number(row.days) === 7,
    )
    return rows.length === 1
  })())

  // ---------------------------------------------------------------------
  console.log('7. Браузер і сервер рахуюють однаково')
  // ---------------------------------------------------------------------
  const livePricing = await jsonRequest('/promotion-pricing')
  const settings = normalizePromotionSettings(
    (readDbFile().promotionSettings || [])[0] || {},
  )
  const state = normalizePricingState(
    { services: livePricing.body?.services || [], tariffs: livePricing.body?.tariffs || [] },
    { fillDefaults: false },
  )
  const offer = tierOffers(settings, state).find((row) => row.id === 'vip')
  check(
    'форма показує лише активні терміни VIP (3 з 4 — 30 днів вимкнено)',
    (offer?.tariffs || []).length === 3 &&
      !(offer?.tariffs || []).some((row) => row.days === 30),
    JSON.stringify((offer?.tariffs || []).map((row) => row.days)),
  )
  const quote14 = tierQuote(settings, state, 'vip', 14)
  const server14 = await jsonRequest('/me/payments/service/prepare', {
    method: 'POST',
    token: sellerToken,
    body: { serviceType: 'promotion', productId: listingId, tier: 'vip', days: 14 },
  })
  check(
    'ціна у формі = ціна на сервері (14 днів)',
    Number(quote14?.price) === Number(server14.body?.service?.amount),
    `${quote14?.price} vs ${server14.body?.service?.amount}`,
  )

  // ---------------------------------------------------------------------
  console.log('8. Інші розділи сайту живі')
  // ---------------------------------------------------------------------
  for (const path of ['/home', '/categories', '/promotion-settings']) {
    const response = await jsonRequest(path)
    check(`${path} → 200`, response.status === 200, String(response.status))
  }
} finally {
  stop()
  writeFileSync(`${DB_PATH}.restore-tmp`, backup)
  renameSync(`${DB_PATH}.restore-tmp`, DB_PATH)
  await sleep(200)
}

console.log(failures === 0 ? '\nУсі перевірки пройдено.' : `\nПровалено перевірок: ${failures}`)
process.exit(failures === 0 ? 0 : 1)
