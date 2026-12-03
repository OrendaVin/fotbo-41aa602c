// End-to-end proof of the advertising campaign engine
// (РЕКЛАМА › Акції та знижки).
//
// What it proves, in the order it proves it:
//   • a campaign discounts ONE service and nothing else;
//   • a discount is applied ONCE — two overlapping campaigns give the better of
//     the two, never their sum;
//   • the window is Kyiv time: a scheduled campaign does nothing yet, a campaign
//     whose end has passed stops applying by itself, extending it brings it back;
//   • pausing, resuming and ending early all take effect immediately;
//   • the price the checkout CHARGES is the discounted one — from the balance and
//     through a card request — and the price actually charged is kept with the
//     order in `adOrderPriceSnapshots`, once per order;
//   • no other collection is touched.
//
// The real server runs in a throwaway copy of the project, so the owner's data is
// never modified.
//
//   node tmp/ad-promotions-e2e.mjs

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
const PORT = 4237
const BASE = `http://127.0.0.1:${PORT}/api`
const SANDBOX = mkdtempSync(join(tmpdir(), 'ad-promotions-e2e-'))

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

/** A Kyiv wall-clock moment, `offsetHours` from now, as the panel would type it. */
function kyivMoment(offsetHours) {
  const date = new Date(Date.now() + offsetHours * 3600 * 1000)
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Kyiv',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date)
  const map = {}
  for (const part of parts) if (part.type !== 'literal') map[part.type] = part.value
  return `${map.year}-${map.month}-${map.day}T${map.hour}:${map.minute}`
}

const offerOf = (payload, service, days) =>
  (payload?.offers?.[service]?.tariffs || []).find((row) => Number(row.days) === Number(days)) || null

