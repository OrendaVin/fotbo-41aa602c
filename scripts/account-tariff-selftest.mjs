// Sandbox check of the ACCOUNT side of the tariff system — «Мій тариф» and
// «Мої просування» as the cabinet reads them.
//
// db.json is copied into a temporary folder, the real server runs THERE on a
// spare port, and the folder is deleted at the end. The owner's data is never
// touched.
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
const PORT = 4137
const BASE = `http://127.0.0.1:${PORT}/api`
const SANDBOX = mkdtempSync(join(tmpdir(), 'account-tariff-'))

for (const name of ['server.js', 'db.json', 'admin.config.json', '.session-secret']) {
  const from = join(ROOT, name)
  if (existsSync(from)) cpSync(from, join(SANDBOX, name))
}
for (const name of readdirSync(ROOT)) {
  if (!/^server[-.].*\.js$/.test(name)) continue
  cpSync(join(ROOT, name), join(SANDBOX, name))
}
// server.js reads its shared vocabulary from src/lib and src/data, and the home
// feed pulls the catalogue's section list out of src/features — so the whole
// `src` tree travels with the copy. A sandbox that only carries `src/lib`
// refuses to start, and a scenario that never reached the server would report
// "0 checks" instead of a failure.
cpSync(join(ROOT, 'src'), join(SANDBOX, 'src'), { recursive: true })
mkdirSync(join(SANDBOX, 'public', 'uploads'), { recursive: true })
mkdirSync(join(SANDBOX, 'storage', 'receipts'), { recursive: true })
symlinkSync(join(ROOT, 'node_modules'), join(SANDBOX, 'node_modules'), 'dir')

const config = JSON.parse(readFileSync(join(SANDBOX, 'admin.config.json'), 'utf8'))
const DB_PATH = join(SANDBOX, 'db.json')
const readDb = () => JSON.parse(readFileSync(DB_PATH, 'utf8'))
const writeDb = (db) => writeFileSync(DB_PATH, JSON.stringify(db, null, 2))

const server = spawn(process.execPath, ['server.js'], {
  cwd: SANDBOX,
  env: { ...process.env, PORT: String(PORT), TELEGRAM_DISABLE: '1' },
  stdio: ['ignore', 'pipe', 'pipe'],
})
server.stdout.on('data', () => {})
server.stderr.on('data', (chunk) => process.stderr.write(chunk))

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function call(path, { method = 'GET', body, token, form } = {}) {
  const response = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    ...(form ? { body: form } : {}),
  })
  const data = await response.json().catch(() => null)
  return { status: response.status, data }
}

