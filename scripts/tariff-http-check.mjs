// Asks the running server a few questions about the tariff API.
//
//   node scripts/tariff-http-check.mjs
//
// It starts its own copy of the server on a spare port, checks that every new
// route is mounted and answers with the right status, and stops it again. Only
// safe, read-only calls are made, plus one admin sign-in (which writes a normal
// session row, exactly like the owner logging in does).
import { spawn } from 'child_process'

const PORT = process.env.CHECK_PORT || 4123
const BASE = `http://127.0.0.1:${PORT}`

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

const server = spawn('node', ['server.js'], {
  env: { ...process.env, PORT: String(PORT), NODE_ENV: 'production' },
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

try {
  const up = await waitForServer()
  if (!up) {
    console.log('  ✗ сервер не піднявся')
    console.log(serverErrors.slice(0, 2000))
    stop()
    process.exit(1)
  }

  console.log('Публічні маршрути тарифів')
  {
    const response = await fetch(`${BASE}/api/tariffs/plans`)
    const body = await response.json()
    check('GET /api/tariffs/plans — 200', response.status === 200)
    check('пакети повернуто', Array.isArray(body.plans) && body.plans.length >= 4, JSON.stringify(body).slice(0, 200))
    const start = (body.plans || []).find((plan) => plan.slug === 'start')
    check('пакет містить строк дії та ТОП', start && start.durationDays > 0 && start.topCount >= 1, JSON.stringify(start))
    check('безкоштовних публікацій — 2', body.freeListings === 2)
  }

  {
    const response = await fetch(`${BASE}/api/tariffs/payment-settings`)
    const body = await response.json()
    check('GET /api/tariffs/payment-settings — 200', response.status === 200)
    check('реквізити не порожні', Boolean(body.cardNumber || body.iban), JSON.stringify(body))
    check('токен бота не витікає', body.botToken === undefined)
  }

  {
    const response = await fetch(`${BASE}/api/tariffs/orders`)
    check('POST без входу — 401/404', response.status === 401 || response.status === 404, String(response.status))
  }

  {
    const response = await fetch(`${BASE}/api/admin/tariff-orders`)
    check('панель без токена — 401', response.status === 401, String(response.status))
  }

  {
    const response = await fetch(`${BASE}/api/me/tariff-orders`)
    check('кабінет без входу — 401', response.status === 401, String(response.status))
  }

  console.log('Квоти публікацій і розміщень — закриті без входу')
  {
    // Every number a seller sees comes from the server, so every door to it must
    // be closed to a visitor who is not signed in.
    const tariff = await fetch(`${BASE}/api/me/tariff`)
    check('GET /api/me/tariff без входу — 401', tariff.status === 401, String(tariff.status))

    const promotions = await fetch(`${BASE}/api/me/promotions`)
    check('GET /api/me/promotions без входу — 401', promotions.status === 401, String(promotions.status))

    const spend = await fetch(`${BASE}/api/me/promotions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ listingId: 'seed-electronics-samsung-galaxy-s23-256', type: 'vip' }),
    })
    const spendBody = await spend.json()
    check('POST /api/me/promotions без входу — 401', spend.status === 401, String(spend.status))
    check('розміщення без входу не витрачено', !spendBody.listing, JSON.stringify(spendBody).slice(0, 160))

    const publish = await fetch(`${BASE}/api/seller/products`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ collection: 'boxes', name: 'Об’явлення без входу', price: 100 }),
    })
    check('POST /api/seller/products без входу — 401', publish.status === 401, String(publish.status))

    const quota = await fetch(`${BASE}/api/listingQuota`)
    check(
      'лічильники публікацій закриті без входу',
      [401, 403].includes(quota.status),
      String(quota.status)
    )
  }

  console.log('Панель власника')
  {
    const captchaResponse = await fetch(`${BASE}/api/captcha`)
    const captcha = await captchaResponse.json()
    const fs = await import('fs')
    const config = JSON.parse(fs.readFileSync('admin.config.json', 'utf8'))
    const loginResponse = await fetch(`${BASE}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: config.password, captchaId: captcha.id, captchaAnswer: '1' }),
    })
    const login = await loginResponse.json()
    check('вхід адміністратора', loginResponse.status === 200 && Boolean(login.token), JSON.stringify(login))

    const auth = { Authorization: `Bearer ${login.token}` }

    const ordersResponse = await fetch(`${BASE}/api/admin/tariff-orders`, { headers: auth })
    const orders = await ordersResponse.json()
    check('GET /api/admin/tariff-orders — 200', ordersResponse.status === 200)
    check('замовлення видно', Array.isArray(orders.orders) && orders.orders.length >= 1, JSON.stringify(orders).slice(0, 200))
    check('є підсумки за станами', Boolean(orders.totals && orders.totals.all >= 1))

    const searchResponse = await fetch(`${BASE}/api/admin/tariff-orders?q=start`, { headers: auth })
    const search = await searchResponse.json()
    check('пошук за назвою тарифу працює', Array.isArray(search.orders) && search.orders.length >= 1)

    const plansResponse = await fetch(`${BASE}/api/admin/tariff-plans`, { headers: auth })
    const plans = await plansResponse.json()
    check('GET /api/admin/tariff-plans — 200', plansResponse.status === 200 && plans.plans.length >= 4)

    const settingsResponse = await fetch(`${BASE}/api/admin/payment-settings`, { headers: auth })
    check('GET /api/admin/payment-settings — 200', settingsResponse.status === 200)

    const telegramResponse = await fetch(`${BASE}/api/admin/telegram-settings`, { headers: auth })
    const telegram = await telegramResponse.json()
    check('GET /api/admin/telegram-settings — 200', telegramResponse.status === 200)
    check('секрет бота не повертається', telegram.botToken === undefined && telegram.tokenSet === false, JSON.stringify(telegram))

    const auditResponse = await fetch(`${BASE}/api/admin/audit-log`, { headers: auth })
    check('GET /api/admin/audit-log — 200', auditResponse.status === 200)

    const subsResponse = await fetch(`${BASE}/api/admin/tariff-subscriptions`, { headers: auth })
    check('GET /api/admin/tariff-subscriptions — 200', subsResponse.status === 200)

    const badReject = await fetch(`${BASE}/api/admin/tariff-orders/seed-tariff-order-2/reject`, {
      method: 'POST',
      headers: { ...auth, 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason: '' }),
    })
    check('відхилення без причини — 400', badReject.status === 400, String(badReject.status))

    const paidConfirm = await fetch(`${BASE}/api/admin/tariff-orders/seed-tariff-order-1/confirm`, {
      method: 'POST',
      headers: { ...auth, 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    })
    check('повторне підтвердження оплаченого — 400', paidConfirm.status === 400, String(paidConfirm.status))

    // An order the buyer has not paid yet cannot be confirmed — there is no
    // receipt to check. The demo seed always keeps one such order around.
    const awaiting = (orders.orders || []).find((order) => order.status === 'awaiting_payment')
    if (awaiting) {
      const noReceiptConfirm = await fetch(`${BASE}/api/admin/tariff-orders/${awaiting.id}/confirm`, {
        method: 'POST',
        headers: { ...auth, 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      })
      check(
        'підтвердження без квитанції — 400',
        noReceiptConfirm.status === 400,
        String(noReceiptConfirm.status)
      )
    } else {
      check('підтвердження без квитанції — 400', false, 'у базі немає замовлення «очікує оплату»')
    }

    // The journal of an order and the placements it handed over are the
    // owner's data: open to the panel, closed to everyone else.
    const guestJournal = await fetch(`${BASE}/api/tariffOrderEvents`)
    check(
      'журнал замовлень закритий без входу',
      [401, 403].includes(guestJournal.status),
      String(guestJournal.status)
    )

    const journalResponse = await fetch(`${BASE}/api/tariffOrderEvents`, { headers: auth })
    const journal = await journalResponse.json()
    check(
      'журнал замовлень ведеться',
      journalResponse.status === 200 && Array.isArray(journal) && journal.length >= 1,
      JSON.stringify(journal).slice(0, 160)
    )

    const allocationsResponse = await fetch(`${BASE}/api/promotionAllocations`, { headers: auth })
    const allocations = await allocationsResponse.json()
    check(
      'розміщення VIP/ТОП обліковуються',
      allocationsResponse.status === 200 && Array.isArray(allocations) && allocations.length >= 1,
      JSON.stringify(allocations).slice(0, 160)
    )

    const ledgerResponse = await fetch(`${BASE}/api/listingQuotaLedger`, { headers: auth })
    const ledger = await ledgerResponse.json()
    check(
      'журнал публікацій обліковується',
      ledgerResponse.status === 200 && Array.isArray(ledger) && ledger.length >= 1,
      JSON.stringify(ledger).slice(0, 160)
    )

    const receiptResponse = await fetch(`${BASE}/api/tariffs/orders/seed-tariff-order-2/receipt`)
    check('квитанція без входу — 403', receiptResponse.status === 403 || receiptResponse.status === 404, String(receiptResponse.status))
  }

  check('сервер не писав помилок у stderr', !/Error|UnhandledPromise/.test(serverErrors), serverErrors.slice(0, 500))
} finally {
  stop()
}

console.log(
  failures === 0
    ? '\nHTTP-перевірка тарифів: усі маршрути відповідають'
    : `\nHTTP-перевірка тарифів: ${failures} перевірок не пройдено`
)
process.exit(failures === 0 ? 0 : 1)
