// Temporary check for the CABINET panels («Мій тариф» / «Мої просування»):
// does /me/tariff and /me/promotions really answer with every field the panels
// read, and does spending a bundled placement move the counters?
//
//   node tmp/account-panels-check.mjs
//
// It backs db.json up, walks one purchase to «оплачено», reads the cabinet
// payloads, spends one VIP placement on a listing of its own and prints the
// fields. db.json is put back at the end.
import { spawn } from 'child_process'
import { readFileSync, writeFileSync, renameSync } from 'fs'

const PORT = process.env.CHECK_PORT || 4131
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

const readDbFile = () => JSON.parse(readFileSync(DB_PATH, 'utf8'))
const writeDbFile = (db) => {
  const tmp = `${DB_PATH}.check-tmp`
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

const captchaId = async () => {
  const response = await fetch(`${BASE}/api/captcha`)
  return (await response.json()).id
}

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
)

try {
  for (let i = 0; i < 60; i += 1) {
    try {
      const probe = await fetch(`${BASE}/api/tariffs/plans`)
      if (probe.ok) break
    } catch (error) {
      /* not up yet */
    }
    await sleep(300)
  }

  const config = JSON.parse(readFileSync('admin.config.json', 'utf8'))
  const login = await jsonRequest('/admin/login', {
    method: 'POST',
    body: { password: config.password, captchaId: await captchaId(), captchaAnswer: '1' },
  })
  const adminToken = login.body?.token

  const registered = await jsonRequest('/auth/register', {
    method: 'POST',
    body: {
      name: 'Тест Кабінету',
      email: `cabinet.${Date.now()}@example.com`,
      password: 'MarketTest2026',
      phone: '+380 (67) 000 11 22',
      captchaId: await captchaId(),
      captchaAnswer: '1',
    },
  })
  const token = registered.body?.token
  const userId = String(registered.body?.user?.id || '')
  check('акаунт створено', registered.status === 201 && Boolean(token) && Boolean(userId))

  // ---------------------------------------------------------------------
  console.log('1. Порожній кабінет — безкоштовні публікації')
  // ---------------------------------------------------------------------
  const empty = await jsonRequest('/me/tariff', { token })
  check('GET /me/tariff відповідає', empty.status === 200)
  check('пакета ще немає', empty.body?.subscription === null, JSON.stringify(empty.body?.subscription))
  check(
    'безкоштовні: ліміт 2, використано 0, залишилось 2',
    empty.body?.quota?.freeLimit === 2 &&
      empty.body?.quota?.freeUsed === 0 &&
      empty.body?.quota?.freeRemaining === 2,
    JSON.stringify(empty.body?.quota)
  )
  check('публікувати можна', empty.body?.quota?.canPublish === true)
  check(
    'історія та повідомлення — порожні масиви',
    Array.isArray(empty.body?.orders) &&
      empty.body.orders.length === 0 &&
      Array.isArray(empty.body?.notifications)
  )

  // ---------------------------------------------------------------------
  console.log('2. Купівля пакета → «оплачено»')
  // ---------------------------------------------------------------------
  const catalog = await jsonRequest('/tariffs/plans')
  const plans = catalog.body?.plans || []
  const plan =
    plans.find((row) => row.vipCount > 0 && row.topCount > 0) ||
    plans.find((row) => row.slug === 'business')
  check('є пакет із VIP і ТОП', Boolean(plan), JSON.stringify(plans.map((p) => p.slug)))

  const created = await jsonRequest('/tariffs/orders', {
    method: 'POST',
    token,
    body: { planId: plan.id },
  })
  const order = created.body?.order
  check('рахунок створено', created.status === 201 && Boolean(order?.id))

  const form = new FormData()
  form.append('file', new Blob([PNG], { type: 'image/png' }), 'receipt.png')
  const uploaded = await fetch(`${BASE}/api/tariffs/orders/${order.id}/receipt`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  })
  check('квитанцію надіслано', uploaded.status === 201, String(uploaded.status))

  const confirmed = await jsonRequest(`/admin/tariff-orders/${order.id}/confirm`, {
    method: 'POST',
    token: adminToken,
    body: {},
  })
  check('власник підтвердив оплату', confirmed.status === 200, JSON.stringify(confirmed.body).slice(0, 200))

  // ---------------------------------------------------------------------
  console.log('3. «Мій тариф» після активації — усе, що друкує панель')
  // ---------------------------------------------------------------------
  const after = await jsonRequest('/me/tariff', { token })
  const sub = after.body?.subscription || {}
  const quota = after.body?.quota || {}
  const firstOrder = (after.body?.orders || [])[0] || {}

  check('пакет активний', sub.status === 'active' && sub.isLive === true, JSON.stringify({ s: sub.status, l: sub.isLive }))
  check('назва пакета збігається', String(sub.planName) === String(plan.name), `${sub.planName} vs ${plan.name}`)
  check('усього публікацій = з пакета', Number(sub.publicationsTotal) === Number(plan.listings), String(sub.publicationsTotal))
  check('використано публікацій = 0', Number(sub.publicationsUsed) === 0)
  check('VIP/ТОП усього = з пакета', Number(sub.vipTotal) === Number(plan.vipCount) && Number(sub.topTotal) === Number(plan.topCount))
  check('роки: старт і кінець', Boolean(sub.startsAt) && Boolean(sub.endsAt), JSON.stringify({ a: sub.startsAt, b: sub.endsAt }))
  check('строк одного розміщення', Number(sub.placementDays) > 0, String(sub.placementDays))
  check('замовлення, що оплатило пакет', String(sub.orderId) === String(order.id), `${sub.orderId} vs ${order.id}`)
  check('оплачені публікації в квоті', Number(quota.paidRemaining) >= Number(plan.listings), String(quota.paidRemaining))
  check(
    'історія: номер, сума, статус, квитанція',
    Boolean(firstOrder.number) &&
      Number(firstOrder.price) === Number(plan.price) &&
      firstOrder.status === 'paid' &&
      Boolean(firstOrder.receipt?.originalName),
    JSON.stringify({
      n: firstOrder.number,
      p: firstOrder.price,
      s: firstOrder.status,
      r: firstOrder.receipt?.originalName,
    })
  )
  check(
    'повідомлення про активацію',
    (after.body?.notifications || []).some((row) => String(row.type).includes('activated')),
    JSON.stringify((after.body?.notifications || []).map((r) => r.type))
  )

  // ---------------------------------------------------------------------
  console.log('4. «Мої просування» — баланс і витрата одного розміщення')
  // ---------------------------------------------------------------------
  // One published listing of this account, written straight into the collection
  // the catalog reads (the route accepts a row that carries its own userId).
  const db = readDbFile()
  const listingId = `check-listing-${userId.slice(0, 6)}`
  db.electronics = [
    {
      id: listingId,
      slug: listingId,
      name: 'Тестове оголошення кабінету',
      price: 1200,
      userId,
      sellerId: `check-seller-${userId.slice(0, 6)}`,
      category: '3',
      images: [],
      moderationStatus: 'auto_approved',
      createdAt: new Date().toISOString(),
    },
    ...(db.electronics || []),
  ]
  writeDbFile(db)

  const promoBefore = await jsonRequest('/me/promotions', { token })
  check('GET /me/promotions відповідає', promoBefore.status === 200)
  check(
    'баланс: VIP і ТОП отримано з пакета',
    Number(promoBefore.body?.available?.vip) === Number(plan.vipCount) &&
      Number(promoBefore.body?.available?.top) === Number(plan.topCount),
    JSON.stringify(promoBefore.body?.available)
  )
  check('строк розміщення в панелі', Number(promoBefore.body?.placementDays) > 0)
  check(
    'моє оголошення у списку',
    (promoBefore.body?.listings || []).some((row) => String(row.id) === listingId),
    JSON.stringify((promoBefore.body?.listings || []).map((r) => r.id))
  )

  const spent = await jsonRequest('/me/promotions', {
    method: 'POST',
    token,
    body: { type: 'vip', listingId },
  })
  check('розміщення застосовано', spent.status === 201, JSON.stringify(spent.body).slice(0, 200))
  check(
    'лічильник VIP зменшився на один',
    Number(spent.body?.available?.vip) === Number(plan.vipCount) - 1,
    JSON.stringify(spent.body?.available)
  )
  check(
    'у просування є дати й назва',
    Boolean(spent.body?.promotion?.startAt) &&
      Boolean(spent.body?.promotion?.endAt) &&
      String(spent.body?.promotion?.listingName) === 'Тестове оголошення кабінету',
    JSON.stringify(spent.body?.promotion)
  )

  const promoAfter = await jsonRequest('/me/promotions', { token })
  const active = (promoAfter.body?.promotions || [])[0] || {}
  check(
    'історія просувань: tier, listingName, startAt, endAt, status',
    String(active.tier) === 'vip' &&
      Boolean(active.listingName) &&
      Boolean(active.startAt) &&
      Boolean(active.endAt) &&
      String(active.status) === 'active',
    JSON.stringify(active)
  )
  check(
    'оголошення позначене VIP у списку',
    (promoAfter.body?.listings || []).some(
      (row) => String(row.id) === listingId && String(row.promotionTier) === 'vip'
    )
  )

  const again = await jsonRequest('/me/promotions', {
    method: 'POST',
    token,
    body: { type: 'vip', listingId: 'no-such-listing' },
  })
  check('чуже оголошення відхилено', again.status === 404, String(again.status))
} catch (error) {
  failures += 1
  console.log(`  ✗ помилка перевірки: ${error.message}`)
  console.log(serverErrors.slice(0, 1200))
} finally {
  try {
    server.kill('SIGTERM')
  } catch (error) {
    /* already gone */
  }
  const tmp = `${DB_PATH}.check-tmp`
  writeFileSync(tmp, backup)
  renameSync(tmp, DB_PATH)
  console.log(failures === 0 ? '\nУсі перевірки кабінету пройдені.' : `\nПровалено: ${failures}`)
  process.exit(failures === 0 ? 0 : 1)
}
