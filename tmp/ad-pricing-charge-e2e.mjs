// End-to-end proof that ONE price list rules the money:
// a price saved through the admin API (РЕКЛАМА › Ціни та тарифи) is the price
// the checkout quotes, a term that is switched off cannot be bought, a duplicate
// term is refused, and no other collection is touched.
//
// The real server runs in a throwaway copy of the project, so the owner's data
// is never modified.
//
//   node tmp/ad-pricing-charge-e2e.mjs

import { spawn } from 'child_process'
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'fs'
import { tmpdir } from 'os'
import { dirname, join, resolve } from 'path'
import { fileURLToPath } from 'url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const PORT = 4231
const BASE = `http://127.0.0.1:${PORT}/api`
const SANDBOX = mkdtempSync(join(tmpdir(), 'ad-pricing-e2e-'))

for (const name of ['server.js', 'db.json', 'admin.config.json', '.session-secret']) {
  if (existsSync(join(ROOT, name))) cpSync(join(ROOT, name), join(SANDBOX, name))
}
for (const name of readdirSync(ROOT)) {
  if (!/^server[-.].*\.js$/.test(name)) continue
  cpSync(join(ROOT, name), join(SANDBOX, name))
}
cpSync(join(ROOT, 'src'), join(SANDBOX, 'src'), { recursive: true })
mkdirSync(join(SANDBOX, 'public', 'uploads'), { recursive: true })
mkdirSync(join(SANDBOX, 'storage', 'receipts'), { recursive: true })
symlinkSync(join(ROOT, 'node_modules'), join(SANDBOX, 'node_modules'), 'dir')

const CONFIG = JSON.parse(readFileSync(join(SANDBOX, 'admin.config.json'), 'utf8'))
const DB_PATH = join(SANDBOX, 'db.json')
const readDb = () => JSON.parse(readFileSync(DB_PATH, 'utf8'))
const writeDb = (db) => writeFileSync(DB_PATH, JSON.stringify(db, null, 2))

const server = spawn(process.execPath, ['server.js'], {
  cwd: SANDBOX,
  env: { ...process.env, PORT: String(PORT), TELEGRAM_DISABLE: '1' },
  stdio: ['ignore', 'pipe', 'pipe'],
})
server.stderr.on('data', (chunk) => process.stderr.write(chunk))

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function call(path, { method = 'GET', body, token } = {}) {
  const response = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  const data = await response.json().catch(() => null)
  return { status: response.status, data }
}

