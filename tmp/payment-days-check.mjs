// Оплата послуги (VIP / ТОП) — НАСКРІЗНА ПЕРЕВІРКА ОБОХ ДВЕРЕЙ.
//
//   node tmp/payment-days-check.mjs
//
// Один прогін, який доводить усе, що обіцяє цей етап, на живому сервері й на
// копії проєкту (справжня база власника не змінюється — це перевіряється
// хешем у кінці):
//
//   1. ПОМИЛКА «reading 'days'». Сторінка оплати читала строк у відповіді, якої
//      немає (відкритих заявок нуль → null). Перевіряється і сам вираз, і те,
//      що рахунок без строку, зі сміттєвим строком і зі строком 30 днів
//      приходить із сервера без 500.
//   2. ЦІНА Й ЗНИЖКА. Акція створюється через адмінку (як це робить власник):
//      VIP −20 % на 30 днів і ТОП −49 ₴ на 14 днів. Ціну називає сервер, вона
//      збігається з прайсом і з публічною ціною акції, а сума знижки лягає в
//      замовлення (priceSnapshot) — тобто «фактично оплачена сума» зберігається.
//   3. БАЛАНС. Баланс 3 652 ₴ ≥ ціна → оплата проходить: списано рівно ціну,
//      один рядок історії, одне просування на 30 днів, оголошення стало VIP.
//   4. ОДНЕ СПИСАННЯ. Той самий ключ, новий ключ після перезавантаження, дві
//      вкладки одночасно — гроші знімаються один раз.
//   5. ПЕРЕКАЗ. Балансу не вистачає → 202 і заявка на переказ із сумою зі
//      знижкою і купленим строком; квитанція прикріплюється; до підтвердження
//      власником НІЧОГО не активовано; підтвердження вмикає рівно на 14 днів і
//      рівно на сплачену суму; повторне підтвердження відхиляється.
//   6. ДВА СПОСОБИ НА ОДНУ ПОСЛУГУ. Відкритий переказ + оплата з балансу =
//      заявку закрито, просування одне, підтвердити закриту заявку нічим.
//   7. ВІДМОВА. Відмова без причини неможлива; після відмови нічого не
//      активовано, причина збережена.
//   8. TELEGRAM. Кожна оплачена покупка народжує РІВНО одне повідомлення в
//      черзі (бот увімкнений із вигаданим токеном, відправник вимкнений —
//      перевіряється черга, не мережа); повторний скан нічого не додає;
//      нічого не «відправлено» фальшиво.
//   9. ЧЕРГА ВЛАСНИКА. Підтверджений переказ видно в «Оплати та квитанції»
//      одним рядком, із фактично сплаченою сумою і квитанцією, яка
//      відкривається лише з токеном адміністратора.
//  10. ДАНІ ВЛАСНИКА. db.json поза пісочницею — байт у байт той самий.

import { spawn } from 'child_process'
import { createHash } from 'crypto'
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from 'fs'
import { tmpdir } from 'os'
import { dirname, join, resolve } from 'path'
import { fileURLToPath, pathToFileURL } from 'url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const PORT = process.env.CHECK_PORT || 4257
const BASE = `http://127.0.0.1:${PORT}/api`
const SANDBOX = mkdtempSync(join(tmpdir(), 'payment-days-'))
const DAY = 24 * 60 * 60 * 1000

let failures = 0
const check = (name, ok, detail = '') => {
  if (!ok) failures += 1
  console.log(`  ${ok ? '✓' : '✗'} ${name}${!ok && detail ? ` — ${detail}` : ''}`)
}
const section = (title) => console.log(`\n${title}`)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const sha = (path) => createHash('sha256').update(readFileSync(path)).digest('hex')
const LIVE_DB = join(ROOT, 'db.json')
const liveHash = sha(LIVE_DB)
const liveSize = readFileSync(LIVE_DB).length

// ---------------------------------------------------------------------------
// Пісочниця: копія сервера, модулів, src і бази
// ---------------------------------------------------------------------------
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
const MODULES = join(SANDBOX, 'node_modules')
symlinkSync(join(ROOT, 'node_modules'), MODULES, 'dir')

const DB_PATH = join(SANDBOX, 'db.json')
const readDbFile = () => JSON.parse(readFileSync(DB_PATH, 'utf8'))
const writeDbFile = (db) => writeFileSync(DB_PATH, JSON.stringify(db, null, 2))

// The sandbox starts with a clean notification watermark, so the very first scan
// (2,5 s after boot) sets «from here on» and only THIS run's purchases can be
// announced — the owner's own history never floods the queue of the check.
{
  const seed = readDbFile()
  delete seed.adNotificationSync
  seed.telegramSettings = [
    {
      ...(seed.telegramSettings?.[0] || { id: 'telegram' }),
      enabled: true,
      adminChatId: '987654',
      notifyOnVip: true,
      notifyOnTop: true,
      notifyOnBoost: true,
      notifyOnBanner: true,
    },
  ]
  writeDbFile(seed)
}

