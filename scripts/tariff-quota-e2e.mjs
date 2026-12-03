// End-to-end check of the whole tariff path, against the REAL server.
//
//   node scripts/tariff-quota-e2e.mjs
//
// It registers a throwaway account, opens a shop, approves it the way the panel
// does, and then walks the path a seller walks:
//   two free listings → the third is refused → choose STANDARD → invoice →
//   receipt → the owner confirms → publications credited → publishing works
//   again — plus: deleting a listing never gives its publication back, a second
//   account on the same device inherits the counter, every publication leaves a
//   ledger line, and one order can never be credited twice.
//
// The second half checks where a package's VIP and ТОП go: none of them is ever
// switched on by itself, the seller spends one on the listing he picks, the last
// placement cannot be handed to two listings at once, and a placement in the
// past no longer shows as a tier.
//
// db.json is copied before the run and put back afterwards, so the check can be
// repeated any number of times without leaving test rows behind.
import { spawn } from 'child_process'
import { readFileSync, writeFileSync, readdirSync, unlinkSync, existsSync } from 'fs'

import { listingTier, placementWindow, splitByTier } from '../src/lib/listingTiers.js'

const PORT = process.env.E2E_PORT || 4125
const BASE = `http://127.0.0.1:${PORT}`
const DB_PATH = 'db.json'
const backup = readFileSync(DB_PATH, 'utf8')

// Receipts already on disk before the run — anything newer was uploaded by the
// check itself and is deleted afterwards.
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
  env: { ...process.env, PORT: String(PORT) },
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

const captchaId = async () => {
  const response = await fetch(`${BASE}/api/captcha`)
  const body = await response.json()
  return body.id
}

const readDb = () => JSON.parse(readFileSync(DB_PATH, 'utf8'))
const writeDb = (db) => writeFileSync(DB_PATH, JSON.stringify(db, null, 2))

/** The owner opens shop applications — the panel switch, written the same way. */
function enableSellerRegistration() {
  const db = readDb()
  const rows = Array.isArray(db.authSettings) ? db.authSettings : []
  const index = rows.findIndex((row) => String(row.id) === 'auth')
  if (index === -1) rows.push({ id: 'auth', sellerRegisterEnabled: true })
  else rows[index] = { ...rows[index], sellerRegisterEnabled: true }
  db.authSettings = rows
  writeDb(db)
}

/** The panel approves a shop by writing its status — this is the same change. */
function approveShop(sellerId) {
  const db = readDb()
  const sellers = Array.isArray(db.sellers) ? db.sellers : []
  const index = sellers.findIndex((row) => String(row.id) === String(sellerId))
  if (index === -1) return false
  sellers[index] = { ...sellers[index], status: 'approved' }
  db.sellers = sellers
  writeDb(db)
  return true
}

