// Scratch probe 3: receipts, disabled service/tariff, price change, promo lifecycle, expiry-once.
import { spawn } from 'child_process'
import { readFileSync, writeFileSync, readdirSync } from 'fs'

const PORT = String(4800 + Math.floor(Math.random() * 300))
const BASE = `http://127.0.0.1:${PORT}`
const backup = readFileSync('db.json', 'utf8')
const config = JSON.parse(readFileSync('admin.config.json', 'utf8'))
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const readDb = () => JSON.parse(readFileSync('db.json', 'utf8'))
const writeDb = (db) => writeFileSync('db.json', JSON.stringify(db, null, 2))
const uploadsBefore = readdirSync('public/uploads')
const receiptsBefore = readdirSync('storage/receipts')

const server = spawn('node', ['server.js'], {
  env: { ...process.env, PORT, TELEGRAM_DISABLE: '1' },
  stdio: ['ignore', 'pipe', 'pipe'],
})
let ready = false
server.stdout.on('data', (c) => {
  if (c.toString().includes(`server on ${PORT}`)) ready = true
})

const req = async (path, { method = 'GET', token, body } = {}) => {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      ...(body && !(body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: body instanceof FormData ? body : JSON.stringify(body) } : {}),
  })
  const text = await res.text()
  let json
  try {
    json = JSON.parse(text)
  } catch {
    json = { raw: text.slice(0, 200) }
  }
  return { status: res.status, json }
}
const log = (l, v) => console.log(`\n### ${l}\n`, JSON.stringify(v, null, 1)?.slice(0, 900))

