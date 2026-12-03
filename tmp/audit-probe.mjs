// Scratch probe: exercises the advertising subsystem against a copy of db.json.
import { spawn } from 'child_process'
import { createHash } from 'crypto'
import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'fs'

const PORT = String(4600 + Math.floor(Math.random() * 400))
const BASE = `http://127.0.0.1:${PORT}`
const backup = readFileSync('db.json', 'utf8')
const hashOf = (s) => createHash('sha256').update(s).digest('hex')
const originalHash = hashOf(backup)
copyFileSync('db.json', 'tmp/audit-db-copy.json')
const config = JSON.parse(readFileSync('admin.config.json', 'utf8'))

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const readDb = () => JSON.parse(readFileSync('db.json', 'utf8'))
const writeDb = (db) => writeFileSync('db.json', JSON.stringify(db, null, 2))

const server = spawn('node', ['server.js'], {
  env: { ...process.env, PORT, TELEGRAM_DISABLE: '1' },
  stdio: ['ignore', 'pipe', 'pipe'],
})
let ready = false
server.stdout.on('data', (c) => {
  if (c.toString().includes(`server on ${PORT}`)) ready = true
})
server.stderr.on('data', (c) => process.env.VERBOSE && console.error('[srv]', c.toString()))

const req = async (path, { method = 'GET', token, body } = {}) => {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  const text = await res.text()
  let json = null
  try {
    json = JSON.parse(text)
  } catch {
    json = { raw: text.slice(0, 200) }
  }
  return { status: res.status, json }
}

const log = (label, value) => console.log(`\n### ${label}\n`, JSON.stringify(value, null, 1).slice(0, 1400))

try {
  for (let i = 0; i < 80 && !ready; i += 1) await sleep(300)
  if (!ready) throw new Error('server did not start')

  const challenge = await req('/api/captcha')
  console.log('captcha', challenge.status, challenge.json)
  const login = await req('/api/admin/login', {
    method: 'POST',
    body: { password: config.password, captchaId: challenge.json.id, captchaAnswer: '1' },
  })
  const token = login.json.token
  console.log('login', login.status, Boolean(token))

  log('public pricing', (await req('/api/promotion-pricing')).json.services?.map((s) => s.code))
  log('offer before promo', (await req('/api/product-banner/offer')).json)

  const now = Date.now()
  const promo = await req('/api/admin/ad-promotions', {
    method: 'POST',
    token,
    body: {
      serviceKey: 'tv_banner',
      title: 'Тест акції тов-баннер',
      discountType: 'percent',
      discountValue: 20,
      planIds: ['tv_banner-3'],
      startsAt: new Date(now - 3600_000).toISOString(),
      endsAt: new Date(now + 24 * 3600_000).toISOString(),
    },
  })
  log('promo created', { status: promo.status, error: promo.json.error, id: promo.json.promotion?.id, st: promo.json.promotion?.status })

  const offer2 = await req('/api/product-banner/offer')
  log(
    'offer with promo',
    offer2.json.offer?.terms?.map((t) => ({ d: t.days, base: t.basePrice, final: t.finalPrice, badge: t.badge })),
  )
  log('quote vip (unaffected)', (await req('/api/ad-promotions/quote?service=vip&days=7')).json)

  const order = await req('/api/product-banner/orders', {
    method: 'POST',
    body: {
      customerName: 'Тест Аудит',
      phone: '+380501112233',
      email: 'audit@example.com',
      desktopImageUrl: '/uploads/1794154690737-e4860fd7.jpg',
      mobileImageUrl: '/uploads/1794154707986-abc.jpg',
      targetUrl: 'https://example.com',
      termDays: 3,
    },
  })
  log('order created', {
    status: order.status,
    error: order.json.error,
    number: order.json.order?.orderNumber,
    base: order.json.order?.basePrice ?? order.json.order?.basePriceLabel,
    total: order.json.order?.totalPrice,
    discount: order.json.order?.discountAmount,
    keys: Object.keys(order.json.order || {}),
  })

  const orderNumber = order.json.order?.orderNumber
  const orderId = order.json.order?.id
  log('live banner before payment', (await req('/api/product-banner')).json)

  const confirm = await req(`/api/admin/ad-orders/${orderId}/action`, {
    method: 'POST',
    token,
    body: { action: 'confirm_payment' },
  })
  log('confirm payment', {
    status: confirm.status,
    error: confirm.json.error,
    order: confirm.json.order?.status,
    placement: confirm.json.order?.placementStatus,
    banner: confirm.json.banner?.id,
    startsAt: confirm.json.order?.startsAt,
    endsAt: confirm.json.order?.endsAt,
  })

  const live = await req('/api/product-banner')
  log('live banner after payment', live.json)

  log('stats all', (await req('/api/admin/ads-stats?period=all', { token })).json.summary)
  log(
    'stats per service',
    (await req('/api/admin/ads-stats?period=all', { token })).json.perService?.map((r) => ({
      k: r.serviceKey,
      revenue: r.revenue,
      paid: r.paidOrders,
      active: r.activePlacements,
      discount: r.discountTotal,
    })),
  )
  log('my ads (guest)', (await req('/api/me/ads')).status)

  // Expire the banner by moving its window into the past inside the COPY.
  const db = readDb()
  db.bannerOrders = db.bannerOrders.map((row) =>
    row.id === orderId
      ? { ...row, startsAt: new Date(now - 5 * 86400_000).toISOString(), endsAt: new Date(now - 86400_000).toISOString() }
      : row,
  )
  db.productBanners = db.productBanners.map((row) =>
    row.orderId === orderId
      ? { ...row, startsAt: new Date(now - 5 * 86400_000).toISOString(), endsAt: new Date(now - 86400_000).toISOString() }
      : row,
  )
  writeDb(db)

  log('live banner after expiry', (await req('/api/product-banner')).json)
  const swept = await req('/api/admin/ad-orders', { token })
  log('order status after sweep', swept.json.orders?.map((o) => ({ n: o.orderNumber, s: o.status, p: o.placementStatus })))

  // Expire the campaign: price must return to base.
  const db2 = readDb()
  db2.adPromotions = db2.adPromotions.map((row) => ({ ...row, endsAt: new Date(now - 60_000).toISOString() }))
  writeDb(db2)
  const offer3 = await req('/api/product-banner/offer')
  log('offer after promo ended', offer3.json.offer?.terms?.map((t) => ({ d: t.days, final: t.finalPrice, badge: t.badge })))

  log('telegram outbox rows', (readDb().telegramOutbox || []).length)
  log('adminNotifications rows', (readDb().adminNotifications || []).length)
} catch (error) {
  console.error('PROBE FAILED', error)
} finally {
  try {
    server.kill('SIGTERM')
  } catch {}
  await sleep(400)
  writeFileSync('db.json', backup)
  console.log('\nrestored db.json, identical:', hashOf(readFileSync('db.json', 'utf8')) === originalHash)
}
