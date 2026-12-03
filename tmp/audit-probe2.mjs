// Scratch probe 2: registered buyer, receipts, payments screen, duplicates, pause.
import { spawn } from 'child_process'
import { copyFileSync, readFileSync, writeFileSync } from 'fs'

const PORT = String(4700 + Math.floor(Math.random() * 300))
const BASE = `http://127.0.0.1:${PORT}`
const backup = readFileSync('db.json', 'utf8')
copyFileSync('db.json', 'tmp/audit-db-copy2.json')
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

const req = async (path, { method = 'GET', token, body, headers = {} } = {}) => {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  const text = await res.text()
  let json
  try {
    json = JSON.parse(text)
  } catch {
    json = { raw: text.slice(0, 300) }
  }
  return { status: res.status, json }
}
const log = (label, value) => console.log(`\n### ${label}\n`, JSON.stringify(value, null, 1)?.slice(0, 1200))

try {
  for (let i = 0; i < 80 && !ready; i += 1) await sleep(300)
  if (!ready) throw new Error('server did not start')

  // Telegram: switch the bot on inside the COPY, with a fake token/chat.
  const db0 = readDb()
  db0.telegramSettings = [
    {
      ...(db0.telegramSettings?.[0] || {}),
      enabled: true,
      botToken: '123456:TEST-TOKEN',
      adminChatId: '999',
      notifyOnOrder: false,
      notifyOnReceipt: false,
      notifyOnApprove: false,
      notifyOnReject: false,
      notifyOnExpiry: false,
    },
  ]
  writeDb(db0)

  const cap = async () => (await req('/api/captcha')).json.id
  const admin = await req('/api/admin/login', {
    method: 'POST',
    body: { password: config.password, captchaId: await cap(), captchaAnswer: '1' },
  })
  const adminToken = admin.json.token
  console.log('admin', admin.status, Boolean(adminToken))

  // A registered buyer
  const reg = await req('/api/auth/register', {
    method: 'POST',
    body: {
      name: 'Тест Покупець',
      email: `audit${Date.now()}@example.com`,
      password: 'Passw0rd!23',
      login: `audit${Date.now()}`,
      phone: '+380671112233',
      captchaId: await cap(),
      captchaAnswer: '1',
    },
  })
  log('register', { status: reg.status, error: reg.json.error, user: reg.json.user?.id })
  const userToken = reg.json.token

  const orderBody = {
    customerName: 'Тест Покупець',
    phone: '+380671112233',
    email: 'buyer@example.com',
    desktopImageUrl: '/uploads/1794154690737-e4860fd7.jpg',
    mobileImageUrl: '/uploads/1794154711606-6f2388e3.jpg',
    targetUrl: 'https://example.com/promo',
    termDays: 5,
  }
  const o1 = await req('/api/product-banner/orders', { method: 'POST', token: userToken, body: { ...orderBody, requestId: 'req-1' } })
  log('user order', { status: o1.status, number: o1.json.order?.orderNumber, userId: o1.json.order?.userId, total: o1.json.order?.totalPrice })
  const key = o1.json.token

  const o2 = await req('/api/product-banner/orders', { method: 'POST', token: userToken, body: { ...orderBody, requestId: 'req-1' } })
  log('duplicate submit', { status: o2.status, reused: o2.json.reused, number: o2.json.order?.orderNumber, count: readDb().bannerOrders.length })

  log('me/banner-orders', (await req('/api/me/banner-orders', { token: userToken })).json.orders?.map((o) => ({ n: o.orderNumber, st: o.status, pay: o.paymentState })))
  const myAds = await req('/api/me/ads', { token: userToken })
  log('me/ads', { status: myAds.status, orders: myAds.json.orders?.map((o) => ({ n: o.orderNumber, svc: o.serviceKey, pay: o.paymentStatus, place: o.placementStatus })) })

  // Another account must not see it
  const reg2 = await req('/api/auth/register', {
    method: 'POST',
    body: {
      name: 'Інший Покупець',
      email: `other${Date.now()}@example.com`,
      password: 'Passw0rd!23',
      login: `other${Date.now()}`,
      phone: '+380671114455',
      captchaId: await cap(),
      captchaAnswer: '1',
    },
  })
  const otherToken = reg2.json.token
  const foreign = await req(`/api/me/ads/${o1.json.order?.id}`, { token: otherToken })
  log('foreign order access', { status: foreign.status, error: foreign.json.error })
  log('guest status lookup wrong contact', (await req('/api/product-banner/order-status', { method: 'POST', body: { orderNumber: o1.json.order?.orderNumber, contact: '+380000000000' } })).status)
  log('guest status lookup right contact', (await req('/api/product-banner/order-status', { method: 'POST', body: { orderNumber: o1.json.order?.orderNumber, contact: '+380671112233' } })).status)

  // Telegram queue with every mute switched off
  log('telegram outbox after order (all mutes off)', readDb().telegramOutbox?.length)
  log('admin notifications after order', readDb().adminNotifications?.length)

  // The payments queue
  const payments = await req('/api/admin/ads-payments?status=pending', { token: adminToken })
  const pending = payments.json.payments || payments.json.rows || []
  log('payments queue', { status: payments.status, keys: Object.keys(payments.json), count: pending.length, first: pending[0] && { id: pending[0].id, amount: pending[0].amount, receipt: Boolean(pending[0].receipt) } })

  const payId = pending.find((p) => String(p.orderNumber) === String(o1.json.order?.orderNumber))?.id
  console.log('match payment id', payId)

  const rejectNoReason = payId
    ? await req(`/api/admin/ads-payments/${payId}/reject`, { method: 'POST', token: adminToken, body: {} })
    : { status: 'no payment id' }
  log('reject without reason', rejectNoReason.status === 400 ? { status: 400, error: rejectNoReason.json.error } : rejectNoReason)

  const confirm = payId
    ? await req(`/api/admin/ads-payments/${payId}/confirm`, { method: 'POST', token: adminToken, body: {} })
    : { status: 'no payment id' }
  log('confirm via payments', { status: confirm.status, decided: confirm.json.decided?.payment?.status, err: confirm.json.error })

  const liveAfter = await req('/api/product-banner')
  log('public banner after confirm', liveAfter.json.banner && { id: liveAfter.json.banner.id, endsAt: liveAfter.json.banner.endsAt, mobile: liveAfter.json.banner.imageMobileUrl })
  log('orders after confirm', readDb().bannerOrders.map((o) => ({ n: o.orderNumber, st: o.status, paid: Boolean(o.paidAt), banner: o.bannerId })))
  log('banner rows', readDb().productBanners.length)
  log('snapshots', readDb().adOrderPriceSnapshots?.length)

  // Pause the placement
  const pauses = await req(`/api/admin/ad-orders/${o1.json.order?.id}/action`, { method: 'POST', token: adminToken, body: { action: 'pause', note: 'перевірка' } })
  log('pause', { status: pauses.status, error: pauses.json.error, order: pauses.json.order?.status })
  log('public banner while paused', (await req('/api/product-banner')).json.banner)
  const resumes = await req(`/api/admin/ad-orders/${o1.json.order?.id}/action`, { method: 'POST', token: adminToken, body: { action: 'resume' } })
  log('resume', { status: resumes.status, order: resumes.json.order?.status, banner: Boolean((await req('/api/product-banner')).json.banner) })

  // Double confirm must be refused
  const twice = await req(`/api/admin/ads-payments/${payId}/confirm`, { method: 'POST', token: adminToken, body: {} })
  log('double confirm', { status: twice.status, error: twice.json.error })

  // Unpaid order cannot be resumed/enabled by hand
  const o3 = await req('/api/product-banner/orders', {
    method: 'POST',
    body: { ...orderBody, phone: '+380671119999', email: 'x@example.com', requestId: 'req-unpaid' },
  })
  const unpaidResume = await req(`/api/admin/ad-orders/${o3.json.order?.id}/action`, { method: 'POST', token: adminToken, body: { action: 'resume' } })
  log('resume unpaid', { status: unpaidResume.status, error: unpaidResume.json.error })

  log('telegram outbox total', readDb().telegramOutbox?.map((r) => ({ type: r.type, status: r.status })).slice(0, 8))
  log('user notifications', readDb().userNotifications?.length)
} catch (error) {
  console.error('PROBE FAILED', error)
} finally {
  try {
    server.kill('SIGTERM')
  } catch {}
  await sleep(400)
  writeFileSync('db.json', backup)
  console.log('\nrestored:', readFileSync('db.json', 'utf8').length === backup.length)
}
