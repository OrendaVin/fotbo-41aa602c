// End-to-end check of the INVOICE PAGE's data layer, against the REAL server.
//
//   node scripts/tariff-invoice-e2e.mjs
//
// It walks the exact path the /payment/tariff/:orderId screen relies on:
//   «Купити» → the server builds the invoice (price and conditions frozen) →
//   the buyer re-opens it after a reload → attaches a receipt → the order moves
//   to «Оплата на перевірці» → the owner confirms → the package is credited →
//   pressing «Купити» again reuses the same open order instead of a second one.
//
// Also checked: a manipulated request cannot change the amount, a stranger
// cannot open somebody else's invoice, an unsupported file is refused, and a
// paid order can never be credited twice.
//
// db.json is copied before the run and put back afterwards, so the check leaves
// no test rows (or uploaded receipts) behind.
import { spawn } from 'child_process'
import { readFileSync, writeFileSync, readdirSync, unlinkSync, existsSync } from 'fs'

const PORT = process.env.E2E_PORT || 4127
const BASE = `http://127.0.0.1:${PORT}`
const DB_PATH = 'db.json'
const backup = readFileSync(DB_PATH, 'utf8')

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

const register = async (name) => {
  const response = await fetch(`${BASE}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name,
      email: `invoice.${Date.now()}.${Math.random().toString(16).slice(2, 6)}@example.com`,
      password: 'MarketTest2026',
      phone: '+380 (67) 123 45 67',
      captchaId: await captchaId(),
      captchaAnswer: '1',
    }),
  })
  return { status: response.status, body: await response.json() }
}

const upload = async (orderId, token, { name, type, bytes }) => {
  const form = new FormData()
  form.append('file', new Blob([bytes], { type }), name)
  const response = await fetch(`${BASE}/api/tariffs/orders/${orderId}/receipt`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  })
  return { status: response.status, body: await response.json().catch(() => null) }
}

try {
  if (!(await waitForServer())) {
    console.log('  ✗ сервер не піднявся')
    console.log(serverErrors.slice(0, 1500))
    process.exit(1)
  }

  console.log('Рахунок за тариф')
  const buyer = await register('Тест Рахунок')
  check('акаунт покупця створено', buyer.status === 201 && Boolean(buyer.body.token), JSON.stringify(buyer.body).slice(0, 200))
  const auth = { Authorization: `Bearer ${buyer.body.token}` }
  const token = buyer.body.token

  const plansResponse = await fetch(`${BASE}/api/tariffs/plans`)
  const catalog = await plansResponse.json()
  const plan = (catalog.plans || []).find((row) => row.slug === 'start') || (catalog.plans || [])[1]
  check('є пакет для купівлі', Boolean(plan && plan.price > 0), JSON.stringify(catalog.plans || []).slice(0, 200))

  // «Купити»: the body names a package and nothing else. A price smuggled into
  // the request must be ignored — the server prices the package itself.
  const createResponse = await fetch(`${BASE}/api/tariffs/orders`, {
    method: 'POST',
    headers: { ...auth, 'Content-Type': 'application/json' },
    body: JSON.stringify({ planId: plan.id, price: 1, publications: 9999 }),
  })
  const created = await createResponse.json()
  const order = created.order || null
  check('замовлення створено', createResponse.status === 201 && Boolean(order?.id), JSON.stringify(created).slice(0, 300))
  check('номер замовлення є', Boolean(order?.number))
  check('суму взято з пакета, а не з запиту', Number(order?.price) === Number(plan.price), `${order?.price} vs ${plan.price}`)
  check('кількість публікацій з пакета', Number(order?.publications) === Number(plan.listings))
  check('строк дії з пакета', Number(order?.durationDays) === Number(plan.durationDays))
  check('VIP/ТОП з пакета', Number(order?.vipCount) === Number(plan.vipCount) && Number(order?.topCount) === Number(plan.topCount))
  check('статус — очікує оплату', order?.status === 'awaiting_payment', String(order?.status))
  check(
    'призначення платежу з назвою пакета й номером',
    String(order?.paymentPurpose || '').includes(plan.name) && String(order?.paymentPurpose || '').includes(order?.number),
    String(order?.paymentPurpose)
  )
  check('реквізити повернуто разом із рахунком', Boolean(created.paymentSettings?.cardNumber || created.paymentSettings?.iban))

  // A reload of the invoice page.
  const openResponse = await fetch(`${BASE}/api/tariffs/orders/${order.id}`, { headers: auth })
  const opened = await openResponse.json()
  check('рахунок відкривається повторно', openResponse.status === 200 && opened.order?.id === order.id)
  check('квитанції ще немає', opened.receipt === null)
  check('реквізити доступні покупцю', Boolean(opened.paymentSettings?.cardNumber || opened.paymentSettings?.iban))

  // Somebody else's invoice stays closed.
  const stranger = await register('Тест Чужий')
  const strangerResponse = await fetch(`${BASE}/api/tariffs/orders/${order.id}`, {
    headers: { Authorization: `Bearer ${stranger.body.token}` },
  })
  check('чуже замовлення — 403', strangerResponse.status === 403, String(strangerResponse.status))

  const strangerReceipt = await fetch(`${BASE}/api/tariffs/orders/${order.id}/receipt`, {
    headers: { Authorization: `Bearer ${stranger.body.token}` },
  })
  check('чужа квитанція — 403/404', [403, 404].includes(strangerReceipt.status), String(strangerReceipt.status))

  const anon = await fetch(`${BASE}/api/tariffs/orders/${order.id}`)
  check('без входу рахунок не читається', [401, 403].includes(anon.status), String(anon.status))

  console.log('Квитанція')
  const wrongType = await upload(order.id, token, {
    name: 'receipt.txt',
    type: 'text/plain',
    bytes: Buffer.from('not a receipt'),
  })
  check('чужий формат файлу — відмова', wrongType.status === 400, String(wrongType.status))

  const uploaded = await upload(order.id, token, { name: 'receipt.png', type: 'image/png', bytes: PNG })
  check('квитанцію прийнято', uploaded.status === 201, JSON.stringify(uploaded.body).slice(0, 200))
  check('замовлення на перевірці', uploaded.body?.order?.status === 'on_review', String(uploaded.body?.order?.status))
  check('квитанція прив’язана до замовлення', uploaded.body?.receipt?.orderId === order.id)
  check('назва файлу збережена', uploaded.body?.receipt?.originalName === 'receipt.png')
  const firstReceiptId = uploaded.body?.receipt?.id

  const receiptResponse = await fetch(`${BASE}/api/tariffs/orders/${order.id}/receipt`, { headers: auth })
  check('квитанція відкривається покупцем', receiptResponse.status === 200, String(receiptResponse.status))
  check(
    'квитанція віддається як зображення',
    String(receiptResponse.headers.get('content-type') || '').includes('image'),
    String(receiptResponse.headers.get('content-type'))
  )

  // Pressing «Купити» again while the receipt is being checked must reuse the
  // open order — never leave a second invoice in the panel.
  const again = await fetch(`${BASE}/api/tariffs/orders`, {
    method: 'POST',
    headers: { ...auth, 'Content-Type': 'application/json' },
    body: JSON.stringify({ planId: plan.id }),
  })
  const againBody = await again.json()
  check('повторне «Купити» відкриває те саме замовлення', againBody.order?.id === order.id && againBody.reused === true)

  const mine = await fetch(`${BASE}/api/me/tariff-orders`, { headers: auth })
  const myOrders = await mine.json()
  check('у кабінеті рівно одне замовлення', Array.isArray(myOrders) && myOrders.length === 1, JSON.stringify(myOrders).slice(0, 200))
  check('замовлення в кабінеті з квитанцією', Boolean(myOrders?.[0]?.receipt?.id))

  // A second file replaces the receipt of the SAME order.
  const replaced = await upload(order.id, token, { name: 'receipt-2.png', type: 'image/png', bytes: PNG })
  check('нову квитанцію прийнято', replaced.status === 201, String(replaced.status))
  check('квитанція замінена, а не додана', replaced.body?.receipt?.id !== firstReceiptId)
  const afterReplace = await fetch(`${BASE}/api/me/tariff-orders`, { headers: auth })
  const afterReplaceOrders = await afterReplace.json()
  check('дублюючого замовлення не створено', Array.isArray(afterReplaceOrders) && afterReplaceOrders.length === 1)

  console.log('Підтвердження оплати власником')
  const config = JSON.parse(readFileSync('admin.config.json', 'utf8'))
  const loginResponse = await fetch(`${BASE}/api/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password: config.password, captchaId: await captchaId(), captchaAnswer: '1' }),
  })
  const login = await loginResponse.json()
  const adminAuth = { Authorization: `Bearer ${login.token}` }
  check('вхід у панель', loginResponse.status === 200 && Boolean(login.token), JSON.stringify(login).slice(0, 200))

  const queueResponse = await fetch(`${BASE}/api/admin/tariff-orders?status=on_review`, { headers: adminAuth })
  const queue = await queueResponse.json()
  check(
    'замовлення з квитанцією у черзі панелі',
    (queue.orders || []).some((row) => row.id === order.id),
    JSON.stringify(queue.totals || {}).slice(0, 200)
  )

  const confirmResponse = await fetch(`${BASE}/api/admin/tariff-orders/${order.id}/confirm`, {
    method: 'POST',
    headers: { ...adminAuth, 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
  })
  const confirmed = await confirmResponse.json()
  check('оплату підтверджено', confirmResponse.status === 200, JSON.stringify(confirmed).slice(0, 200))
  check('замовлення оплачене', confirmed.order?.status === 'paid', String(confirmed.order?.status))
  check('тариф створено', Boolean(confirmed.subscription?.id))

  const second = await fetch(`${BASE}/api/admin/tariff-orders/${order.id}/confirm`, {
    method: 'POST',
    headers: { ...adminAuth, 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
  })
  check('повторне підтвердження — відмова (без подвійного нарахування)', second.status === 400, String(second.status))

  const paidView = await fetch(`${BASE}/api/tariffs/orders/${order.id}`, { headers: auth })
  const paidOrder = await paidView.json()
  check('покупець бачить «Оплачено»', paidOrder.order?.status === 'paid')
  check('публікації нараховано', Number(paidOrder.order?.publications) === Number(plan.listings))

  const myTariff = await fetch(`${BASE}/api/me/tariff`, { headers: auth })
  const tariff = await myTariff.json()
  check('«Мій тариф» показує активний пакет', tariff.subscription?.planName === plan.name, JSON.stringify(tariff.subscription || {}).slice(0, 200))
  check('лічильник публікацій рахує пакет', Number(tariff.quota?.publicationsTotal) >= Number(plan.listings), JSON.stringify(tariff.quota || {}).slice(0, 200))

  const paidUpload = await upload(order.id, token, { name: 'late.png', type: 'image/png', bytes: PNG })
  check('квитанція до оплаченого замовлення не приймається', paidUpload.status === 400, String(paidUpload.status))

  check('сервер не писав помилок', !/Unhandled|TypeError|ReferenceError/.test(serverErrors), serverErrors.slice(0, 400))
} finally {
  stop()
  writeFileSync(DB_PATH, backup)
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
    ? '\nРахунок за тариф: усі сценарії пройдено'
    : `\nРахунок за тариф: ${failures} перевірок не пройдено`
)
process.exit(failures === 0 ? 0 : 1)