// The bot is switched on with a token that exists only in the environment, and
// the sender is switched off: what this run reads is the QUEUE, never the network.
const BOT_TOKEN = '123456:PAYMENT-E2E-FAKE'

const server = spawn(process.execPath, ['server.js'], {
  cwd: SANDBOX,
  env: {
    ...process.env,
    PORT: String(PORT),
    TELEGRAM_BOT_TOKEN: BOT_TOKEN,
    TELEGRAM_DISABLE: '1',
  },
  stdio: ['ignore', 'ignore', 'pipe'],
})
let serverErrors = ''
server.stderr.on('data', (chunk) => {
  serverErrors += chunk.toString()
})

async function api(path, { method = 'GET', token, body } = {}) {
  const response = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  })
  return { status: response.status, body: await response.json().catch(() => null) }
}

const captchaId = async () => (await (await fetch(`${BASE}/captcha`)).json()).id

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==',
  'base64',
)

async function uploadReceipt(token) {
  const form = new FormData()
  form.append('file', new Blob([PNG], { type: 'image/png' }), 'receipt.png')
  const response = await fetch(`${BASE}/me/payments/receipt`, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: form,
  })
  return { status: response.status, body: await response.json().catch(() => null) }
}

const daysBetween = (from, to) =>
  Math.round((new Date(to).getTime() - new Date(from).getTime()) / DAY)

const promotionsOf = (db, listingId) =>
  (db.promotions || []).filter((row) => String(row.listingId) === String(listingId))

const balanceOf = (db, userId) =>
  Number((db.wallets || []).find((row) => String(row.userId) === String(userId))?.balance) || 0

const setBalance = (userId, amount) => {
  const db = readDbFile()
  const rows = db.wallets || []
  const index = rows.findIndex((row) => String(row.userId) === String(userId))
  if (index === -1) {
    rows.push({
      id: `wallet-e2e-${userId}`,
      userId,
      balance: amount,
      currency: 'UAH',
      updatedAt: new Date().toISOString(),
    })
  } else {
    rows[index] = { ...rows[index], balance: amount, updatedAt: new Date().toISOString() }
  }
  db.wallets = rows
  writeDbFile(db)
}

const stop = () => {
  try {
    server.kill('SIGTERM')
  } catch {
    /* already gone */
  }
}

