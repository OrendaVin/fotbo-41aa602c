// Тимчасова перевірка кроку 5: реквізити читаються живі, знімок замовлення
// морозиться, а вимкнений прийом оплати закриває нові платежі.
//
//   node tmp/task5-check.mjs
//
// db.json копіюється перед запуском і повертається назад.

import { spawn } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'

const DB = 'db.json'
const BACKUP = readFileSync(DB, 'utf8')
const PORT = String(4900 + Math.floor(Math.random() * 60))
const BASE = `http://127.0.0.1:${PORT}`
const CONFIG = JSON.parse(readFileSync('admin.config.json', 'utf8'))

let failures = 0
const check = (name, ok, extra = '') => {
  if (ok) console.log(`  ✓ ${name}`)
  else {
    failures += 1
    console.log(`  ✗ ${name}${extra ? ` — ${extra}` : ''}`)
  }
}
const db = () => JSON.parse(readFileSync(DB, 'utf8'))
const save = (next) => writeFileSync(DB, JSON.stringify(next, null, 2))

/** The switch, changed the way the panel does it — through the API. */
async function setSwitch(open, token) {
  const res = await fetch(`${BASE}/api/admin/banner-payment-settings`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ paymentsEnabled: open }),
  })
  return { status: res.status, body: await res.json().catch(() => null) }
}

const server = spawn('node', ['server.js'], {
  env: { ...process.env, PORT, NODE_ENV: 'production', TELEGRAM_DISABLE: '1' },
  stdio: ['ignore', 'pipe', 'pipe'],
})
server.stderr.on('data', (chunk) => {
  const line = String(chunk)
  if (!/ExperimentalWarning|DeprecationWarning/.test(line)) process.stderr.write(line)
})

const wait = async (url, tries = 80) => {
  for (let i = 0; i < tries; i += 1) {
    try {
      const res = await fetch(url)
      if (res.status < 500) return true
    } catch {
      /* still booting */
    }
    await new Promise((r) => setTimeout(r, 250))
  }
  return false
}

