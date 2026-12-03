// Оплата послуги З БАЛАНСУ — приймальна перевірка проти справжнього сервера.
//
//   node tmp/balance-payment-check.mjs
//
// Перевіряється рівно те, що обіцяє крок «оплата з балансу»: гроші списуються
// ОДИН раз на одне замовлення, послуга вмикається рівно на куплений строк, а
// непідтверджена оплата не вмикає нічого.
//
//   1. VIP на 30 днів: ціну називає сервер, баланс зменшується рівно на неї,
//      у історії один рядок витрати, в обʼявленні — VIP-вікно на 30 днів;
//   2. повторення того самого натискання (той самий ключ) не списує вдруге;
//   3. повторення після перезавантаження сторінки (новий ключ, те саме
//      замовлення) теж не списує вдруге — замовлення вже оплачене;
//   4. два натискання одночасно (обидва ключі різні, «дві вкладки») — одне
//      списання;
//   5. на балансі не вистачає — нічого не списано, нічого не ввімкнено,
//      відкривається заявка на переказ;
//   6. заявка на переказ уже відкрита, а потім оплата з балансу — заявку
//      закрито, послуга ввімкнена один раз, підтвердити закриту заявку вже не
//      можна;
//   7. стара пара «план + розміщення» поводиться так само: ключ захищає від
//      подвійного списання, відкрита заявка закривається;
//   8. панель квитанції показує кнопку «Сплатити з балансу» лише тоді, коли
//      грошей справді вистачає (рендер справжнього компонента).
//
// Дані власника не змінюються: server.js і супутні модулі, src, db.json,
// admin.config.json і .session-secret копіюються в тимчасову папку, сервер
// запускається ТАМ, папка видаляється в кінці.

import { spawn } from 'child_process'
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'fs'
import { tmpdir } from 'os'
import { scryptSync } from 'crypto'
import { dirname, join, resolve } from 'path'
import { fileURLToPath, pathToFileURL } from 'url'
import { build } from 'esbuild'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const PORT = process.env.CHECK_PORT || 4251
const BASE = `http://127.0.0.1:${PORT}/api`
const SANDBOX = mkdtempSync(join(tmpdir(), 'balance-pay-'))
const DAY = 24 * 60 * 60 * 1000