try {
  if (!(await waitForServer())) {
    console.log('  ✗ сервер не піднявся')
    console.log(serverErrors.slice(0, 1500))
    process.exit(1)
  }

  console.log('Правила VIP і ТОП (чисті функції)')
  {
    const day = 24 * 60 * 60 * 1000
    const past = new Date(Date.now() - 3 * day).toISOString()
    const future = new Date(Date.now() + 3 * day).toISOString()
    check(
      'прострочене розміщення читається як звичайне об’явлення',
      listingTier({ promotionTier: 'vip', promotionExpiresAt: past }) === 'none'
    )
    check(
      'дійсне розміщення читається як VIP',
      listingTier({ promotionTier: 'vip', promotionExpiresAt: future }) === 'vip'
    )
    check('старе поле promotedUntil теж читається', listingTier({ promotedUntil: future }) === 'top')
    const groups = splitByTier([
      { id: 'a', promotionTier: 'vip', promotionExpiresAt: future },
      { id: 'b', promotionTier: 'top', promotionExpiresAt: future },
      { id: 'c' },
      { id: 'd', promotionTier: 'vip', promotionExpiresAt: past },
    ])
    check(
      'головна ділить об’явлення на три ряди',
      groups.vip.length === 1 && groups.top.length === 1 && groups.rest.length === 2,
      `${groups.vip.length}/${groups.top.length}/${groups.rest.length}`
    )
    const live = placementWindow({ promotionTier: 'top', promotionExpiresAt: future }, 7)
    check(
      'дійсне розміщення продовжується, а не починається заново',
      new Date(live.startsAt).getTime() === new Date(future).getTime(),
      live.startsAt
    )
    check('нове розміщення починається зараз', new Date(placementWindow({}, 7).startsAt).getTime() <= Date.now() + 1000)
  }

  console.log('Новий продавець і дві безкоштовні публікації')
  const email = `quota.e2e.${Date.now()}@example.com`
  const registerResponse = await fetch(`${BASE}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Тест Квота',
      email,
      password: 'MarketTest2026',
      phone: '+380 (67) 123 45 67',
      captchaId: await captchaId(),
      captchaAnswer: '1',
    }),
  })
  const account = await registerResponse.json()
  check('акаунт створено', registerResponse.status === 201 && Boolean(account.token), JSON.stringify(account))

  const auth = { Authorization: `Bearer ${account.token}` }

  enableSellerRegistration()
  const sellerResponse = await fetch(`${BASE}/api/seller/register`, {
    method: 'POST',
    headers: { ...auth, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: `Тестовий магазин ${Date.now()}`,
      phone: '+380 (67) 123 45 67',
      city: 'Київ',
      description: 'Магазин для перевірки ліміту публікацій',
      captchaId: await captchaId(),
      captchaAnswer: '1',
    }),
  })
  const shop = await sellerResponse.json()
  check('магазин подано', sellerResponse.status === 201 && Boolean(shop.seller?.id), JSON.stringify(shop))
  check('магазин підтверджено', approveShop(shop.seller.id))

  const publish = (name) =>
    fetch(`${BASE}/api/seller/products`, {
      method: 'POST',
      headers: { ...auth, 'Content-Type': 'application/json', 'x-device-id': `e2e-${account.user.id}` },
      body: JSON.stringify({
        collection: 'boxes',
        name,
        price: 1200,
        description: 'Тестовий опис об’явлення для перевірки ліміту публікацій на сервері.',
        country: 'Україна',
        city: 'Київ',
        images: [],
      }),
    })

  const first = await publish('Тестовий бокс перший')
  const firstBody = await first.json()
  check('перше об’явлення — 201', first.status === 201, JSON.stringify(firstBody).slice(0, 200))
  check('у відповіді видно залишок', Boolean(firstBody.quota) && firstBody.quota.freeRemaining === 1, JSON.stringify(firstBody.quota))

  const second = await publish('Тестовий бокс другий')
  const secondBody = await second.json()
  check('друге об’явлення — 201', second.status === 201, String(second.status))

  const third = await publish('Тестовий бокс третій')
  const thirdBody = await third.json()
  check('третє об’явлення — відмова 402', third.status === 402, `${third.status} ${JSON.stringify(thirdBody).slice(0, 200)}`)
  check('відмова пропонує тариф', thirdBody.needsPlan === true && /тариф/i.test(thirdBody.error || ''))

  console.log('Видалення не повертає публікацію')
  const removeResponse = await fetch(`${BASE}/api/seller/products/${firstBody.id}`, {
    method: 'DELETE',
    headers: auth,
  })
  check('об’явлення видалено', removeResponse.ok, String(removeResponse.status))
  const again = await publish('Тестовий бокс після видалення')
  check('після видалення третя публікація все ще закрита', again.status === 402, String(again.status))

  console.log('Журнал публікацій')
  const ledgerOfAccount = () =>
    readDb().listingQuotaLedger.filter((row) => String(row.userId) === account.user.id)
  {
    const ledger = ledgerOfAccount()
    check(
      'кожна публікація лишає рядок у журналі',
      ledger.filter((row) => String(row.kind) === 'consume').length === 2,
      JSON.stringify(ledger).slice(0, 200)
    )
    check(
      'рядок журналу посилається на об’явлення',
      ledger.some((row) => String(row.productId) === String(secondBody.id)),
      JSON.stringify(ledger.map((row) => row.productId))
    )
    check(
      'безкоштовні публікації записані як безкоштовні',
      ledger.every((row) => String(row.source) === 'free')
    )
    check(
      'видалене об’явлення позначене, але публікацію не повернуто',
      ledger.some((row) => String(row.productId) === String(firstBody.id) && Boolean(row.removedAt)) &&
        ledger.every((row) => !row.releasedAt),
      JSON.stringify(ledger.map((row) => [row.productId, Boolean(row.removedAt), Boolean(row.releasedAt)]))
    )
  }

  console.log('Невдала публікація не списує публікацію')
  {
    const invalid = await fetch(`${BASE}/api/seller/products`, {
      method: 'POST',
      headers: { ...auth, 'Content-Type': 'application/json', 'x-device-id': `e2e-${account.user.id}` },
      body: JSON.stringify({ collection: 'boxes', name: 'Тестовий бокс без ціни', price: 0 }),
    })
    const quotaAfterInvalid = (await (await fetch(`${BASE}/api/me/tariff`, { headers: auth })).json()).quota
    check('некоректне об’явлення відхилено', invalid.status === 400, String(invalid.status))
    check('ліміт не зменшився після відмови', quotaAfterInvalid.freeUsed === 2, JSON.stringify(quotaAfterInvalid))
    check('зайвого рядка в журналі немає', ledgerOfAccount().length === 2, String(ledgerOfAccount().length))
  }

  console.log('Новий акаунт на тому самому пристрої')
  {
    // A second account on the same phone must not collect two more free
    // publications: the counter of the first account is inherited by the device.
    const otherRegister = await fetch(`${BASE}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Тест Другий',
        email: `quota.e2e.other.${Date.now()}@example.com`,
        password: 'MarketTest2026',
        phone: '+380 (67) 765 43 21',
        captchaId: await captchaId(),
        captchaAnswer: '1',
      }),
    })
    const other = await otherRegister.json()
    check('другий акаунт створено', otherRegister.status === 201 && Boolean(other.token), JSON.stringify(other).slice(0, 160))

    enableSellerRegistration()
    const otherShopResponse = await fetch(`${BASE}/api/seller/register`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${other.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: `Другий магазин ${Date.now()}`,
        phone: '+380 (67) 765 43 21',
        city: 'Київ',
        description: 'Магазин для перевірки спільного ліміту на одному пристрої',
        captchaId: await captchaId(),
        captchaAnswer: '1',
      }),
    })
    const otherShop = await otherShopResponse.json()
    check('другий магазин підтверджено', approveShop(otherShop.seller?.id), JSON.stringify(otherShop).slice(0, 160))

    const otherPublish = await fetch(`${BASE}/api/seller/products`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${other.token}`,
        'Content-Type': 'application/json',
        'x-device-id': `e2e-${account.user.id}`,
      },
      body: JSON.stringify({
        collection: 'boxes',
        name: 'Бокс з того самого пристрою',
        price: 900,
        description: 'Об’явлення з пристрою, на якому безкоштовні публікації вже використані.',
      }),
    })
    const otherBody = await otherPublish.json()
    check(
      'безкоштовні публікації не видаються вдруге на тому ж пристрої',
      otherPublish.status === 402 && otherBody.needsPlan === true,
      `${otherPublish.status} ${JSON.stringify(otherBody).slice(0, 160)}`
    )
  }

  console.log('Дві одночасні публікації не обходять ліміт')
  {
    const parallelRegister = await fetch(`${BASE}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Тест Паралель',
        email: `quota.e2e.par.${Date.now()}@example.com`,
        password: 'MarketTest2026',
        phone: '+380 (67) 555 11 22',
        captchaId: await captchaId(),
        captchaAnswer: '1',
      }),
    })
    const parallel = await parallelRegister.json()
    check('третій акаунт створено', parallelRegister.status === 201 && Boolean(parallel.token), JSON.stringify(parallel).slice(0, 160))

    enableSellerRegistration()
    const parallelShopResponse = await fetch(`${BASE}/api/seller/register`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${parallel.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: `Паралельний магазин ${Date.now()}`,
        phone: '+380 (67) 555 11 22',
        city: 'Київ',
        description: 'Магазин для перевірки одночасних публікацій понад ліміт',
        captchaId: await captchaId(),
        captchaAnswer: '1',
      }),
    })
    const parallelShop = await parallelShopResponse.json()
    check('третій магазин підтверджено', approveShop(parallelShop.seller?.id), JSON.stringify(parallelShop).slice(0, 160))

    // Its own device: nothing is inherited from the two accounts above.
    const headers = {
      Authorization: `Bearer ${parallel.token}`,
      'Content-Type': 'application/json',
      'x-device-id': `e2e-parallel-${Date.now()}`,
    }
    const listing = (index) =>
      fetch(`${BASE}/api/seller/products`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          collection: 'boxes',
          name: `Паралельний бокс ${index}`,
          price: 500 + index,
          description: 'Об’явлення для перевірки двох одночасних публікацій на сервері.',
        }),
      })

    const firstOfThird = await listing(1)
    check('перша публікація третього акаунта — 201', firstOfThird.status === 201, String(firstOfThird.status))

    // One free publication left: two clicks in two tabs must not both pass.
    const [left, right] = await Promise.all([listing(2), listing(3)])
    const codes = [left.status, right.status].sort().join(',')
    check('одночасні публікації: одна пройшла, друга — відмова', codes === '201,402', codes)

    const parallelQuota = (await (
      await fetch(`${BASE}/api/me/tariff`, { headers: { Authorization: `Bearer ${parallel.token}` } })
    ).json()).quota
    check(
      'лічильник не перевищив безкоштовний ліміт',
      parallelQuota?.freeUsed === 2 && parallelQuota?.freeRemaining === 0,
      JSON.stringify(parallelQuota)
    )
    const parallelLedger = (readDb().listingQuotaLedger || []).filter(
      (row) => String(row.userId) === String(parallel.user.id)
    )
    check('журнал показав рівно дві публікації', parallelLedger.length === 2, String(parallelLedger.length))
  }

  console.log('Замовлення та рахунок')
  const plansResponse = await fetch(`${BASE}/api/tariffs/plans`)
  const plans = await plansResponse.json()
  const standard = plans.plans.find((plan) => plan.slug === 'standard')

  const freePlan = plans.plans.find((plan) => Number(plan.price) === 0)
  if (freePlan) {
    const freeAttempt = await fetch(`${BASE}/api/tariffs/orders`, {
      method: 'POST',
      headers: { ...auth, 'Content-Type': 'application/json' },
      body: JSON.stringify({ planId: freePlan.id }),
    })
    check('безкоштовний пакет не «купується» повторно', freeAttempt.status === 400, String(freeAttempt.status))
  }

  const orderResponse = await fetch(`${BASE}/api/tariffs/orders`, {
    method: 'POST',
    headers: { ...auth, 'Content-Type': 'application/json' },
    body: JSON.stringify({ planId: standard.id }),
  })
  const created = await orderResponse.json()
  check('замовлення створено — 201', orderResponse.status === 201, JSON.stringify(created).slice(0, 250))
  check('ціна взята з сервера', created.order?.price === standard.price)
  check('кількість публікацій з сервера', created.order?.publications === standard.listings)
  check('призначення платежу містить номер', /№MKT-\d+/.test(created.order?.paymentPurpose || ''), created.order?.paymentPurpose)
  check('реквізити віддано разом із рахунком', Boolean(created.paymentSettings?.cardNumber || created.paymentSettings?.iban))
  check('номер замовлення унікальний', /^MKT-\d+$/.test(created.order?.number || ''), created.order?.number)

  // A manipulated price must be ignored: the browser names a package only.
  const manipulated = await fetch(`${BASE}/api/tariffs/orders`, {
    method: 'POST',
    headers: { ...auth, 'Content-Type': 'application/json' },
    body: JSON.stringify({ planId: standard.id, price: 1, publications: 9999 }),
  })
  const manipulatedBody = await manipulated.json()
  check('повторне замовлення не дублюється', manipulated.status === 200 && manipulatedBody.reused === true && manipulatedBody.order.id === created.order.id)
  check('суму з браузера не прийнято', manipulatedBody.order.price === standard.price)

  console.log('Квитанція та перевірка власником')
  const form = new FormData()
  form.append('file', new Blob([PNG], { type: 'image/png' }), 'receipt.png')
  const receiptResponse = await fetch(`${BASE}/api/tariffs/orders/${created.order.id}/receipt`, {
    method: 'POST',
    headers: auth,
    body: form,
  })
  const receiptBody = await receiptResponse.json()
  check('квитанцію прийнято', receiptResponse.status === 201, JSON.stringify(receiptBody).slice(0, 250))
  check('замовлення перейшло на перевірку', receiptBody.order?.status === 'on_review', receiptBody.order?.status)

  const resendResponse = await fetch(`${BASE}/api/tariffs/orders/${created.order.id}/receipt`, {
    method: 'POST',
    headers: auth,
    body: (() => {
      const second = new FormData()
      second.append('file', new Blob([PNG], { type: 'image/png' }), 'receipt-2.png')
      return second
    })(),
  })
  const resentDb = readDb()
  check('повторна квитанція не створює нового замовлення', resendResponse.status === 201 && resentDb.tariffOrders.filter((row) => row.userId === account.user.id).length === 1)

  const myTariffResponse = await fetch(`${BASE}/api/me/tariff`, { headers: auth })
  const myTariff = await myTariffResponse.json()
  check('кабінет показує замовлення', myTariffResponse.status === 200 && myTariff.orders.length === 1)
  check('повідомлення про відправлену оплату є', (myTariff.notifications || []).some((row) => row.type === 'tariff_receipt_sent'))
  check('тариф ще не активний', myTariff.subscription === null)

  const loginCaptcha = await captchaId()
  const config = JSON.parse(readFileSync('admin.config.json', 'utf8'))
  const loginResponse = await fetch(`${BASE}/api/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password: config.password, captchaId: loginCaptcha, captchaAnswer: '1' }),
  })
  const login = await loginResponse.json()
  const adminAuth = { Authorization: `Bearer ${login.token}` }
  check('вхід у панель', loginResponse.status === 200 && Boolean(login.token))

  const panelResponse = await fetch(`${BASE}/api/admin/tariff-orders?q=${created.order.number}`, { headers: adminAuth })
  const panel = await panelResponse.json()
  check('замовлення видно в панелі', panelResponse.status === 200 && panel.orders.length === 1)
  check('квитанція доступна власнику', Boolean(panel.orders[0]?.receipt?.url))

  const receiptFile = await fetch(`${BASE}${panel.orders[0].receipt.url}`, { headers: adminAuth })
  check('файл квитанції відкривається', receiptFile.status === 200 && receiptFile.headers.get('content-type') === 'image/png', String(receiptFile.status))

  const anonymousReceipt = await fetch(`${BASE}${panel.orders[0].receipt.url}`)
  check('сторонній не бачить квитанцію', anonymousReceipt.status === 403, String(anonymousReceipt.status))

  const confirmResponse = await fetch(`${BASE}/api/admin/tariff-orders/${created.order.id}/confirm`, {
    method: 'POST',
    headers: { ...adminAuth, 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
  })
  const confirmed = await confirmResponse.json()
  check('оплату підтверджено', confirmResponse.status === 200, JSON.stringify(confirmed).slice(0, 250))
  check('тариф активовано', confirmed.order?.status === 'paid' && Boolean(confirmed.subscription?.id))
  check('публікації нараховано', confirmed.subscription?.publicationsTotal === standard.listings, JSON.stringify(confirmed.subscription))

  const secondConfirm = await fetch(`${BASE}/api/admin/tariff-orders/${created.order.id}/confirm`, {
    method: 'POST',
    headers: { ...adminAuth, 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
  })
  check('повторне підтвердження не нараховує', secondConfirm.status === 400, String(secondConfirm.status))

  const afterPaid = readDb()
  check(
    'нарахування не подвоїлось',
    afterPaid.tariffSubscriptions.filter((row) => row.userId === account.user.id).every((row) => row.publicationsTotal === standard.listings)
  )

  // The invoice has two addresses: the cabinet's id and the number a buyer reads
  // off his slip. Both must open the same order, or the link he keeps dies.
  const byNumber = await fetch(`${BASE}/api/tariffs/orders/${created.order.number}`, { headers: auth })
  const byNumberBody = await byNumber.json()
  check('рахунок відкривається за номером', byNumber.status === 200 && byNumberBody.order?.id === created.order.id, String(byNumber.status))

  // The same click posted twice — two tabs, a double tap, a retried request —
  // carries the same key and must be answered with ONE invoice.
  const premium = plans.plans.find((plan) => plan.slug === 'premium') || plans.plans.find((plan) => Number(plan.price) > 0 && plan.slug !== standard.slug)
  const buyPremium = () =>
    fetch(`${BASE}/api/tariffs/orders`, {
      method: 'POST',
      headers: { ...auth, 'Content-Type': 'application/json' },
      body: JSON.stringify({ planId: premium.id, idempotencyKey: 'buy-check-1' }),
    })
  const premiumFirst = await buyPremium()
  const premiumFirstBody = await premiumFirst.json()
  const premiumSecond = await buyPremium()
  const premiumSecondBody = await premiumSecond.json()
  check('той самий ключ не створює друге замовлення', premiumSecond.status === 200 && premiumSecondBody.reused === true && premiumSecondBody.order?.id === premiumFirstBody.order?.id, `${premiumFirst.status}/${premiumSecond.status}`)
  check(
    'у журналі рівно одне замовлення на цей ключ',
    readDb().tariffOrders.filter((row) => row.userId === account.user.id && row.idempotencyKey === 'buy-check-1').length === 1
  )

  // Closing a draft invoice: nothing was credited, so nothing is taken back —
  // and the row keeps the history instead of disappearing.
  const cancelResponse = await fetch(`${BASE}/api/admin/tariff-orders/${premiumFirstBody.order.id}/cancel`, {
    method: 'POST',
    headers: { ...adminAuth, 'Content-Type': 'application/json' },
    body: JSON.stringify({ reason: 'Перевірка скасування' }),
  })
  const cancelled = await cancelResponse.json()
  check('чернетку замовлення можна скасувати', cancelResponse.status === 200 && cancelled.order?.status === 'cancelled', String(cancelResponse.status))

  const cancelledConfirm = await fetch(`${BASE}/api/admin/tariff-orders/${premiumFirstBody.order.id}/confirm`, {
    method: 'POST',
    headers: { ...adminAuth, 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
  })
  const stillCancelled = readDb().tariffOrders.find((row) => row.id === premiumFirstBody.order.id)
  check('скасоване замовлення не активується', cancelledConfirm.status === 400 && stillCancelled.status === 'cancelled', String(cancelledConfirm.status))

  console.log('Публікація за оплаченим тарифом')
  const myTariffAfter = await (await fetch(`${BASE}/api/me/tariff`, { headers: auth })).json()
  check('кабінет показує активний тариф', myTariffAfter.subscription?.planName === standard.name)
  check('залишок публікацій видно', myTariffAfter.subscription?.balance?.publications === standard.listings)

  const paidOne = await publish('Тестовий бокс за тарифом')
  const paidBody = await paidOne.json()
  check('публікація за тарифом — 201', paidOne.status === 201, JSON.stringify(paidBody).slice(0, 200))
  check('лічильник тарифу зменшився', paidBody.quota?.publicationsUsed === 1, JSON.stringify(paidBody.quota))

  console.log('Просування за тарифом')
  const promotionsResponse = await fetch(`${BASE}/api/me/promotions`, { headers: auth })
  const promotions = await promotionsResponse.json()
  check('кабінет показує залишок VIP/ТОП', promotionsResponse.status === 200 && promotions.available.top === standard.topCount)

  if (promotions.listings.length) {
    // A listing still waiting for moderation may not be promoted — the server
    // says so, and only after the owner approves it does the placement apply.
    const target = promotions.listings[0]
    const tooEarly = await fetch(`${BASE}/api/me/promotions`, {
      method: 'POST',
      headers: { ...auth, 'Content-Type': 'application/json' },
      body: JSON.stringify({ listingId: target.id, type: 'top' }),
    })
    if (tooEarly.status === 400) {
      check('неопубліковане об’явлення не просувається', true)
      await fetch(`${BASE}/api/admin/products/${target.id}/status`, {
        method: 'POST',
        headers: { ...adminAuth, 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'approved', collection: target.collection }),
      })
    }

    const spendResponse = await fetch(`${BASE}/api/me/promotions`, {
      method: 'POST',
      headers: { ...auth, 'Content-Type': 'application/json' },
      body: JSON.stringify({ listingId: target.id, type: 'top' }),
    })
    const spent = await spendResponse.json()
    check('ТОП за тарифом увімкнено', spendResponse.status === 201, JSON.stringify(spent).slice(0, 200))
    check('залишок ТОП зменшився', spent.available?.top === standard.topCount - 1)
    check('об’явлення отримало ТОП', spent.listing?.promotionTier === 'top' || Boolean(spent.listing?.promotionExpiresAt))

    const repeat = await fetch(`${BASE}/api/me/promotions`, {
      method: 'POST',
      headers: { ...auth, 'Content-Type': 'application/json' },
      body: JSON.stringify({ listingId: target.id, type: 'vip' }),
    })
    check('VIP понад залишок — відмова', repeat.status === 400, String(repeat.status))
  } else {
    check('є об’явлення для просування', false)
  }

  console.log('Пакет BUSINESS: VIP і ТОП за пакетом')
  const promotionsApi = (type, listingId) =>
    fetch(`${BASE}/api/me/promotions`, {
      method: 'POST',
      headers: { ...auth, 'Content-Type': 'application/json' },
      body: JSON.stringify({ listingId, type }),
    })

  const approveListing = async (row) => {
    if (String(row.moderationStatus || '') === 'approved') return
    await fetch(`${BASE}/api/admin/products/${row.id}/status`, {
      method: 'POST',
      headers: { ...adminAuth, 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'approved', collection: row.collection }),
    })
  }

  /** Buy a package the way a seller does: order → receipt → panel confirms. */
  const buyPlan = async (plan, slug) => {
    const orderResponse = await fetch(`${BASE}/api/tariffs/orders`, {
      method: 'POST',
      headers: { ...auth, 'Content-Type': 'application/json' },
      body: JSON.stringify({ planId: plan.id }),
    })
    const createdOrder = await orderResponse.json()
    const formData = new FormData()
    formData.append('file', new Blob([PNG], { type: 'image/png' }), `receipt-${slug}.png`)
    await fetch(`${BASE}/api/tariffs/orders/${createdOrder.order.id}/receipt`, {
      method: 'POST',
      headers: auth,
      body: formData,
    })
    const confirmResponse = await fetch(`${BASE}/api/admin/tariff-orders/${createdOrder.order.id}/confirm`, {
      method: 'POST',
      headers: { ...adminAuth, 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    })
    return { order: createdOrder.order, status: confirmResponse.status, body: await confirmResponse.json() }
  }

  const business = plans.plans.find((plan) => plan.slug === 'business')
  const bought = await buyPlan(business, 'business')
  check(
    'пакет BUSINESS активовано',
    bought.status === 200 && bought.body.order?.status === 'paid',
    JSON.stringify(bought.body).slice(0, 200)
  )
  check(
    'публікації додано до пакета',
    bought.body.subscription?.publicationsTotal === standard.listings + business.listings,
    JSON.stringify(bought.body.subscription)
  )
  check(
    'VIP і ТОП нараховано',
    bought.body.subscription?.vipTotal === business.vipCount &&
      bought.body.subscription?.topTotal === standard.topCount + business.topCount,
    JSON.stringify(bought.body.subscription)
  )

  const afterBuy = await (await fetch(`${BASE}/api/me/promotions`, { headers: auth })).json()
  check('залишок VIP видно в кабінеті', afterBuy.available?.vip === business.vipCount, JSON.stringify(afterBuy.available))
  check(
    'невикористані розміщення не вмикаються самі',
    afterBuy.listings.every((row) => String(row.promotionTier || 'none') !== 'vip'),
    JSON.stringify(afterBuy.listings.map((row) => row.promotionTier))
  )

  for (const row of afterBuy.listings) await approveListing(row)

  if (afterBuy.listings.length) {
    const vipTarget = afterBuy.listings.find((row) => String(row.promotionTier || 'none') !== 'top') || afterBuy.listings[0]
    const vipResponse = await promotionsApi('vip', vipTarget.id)
    const vipSpent = await vipResponse.json()
    check('VIP увімкнено на обраному об’явленні', vipResponse.status === 201, JSON.stringify(vipSpent).slice(0, 200))
    check('об’явлення стало VIP', vipSpent.listing?.promotionTier === 'vip', JSON.stringify(vipSpent.listing))
    check(
      'строк VIP у майбутньому',
      new Date(vipSpent.listing?.promotionExpiresAt || 0).getTime() > Date.now(),
      vipSpent.listing?.promotionExpiresAt
    )
    check('залишок VIP зменшився', vipSpent.available?.vip === business.vipCount - 1, JSON.stringify(vipSpent.available))

    // A ТОП credit cannot be spent on an announcement that is already VIP: it
    // would move it DOWN a row, so the server refuses and the placement stays.
    const topOnVip = await promotionsApi('top', vipTarget.id)
    const topOnVipBody = await topOnVip.json()
    check(
      'ТОП не знижує об’явлення з VIP-ряду',
      topOnVip.status === 400 && topOnVipBody.code === 'stronger_placement',
      `${topOnVip.status} ${topOnVipBody.code || ''}`
    )
    check(
      'відмова не списала ТОП-розміщення',
      (await (await fetch(`${BASE}/api/me/promotions`, { headers: auth })).json()).available?.top ===
        vipSpent.available?.top,
      JSON.stringify(topOnVipBody)
    )

    const spentDb = readDb()
    const orderAllocations = spentDb.promotionAllocations.filter(
      (row) => String(row.orderId) === String(bought.order.id)
    )
    const bound = orderAllocations.find((row) => row.status === 'spent')
    check(
      'розміщення прив’язане до об’явлення',
      Boolean(bound) && String(bound.listingId) === String(vipTarget.id) && Boolean(bound.expiresAt),
      JSON.stringify(bound)
    )
    check(
      'решта розміщень чекає вибору продавця',
      orderAllocations.filter((row) => row.status === 'available').length ===
        business.vipCount + business.topCount - 1,
      String(orderAllocations.filter((row) => row.status === 'available').length)
    )
  } else {
    check('є об’явлення для VIP', false)
  }

  console.log('Останнє розміщення не дістається двом об’явленням')
  {
    const state = await (await fetch(`${BASE}/api/me/promotions`, { headers: auth })).json()
    // A listing sitting in the VIP row is left out: spending ТОП on it is
    // refused by design, so it would never be the «last placement» target.
    const rows = (state.listings || []).filter((row) => String(row.promotionTier || 'none') !== 'vip')
    const topLeft = Math.max(0, Math.round(Number(state.available?.top) || 0))
    // Spend everything but one, then ask for the last placement twice at the
    // same moment: the server must give it away exactly once.
    for (let index = 0; index < Math.max(0, topLeft - 1) && rows.length; index += 1) {
      const response = await promotionsApi('top', rows[0].id)
      if (response.status !== 201) break
    }
    const left = (await (await fetch(`${BASE}/api/me/promotions`, { headers: auth })).json()).available?.top
    if (left === 1 && rows.length) {
      const [one, two] = await Promise.all([
        promotionsApi('top', rows[0].id),
        promotionsApi('top', (rows[1] || rows[0]).id),
      ])
      const codes = [one.status, two.status].sort().join(',')
      check('двоє одночасних запитів — одне розміщення', codes === '201,400', codes)
      const after = (await (await fetch(`${BASE}/api/me/promotions`, { headers: auth })).json()).available?.top
      check('залишок не став від’ємним', after === 0, String(after))
    } else {
      check('двоє одночасних запитів — одне розміщення', false, `залишок ${left}`)
    }
  }

  check('сервер не писав помилок', !/Unhandled|TypeError|ReferenceError/.test(serverErrors), serverErrors.slice(0, 400))
} finally {
  stop()
  writeFileSync(DB_PATH, backup)
  // The receipts the run uploaded are removed with the rows that pointed at
  // them — a check must not leave files behind in storage/receipts.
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
    ? '\nТарифний шлях: усі сценарії пройдено'
    : `\nТарифний шлях: ${failures} перевірок не пройдено`
)
process.exit(failures === 0 ? 0 : 1)