const results = []
const check = (name, ok, detail = '') => {
  results.push({ name, ok })
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`)
}

const priceOf = (state, code, days) =>
  (state?.tariffs || []).find((row) => row.serviceCode === code && row.days === days)?.price

let failed = 0
try {
  let ready = false
  for (let i = 0; i < 60; i += 1) {
    try {
      const probe = await fetch(`${BASE}/promotion-pricing`)
      if (probe.ok) {
        ready = true
        break
      }
    } catch {
      /* not yet */
    }
    await sleep(300)
  }
  if (!ready) throw new Error('server did not start')

  const before = readDb()

  // --- 1. The list the whole site reads ------------------------------------
  const publicList = await call('/promotion-pricing')
  const state = publicList.data
  check('публічний прайс читається без токена', publicList.status === 200)
  check('шість послуг', (state?.services || []).length === 6, String((state?.services || []).length))
  const keys = (state?.tariffs || []).map((row) => `${row.serviceCode}|${row.days}`)
  check('жодного дубля «послуга + строк»', new Set(keys).size === keys.length)
  const tv = (state?.tariffs || [])
    .filter((row) => row.serviceCode === 'tv_banner')
    .map((row) => row.days)
  check(
    'тов-баннер: 1, 2, 3, 4, 5, 15 і 30 днів',
    JSON.stringify(tv) === JSON.stringify([1, 2, 3, 4, 5, 15, 30]),
    tv.join(','),
  )
  check('VIP 7 днів = 149 ₴', priceOf(state, 'vip', 7) === 149, String(priceOf(state, 'vip', 7)))

  // --- 2. A visitor with one published listing -----------------------------
  const answer = await call('/captcha')
  const email = `pricing.e2e.${Date.now()}@example.com`
  const register = await call('/auth/register', {
    method: 'POST',
    body: {
      name: 'Тест Прайсу',
      email,
      password: 'Market2026!',
      captchaId: answer.data?.id,
      captchaAnswer: '1',
    },
  })
  const token = register.data?.token
  const userId = String(register.data?.user?.id || '')
  check('акаунт покупця створено', Boolean(token) && Boolean(userId), String(register.status))

  const listingId = 'e2e-pricing-listing'
  const dbNow = readDb()
  dbNow.electronics = [
    {
      id: listingId,
      name: 'Тестовий смартфон для перевірки цін',
      price: 5200,
      userId,
      sellerId: 'seed-seller-2',
      moderationStatus: 'approved',
      promotionTier: 'none',
      images: [],
      createdAt: new Date().toISOString(),
    },
    ...(dbNow.electronics || []),
  ]
  writeDb(dbNow)

  // A fresh captcha: the one used for the registration is spent.
  const adminCaptcha = await call('/captcha')
  const adminLogin = await call('/admin/login', {
    method: 'POST',
    body: {
      password: CONFIG.password,
      captchaId: adminCaptcha.data?.id,
      captchaAnswer: '1',
    },
  })
  const adminToken = adminLogin.data?.token
  check(
    'вхід у панель',
    Boolean(adminToken),
    `${adminLogin.status} ${JSON.stringify(adminLogin.data).slice(0, 120)}`,
  )

  // --- 3. The price the checkout quotes comes from the panel ---------------
  const quoteBefore = await call('/me/payments/service/prepare', {
    method: 'POST',
    token,
    body: { serviceType: 'promotion', productId: listingId, tier: 'vip', days: 7 },
  })
  check(
    'до зміни ціни: рахунок на 149 ₴',
    quoteBefore.status === 200 && quoteBefore.data?.service?.amount === 149,
    `${quoteBefore.status} ${quoteBefore.data?.service?.amount}`,
  )

  const saved = await call('/admin/promotion-pricing/vip', {
    method: 'PATCH',
    token: adminToken,
    body: {
      enabled: true,
      tariffs: [
        { days: 3, price: 79, active: true },
        { days: 7, price: 111, active: true },
        { days: 14, price: 249, active: true },
        { days: 30, price: 449, active: true },
      ],
    },
  })
  check('панель зберігає нову ціну VIP 7 днів', saved.status === 200, String(saved.status))

  const afterSave = await call('/promotion-pricing')
  check('нова ціна у публічному прайсі', priceOf(afterSave.data, 'vip', 7) === 111, String(priceOf(afterSave.data, 'vip', 7)))
  check(
    'інші послуги не змінилися',
    priceOf(afterSave.data, 'top', 7) === 79 && priceOf(afterSave.data, 'tv_banner', 3) === 400,
    `top=${priceOf(afterSave.data, 'top', 7)} tv3=${priceOf(afterSave.data, 'tv_banner', 3)}`,
  )

  const quoteAfter = await call('/me/payments/service/prepare', {
    method: 'POST',
    token,
    body: { serviceType: 'promotion', productId: listingId, tier: 'vip', days: 7 },
  })
  check(
    'після зміни ціни рахунок на 111 ₴',
    quoteAfter.status === 200 && quoteAfter.data?.service?.amount === 111,
    `${quoteAfter.status} ${quoteAfter.data?.service?.amount}`,
  )

  // --- 4. A term switched off cannot be bought -----------------------------
  await call('/admin/promotion-pricing/vip', {
    method: 'PATCH',
    token: adminToken,
    body: {
      enabled: true,
      tariffs: [
        { days: 3, price: 79, active: true },
        { days: 7, price: 111, active: false },
        { days: 14, price: 249, active: true },
        { days: 30, price: 449, active: true },
      ],
    },
  })
  const offQuote = await call('/me/payments/service/prepare', {
    method: 'POST',
    token,
    body: { serviceType: 'promotion', productId: listingId, tier: 'vip', days: 7 },
  })
  check('вимкнений строк не продається', offQuote.status === 400, `${offQuote.status} ${offQuote.data?.error || ''}`)

  // --- 5. No duplicate term, no forbidden tов-баннер term ------------------
  const duplicate = await call('/admin/promotion-pricing/vip', {
    method: 'PATCH',
    token: adminToken,
    body: {
      enabled: true,
      tariffs: [
        { days: 7, price: 111, active: true },
        { days: 7, price: 90, active: true },
      ],
    },
  })
  check('дубль строку відхилено', duplicate.status === 400, `${duplicate.status} ${duplicate.data?.error || ''}`)

  const badTv = await call('/admin/promotion-pricing/tv_banner', {
    method: 'PATCH',
    token: adminToken,
    body: { enabled: true, tariffs: [{ days: 7, price: 200, active: true }] },
  })
  check('тов-баннер не продається на 7 днів', badTv.status === 400, `${badTv.status} ${badTv.data?.error || ''}`)

  const tvPrice = await call('/admin/promotion-pricing/tv_banner', {
    method: 'PATCH',
    token: adminToken,
    body: {
      enabled: true,
      tariffs: [
        { days: 1, price: 150, active: true },
        { days: 2, price: 280, active: true },
        { days: 3, price: 555, active: true },
        { days: 4, price: 520, active: true },
        { days: 5, price: 640, active: true },
        { days: 15, price: 1700, active: true },
        { days: 30, price: 3200, active: true },
      ],
    },
  })
  check('ціна тов-баннера на 3 дні змінюється', tvPrice.status === 200 && priceOf(tvPrice.data, 'tv_banner', 3) === 555, String(priceOf(tvPrice.data, 'tv_banner', 3)))
  check(
    'сім строків тов-баннера лишилися',
    (tvPrice.data?.tariffs || []).filter((row) => row.serviceCode === 'tv_banner').length === 7,
    String((tvPrice.data?.tariffs || []).filter((row) => row.serviceCode === 'tv_banner').length),
  )

  // --- 6. Nothing else in the database moved -------------------------------
  const after = readDb()
  const same = (key) => JSON.stringify(before[key] || []) === JSON.stringify(after[key] || [])
  check('замовлення не змінилися', same('tariffOrders'))
  check('квитанції та платежі не змінилися', same('paymentRequests') && same('orderReceipts'))
  check('підписки та пакети не змінилися', same('tariffSubscriptions') && same('tariffPlans'))
  check('наявні просування не змінилися', same('promotions') && same('promotionAllocations'))
  check('прайс записався у дві колекції', after.promotionPricing?.length === 6 && after.promotionTariffs?.length === 27)
  check(
    'журнал змін цін поповнився',
    (after.promotionPriceHistory || []).length > 0,
    String((after.promotionPriceHistory || []).length),
  )
  check(
    'журнал не має дублів «послуга + строк» на один момент',
    new Set(
      (after.promotionPriceHistory || []).map(
        (row) => `${row.serviceCode}|${row.days}|${row.oldPrice}|${row.newPrice}`,
      ),
    ).size === (after.promotionPriceHistory || []).length,
  )
} catch (error) {
  failed = 1
  console.log(`FAIL  ${error.message}`)
} finally {
  server.kill('SIGTERM')
  rmSync(SANDBOX, { recursive: true, force: true })
}

const passed = results.filter((row) => row.ok).length
console.log(`\n${passed}/${results.length} перевірок пройдено`)
process.exit(failed || passed !== results.length ? 1 : 0)