const results = []
const check = (name, ok, detail = '') => {
  results.push({ name, ok, detail })
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`)
}

const captcha = async () => {
  const answer = await call('/captcha')
  return { captchaId: answer.data?.id, captchaAnswer: '1' }
}

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
)

let ready = false
for (let i = 0; i < 60; i += 1) {
  try {
    const probe = await fetch(`${BASE}/tariffs/plans`)
    if (probe.ok) {
      ready = true
      break
    }
  } catch (error) {
    /* not yet */
  }
  await sleep(300)
}
if (!ready) {
  console.log('server did not start')
  server.kill('SIGTERM')
  rmSync(SANDBOX, { recursive: true, force: true })
  process.exit(1)
}

// --- a brand-new account ----------------------------------------------------
const email = `account.check.${Date.now()}@example.com`
const register = await call('/auth/register', {
  method: 'POST',
  body: { name: 'Тест Кабінету', email, password: 'Market2026!', ...(await captcha()) },
})
check('register works', register.status === 200 || register.status === 201, JSON.stringify(register.data).slice(0, 160))
const token = register.data?.token
const userId = String(register.data?.user?.id || '')
check('session token returned', Boolean(token) && Boolean(userId))

// --- fresh cabinet: two free listings, no plan, no orders -------------------
const fresh = await call('/me/tariff', { token })
check('GET /me/tariff works for a new account', fresh.status === 200)
check('no subscription yet', fresh.data?.subscription === null, JSON.stringify(fresh.data?.subscription))
check('two free listings', fresh.data?.quota?.freeLimit === 2, `freeLimit=${fresh.data?.quota?.freeLimit}`)
check('free listings untouched', fresh.data?.quota?.freeRemaining === 2, `freeRemaining=${fresh.data?.quota?.freeRemaining}`)
check('publishing allowed', fresh.data?.quota?.canPublish === true)
check('no orders yet', Array.isArray(fresh.data?.orders) && fresh.data.orders.length === 0)

// --- the owner confirms a BUSINESS purchase --------------------------------
const plans = readDb().tariffPlans
const business = plans.find((plan) => plan.id === 'business')
const order = await call('/tariffs/orders', { method: 'POST', body: { planId: 'business' }, token })
check('order created', order.status === 201, JSON.stringify(order.data).slice(0, 200))
check(
  'order frozen with the plan conditions',
  order.data?.order?.price === business.price &&
    order.data?.order?.publications === business.listings &&
    order.data?.order?.vipCount === business.vipCount &&
    order.data?.order?.topCount === business.topCount,
  JSON.stringify(order.data?.order && {
    price: order.data.order.price,
    publications: order.data.order.publications,
    vip: order.data.order.vipCount,
    top: order.data.order.topCount,
  })
)
const orderId = order.data?.order?.id

const form = new FormData()
form.append('file', new Blob([PNG], { type: 'image/png' }), 'receipt.png')
const upload = await call(`/tariffs/orders/${orderId}/receipt`, { method: 'POST', token, form })
check('receipt uploaded', upload.status === 201, JSON.stringify(upload.data).slice(0, 160))

// The buyer's own receipt — the «Квитанція» button in the purchase history.
const ownReceipt = await fetch(`${BASE}/tariffs/orders/${orderId}/receipt`, {
  headers: { Authorization: `Bearer ${token}` },
})
check(
  'buyer can open the receipt from the history',
  ownReceipt.status === 200 && String(ownReceipt.headers.get('content-type')).startsWith('image/'),
  `${ownReceipt.status} ${ownReceipt.headers.get('content-type')}`
)

const adminLogin = await call('/admin/login', {
  method: 'POST',
  body: { password: config.password, ...(await captcha()) },
})
check('admin login works', adminLogin.status === 200)
const adminToken = adminLogin.data?.token

const confirm = await call(`/admin/tariff-orders/${orderId}/confirm`, {
  method: 'POST',
  body: {},
  token: adminToken,
})
check('owner confirms the payment', confirm.status === 200, JSON.stringify(confirm.data).slice(0, 200))

const after = await call('/me/tariff', { token })
const sub = after.data?.subscription
check('«Мій тариф» shows the running plan', sub?.planName === 'BUSINESS', `plan=${sub?.planName}`)
check('plan status is active', sub?.status === 'active', `status=${sub?.status}`)
check('term dates are stamped', Boolean(sub?.startsAt) && Boolean(sub?.endsAt), `${sub?.startsAt} → ${sub?.endsAt}`)
check('publications credited', Number(sub?.publicationsTotal) === business.listings, `total=${sub?.publicationsTotal}`)
check('publications unused', Number(sub?.publicationsUsed) === 0)
check('balance shows the package publications', Number(sub?.balance?.publications) === business.listings, JSON.stringify(sub?.balance))
check('VIP credited', Number(sub?.vipTotal) === business.vipCount, `vip=${sub?.vipTotal}`)
check('ТОП credited', Number(sub?.topTotal) === business.topCount, `top=${sub?.topTotal}`)
check('paid order listed in history', after.data?.orders?.some((row) => row.id === orderId && row.status === 'paid'))
check(
  'activation notification written',
  Array.isArray(after.data?.notifications) &&
    after.data.notifications.some((row) => row.type === 'tariff_activated'),
  JSON.stringify((after.data?.notifications || []).map((row) => row.type))
)
check(
  'history row carries the receipt',
  Boolean(after.data?.orders?.find((row) => row.id === orderId)?.receipt?.originalName)
)

// --- one published listing of this account, with a cover -------------------
const listingId = 'check-listing-1'
const dbNow = readDb()
dbNow.electronics = [
  {
    id: listingId,
    name: 'Тестовий смартфон для просування',
    price: 5400,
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

const promos = await call('/me/promotions', { token })
check('GET /me/promotions works', promos.status === 200)
check('VIP balance shown', Number(promos.data?.available?.vip) === business.vipCount, JSON.stringify(promos.data?.available))
check('ТОП balance shown', Number(promos.data?.available?.top) === business.topCount)
check('placements run for the plan term', Number(promos.data?.placementDays) === business.placementDays, `days=${promos.data?.placementDays}`)
check(
  'own listing offered in the picker',
  Array.isArray(promos.data?.listings) && promos.data.listings.some((row) => row.id === listingId),
  JSON.stringify((promos.data?.listings || []).map((row) => row.id))
)
check('no promotions spent yet', (promos.data?.promotions || []).length === 0)

const spend = await call('/me/promotions', { method: 'POST', body: { type: 'vip', listingId }, token })
check('VIP placement spent on the chosen listing', spend.status === 201, JSON.stringify(spend.data).slice(0, 200))
check('counter drops by one', Number(spend.data?.available?.vip) === business.vipCount - 1, JSON.stringify(spend.data?.available))
check(
  'promotion carries start and end dates',
  Boolean(spend.data?.promotion?.startAt) && Boolean(spend.data?.promotion?.endAt),
  `${spend.data?.promotion?.startAt} → ${spend.data?.promotion?.endAt}`
)

const afterSpend = await call('/me/promotions', { token })
check('promotion listed as active', (afterSpend.data?.promotions || []).some((row) => row.tier === 'vip' && row.listingId === listingId))
check(
  'the listing itself carries the tier',
  readDb().electronics.find((row) => row.id === listingId)?.promotionTier === 'vip',
  readDb().electronics.find((row) => row.id === listingId)?.promotionTier
)

const tariffAfterSpend = await call('/me/tariff', { token })
check('«Мій тариф» counts the spent placement', Number(tariffAfterSpend.data?.subscription?.vipUsed) === 1, `vipUsed=${tariffAfterSpend.data?.subscription?.vipUsed}`)

// --- a rejected transfer never activates anything --------------------------
const second = await call('/tariffs/orders', { method: 'POST', body: { planId: 'premium' }, token })
const secondId = second.data?.order?.id
const secondForm = new FormData()
secondForm.append('file', new Blob([PNG], { type: 'image/png' }), 'receipt.png')
await call(`/tariffs/orders/${secondId}/receipt`, { method: 'POST', token, form: secondForm })
const reject = await call(`/admin/tariff-orders/${secondId}/reject`, {
  method: 'POST',
  body: { reason: 'Сума не надійшла' },
  token: adminToken,
})
check('owner rejects the payment', reject.status === 200, JSON.stringify(reject.data).slice(0, 160))

const afterReject = await call('/me/tariff', { token })
check('the package stays as it was', afterReject.data?.subscription?.planName === 'BUSINESS', afterReject.data?.subscription?.planName)
check(
  'rejection is visible in history',
  afterReject.data?.orders?.some((row) => row.id === secondId && row.status === 'rejected' && row.rejectReason === 'Сума не надійшла'),
  JSON.stringify(afterReject.data?.orders?.find((row) => row.id === secondId)?.status)
)
check(
  'rejection notification written',
  (afterReject.data?.notifications || []).some((row) => row.type === 'tariff_rejected'),
  JSON.stringify((afterReject.data?.notifications || []).map((row) => row.type))
)

// --- a stranger cannot read this cabinet -----------------------------------
const strangerEmail = `stranger.${Date.now()}@example.com`
const stranger = await call('/auth/register', {
  method: 'POST',
  body: { name: 'Сторонній', email: strangerEmail, password: 'Market2026!', ...(await captcha()) },
})
const strangerOrders = await call('/me/tariff', { token: stranger.data?.token })
check('another account sees none of these orders', (strangerOrders.data?.orders || []).length === 0)

// --- the package runs out --------------------------------------------------
// What the cabinet receives on the first open AFTER the term: no live
// subscription, but the paid order and the server's expiry notice still there —
// which is what the «Пакет завершився» card is built from.
const expiredDb = readDb()
for (const row of expiredDb.tariffSubscriptions) {
  if (String(row.userId) === userId) row.endsAt = new Date(Date.now() - 86400000).toISOString()
}
writeDb(expiredDb)

const afterExpiry = await call('/me/tariff', { token })
check('expired package is no longer live', afterExpiry.data?.subscription === null)
check(
  'the paid order is still in the history',
  (afterExpiry.data?.orders || []).some((row) => row.id === orderId && row.status === 'paid')
)
check(
  'the server wrote the expiry notice the card reads',
  (afterExpiry.data?.notifications || []).some((row) => row.type === 'tariff_expired'),
  JSON.stringify((afterExpiry.data?.notifications || []).map((row) => row.type))
)
check(
  'the package publications are gone, the free two remain',
  Number(afterExpiry.data?.quota?.paidRemaining) === 0 &&
    Number(afterExpiry.data?.quota?.freeRemaining) === 2,
  JSON.stringify(afterExpiry.data?.quota)
)

const failures = results.filter((row) => !row.ok)
console.log(`\n${results.length - failures.length}/${results.length} checks passed`)

server.kill('SIGTERM')
await sleep(200)
rmSync(SANDBOX, { recursive: true, force: true })
process.exit(failures.length ? 1 : 0)