try {
  for (let i = 0; i < 80 && !ready; i += 1) await sleep(300)
  const cap = async () => (await req('/api/captcha')).json.id
  const admin = await req('/api/admin/login', {
    method: 'POST',
    body: { password: config.password, captchaId: await cap(), captchaAnswer: '1' },
  })
  const token = admin.json.token

  const orderBody = (extra = {}) => ({
    customerName: 'Тест Квитанція',
    phone: '+380931112233',
    email: 'receipt@example.com',
    desktopImageUrl: '/uploads/1794154690737-e4860fd7.jpg',
    mobileImageUrl: '',
    targetUrl: '/catalog',
    termDays: 1,
    ...extra,
  })

  const o = await req('/api/product-banner/orders', { method: 'POST', body: orderBody({ requestId: 'r1' }) })
  const order = o.json.order
  log('order (no mobile image)', { status: o.status, n: order?.orderNumber, total: order?.totalPrice, mobile: order?.hasMobileImage, topKeys: Object.keys(o.json), accessToken: o.json.accessToken })

  // Attach a slip: 1x1 PNG.
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==',
    'base64',
  )
  const key = encodeURIComponent(o.json.accessToken || '')
  const form = new FormData()
  form.append('file', new Blob([png], { type: 'image/png' }), 'slip.png')
  const up = await req(`/api/product-banner/orders/${order.orderNumber}/receipt?token=${key}`, {
    method: 'POST',
    body: form,
  })
  log('receipt upload', { status: up.status, error: up.json.error, receipt: up.json.order?.hasReceipt ?? up.json.hasReceipt })

  // Wrong file type must be refused.
  const bad = new FormData()
  bad.append('file', new Blob([Buffer.from('not a receipt')], { type: 'text/plain' }), 'slip.txt')
  const badUp = await req(`/api/product-banner/orders/${order.orderNumber}/receipt?token=${key}`, { method: 'POST', body: bad })
  log('receipt wrong type', { status: badUp.status, error: badUp.json.error })

  // The payment queue sees the slip; a stranger does not.
  const q = await req('/api/admin/ads-payments', { token })
  const row = (q.json.payments || []).find((p) => String(p.orderNumber) === String(order.orderNumber))
  log('queue row', { id: row?.id, hasReceipt: Boolean(row?.receipt), amount: row?.amount, source: row?.source })
  const receiptRes = await fetch(`${BASE}/api/admin/ads-payments/${row?.id}/receipt`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  log('receipt file (admin)', { status: receiptRes.status, type: receiptRes.headers.get('content-type') })
  const receiptGuest = await fetch(`${BASE}/api/admin/ads-payments/${row?.id}/receipt`)
  log('receipt file (guest)', { status: receiptGuest.status })

  // Price change after the order exists must not rewrite it.
  const pricing = await req('/api/admin/promotion-pricing', { token })
  const tvTariffs = pricing.json.tariffs.filter((t) => t.serviceCode === 'tv_banner')
  const patched = await req('/api/admin/promotion-pricing/tv_banner', {
    method: 'PATCH',
    token,
    body: {
      enabled: true,
      tariffs: tvTariffs.map((t) => ({ ...t, price: t.price + 100 })),
    },
  })
  log('tv price +100', { status: patched.status, error: patched.json.error, terms: patched.json.tariffs?.filter((t) => t.serviceCode === 'tv_banner').map((t) => [t.days, t.price]) })
  log('vip untouched', pricing.json.tariffs.filter((t) => t.serviceCode === 'vip').map((t) => [t.days, t.price]))
  const again = await req(`/api/product-banner/orders/${order.orderNumber}?token=${key}`)
  log('old order keeps price', { total: again.json.order?.totalPrice })

  // A disabled tariff disappears from the offer and cannot be bought.
  const disabled = await req('/api/admin/promotion-pricing/tv_banner', {
    method: 'PATCH',
    token,
    body: {
      enabled: true,
      tariffs: tvTariffs.map((t) => ({ ...t, price: t.price + 100, active: t.days !== 2 })),
    },
  })
  log('disable 2 days', { status: disabled.status })
  const offer = await req('/api/product-banner/offer')
  log('offer terms', offer.json.offer?.terms?.map((t) => [t.days, t.finalPrice]))
  const buyDisabled = await req('/api/product-banner/orders', {
    method: 'POST',
    body: orderBody({ phone: '+380931119999', email: 'x2@example.com', termDays: 2, requestId: 'r2' }),
  })
  log('buy disabled term', { status: buyDisabled.status, error: buyDisabled.json.error })

  // The whole service switched off closes the checkout.
  const off = await req('/api/admin/promotion-pricing/tv_banner', {
    method: 'PATCH',
    token,
    body: { enabled: false, tariffs: tvTariffs.map((t) => ({ ...t, price: t.price + 100 })) },
  })
  log('service off', { status: off.status, enabled: off.json.service?.enabled })
  const buyOff = await req('/api/product-banner/orders', {
    method: 'POST',
    body: orderBody({ phone: '+380931118888', email: 'x3@example.com', requestId: 'r3' }),
  })
  log('buy with service off', { status: buyOff.status, error: buyOff.json.error })
  const offerOff = await req('/api/product-banner/offer')
  log('offer with service off', { onSale: offerOff.json.offer?.onSale, terms: offerOff.json.offer?.terms?.length })

  // Promotion lifecycle: create, pause, quote, resume, extend, end.
  await req('/api/admin/promotion-pricing/tv_banner', {
    method: 'PATCH',
    token,
    body: { enabled: true, tariffs: tvTariffs.map((t) => ({ ...t, price: t.price + 100 })) },
  })
  const now = Date.now()
  const promo = await req('/api/admin/ad-promotions', {
    method: 'POST',
    token,
    body: {
      serviceKey: 'tv_banner',
      title: 'Акція生命周期',
      discountType: 'fixed',
      discountValue: 200,
      planIds: ['tv_banner-1', 'tv_banner-2'],
      startsAt: new Date(now - 60_000).toISOString(),
      endsAt: new Date(now + 2 * 3600_000).toISOString(),
    },
  })
  const promoId = promo.json.promotion?.id
  log('promo', { status: promo.status, id: promoId, badge: promo.json.promotion?.badge })
  const quote1 = await req('/api/ad-promotions/quote?service=tv_banner&days=1')
  log('quote promo on', { base: quote1.json.basePrice, final: quote1.json.finalPrice, ends: quote1.json.endsLabel })
  const pause = await req(`/api/admin/ad-promotions/${promoId}/pause`, { method: 'POST', token, body: {} })
  log('pause promo', { status: pause.status, st: pause.json.promotion?.status })
  const quote2 = await req('/api/ad-promotions/quote?service=tv_banner&days=1')
  log('quote paused', { base: quote2.json.basePrice, final: quote2.json.finalPrice, promo: quote2.json.promotionId })
  const resume = await req(`/api/admin/ad-promotions/${promoId}/resume`, { method: 'POST', token, body: {} })
  log('resume', { status: resume.status, st: resume.json.promotion?.status })
  const extend = await req(`/api/admin/ad-promotions/${promoId}/extend`, { method: 'POST', token, body: { days: 3 } })
  log('extend', { status: extend.status, err: extend.json.error, ends: extend.json.promotion?.endsAt })
  const end = await req(`/api/admin/ad-promotions/${promoId}/end`, { method: 'POST', token, body: {} })
  log('end early', { status: end.status, st: end.json.promotion?.status })
  const quote3 = await req('/api/ad-promotions/quote?service=tv_banner&days=1')
  log('quote after end', { final: quote3.json.finalPrice, promo: quote3.json.promotionId })

  // Expiry announced exactly once.
  const db = readDb()
  db.bannerOrders = db.bannerOrders.map((row) =>
    String(row.orderNumber) === String(order.orderNumber) && row.receiptId
      ? { ...row, paidAt: new Date(now - 2 * 86400_000).toISOString(), status: 'active', startsAt: new Date(now - 2 * 86400_000).toISOString(), endsAt: new Date(now - 86400_000).toISOString(), bannerId: 'b-x' }
      : row,
  )
  writeDb(db)
  const sweepNotices = () => readDb().adOrderEvents.filter((e) => e.orderNumber === order.orderNumber && e.action === 'expired').length
  await req('/api/admin/ad-orders', { token })
  const first = sweepNotices()
  await req('/api/admin/ad-orders', { token })
  const second = sweepNotices()
  log('expiry journal rows after two reads', { first, second })

  console.log('\nuploads added:', readdirSync('public/uploads').filter((f) => !uploadsBefore.includes(f)))
  console.log('receipts added:', readdirSync('storage/receipts').filter((f) => !receiptsBefore.includes(f)))
} catch (e) {
  console.error('FAILED', e)
} finally {
  try {
    server.kill('SIGTERM')
  } catch {}
  await sleep(400)
  writeFileSync('db.json', backup)
  // Remove the files this probe created.
  for (const f of readdirSync('storage/receipts')) if (!receiptsBefore.includes(f)) require('fs').unlinkSync(`storage/receipts/${f}`)
  console.log('restored:', readFileSync('db.json', 'utf8').length === backup.length)
}