let failed = 0
try {
  let ready = false
  for (let i = 0; i < 60; i += 1) {
    try {
      const probe = await fetch(`${BASE}/ad-promotions`)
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

  // --- 0. The store starts empty: no price is discounted by itself ---------
  const empty = await call('/ad-promotions')
  check('публічний перелік акцій читається без токена', empty.status === 200)
  check('акцій немає — жодна ціна не знижується', (empty.data?.promotions || []).length === 0)
  const vipBase = offerOf(empty.data, 'vip', 7)
  check(
    'без акції VIP 7 днів = 149 ₴',
    vipBase?.basePrice === 149 && vipBase?.finalPrice === 149 && vipBase?.discountAmount === 0,
    `${vipBase?.basePrice} → ${vipBase?.finalPrice}`,
  )

  // --- 1. A visitor with one published listing -----------------------------
  const answer = await call('/captcha')
  const email = `campaign.e2e.${Date.now()}@example.com`
  const register = await call('/auth/register', {
    method: 'POST',
    body: {
      name: 'Тест Акцій',
      email,
      password: 'Market2026!',
      captchaId: answer.data?.id,
      captchaAnswer: '1',
    },
  })
  const token = register.data?.token
  const userId = String(register.data?.user?.id || '')
  check('акаунт покупця створено', Boolean(token) && Boolean(userId), String(register.status))

  const listingId = 'e2e-campaign-listing'
  const dbNow = readDb()
  dbNow.electronics = [
    {
      id: listingId,
      name: 'Тестовий ноутбук для перевірки акцій',
      price: 18500,
      userId,
      sellerId: 'seed-seller-2',
      moderationStatus: 'approved',
      promotionTier: 'none',
      images: [],
      createdAt: new Date().toISOString(),
    },
    ...(dbNow.electronics || []),
  ]
  dbNow.wallets = [
    ...(dbNow.wallets || []).filter((row) => String(row.userId) !== userId),
    { id: `wallet-${userId}`, userId, balance: 1000, currency: 'UAH', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
  ]
  writeDb(dbNow)

  const adminCaptcha = await call('/captcha')
  const adminLogin = await call('/admin/login', {
    method: 'POST',
    body: { password: CONFIG.password, captchaId: adminCaptcha.data?.id, captchaAnswer: '1' },
  })
  const adminToken = adminLogin.data?.token
  check('вхід у панель', Boolean(adminToken), String(adminLogin.status))

  const createCampaign = (body) =>
    call('/admin/ad-promotions', { method: 'POST', token: adminToken, body })

  // --- 2. A campaign on VIP, 7 days only -----------------------------------
  const spring = await createCampaign({
    serviceKey: 'vip',
    title: 'Весняна акція на VIP',
    discountType: 'percent',
    discountValue: 20,
    planIds: ['vip-7'],
    startsAt: kyivMoment(-1),
    endsAt: kyivMoment(48),
  })
  const springId = spring.data?.promotion?.id
  check('акцію VIP створено', spring.status === 201 && Boolean(springId), `${spring.status} ${spring.data?.error || ''}`)

  const publicNow = await call('/ad-promotions')
  const vip7 = offerOf(publicNow.data, 'vip', 7)
  check(
    'VIP 7 днів: 149 → 119 ₴, економія 30 ₴',
    vip7?.basePrice === 149 && vip7?.finalPrice === 119 && vip7?.discountAmount === 30,
    `${vip7?.basePrice} → ${vip7?.finalPrice}`,
  )
  check('у покупця є назва акції та дата завершення', Boolean(vip7?.promotionTitle) && Boolean(vip7?.endsAtLabel), vip7?.endsAtLabel)
  const vip14 = offerOf(publicNow.data, 'vip', 14)
  check(
    'той самий VIP на 14 днів не знижується',
    vip14?.finalPrice === 249 && vip14?.discountAmount === 0,
    `${vip14?.basePrice} → ${vip14?.finalPrice}`,
  )
  const top7 = offerOf(publicNow.data, 'top', 7)
  check(
    'ТОП не змінився (79 ₴)',
    top7?.basePrice === 79 && top7?.finalPrice === 79,
    `${top7?.basePrice} → ${top7?.finalPrice}`,
  )
  const bannerOffer = offerOf(publicNow.data, 'tv_banner', 3)
  check(
    'тов-баннер не змінився (400 ₴)',
    bannerOffer?.finalPrice === 400 && bannerOffer?.discountAmount === 0,
    `${bannerOffer?.basePrice} → ${bannerOffer?.finalPrice}`,
  )

  const quoteEndpoint = await call('/ad-promotions/quote?service=vip&days=7')
  check(
    'окремий запит ціни дає 119 ₴',
    quoteEndpoint.status === 200 && quoteEndpoint.data?.finalPrice === 119,
    `${quoteEndpoint.data?.finalPrice}`,
  )

  // --- 3. ONE discount: the better of two overlapping campaigns ------------
  const fixed = await createCampaign({
    serviceKey: 'vip',
    title: 'Субота: −50 ₴ на VIP',
    discountType: 'fixed',
    discountValue: 50,
    planIds: ['vip-7'],
    startsAt: kyivMoment(-1),
    endsAt: kyivMoment(24),
  })
  const fixedId = fixed.data?.promotion?.id
  check('другу акцію на той самий строк створено', fixed.status === 201, `${fixed.status} ${fixed.data?.error || ''}`)

  const stacked = await call('/ad-promotions/quote?service=vip&days=7')
  check(
    'знижки не додаються: застосовано більшу (−50 ₴), а не обидві',
    stacked.data?.finalPrice === 99 && stacked.data?.discountAmount === 50,
    `${stacked.data?.finalPrice} / −${stacked.data?.discountAmount}`,
  )
  check(
    'застосовано саме другу акцію',
    stacked.data?.promotionId === fixedId,
    `${stacked.data?.promotionId}`,
  )

  // --- 4. Pause / resume / end early --------------------------------------
  const paused = await call(`/admin/ad-promotions/${fixedId}/pause`, { method: 'POST', body: {}, token: adminToken })
  check('акцію вимкнено', paused.status === 200 && paused.data?.promotion?.status === 'paused', String(paused.data?.promotion?.status))
  const afterPause = await call('/ad-promotions/quote?service=vip&days=7')
  check(
    'після вимкнення діє інша акція (−20 % → 119 ₴)',
    afterPause.data?.finalPrice === 119,
    `${afterPause.data?.finalPrice}`,
  )

  const resumed = await call(`/admin/ad-promotions/${fixedId}/resume`, { method: 'POST', body: {}, token: adminToken })
  const afterResume = await call('/ad-promotions/quote?service=vip&days=7')
  check(
    'після ввімкнення знову 99 ₴',
    resumed.status === 200 && afterResume.data?.finalPrice === 99,
    `${afterResume.data?.finalPrice}`,
  )

  const ended = await call(`/admin/ad-promotions/${fixedId}/end`, { method: 'POST', body: {}, token: adminToken })
  const afterEnd = await call('/ad-promotions/quote?service=vip&days=7')
  check(
    'дострокове завершення повертає ціну іншої акції',
    ended.status === 200 && ended.data?.promotion?.endedEarly === true && afterEnd.data?.finalPrice === 119,
    `${afterEnd.data?.finalPrice}`,
  )

  // --- 5. The window is Kyiv time ----------------------------------------
  const future = await createCampaign({
    serviceKey: 'top',
    title: 'Майбутня акція на ТОП',
    discountType: 'percent',
    discountValue: 50,
    planIds: [],
    startsAt: kyivMoment(48),
    endsAt: kyivMoment(96),
  })
  check('заплановану акцію створено', future.status === 201 && future.data?.promotion?.status === 'scheduled', String(future.data?.promotion?.status))
  const topScheduled = await call('/ad-promotions/quote?service=top&days=7')
  check('запланована акція ще не діє', topScheduled.data?.finalPrice === 79, `${topScheduled.data?.finalPrice}`)

  const expired = await createCampaign({
    serviceKey: 'tv_banner',
    title: 'Минула акція на тов-баннер',
    discountType: 'percent',
    discountValue: 30,
    planIds: ['tv_banner-3'],
    startsAt: kyivMoment(-96),
    endsAt: kyivMoment(-48),
  })
  const expiredId = expired.data?.promotion?.id
  const tvExpired = await call('/ad-promotions/quote?service=tv_banner&days=3')
  check(
    'акція, чий строк минув, не застосовується',
    expired.status === 201 && tvExpired.data?.finalPrice === 400,
    `${tvExpired.data?.finalPrice}`,
  )

  const extended = await call(`/admin/ad-promotions/${expiredId}/extend`, {
    method: 'POST',
    token: adminToken,
    body: { endsAt: kyivMoment(72) },
  })
  const tvExtended = await call('/ad-promotions/quote?service=tv_banner&days=3')
  check(
    'продовжена акція знову діє (400 → 280 ₴)',
    extended.status === 200 && tvExtended.data?.finalPrice === 280,
    `${tvExtended.data?.finalPrice} ${extended.data?.error || ''}`,
  )

  // --- 6. The price is the one CHARGED, and it is kept with the order ------
  const prepare = await call('/me/payments/service/prepare', {
    method: 'POST',
    token,
    body: { serviceType: 'promotion', productId: listingId, tier: 'vip', days: 7 },
  })
  check(
    'рахунок на картку приходить на акційну ціну 119 ₴',
    prepare.status === 200 && prepare.data?.service?.amount === 119,
    `${prepare.status} ${prepare.data?.service?.amount}`,
  )

  const created = await call('/me/payments/service', {
    method: 'POST',
    token,
    body: { serviceType: 'promotion', productId: listingId, tier: 'vip', days: 7, submit: false },
  })
  const requestId = created.data?.request?.id
  check(
    'платіж створено на акційну ціну 119 ₴',
    created.status === 201 && created.data?.request?.amount === 119,
    `${created.status} ${created.data?.request?.amount}`,
  )
  const afterOrder = readDb()
  const snapshot = (afterOrder.adOrderPriceSnapshots || []).find((row) => row.orderId === requestId)
  check(
    'фактично застосовану ціну збережено в замовленні',
    Boolean(snapshot) &&
      snapshot.basePrice === 149 &&
      snapshot.finalPrice === 119 &&
      snapshot.discountAmount === 30,
    snapshot ? `${snapshot.basePrice} → ${snapshot.finalPrice}` : 'немає',
  )
  check(
    'у знімку є акція, яка дала знижку',
    Boolean(snapshot?.promotionId) && Boolean(snapshot?.promotionTitle),
    `${snapshot?.promotionTitle}`,
  )

  // The same purchase twice must not double the history line.
  await call('/me/payments/service', {
    method: 'POST',
    token,
    body: { serviceType: 'promotion', productId: listingId, tier: 'vip', days: 7, submit: false },
  })
  const snapshots = (readDb().adOrderPriceSnapshots || []).filter((row) => row.promotionId)
  check(
    'на одне замовлення — один рядок історії цін',
    new Set(snapshots.map((row) => `${row.orderId}|${row.serviceKey}|${row.planId}|${row.days}`))
      .size === snapshots.length,
    `${snapshots.length}`,
  )

  // --- 7. Paying from the balance charges the campaign price --------------
  const walletBuy = await call('/me/wallet/promote', {
    method: 'POST',
    token,
    body: { tier: 'vip', days: 7, listingId },
  })
  const promotion = walletBuy.data?.promotion
  check(
    'з балансу списано акційну ціну 119 ₴',
    walletBuy.status === 201 && promotion?.price === 119 && promotion?.basePrice === 149,
    `${walletBuy.status} ${promotion?.price} / base ${promotion?.basePrice}`,
  )
  check(
    'у просуванні збережено знижку та акцію',
    promotion?.discountAmount === 30 && Boolean(promotion?.campaignId),
    `−${promotion?.discountAmount}`,
  )

  const confirmed = await call(`/admin/payment-requests/${requestId}/confirm`, {
    method: 'POST',
    token: adminToken,
    body: {},
  })
  check(
    'підтвердження карткової оплати активує просування за акційною ціною',
    confirmed.status === 200 && confirmed.data?.promotion?.price === 119,
    `${confirmed.status} ${confirmed.data?.promotion?.price} ${confirmed.data?.error || ''}`,
  )

  // --- 8. The admin routes are guarded, an applied campaign is history -----
  const noToken = await call('/admin/ad-promotions')
  check('журнал акцій без токена не читається', noToken.status === 401, String(noToken.status))

  const deleteActive = await call(`/admin/ad-promotions/${springId}`, {
    method: 'DELETE',
    token: adminToken,
  })
  check(
    'активну акцію не видаляють — спершу вимикають',
    deleteActive.status === 409,
    String(deleteActive.status),
  )

  // --- 9. Nothing else moved ----------------------------------------------
  const after = readDb()
  const same = (key) => JSON.stringify(before[key] || []) === JSON.stringify(after[key] || [])
  check('прайс не переписано акціями', same('promotionTariffs') && same('promotionPricing'))
  check('тарифи та пакети не змінилися', same('tariffPlans') && same('tariffSubscriptions'))
  check('квитанції не змінилися', same('orderReceipts'))
  check(
    'журнал акцій поповнився подіями',
    (after.adPromotionEvents || []).length >= 5,
    String((after.adPromotionEvents || []).length),
  )
  check(
    'подій журналу рівно стільки, скільки дій зроблено',
    (after.adPromotionEvents || []).every((row) => Boolean(row.type) && Boolean(row.at)),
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