let failures = 0
const check = (name, ok, detail = '') => {
  if (ok) {
    console.log(`  ✓ ${name}`)
    return true
  }
  failures += 1
  console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`)
  return false
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// --- The sandbox ------------------------------------------------------------
for (const name of ['server.js', 'db.json', 'admin.config.json', '.session-secret']) {
  const from = join(ROOT, name)
  if (existsSync(from)) cpSync(from, join(SANDBOX, name))
}
for (const name of readdirSync(ROOT)) {
  if (!/^server[-.].*\.js$/.test(name)) continue
  cpSync(join(ROOT, name), join(SANDBOX, name))
}
cpSync(join(ROOT, 'src'), join(SANDBOX, 'src'), { recursive: true })
mkdirSync(join(SANDBOX, 'public', 'uploads'), { recursive: true })
mkdirSync(join(SANDBOX, 'storage', 'receipts'), { recursive: true })
symlinkSync(join(ROOT, 'node_modules'), join(SANDBOX, 'node_modules'), 'dir')

const DB_PATH = join(SANDBOX, 'db.json')
const readDb = () => JSON.parse(readFileSync(DB_PATH, 'utf8'))
const writeDb = (db) => {
  // Atomic, exactly like the server's own write: a background scan tick must
  // never read a half-written file (a harness duty, not a site bug).
  const tmp = `${DB_PATH}.check-tmp`
  writeFileSync(tmp, JSON.stringify(db, null, 2))
  renameSync(tmp, DB_PATH)
}

// The account of the test: Артем, a seller with a big enough balance.
const SELLER_EMAIL = 'verhoglyaq@gmail.com'
const seed = readDb()
const seller = seed.users.find((row) => row.email === SELLER_EMAIL)
if (!seller) {
  console.log('  ✗ немає тестового акаунта', SELLER_EMAIL)
  process.exit(1)
}
seed.wallets = (seed.wallets || []).map((row) =>
  String(row.userId) === String(seller.id) ? { ...row, balance: 3652 } : row
)
// The seeded password is not known to the check, and the sandbox is a throwaway
// copy: the account gets the same password the other checks use.
const sandboxSalt = 'check-balance-salt'
seed.users = seed.users.map((row) =>
  String(row.email) === SELLER_EMAIL
    ? {
        ...row,
        passwordHash: scryptSync('kupets2026', sandboxSalt, 64).toString('hex'),
        passwordSalt: sandboxSalt,
        passwordBcrypt: undefined,
      }
    : row
)
writeDb(seed)

const server = spawn(process.execPath, ['server.js'], {
  cwd: SANDBOX,
  env: { ...process.env, PORT: String(PORT), TELEGRAM_DISABLE: '1' },
  stdio: ['ignore', 'pipe', 'pipe'],
})
server.stdout.on('data', () => {})
let serverErrors = ''
server.stderr.on('data', (chunk) => {
  serverErrors += chunk.toString()
})

const finish = (code) => {
  try {
    server.kill('SIGTERM')
  } catch {
    /* already gone */
  }
  try {
    rmSync(SANDBOX, { recursive: true, force: true })
  } catch {
    /* nothing to clean */
  }
  process.exit(code)
}

async function waitForServer(attempts = 80) {
  for (let i = 0; i < attempts; i += 1) {
    try {
      const response = await fetch(`${BASE}/payment-card`)
      if (response.ok) return true
    } catch {
      /* not up yet */
    }
    await sleep(300)
  }
  return false
}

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

async function solveCaptcha() {
  const challenge = await call('/captcha')
  return { captchaId: challenge.data?.id, captchaAnswer: '1' }
}

const walletOf = (db, userId) =>
  (db.wallets || []).find((row) => String(row.userId) === String(userId)) || { balance: 0 }
const transactionsOf = (db, userId) =>
  (db.walletTransactions || []).filter((row) => String(row.userId) === String(userId))
const promotionsOf = (db, listingId) =>
  (db.promotions || []).filter((row) => String(row.listingId) === String(listingId))
const listingOf = (db, id) => {
  for (const key of Object.keys(db)) {
    if (!Array.isArray(db[key])) continue
    const row = db[key].find((item) => String(item?.id) === String(id))
    if (row && row.name && (row.price !== undefined || row.moderationStatus !== undefined)) {
      return { collection: key, row }
    }
  }
  return { collection: '', row: null }
}
const daysBetween = (from, to) => (new Date(to).getTime() - new Date(from).getTime()) / DAY
const near = (actual, expected, tolerance = 0.05) => Math.abs(actual - expected) <= tolerance

await waitForServer()

// --- Sign in and put one listing of this seller on the counter --------------
const login = await call('/auth/login', {
  method: 'POST',
  body: { email: SELLER_EMAIL, password: 'kupets2026', ...(await solveCaptcha()) },
})
const token = login.data?.token
console.log('\n[0] Підготовка')
check('продавець входить в акаунт', Boolean(token), login.data?.error || '')
if (!token) finish(1)

const created = await call('/seller/products', {
  method: 'POST',
  token,
  body: {
    collection: 'electronics',
    name: 'Перевірка оплати з балансу',
    price: 999,
    description: 'Тимчасове оголошення тимчасової копії бази — не потрапляє в справжню базу.',
  },
})
const listingId = created.data?.id
check('оголошення створено', Boolean(listingId), created.data?.error || '')
if (!listingId) finish(1)

// The server's own quote for VIP, 30 days — the number every check below uses.
const prepared = await call('/me/payments/service/prepare', {
  method: 'POST',
  token,
  body: { serviceType: 'promotion', productId: listingId, tier: 'vip', days: 30 },
})
const vipPrice = Math.round(Number(prepared.data?.service?.amount) || 0)
const vipDays = Math.round(Number(prepared.data?.service?.durationDays) || 0)
check('сервер називає ціну VIP на 30 днів', vipPrice > 0 && vipDays === 30, `${vipPrice} ₴ · ${vipDays} дн.`)

// ---------------------------------------------------------------------------
console.log('\n[1] VIP на 30 днів із балансу')
// ---------------------------------------------------------------------------
const before = walletOf(readDb(), seller.id).balance
const pay1 = await call('/me/wallet/promote', {
  method: 'POST',
  token,
  body: { listingId, tier: 'vip', days: 30, idempotencyKey: 'check-vip-30-a' },
})
check('оплата пройшла', pay1.status === 201 && Boolean(pay1.data?.promotion?.id), pay1.data?.error || `status ${pay1.status}`)

let db = readDb()
let state = listingOf(db, listingId)
check(
  'списано рівно ціну послуги',
  walletOf(db, seller.id).balance === before - vipPrice,
  `${before} → ${walletOf(db, seller.id).balance}, ціна ${vipPrice}`
)
check(
  'у історії один рядок витрати на цю суму',
  transactionsOf(db, seller.id).filter((row) => row.type === 'expense' && row.amount === vipPrice).length === 1,
  `${transactionsOf(db, seller.id).length} рядків`
)
const promo1 = promotionsOf(db, listingId)
check('запис просування один', promo1.length === 1, `${promo1.length}`)
check(
  'строк у записі — 30 днів',
  near(daysBetween(promo1[0]?.startAt, promo1[0]?.endAt), 30, 0.01),
  `${promo1[0]?.startAt} → ${promo1[0]?.endAt}`
)
check(
  'оплату позначено як сплачену з балансу',
  promo1[0]?.paymentStatus === 'paid' && promo1[0]?.paymentMethod === 'balance',
  `${promo1[0]?.paymentStatus}/${promo1[0]?.paymentMethod}`
)
check(
  'обʼявлення отримало VIP-вікно на 30 днів',
  state.row?.promotionTier === 'vip' &&
    near(daysBetween(Date.now(), state.row?.promotionExpiresAt), 30, 0.02),
  `${state.row?.promotionTier} · ${state.row?.promotionExpiresAt}`
)
check(
  'обидва поля дати записані (старі екрани читають promotedUntil)',
  Boolean(state.row?.promotedUntil) && state.row?.promotedUntil === state.row?.promotionExpiresAt,
  `${state.row?.promotedUntil}`
)

// ---------------------------------------------------------------------------
console.log('\n[2] Те саме натискання ще раз (той самий ключ)')
// ---------------------------------------------------------------------------
const balanceAfter1 = walletOf(readDb(), seller.id).balance
const pay2 = await call('/me/wallet/promote', {
  method: 'POST',
  token,
  body: { listingId, tier: 'vip', days: 30, idempotencyKey: 'check-vip-30-a' },
})
db = readDb()
check('відповідь — уже куплене', pay2.data?.duplicate === true, `status ${pay2.status}`)
check('баланс не змінився', walletOf(db, seller.id).balance === balanceAfter1, `${walletOf(db, seller.id).balance}`)
check('другого запису просування немає', promotionsOf(db, listingId).length === 1, `${promotionsOf(db, listingId).length}`)

// ---------------------------------------------------------------------------
console.log('\n[3] Перезавантаження сторінки — новий ключ, те саме замовлення')
// ---------------------------------------------------------------------------
const pay3 = await call('/me/wallet/promote', {
  method: 'POST',
  token,
  body: { listingId, tier: 'vip', days: 30, idempotencyKey: 'check-vip-30-reloaded' },
})
db = readDb()
check(
  'послуга не вмикається і не списується вдруге',
  walletOf(db, seller.id).balance === balanceAfter1,
  `${balanceAfter1} → ${walletOf(db, seller.id).balance}`
)
check(
  'другого запису просування немає',
  promotionsOf(db, listingId).length === 1,
  `${promotionsOf(db, listingId).length}`
)
check(
  'сторінка отримує вже куплене замовлення',
  pay3.data?.duplicate === true || pay3.status === 409,
  `status ${pay3.status} · ${JSON.stringify(pay3.data || {}).slice(0, 160)}`
)

// ---------------------------------------------------------------------------
console.log('\n[4] Два натискання одночасно (дві вкладки)')
// ---------------------------------------------------------------------------
const balanceBefore4 = walletOf(readDb(), seller.id).balance
const [c1, c2] = await Promise.all([
  call('/me/wallet/promote', {
    method: 'POST',
    token,
    body: { listingId, tier: 'top', days: 7, idempotencyKey: 'check-top-tab-1' },
  }),
  call('/me/wallet/promote', {
    method: 'POST',
    token,
    body: { listingId, tier: 'top', days: 7, idempotencyKey: 'check-top-tab-2' },
  }),
])
const topPrice = Math.round(
  Number(
    (
      await call('/me/payments/service/prepare', {
        method: 'POST',
        token,
        body: { serviceType: 'promotion', productId: listingId, tier: 'top', days: 7 },
      })
    ).data?.service?.amount
  ) || 0
)
db = readDb()
const spent4 = balanceBefore4 - walletOf(db, seller.id).balance
check(
  'списано один раз',
  spent4 === topPrice,
  `списано ${spent4} ₴ за ціною ${topPrice} ₴ (відповіді: ${c1.status}/${c2.status})`
)
check(
  'записів ТОП — один',
  promotionsOf(db, listingId).filter((row) => row.tier === 'top').length === 1,
  `${promotionsOf(db, listingId).filter((row) => row.tier === 'top').length}`
)

// ---------------------------------------------------------------------------
console.log('\n[5] На балансі не вистачає')
// ---------------------------------------------------------------------------
// A second listing, so the first one keeps its running windows.
const second = await call('/seller/products', {
  method: 'POST',
  token,
  body: {
    collection: 'electronics',
    name: 'Перевірка нестачі балансу',
    price: 500,
    description: 'Тимчасове оголошення тимчасової копії бази.',
  },
})
const poorListingId = second.data?.id
const poorDb = readDb()
writeDb({
  ...poorDb,
  wallets: poorDb.wallets.map((row) =>
    String(row.userId) === String(seller.id) ? { ...row, balance: 10 } : row
  ),
})
const poor = await call('/me/wallet/promote', {
  method: 'POST',
  token,
  body: { listingId: poorListingId, tier: 'vip', days: 30, idempotencyKey: 'check-poor-1' },
})
db = readDb()
check('відповідь — потрібен переказ', poor.status === 202 && poor.data?.needsPayment === true, `status ${poor.status}`)
check('баланс не рухався', walletOf(db, seller.id).balance === 10, `${walletOf(db, seller.id).balance}`)
check('послуга НЕ ввімкнена', !promotionsOf(db, poorListingId).length, `${promotionsOf(db, poorListingId).length}`)
check(
  'обʼявлення без VIP-вікна',
  !listingOf(db, poorListingId).row?.promotionExpiresAt,
  String(listingOf(db, poorListingId).row?.promotionExpiresAt)
)
const poorRequestId = poor.data?.request?.id
check('заявка на переказ створена', Boolean(poorRequestId), poor.data?.error || '')

// ---------------------------------------------------------------------------
console.log('\n[6] Заявка на переказ відкрита → оплата з балансу')
// ---------------------------------------------------------------------------
const topUpDb = readDb()
writeDb({
  ...topUpDb,
  wallets: topUpDb.wallets.map((row) =>
    String(row.userId) === String(seller.id) ? { ...row, balance: 3652 } : row
  ),
})
const pay6 = await call('/me/wallet/promote', {
  method: 'POST',
  token,
  body: { listingId: poorListingId, tier: 'vip', days: 30, idempotencyKey: 'check-poor-2' },
})
db = readDb()
const openedRequest = (db.paymentRequests || []).find((row) => String(row.id) === String(poorRequestId))
check('оплата з балансу пройшла', pay6.status === 201, pay6.data?.error || `status ${pay6.status}`)
check('послуга ввімкнена один раз', promotionsOf(db, poorListingId).length === 1, `${promotionsOf(db, poorListingId).length}`)
check(
  'заявку на переказ закрито',
  ['cancelled', 'confirmed'].includes(String(openedRequest?.status)),
  String(openedRequest?.status)
)
if (openedRequest?.status === 'cancelled') {
  // The owner must not be able to confirm money for a service already paid.
  const adminLogin = await call('/admin/login', {
    method: 'POST',
    body: {
      password: JSON.parse(readFileSync(join(SANDBOX, 'admin.config.json'), 'utf8')).password,
      ...(await solveCaptcha()),
    },
  })
  const adminToken = adminLogin.data?.token
  const confirm = await call(`/admin/payment-requests/${poorRequestId}/confirm`, {
    method: 'POST',
    token: adminToken,
    body: {},
  })
  check(
    'скасовану заявку підтвердити не можна',
    confirm.status >= 400,
    `status ${confirm.status} · ${confirm.data?.error || ''}`
  )
  db = readDb()
  check(
    'другого вікна після відмови немає',
    promotionsOf(db, poorListingId).length === 1,
    `${promotionsOf(db, poorListingId).length}`
  )
}

// ---------------------------------------------------------------------------
console.log('\n[7] Стара пара «план + розміщення»')
// ---------------------------------------------------------------------------
const third = await call('/seller/products', {
  method: 'POST',
  token,
  body: {
    collection: 'electronics',
    name: 'Перевірка пари план-розміщення',
    price: 700,
    description: 'Тимчасове оголошення тимчасової копії бази.',
  },
})
const planListingId = third.data?.id
const planBefore = walletOf(readDb(), seller.id).balance
const planPay1 = await call('/me/wallet/promote', {
  method: 'POST',
  token,
  body: { listingId: planListingId, plan: '7d', placement: 'top', idempotencyKey: 'check-plan-1' },
})
const planPay2 = await call('/me/wallet/promote', {
  method: 'POST',
  token,
  body: { listingId: planListingId, plan: '7d', placement: 'top', idempotencyKey: 'check-plan-2' },
})
db = readDb()
const planSpent = planBefore - walletOf(db, seller.id).balance
const planRows = promotionsOf(db, planListingId)
check('перша оплата пройшла', planPay1.status === 201, planPay1.data?.error || `status ${planPay1.status}`)
check(
  'подвійного списання немає',
  planRows.length === 1 && planSpent === Math.round(Number(planRows[0]?.price) || 0),
  `${planRows.length} записів, списано ${planSpent} ₴ (2-й status ${planPay2.status})`
)
check(
  'обʼявлення отримало строк',
  Boolean(listingOf(db, planListingId).row?.promotedUntil),
  String(listingOf(db, planListingId).row?.promotedUntil)
)

// ---------------------------------------------------------------------------
console.log('\n[9] Переказ уже підтверджено — баланс не списує вдруге')
// ---------------------------------------------------------------------------
const fourth = await call('/seller/products', {
  method: 'POST',
  token,
  body: {
    collection: 'electronics',
    name: 'Перевірка підтвердженого переказу',
    price: 800,
    description: 'Тимчасове оголошення тимчасової копії бази.',
  },
})
const cardListingId = fourth.data?.id
const lowDb = readDb()
writeDb({
  ...lowDb,
  wallets: lowDb.wallets.map((row) =>
    String(row.userId) === String(seller.id) ? { ...row, balance: 0 } : row
  ),
})
const cardOpen = await call('/me/wallet/promote', {
  method: 'POST',
  token,
  body: { listingId: cardListingId, tier: 'vip', days: 7, idempotencyKey: 'check-card-1' },
})
const cardRequestId = cardOpen.data?.request?.id
const adminLogin = await call('/admin/login', {
  method: 'POST',
  body: {
    password: JSON.parse(readFileSync(join(SANDBOX, 'admin.config.json'), 'utf8')).password,
    ...(await solveCaptcha()),
  },
})
const adminToken = adminLogin.data?.token
check('власник бачить заявку на переказ', cardOpen.status === 202 && Boolean(cardRequestId), `status ${cardOpen.status}`)
const confirmed = await call(`/admin/payment-requests/${cardRequestId}/confirm`, {
  method: 'POST',
  token: adminToken,
  body: {},
})
db = readDb()
check('власник підтверджує переказ', confirmed.status === 200, confirmed.data?.error || `status ${confirmed.status}`)
check(
  'послугу ввімкнено підтвердженням',
  promotionsOf(db, cardListingId).length === 1 &&
    promotionsOf(db, cardListingId)[0]?.paymentMethod === 'card',
  `${promotionsOf(db, cardListingId).length}`
)
const richDb = readDb()
writeDb({
  ...richDb,
  wallets: richDb.wallets.map((row) =>
    String(row.userId) === String(seller.id) ? { ...row, balance: 3652 } : row
  ),
})
const balanceAfterCard = walletOf(readDb(), seller.id).balance
const again = await call('/me/wallet/promote', {
  method: 'POST',
  token,
  body: { listingId: cardListingId, tier: 'vip', days: 7, idempotencyKey: 'check-card-2' },
})
db = readDb()
check(
  'баланс не списано за вже оплачене',
  walletOf(db, seller.id).balance === balanceAfterCard,
  `${balanceAfterCard} → ${walletOf(db, seller.id).balance}`
)
check(
  'другого запису просування немає',
  promotionsOf(db, cardListingId).length === 1,
  `${promotionsOf(db, cardListingId).length}`
)
check('сторінка отримає вже оплачене', again.data?.duplicate === true, `status ${again.status}`)

// ---------------------------------------------------------------------------
console.log('\n[10] Справжнє продовження не блокується')
// ---------------------------------------------------------------------------
// A different LENGTH of the same row is a different order: it is bought.
const vip7 = await call('/me/wallet/promote', {
  method: 'POST',
  token,
  body: { listingId: cardListingId, tier: 'vip', days: 14, idempotencyKey: 'check-card-14' },
})
db = readDb()
check(
  'інший строк того самого ряду купується',
  vip7.status === 201 && vip7.data?.duplicate !== true && promotionsOf(db, cardListingId).length === 2,
  `status ${vip7.status} · ${promotionsOf(db, cardListingId).length} записів`
)
// The very same order, bought again later, is a real extension: the guard is a
// quarter of an hour wide, not a life sentence. The paid row is aged in the
// throwaway copy to stand where it would be a day later.
const agedDb = readDb()
const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString()
writeDb({
  ...agedDb,
  promotions: (agedDb.promotions || []).map((row) =>
    String(row.listingId) === String(cardListingId)
      ? { ...row, createdAt: twoHoursAgo }
      : row
  ),
})
const balanceBeforeExtend = walletOf(readDb(), seller.id).balance
// The window the listing carries before the extension — the new purchase must
// add its own days to it, not replace it.
const windowBeforeExtend = listingOf(readDb(), cardListingId).row?.promotionExpiresAt
const extend = await call('/me/wallet/promote', {
  method: 'POST',
  token,
  body: { listingId: cardListingId, tier: 'vip', days: 7, idempotencyKey: 'check-extend-1' },
})
db = readDb()
check(
  'пізніше те саме замовлення можна продовжити',
  extend.status === 201 && extend.data?.duplicate !== true,
  `status ${extend.status}`
)
check(
  'продовження списало гроші',
  walletOf(db, seller.id).balance < balanceBeforeExtend,
  `${balanceBeforeExtend} → ${walletOf(db, seller.id).balance}`
)
check(
  'вікно продовжено на куплений строк',
  near(
    daysBetween(windowBeforeExtend, listingOf(db, cardListingId).row?.promotionExpiresAt),
    7,
    0.01
  ),
  `${windowBeforeExtend} → ${listingOf(db, cardListingId).row?.promotionExpiresAt}`
)

// ---------------------------------------------------------------------------
console.log('\n[11] Суму не можна назвати із браузера')
// ---------------------------------------------------------------------------
const fifth = await call('/seller/products', {
  method: 'POST',
  token,
  body: {
    collection: 'electronics',
    name: 'Перевірка підміни суми',
    price: 300,
    description: 'Тимчасове оголошення тимчасової копії бази.',
  },
})
const forgedListingId = fifth.data?.id
const forgedQuote = await call('/me/payments/service/prepare', {
  method: 'POST',
  token,
  body: { serviceType: 'promotion', productId: forgedListingId, tier: 'vip', days: 30 },
})
const forgedPrice = Math.round(Number(forgedQuote.data?.service?.amount) || 0)
const beforeForged = walletOf(readDb(), seller.id).balance
await call('/me/wallet/promote', {
  method: 'POST',
  token,
  body: {
    listingId: forgedListingId,
    tier: 'vip',
    days: 30,
    price: 1,
    amount: 1,
    idempotencyKey: 'check-forged-1',
  },
})
db = readDb()
check(
  'списано ціну прайсу, а не надіслану',
  beforeForged - walletOf(db, seller.id).balance === forgedPrice,
  `списано ${beforeForged - walletOf(db, seller.id).balance} ₴ замість ${forgedPrice} ₴`
)

// ---------------------------------------------------------------------------
console.log('\n[12] Кнопка «Сплатити з балансу» на квитанції')
// ---------------------------------------------------------------------------

const bundle = join(SANDBOX, 'receipt-bundle.mjs')
writeFileSync(
  join(SANDBOX, 'receipt-entry.jsx'),
  `import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import Receipt from './src/features/payment/ServiceCheckoutReceipt.jsx'

const service = {
  serviceType: 'promotion', productId: 'abc12345', productTitle: 'Смартфон',
  tier: 'vip', serviceLabel: 'VIP-размещение', days: 30, durationDays: 30,
  amount: 449, basePrice: 449, discountAmount: 0, meta: {},
}

export function render(balance) {
  return renderToStaticMarkup(
    <MemoryRouter>
      <Receipt
        service={service}
        card={{ cardNumber: '0000 0000 0000 0000', cardHolder: 'Market', enabled: true }}
        listing={{ name: 'Смартфон', price: 1000 }}
        brand="Market"
        phase="ready"
        balance={balance}
        onPay={() => {}}
        onClaim={() => {}}
        onCancel={() => {}}
        onRestart={() => {}}
        onUploadReceipt={() => {}}
        onPayFromBalance={() => {}}
      />
    </MemoryRouter>,
  )
}
`
)
await build({
  entryPoints: [join(SANDBOX, 'receipt-entry.jsx')],
  outfile: bundle,
  bundle: true,
  format: 'esm',
  platform: 'node',
  jsx: 'automatic',
  external: ['react', 'react-dom', 'react-dom/server', 'react-router-dom'],
  loader: { '.js': 'jsx', '.jsx': 'jsx' },
  logLevel: 'silent',
})
const { render } = await import(pathToFileURL(bundle).href)
const richHtml = render(3652)
const poorHtml = render(10)
check(
  'балансу 3 652 ₴ вистачає — кнопка є',
  /Сплатити з балансу/.test(richHtml),
  richHtml.includes('Сплатити з балансу') ? '' : 'кнопки немає'
)
check(
  'балансу 10 ₴ не вистачає — кнопки немає',
  !/Сплатити з балансу/.test(poorHtml),
  poorHtml.includes('Сплатити з балансу') ? 'кнопка показана попри нестачу' : ''
)
check(
  'замість кнопки — переказ із реквізитами',
  /Реквізити для оплати/.test(poorHtml),
  'немає блоку реквізитів'
)

// ---------------------------------------------------------------------------
if (serverErrors.trim()) {
  console.log('\nСервер писав у stderr:')
  console.log(serverErrors.trim().split('\n').slice(0, 8).join('\n'))
}

console.log(`\n${failures === 0 ? 'Усі перевірки пройдено' : `${failures} перевірок не пройдено`}`)
finish(failures === 0 ? 0 : 1)