try {
  if (!(await wait(`${BASE}/api/product-banner/offer`))) throw new Error('сервер не піднявся')

  const captchaId = await fetch(`${BASE}/api/captcha`).then((r) => r.json()).then((r) => r.id)
  const login = await fetch(`${BASE}/api/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password: CONFIG.password, captchaId, captchaAnswer: '1' }),
  }).then((r) => r.json())
  const token = login.token
  check('вдалося увійти в панель', Boolean(token))

  // ── 1. Live requisites, right now ────────────────────────────────────────
  const live = await fetch(`${BASE}/api/banner-payment-settings`).then((r) => r.json())
  check('публічні реквізити віддають картку з панелі', /^\d{4} \d{4} \d{4} \d{4}$/.test(live.cardNumber || ''), JSON.stringify(live.cardNumber))
  check('відкритий прийом оплати', live.enabled === true)

  // ── 2. A new order freezes the requisites it was shown ───────────────────
  const form = {
    customerName: 'Перевірка Кроку П’ять',
    phone: '+380 67 111 22 33',
    email: 'step5@example.com',
    termDays: 1,
    desktopImageUrl: '/uploads/1796068658664-0c97a51a.png',
    mobileImageUrl: '/uploads/1796068658664-0c97a51a.png',
    targetUrl: 'https://example.com/step5',
    requestId: `step5-${Date.now()}`,
  }
  const createdRes = await fetch(`${BASE}/api/product-banner/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(form),
  })
  const created = await createdRes.json()
  check('замовлення створено', createdRes.status === 201 || createdRes.status === 200, JSON.stringify(created).slice(0, 200))
  check('відповідь несе реквізити покупцеві', Boolean(created.payment?.cardNumber), JSON.stringify(created.payment || null).slice(0, 160))
  check('відповідь каже, що оплата відкрита', created.paymentsOpen === true)
  check('картка у відповіді = картка з панелі', created.payment?.cardNumber === live.cardNumber)

  const number = created.order?.orderNumber
  const accessToken = created.accessToken
  check('є номер і ключ доступу', Boolean(number && accessToken))

  const stored = db().bannerOrders.find((row) => row.orderNumber === number)
  check(
    'знімок реквізитів заморожений у самому замовленні',
    stored?.paymentSnapshot?.cardNumber === live.cardNumber &&
      Boolean(stored?.paymentSnapshot?.recipientName) &&
      Boolean(stored?.paymentSnapshot?.takenAt),
    JSON.stringify(stored?.paymentSnapshot || null).slice(0, 200)
  )

  // ── 3. The owner changes the card: the old order keeps its own copy ─────
  const changed = await fetch(`${BASE}/api/admin/banner-payment-settings`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...live, cardNumber: '4441 1111 2222 3333', recipientName: 'Новий Отримувач' }),
  }).then((r) => r.json())
  check('картку змінено через панель', changed.settings?.cardNumber === '4441 1111 2222 3333', JSON.stringify(changed).slice(0, 200))

  const buyerView = await fetch(`${BASE}/api/product-banner/orders/${number}?token=${accessToken}`).then((r) => r.json())
  check('старе замовлення показує СВОЮ картку, а не нову', buyerView.payment?.cardNumber === live.cardNumber, buyerView.payment?.cardNumber)
  check('джерело — копія із замовлення', buyerView.payment?.source === 'order')
  check('нових реквізитів на сторінці старого замовлення немає', buyerView.payment?.recipientName === stored.paymentSnapshot.recipientName)

  // ── 4. Payment switched off ─────────────────────────────────────────────
  const off = await setSwitch(false, token)
  check('перемикач вимкнено', off.body?.settings?.paymentsEnabled === false, JSON.stringify(off).slice(0, 160))

  const publicClosed = await fetch(`${BASE}/api/banner-payment-settings`).then((r) => r.json())
  check('публічні реквізити без картки', publicClosed.enabled === false && !publicClosed.cardNumber, JSON.stringify(publicClosed).slice(0, 160))

  const closedView = await fetch(`${BASE}/api/product-banner/orders/${number}?token=${accessToken}`).then((r) => r.json())
  check('сторінка замовлення каже «зупинено»', closedView.payment?.enabled === false && closedView.paymentsOpen === false)
  check('картки на закритій сторінці немає', !closedView.payment?.cardNumber)
  check('причина названа', typeof closedView.payment?.notice === 'string' && closedView.payment.notice.length > 20)
  check('сторінка знає, що копія реквізитів збережена', closedView.payment?.hasFrozenCopy === true)

  const claimClosed = await fetch(`${BASE}/api/product-banner/orders/${number}/claim`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token: accessToken }),
  })
  const claimBody = await claimClosed.json().catch(() => null)
  check('«я переказав» відмовлено', claimClosed.status === 400, String(claimClosed.status))
  check('відмова пояснює причину', /зупинено/i.test(String(claimBody?.error || '')), JSON.stringify(claimBody).slice(0, 160))
  check(
    'замовлення не змінилося від відмови',
    (() => {
      const row = db().bannerOrders.find((item) => item.orderNumber === number)
      return row?.status === 'pending_payment' && !row?.claim
    })()
  )

  const newOrderClosed = await fetch(`${BASE}/api/product-banner/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    // A DIFFERENT buyer on purpose: the same contact within a few minutes would
    // (correctly) get the order it already has back instead of a second one.
    body: JSON.stringify({
      ...form,
      phone: '+380 67 999 88 77',
      email: 'step5-second@example.com',
      requestId: `step5-b-${Date.now()}`,
    }),
  })
  const newOrderClosedBody = await newOrderClosed.json().catch(() => null)
  check('нове замовлення на оплату не приймається', newOrderClosed.status === 400, String(newOrderClosed.status))
  check('причина — зупинений прийом оплати', /зупинено/i.test(String(newOrderClosedBody?.error || '')), JSON.stringify(newOrderClosedBody).slice(0, 160))

  // ── 5. Payment opened again: everything comes back ──────────────────────
  await setSwitch(true, token)
  const reopened = await fetch(`${BASE}/api/product-banner/orders/${number}?token=${accessToken}`).then((r) => r.json())
  check('після відкриття картка знову видима', Boolean(reopened.payment?.cardNumber))
  check('і це все та сама стара картка замовлення', reopened.payment?.cardNumber === live.cardNumber)

  const claimOpen = await fetch(`${BASE}/api/product-banner/orders/${number}/claim`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token: accessToken }),
  })
  check('«я переказав» знову приймається', claimOpen.status === 200, String(claimOpen.status))
} catch (error) {
  failures += 1
  console.error('ПОМИЛКА ПЕРЕВІРКИ:', error?.message || error)
} finally {
  server.kill('SIGKILL')
  writeFileSync(DB, BACKUP)
}

console.log(failures ? `\n${failures} перевірок не пройдено` : '\nУсі перевірки пройдено')
process.exit(failures ? 1 : 0)