let ok = false
try {
  let ready = false
  for (let i = 0; i < 120; i += 1) {
    try {
      const probe = await fetch(`${BASE}/promotion-pricing`)
      if (probe.ok) {
        ready = true
        break
      }
    } catch {
      /* not up yet */
    }
    await sleep(300)
  }
  if (!ready) throw new Error(`сервер не піднявся: ${serverErrors.slice(0, 400)}`)

  // The advertising scan starts with the server and its FIRST pass only writes
  // the watermark («from this moment on»): purchases made before it are history
  // and are never announced. So the check waits for that moment instead of
  // racing it — otherwise the first purchase of the run would legitimately be
  // treated as «before installation» and stay silent.
  let baseline = false
  for (let i = 0; i < 40; i += 1) {
    if ((readDbFile().adNotificationSync || []).length) {
      baseline = true
      break
    }
    await sleep(500)
  }
  check('скан сповіщень увімкнувся (водяний знак «з цього моменту»)', baseline)

  const config = JSON.parse(readFileSync(join(SANDBOX, 'admin.config.json'), 'utf8'))
  const admin = await api('/admin/login', {
    method: 'POST',
    body: { password: config.password, captchaId: await captchaId(), captchaAnswer: '1' },
  })
  const adminToken = admin.body?.token
  check('вхід адміністратора', Boolean(adminToken), String(admin.status))

  const registered = await api('/auth/register', {
    method: 'POST',
    body: {
      name: 'Тест Оплати Послуги',
      email: `e2e.payment.${Date.now()}@example.com`,
      password: 'MarketTest2026',
      phone: '+380 (67) 111 22 33',
      captchaId: await captchaId(),
      captchaAnswer: '1',
    },
  })
  const token = registered.body?.token
  const userId = String(registered.body?.user?.id || '')
  check('акаунт продавця створено', Boolean(token) && Boolean(userId), String(registered.status))

  // A shop with three published listings: A — VIP, B — ТОП, C — дві вкладки.
  const sellerId = `seller-e2e-${userId}`
  const listingA = `listing-a-${userId}`
  const listingB = `listing-b-${userId}`
  const listingC = `listing-c-${userId}`
  {
    const seed = readDbFile()
    seed.sellers = [
      ...(seed.sellers || []),
      {
        id: sellerId,
        userId,
        name: 'Тестовий магазин оплати',
        status: 'approved',
        phone: '+380 (67) 111 22 33',
        createdAt: new Date().toISOString(),
      },
    ]
    const row = (id, name, price) => ({
      id,
      sellerId,
      name,
      slug: id,
      description: 'Оголошення, створене наскрізною перевіркою оплати — зникає разом із копією бази.',
      price,
      city: 'Київ',
      moderationStatus: 'auto_approved',
      createdAt: new Date().toISOString(),
    })
    seed.boxes = [
      ...(seed.boxes || []),
      row(listingA, 'Тестовий бокс для VIP', 2400),
      row(listingB, 'Тестовий бокс для ТОП', 3100),
      row(listingC, 'Тестовий бокс для двох вкладок', 1800),
    ]
    seed.wallets = [
      ...(seed.wallets || []).filter((item) => String(item.userId) !== userId),
      {
        id: `wallet-e2e-${userId}`,
        userId,
        balance: 3652,
        currency: 'UAH',
        updatedAt: new Date().toISOString(),
      },
    ]
    writeDbFile(seed)
  }

  const priceOf = (code, days) => {
    const db = readDbFile()
    return (
      (db.promotionTariffs || []).find(
        (row) => row.serviceCode === code && Number(row.days) === days && row.active !== false,
      )?.price || 0
    )
  }

  // -------------------------------------------------------------------------
  section('[1] Помилка «Cannot read properties of null (reading \'days\')»')
  // -------------------------------------------------------------------------
  const { safeTerm, normalizeServiceQuote } = await import(
    pathToFileURL(join(SANDBOX, 'src/features/payment/serviceCheckout.js')).href
  )
  let oldThrew = false
  try {
    // Рівно той вираз, що стояв на сторінці до виправлення.
    void (safeTerm(null.days) || 0)
  } catch (error) {
    oldThrew = /reading 'days'/.test(String(error?.message))
  }
  check('старий вираз падав на читанні «days»', oldThrew)
  check('новий читає строк безпечно (null → 0)', safeTerm(null?.days) === 0)
  check('нормалізатор порожнього рахунку не падає', normalizeServiceQuote({})?.durationDays === 7)
  check(
    'нормалізатор сміттєвого строку бере строк із адреси',
    normalizeServiceQuote({ days: 'abc' }, { fallbackDays: 30 })?.durationDays === 30,
  )

  const prepare = (body) =>
    api('/me/payments/service/prepare', { method: 'POST', token, body })

  const noTerm = await prepare({ serviceType: 'promotion', productId: listingA, tier: 'vip' })
  check(
    'рахунок без строку в адресі — 200 і строк із прайсу',
    noTerm.status === 200 && Number(noTerm.body?.service?.durationDays) > 0,
    `${noTerm.status} · ${noTerm.body?.service?.durationDays}`,
  )
  let garbageOk = true
  for (const broken of ['abc', '-5', '0', '9999', '30.7']) {
    const answer = await prepare({
      serviceType: 'promotion',
      productId: listingA,
      tier: 'vip',
      days: broken,
    })
    if (answer.status >= 500) garbageOk = false
  }
  check('сміттєвий строк у адресі не дає 500', garbageOk)

  const thirty = await prepare({
    serviceType: 'promotion',
    productId: listingA,
    tier: 'vip',
    days: 30,
  })

  // -------------------------------------------------------------------------
  section('[2] Акція: ціна і знижка приходять від сервера')
  // -------------------------------------------------------------------------
  const now = Date.now()
  const iso = (ms) => new Date(ms).toISOString()
  const vipCampaign = await api('/admin/ad-promotions', {
    method: 'POST',
    token: adminToken,
    body: {
      serviceKey: 'vip',
      title: 'Перевірка: VIP −20 %',
      discountType: 'percent',
      discountValue: 20,
      planIds: ['vip-30'],
      startsAt: iso(now - 60 * 60 * 1000),
      endsAt: iso(now + 2 * DAY),
    },
  })
  check(
    'акцію VIP −20 % створено в адмінці',
    vipCampaign.status === 201 && Boolean(vipCampaign.body?.promotion?.id),
    String(vipCampaign.status),
  )
  const topCampaign = await api('/admin/ad-promotions', {
    method: 'POST',
    token: adminToken,
    body: {
      serviceKey: 'top',
      title: 'Перевірка: ТОП −49 ₴',
      discountType: 'fixed',
      discountValue: 49,
      planIds: ['top-14'],
      startsAt: iso(now - 60 * 60 * 1000),
      endsAt: iso(now + 2 * DAY),
    },
  })
  check(
    'акцію ТОП −49 ₴ створено в адмінці',
    topCampaign.status === 201 && Boolean(topCampaign.body?.promotion?.id),
    String(topCampaign.status),
  )

  const vipBase = priceOf('vip', 30)
  const topBase = priceOf('top', 14)
  // The quote is asked AFTER the campaign exists: the payment page is opened
  // after the owner created the deal, exactly as in real life.
  const thirtyWithDeal = await prepare({
    serviceType: 'promotion',
    productId: listingA,
    tier: 'vip',
    days: 30,
  })
  check(
    'строк 30 днів доїжджає до рахунку',
    Number(thirtyWithDeal.body?.service?.durationDays) === 30,
    String(thirtyWithDeal.body?.service?.durationDays),
  )
  const vipQuote = await api('/ad-promotions/quote?service=vip&days=30')
  const topQuote = await api('/ad-promotions/quote?service=top&days=14')
  const vipExpected = vipBase - Math.round((vipBase * 20) / 100)
  const topExpected = topBase - 49

  check(
    `ціна VIP на 30 днів зі знижкою — ${vipExpected} ₴ (прайс ${vipBase} ₴)`,
    Number(thirtyWithDeal.body?.service?.amount) === vipExpected,
    `${thirtyWithDeal.body?.service?.amount} ₴`,
  )
  check(
    'у рахунку є звичайна ціна і сума знижки, разом — ціна до сплати',
    Number(thirtyWithDeal.body?.service?.basePrice) -
      Number(thirtyWithDeal.body?.service?.discountAmount) ===
      vipExpected &&
      Number(thirtyWithDeal.body?.service?.discountAmount) === vipBase - vipExpected,
    `${thirtyWithDeal.body?.service?.basePrice} − ${thirtyWithDeal.body?.service?.discountAmount}`,
  )
  check(
    'публічна ціна акції збігається з рахунком',
    Number(vipQuote.body?.finalPrice) === vipExpected,
    `${vipQuote.body?.finalPrice} ₴`,
  )
  check(
    `ціна ТОП на 14 днів зі знижкою — ${topExpected} ₴ (прайс ${topBase} ₴)`,
    Number(topQuote.body?.finalPrice) === topExpected,
    `${topQuote.body?.finalPrice} ₴`,
  )

  // -------------------------------------------------------------------------
  section('[3] Балансу 3 652 ₴ вистачає — VIP на 30 днів')
  // -------------------------------------------------------------------------
  const payVip = await api('/me/wallet/promote', {
    method: 'POST',
    token,
    body: { listingId: listingA, tier: 'vip', days: 30, idempotencyKey: 'e2e-vip-30' },
  })
  check(
    'оплату з балансу прийнято',
    payVip.status === 201 && Boolean(payVip.body?.promotion?.id),
    `${payVip.status} · ${JSON.stringify(payVip.body).slice(0, 140)}`,
  )
  const afterVip = readDbFile()
  const vipPromotion = (afterVip.promotions || []).find(
    (row) => String(row.listingId) === listingA && String(row.tier) === 'vip',
  )
  check(
    'списано рівно ціну послуги',
    balanceOf(afterVip, userId) === 3652 - vipExpected,
    `${balanceOf(afterVip, userId)} ₴ (було 3652, ціна ${vipExpected})`,
  )
  const expense = (afterVip.walletTransactions || []).filter(
    (row) => String(row.userId) === userId && String(row.type) === 'expense',
  )
  check(
    'в історії один рядок витрати на цю суму',
    expense.length === 1 && Number(expense[0].amount) === vipExpected,
    `${expense.length} рядків · ${expense[0]?.amount}`,
  )
  check('у покупця рівно одне просування VIP', promotionsOf(afterVip, listingA).length === 1)
  check(
    'строк просування — 30 днів',
    Number(vipPromotion?.days) === 30,
    String(vipPromotion?.days),
  )
  check(
    'фактично сплачена сума збережена зі знижкою',
    Number(vipPromotion?.price) === vipExpected &&
      Number(vipPromotion?.basePrice) === vipBase &&
      Number(vipPromotion?.discountAmount) === vipBase - vipExpected,
    `${vipPromotion?.price} = ${vipPromotion?.basePrice} − ${vipPromotion?.discountAmount}`,
  )
  check(
    'акція, за якою куплено, записана в замовленні',
    String(vipPromotion?.campaignId) === String(vipCampaign.body?.promotion?.id),
    String(vipPromotion?.campaignId || '—'),
  )
  check(
    'оплату позначено як «з балансу»',
    String(vipPromotion?.paymentMethod) === 'balance' &&
      String(vipPromotion?.paymentStatus) === 'paid',
    `${vipPromotion?.paymentMethod} · ${vipPromotion?.paymentStatus}`,
  )
  check(
    'вікно на оголошенні — 30 днів від сьогодні',
    daysBetween(new Date(), vipPromotion?.endAt) === 30,
    `${vipPromotion?.endAt} (${daysBetween(new Date(), vipPromotion?.endAt)} днів)`,
  )
  const listingRowA = (afterVip.boxes || []).find((row) => String(row.id) === listingA)
  check(
    'оголошення стало VIP до тієї ж дати',
    String(listingRowA?.promotionTier) === 'vip' &&
      String(listingRowA?.promotedUntil) === String(vipPromotion?.endAt),
    `${listingRowA?.promotionTier} · ${listingRowA?.promotedUntil}`,
  )
  const publicBoxes = await api('/boxes')
  const publicA = (Array.isArray(publicBoxes.body) ? publicBoxes.body : []).find(
    (row) => String(row.id) === listingA,
  )
  check('каталог бачить оголошення як VIP', String(publicA?.promotionTier) === 'vip', String(publicA?.promotionTier))

  // -------------------------------------------------------------------------
  section('[4] Повторні натискання не списують вдруге')
  // -------------------------------------------------------------------------
  const sameKey = await api('/me/wallet/promote', {
    method: 'POST',
    token,
    body: { listingId: listingA, tier: 'vip', days: 30, idempotencyKey: 'e2e-vip-30' },
  })
  check('той самий ключ — відповідь «уже куплено»', sameKey.body?.duplicate === true, String(sameKey.status))

  const newKey = await api('/me/wallet/promote', {
    method: 'POST',
    token,
    body: { listingId: listingA, tier: 'vip', days: 30, idempotencyKey: 'e2e-vip-30-reload' },
  })
  check('новий ключ після перезавантаження — «уже куплено»', newKey.body?.duplicate === true, String(newKey.status))

  const afterRepeats = readDbFile()
  check(
    'баланс не рухався після двох повторів',
    balanceOf(afterRepeats, userId) === 3652 - vipExpected,
    `${balanceOf(afterRepeats, userId)} ₴`,
  )
  check('просування все ще одне', promotionsOf(afterRepeats, listingA).length === 1)

  // Дві вкладки одночасно — на третьому оголошенні, щоб покупка була справді нова.
  setBalance(userId, 1000)
  const [tabOne, tabTwo] = await Promise.all([
    api('/me/wallet/promote', {
      method: 'POST',
      token,
      body: { listingId: listingC, tier: 'vip', days: 3, idempotencyKey: 'e2e-tab-one' },
    }),
    api('/me/wallet/promote', {
      method: 'POST',
      token,
      body: { listingId: listingC, tier: 'vip', days: 3, idempotencyKey: 'e2e-tab-two' },
    }),
  ])
  const afterTabs = readDbFile()
  const tabRows = promotionsOf(afterTabs, listingC)
  const vip3 = priceOf('vip', 3)
  check(
    'дві вкладки одночасно — рівно одне списання',
    tabRows.length === 1 && balanceOf(afterTabs, userId) === 1000 - vip3,
    `${tabRows.length} просувань · баланс ${balanceOf(afterTabs, userId)} ₴`,
  )
  check(
    'одна з двох відповідей — «уже куплено»',
    [tabOne, tabTwo].filter((answer) => answer.body?.duplicate === true).length === 1,
    `${tabOne.status}/${tabTwo.status}`,
  )

  // -------------------------------------------------------------------------
  section('[5] Балансу не вистачає — переказ, і активація лише після підтвердження')
  // -------------------------------------------------------------------------
  setBalance(userId, 0)
  const topPay = await api('/me/wallet/promote', {
    method: 'POST',
    token,
    body: { listingId: listingB, tier: 'top', days: 14, idempotencyKey: 'e2e-top-14' },
  })
  const topRequest = topPay.body?.request
  check(
    'замість списання відкрито заявку на переказ (202)',
    topPay.status === 202 && Boolean(topRequest?.id),
    `${topPay.status} · ${JSON.stringify(topPay.body).slice(0, 140)}`,
  )
  check(
    `у заявці фактично сплачена сума — ${topExpected} ₴`,
    Number(topRequest?.amount) === topExpected,
    `${topRequest?.amount} ₴`,
  )
  check(
    'у заявці куплений строк — 14 днів',
    Number(topRequest?.days || topRequest?.meta?.days) === 14,
    `${topRequest?.days} / ${topRequest?.meta?.days}`,
  )
  check(
    'у заявці збережено знижку акції',
    Number(topRequest?.priceSnapshot?.discountAmount) === 49,
    JSON.stringify(topRequest?.priceSnapshot || {}).slice(0, 140),
  )
  check(
    'у заявці є код платежу й реквізити',
    Boolean(topRequest?.reference) && Boolean(topPay.body?.card?.cardNumber),
    topRequest?.reference || '—',
  )
  check('баланс не рухався', balanceOf(readDbFile(), userId) === 0)

  const stillNothing = readDbFile()
  check('до підтвердження ТОП не активовано', promotionsOf(stillNothing, listingB).length === 0)
  check(
    'оголошення без просування',
    String((stillNothing.boxes || []).find((row) => String(row.id) === listingB)?.promotionTier || '') === '',
  )

  const uploaded = await uploadReceipt(token)
  check('квитанцію завантажено', uploaded.status === 200 && Boolean(uploaded.body?.url), String(uploaded.status))

  const claimed = await api(`/me/payments/${topRequest.id}/claim`, {
    method: 'POST',
    token,
    body: { receiptUrl: uploaded.body?.url },
  })
  check(
    '«Я переказав(ла)» переводить заявку в чергу',
    claimed.status === 200 && claimed.body?.status === 'claimed',
    `${claimed.status} · ${claimed.body?.status}`,
  )
  check('квитанція збережена на заявці', Boolean(claimed.body?.receiptUrl), String(claimed.body?.receiptUrl || '—'))

  const duplicateRequest = await api('/me/wallet/promote', {
    method: 'POST',
    token,
    body: { listingId: listingB, tier: 'top', days: 14, idempotencyKey: 'e2e-top-14-again' },
  })
  const openRows = (readDbFile().paymentRequests || []).filter(
    (row) => String(row.refId) === listingB && String(row.userId) === userId,
  )
  check(
    'повторний клік не відкриває другої заявки',
    duplicateRequest.status === 202 && openRows.length === 1,
    `${duplicateRequest.status} · ${openRows.length} заявок`,
  )
  check(
    'і не активує нічого',
    promotionsOf(readDbFile(), listingB).length === 0,
    String(promotionsOf(readDbFile(), listingB).length),
  )

  const confirmed = await api(`/admin/payment-requests/${topRequest.id}/confirm`, {
    method: 'POST',
    token: adminToken,
    body: {},
  })
  const topPromotion = confirmed.body?.promotion
  check(
    'власник підтверджує оплату — ТОП увімкнено',
    confirmed.status === 200 && String(topPromotion?.tier) === 'top',
    `${confirmed.status} · ${JSON.stringify(confirmed.body).slice(0, 140)}`,
  )
  check(
    'строк — рівно куплені 14 днів',
    Number(topPromotion?.days) === 14 && daysBetween(new Date(), topPromotion?.endAt) === 14,
    `${topPromotion?.days} · ${daysBetween(new Date(), topPromotion?.endAt)} днів`,
  )
  check(
    'оплачено рівно суму заявки (зі знижкою)',
    Number(topPromotion?.price) === topExpected &&
      Number(topPromotion?.discountAmount) === 49,
    `${topPromotion?.price} ₴`,
  )
  check(
    'заявку закрито як підтверджену',
    String(confirmed.body?.request?.status) === 'confirmed',
    String(confirmed.body?.request?.status),
  )
  check(
    'оголошення стало ТОП до тієї ж дати',
    String(
      (readDbFile().boxes || []).find((row) => String(row.id) === listingB)?.promotionTier,
    ) === 'top',
  )
  check('баланс так і не списано', balanceOf(readDbFile(), userId) === 0)

  const again = await api(`/admin/payment-requests/${topRequest.id}/confirm`, {
    method: 'POST',
    token: adminToken,
    body: {},
  })
  check(
    'повторне підтвердження відхилено',
    again.status === 400,
    `${again.status} · ${again.body?.error || ''}`,
  )
  check('другого просування не додано', promotionsOf(readDbFile(), listingB).length === 1)

  // -------------------------------------------------------------------------
  section('[6] Одна послуга не оплачується двічі: переказ + баланс')
  // -------------------------------------------------------------------------
  const opened = await api('/me/payments/service', {
    method: 'POST',
    token,
    body: { serviceType: 'promotion', productId: listingA, tier: 'vip', days: 7, submit: false },
  })
  const vipSevenRequest = opened.body?.request
  check(
    'заявку на переказ VIP на 7 днів відкрито',
    opened.status === 201 && Boolean(vipSevenRequest?.id),
    `${opened.status} · ${opened.body?.error || ''}`,
  )
  await api(`/me/payments/${vipSevenRequest.id}/claim`, { method: 'POST', token, body: {} })

  setBalance(userId, 2000)
  const vipSeven = priceOf('vip', 7)
  const paidFromBalance = await api('/me/wallet/promote', {
    method: 'POST',
    token,
    body: { listingId: listingA, tier: 'vip', days: 7, idempotencyKey: 'e2e-vip-7' },
  })
  check(
    'оплата з балансу проходить',
    paidFromBalance.status === 201,
    `${paidFromBalance.status} · ${JSON.stringify(paidFromBalance.body).slice(0, 120)}`,
  )
  const afterBoth = readDbFile()
  const closedRequest = (afterBoth.paymentRequests || []).find(
    (row) => String(row.id) === String(vipSevenRequest.id),
  )
  check(
    'відкриту заявку на переказ закрито тією ж дією',
    String(closedRequest?.status) === 'cancelled',
    String(closedRequest?.status),
  )
  check(
    'списано рівно одну ціну (2000 − 149)',
    balanceOf(afterBoth, userId) === 2000 - vipSeven,
    `${balanceOf(afterBoth, userId)} ₴`,
  )
  const vipSevenRows = (afterBoth.promotions || []).filter(
    (row) => String(row.listingId) === listingA && Number(row.days) === 7,
  )
  check('просування VIP на 7 днів одне', vipSevenRows.length === 1, String(vipSevenRows.length))

  const confirmClosed = await api(`/admin/payment-requests/${vipSevenRequest.id}/confirm`, {
    method: 'POST',
    token: adminToken,
    body: {},
  })
  check(
    'підтвердження закритої заявки відхилено',
    confirmClosed.status === 400,
    `${confirmClosed.status} · ${confirmClosed.body?.error || ''}`,
  )
  check(
    'другого вікна не додано',
    (readDbFile().promotions || []).filter(
      (row) => String(row.listingId) === listingA && Number(row.days) === 7,
    ).length === 1,
  )

  // -------------------------------------------------------------------------
  section('[7] Відмова: без причини не можна, після відмови нічого не ввімкнено')
  // -------------------------------------------------------------------------
  setBalance(userId, 0)
  const topThree = await api('/me/wallet/promote', {
    method: 'POST',
    token,
    body: { listingId: listingB, tier: 'top', days: 3, idempotencyKey: 'e2e-top-3' },
  })
  const topThreeRequest = topThree.body?.request
  check(
    'заявку на ТОП на 3 дні відкрито',
    topThree.status === 202 && Boolean(topThreeRequest?.id),
    String(topThree.status),
  )
  const noReason = await api(`/admin/ads-payments/pr:${topThreeRequest.id}/reject`, {
    method: 'POST',
    token: adminToken,
    body: {},
  })
  check('відмова без причини неможлива', noReason.status === 400, `${noReason.status} · ${noReason.body?.error || ''}`)
  const rejected = await api(`/admin/ads-payments/pr:${topThreeRequest.id}/reject`, {
    method: 'POST',
    token: adminToken,
    body: { reason: 'Кошти не надійшли' },
  })
  check(
    'відмова з причиною приймається чергою власника',
    rejected.status === 200 && String(rejected.body?.decided?.payment?.status) === 'rejected',
    `${rejected.status} · ${rejected.body?.error || rejected.body?.decidedStatus || ''}`,
  )
  const afterReject = readDbFile()
  check(
    'після відмови третього ТОП не активовано',
    (afterReject.promotions || []).filter(
      (row) => String(row.listingId) === listingB && Number(row.days) === 3,
    ).length === 0,
  )
  check(
    'причину відмови збережено',
    String(
      (afterReject.paymentRequests || []).find((row) => String(row.id) === String(topThreeRequest.id))
        ?.note || '',
    ).includes('Кошти'),
  )
  check(
    'діючий ТОП на 14 днів не постраждав',
    String(
      (afterReject.boxes || []).find((row) => String(row.id) === listingB)?.promotionTier,
    ) === 'top',
  )

  // -------------------------------------------------------------------------
  section('[8] Telegram: одна покупка — одне повідомлення, без дублів')
  // -------------------------------------------------------------------------
  const paidPromotionIds = (readDbFile().promotions || [])
    .filter((row) => row.paymentStatus === 'paid' && [listingA, listingB, listingC].includes(String(row.listingId)))
    .map((row) => String(row.id))
  // The key the bot files the message under: the derived order id is
  // `promotion:<id>`, so the key is `<event>:promotion:<id>`.
  const expectedKeys = paidPromotionIds
    .map((id) => {
      const row = (readDbFile().promotions || []).find((item) => String(item.id) === id)
      const type = row?.tier === 'top' ? 'top_purchase' : row?.tier === 'vip' ? 'vip_purchase' : ''
      return type ? `${type}:promotion:${id}` : ''
    })
    .filter(Boolean)

  const journalFor = (keys) =>
    (readDbFile().telegramNotification || []).filter((row) => keys.includes(String(row.dedupeKey)))
  const outboxFor = (keys) =>
    (readDbFile().telegramOutbox || []).filter((row) => keys.includes(String(row.dedupeKey)))

  let journal = []
  for (let i = 0; i < 60 && journal.length < expectedKeys.length; i += 1) {
    await sleep(1000)
    journal = journalFor(expectedKeys)
  }
  const foundKeys = new Set(journal.map((row) => String(row.dedupeKey)))
  const missing = expectedKeys.filter((key) => !foundKeys.has(key))
  check(
    `кожна з ${expectedKeys.length} оплачених покупок потрапила в журнал рівно одним рядком`,
    journal.length === expectedKeys.length && missing.length === 0,
    `${journal.length} рядків; бракує: ${missing.join(', ') || '—'}`,
  )
  check(
    'у журналі позначено, що бот може говорити (черга, а не «пропущено»)',
    journal.every((row) => row.status === 'queued'),
    journal.map((row) => row.status).join(','),
  )
  const outbox = outboxFor(expectedKeys)
  check(
    'у черзі Telegram рівно одне повідомлення на покупку',
    outbox.length === expectedKeys.length &&
      new Set(outbox.map((row) => row.dedupeKey)).size === expectedKeys.length,
    `${outbox.length} повідомлень`,
  )
  const vipThirtyRow = (readDbFile().promotions || []).find(
    (row) => String(row.listingId) === listingA && Number(row.days) === 30,
  )
  const vipMessage = outbox.find(
    (row) => String(row.dedupeKey) === `vip_purchase:promotion:${vipThirtyRow?.id}`,
  )
  check(
    'повідомлення про VIP містить суму, строк і номер замовлення',
    Boolean(vipMessage?.text) &&
      vipMessage.text.includes(String(vipExpected)) &&
      /30\s*днів/.test(vipMessage.text) &&
      /№/.test(vipMessage.text),
    (vipMessage?.text || '—').replace(/\n/g, ' | ').slice(0, 200),
  )
  check(
    'нічого не «відправлено» фальшиво — відправник вимкнений',
    outbox.every((row) => row.status === 'queued' && Number(row.attempts) === 0),
    outbox.map((row) => `${row.status}/${row.attempts}`).join(','),
  )

  // Next scan tick must not repeat anything.
  await sleep(17000)
  check(
    'наступний скан не додає ні рядка в журнал',
    journalFor(expectedKeys).length === expectedKeys.length,
    String(journalFor(expectedKeys).length),
  )
  check(
    'і не додає другого повідомлення в чергу',
    outboxFor(expectedKeys).length === expectedKeys.length,
    String(outboxFor(expectedKeys).length),
  )

  // -------------------------------------------------------------------------
  section('[9] «Оплати та квитанції»: один рядок, сплачена сума, квитанція')
  // -------------------------------------------------------------------------
  const desk = await api('/admin/ads-payments', { token: adminToken })
  const paymentId = `pr:${topRequest.id}`
  const deskRows = (desk.body?.payments || []).filter((row) => String(row.id) === paymentId)
  check('підтверджений переказ видно в черзі рівно одним рядком', deskRows.length === 1, `${deskRows.length} рядків`)
  const deskRow = deskRows[0]
  check(
    'у черзі фактично сплачена сума зі знижкою',
    Number(deskRow?.paidAmount) === topExpected && Number(deskRow?.amount) === topExpected,
    `${deskRow?.paidAmount} ₴ (звичайна ${deskRow?.basePrice} ₴)`,
  )
  check(
    'статус у черзі — «підтверджено», послуга названа ТОП',
    String(deskRow?.status) === 'confirmed' && String(deskRow?.serviceKey) === 'top',
    `${deskRow?.status} · ${deskRow?.serviceKey}`,
  )
  check('квитанція видна в рядку', Boolean(deskRow?.receipt), String(deskRow?.receipt?.name || '—'))

  const receiptAnon = await fetch(`${BASE}/admin/ads-payments/${paymentId}/receipt`)
  check('без токена адміністратора квитанція не відкривається', receiptAnon.status === 401, `${receiptAnon.status}`)
  const receiptAuthed = await fetch(`${BASE}/admin/ads-payments/${paymentId}/receipt`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  })
  check(
    'власник відкриває квитанцію як зображення',
    receiptAuthed.status === 200 &&
      String(receiptAuthed.headers.get('content-type') || '').includes('image/png'),
    `${receiptAuthed.status} · ${receiptAuthed.headers.get('content-type')}`,
  )

  const rejectedDesk = (desk.body?.payments || []).filter(
    (row) => String(row.id) === `pr:${topThreeRequest.id}`,
  )
  check(
    'відхилена оплата у списку одна й зі статусом «відхилено»',
    rejectedDesk.length === 1 && String(rejectedDesk[0]?.status) === 'rejected',
    `${rejectedDesk.length} · ${rejectedDesk[0]?.status}`,
  )
  check(
    'відхилена оплата не показана як сплачена',
    Number(rejectedDesk[0]?.paidAmount) === 0,
    String(rejectedDesk[0]?.paidAmount),
  )

  // -------------------------------------------------------------------------
  section('[10] Дані власника не змінені')
  // -------------------------------------------------------------------------
  check(
    'db.json справжнього сайту — байт у байт той самий',
    sha(LIVE_DB) === liveHash && readFileSync(LIVE_DB).length === liveSize,
  )

  const failed = failures
  console.log(
    failed === 0
      ? '\nУСІ ПЕРЕВІРКИ ПРОЙДЕНО'
      : `\nПРОВАЛЕНО ${failed} перевірок`,
  )
  ok = failed === 0
} catch (error) {
  console.error(error)
  if (serverErrors) console.error(serverErrors.slice(0, 800))
} finally {
  stop()
  try {
    unlinkSync(MODULES)
  } catch {
    /* the symlink is already gone */
  }
  rmSync(SANDBOX, { recursive: true, force: true })
}
process.exit(ok ? 0 : 1)
