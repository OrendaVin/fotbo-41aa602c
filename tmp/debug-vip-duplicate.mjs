// Debug: why does ONE VIP purchase produce two identical Telegram messages?
import { spawn } from 'child_process'
import { createServer } from 'http'
import { readFileSync, renameSync, writeFileSync } from 'fs'

const PORT = 4801
const BASE = `http://127.0.0.1:${PORT}`
const DB_PATH = 'db.json'
const backup = readFileSync(DB_PATH, 'utf8')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const readDb = () => JSON.parse(readFileSync(DB_PATH, 'utf8'))
const writeDbFile = (db) => {
  const tmp = `${DB_PATH}.dbg-tmp`
  writeFileSync(tmp, JSON.stringify(db, null, 2))
  renameSync(tmp, DB_PATH)
}
const patchDb = (mutate) => {
  const db = readDb()
  mutate(db)
  writeDbFile(db)
}

const calls = []
const stub = createServer((req, res) => {
  let body = ''
  req.on('data', (c) => (body += c))
  req.on('end', () => {
    const method = String(req.url || '').split('/').pop()
    let payload = {}
    try {
      payload = JSON.parse(body || '{}')
    } catch {
      payload = {}
    }
    calls.push({ method, payload })
    res.writeHead(200, { 'Content-Type': 'application/json' })
    if (method === 'getMe') {
      return res.end(JSON.stringify({ ok: true, result: { id: 11, first_name: 'B', username: 'b_bot' } }))
    }
    res.end(JSON.stringify({ ok: true, result: { message_id: 1000 + calls.length } }))
  })
})
await new Promise((r) => stub.listen(0, '127.0.0.1', r))
const stubPort = stub.address().port

const startedAt = new Date(Date.now() - 20000).toISOString()
const seed = JSON.parse(backup)
seed.telegramSettings = [
  {
    id: 'telegram',
    enabled: true,
    adminChatId: '987654',
    retryLimit: 3,
    retryBackoffMs: 60000,
    notifyOnVip: true,
    notifyOnTop: true,
    notifyOnBoost: true,
    notifyOnTopup: true,
    notifyOnRegistration: true,
    notifyOnBanner: true,
  },
]
seed.telegramOutbox = []
seed.telegramNotification = []
seed.telegramErrorLog = []
seed.adminNotifications = []
seed.adNotificationSync = [{ id: 'ad_notifications', startedAt, baselineAt: startedAt, lastEmittedAt: '', emitted: 0 }]
writeDbFile(seed)

const server = spawn('node', ['server.js'], {
  env: {
    ...process.env,
    PORT: String(PORT),
    TELEGRAM_API_BASE: `http://127.0.0.1:${stubPort}`,
    TELEGRAM_BOT_TOKEN: '555:DBG',
    TELEGRAM_ADMIN_CHAT_ID: '987654',
    TELEGRAM_DISABLE: '1',
  },
  stdio: ['ignore', 'ignore', 'pipe'],
})
server.stderr.on('data', (c) => process.stderr.write(`[srv] ${c}`))

const api = async (path, { method = 'GET', token, body, admin } = {}) => {
  const response = await fetch(`${BASE}/api${path}`, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  })
  const text = await response.text()
  let parsed = null
  try {
    parsed = text ? JSON.parse(text) : null
  } catch {
    parsed = { raw: text.slice(0, 200) }
  }
  return { status: response.status, body: parsed }
}

try {
  for (let i = 0; i < 100; i += 1) {
    try {
      const r = await fetch(`${BASE}/api/tariffs/plans`)
      if (r.ok) break
    } catch {
      /* wait */
    }
    await sleep(300)
  }
  const config = JSON.parse(readFileSync('admin.config.json', 'utf8'))
  const captcha = async () => (await (await fetch(`${BASE}/api/captcha`)).json()).id
  const login = await api('/admin/login', {
    method: 'POST',
    body: { password: config.password, captchaId: await captcha(), captchaAnswer: '1' },
  })
  console.log('LOGIN', login.status, JSON.stringify(login.body).slice(0, 300))
  const adminToken = login.body?.token || ''
  const stamp = String(Date.now()).slice(-6)
  const reg = await api('/auth/register', {
    method: 'POST',
    body: {
      name: 'Дебаг Покупець',
      login: `dbg_${stamp}`,
      email: `dbg.${stamp}@example.com`,
      password: 'MarketTest2026',
      captchaId: await captcha(),
      captchaAnswer: '1',
    },
  })
  const token = reg.body?.token
  const userId = String(reg.body?.user?.id || '')
  const LISTING = 'seed-electronics-samsung-galaxy-s23-256'
  patchDb((db) => {
    db.wallets = [
      ...(db.wallets || []).filter((row) => String(row.userId) !== userId),
      { id: `w-${userId}`, userId, balance: 400, currency: 'UAH' },
    ]
    db.electronics = (db.electronics || []).map((row) =>
      String(row.id) === LISTING ? { ...row, userId, promotionTier: '', promotionExpiresAt: '', promotedUntil: '' } : row
    )
  })
  const vip = await api('/me/wallet/promote', {
    method: 'POST',
    token,
    body: { tier: 'vip', days: 3, listingId: LISTING },
  })
  console.log('VIP status', vip.status, JSON.stringify(vip.body?.promotion?.id || vip.body).slice(0, 120))
  // wait for the scan
  for (let i = 0; i < 45; i += 1) {
    if ((readDb().telegramNotification || []).some((r) => r.eventType === 'vip_purchase')) break
    await sleep(700)
  }
  const db1 = readDb()
  console.log('\n--- journal after scan ---')
  for (const row of db1.telegramNotification || []) console.log(row.eventType, row.dedupeKey, row.status, row.noticeId)
  console.log('\n--- outbox after scan ---')
  for (const row of db1.telegramOutbox || []) console.log(row.id, row.status, row.noticeId, row.journalId, row.dedupeKey, JSON.stringify(String(row.text).slice(0, 40)))
  console.log('\n--- notices ---')
  for (const row of db1.adminNotifications || []) console.log(row.id, row.type, row.telegram)

  const st = await api('/admin/telegram/status', { admin: adminToken })
  console.log('status', JSON.stringify(st.body?.settings || st.body).slice(0, 700))
  const fl = await api('/admin/telegram/flush', { method: 'POST', admin: adminToken, body: {} })
  console.log('\nflush', JSON.stringify(fl.body).slice(0, 900))
  const db2 = readDb()
  console.log('\n--- outbox after flush ---')
  for (const row of db2.telegramOutbox || []) console.log(row.id, row.status, row.noticeId, row.journalId, JSON.stringify(String(row.text).slice(0, 40)))
  console.log('\n--- sendMessage calls ---')
  for (const call of calls.filter((c) => c.method === 'sendMessage')) console.log(JSON.stringify(String(call.payload.text).slice(0, 60)))
} finally {
  server.kill('SIGTERM')
  writeFileSync(DB_PATH, backup)
  stub.close()
}
