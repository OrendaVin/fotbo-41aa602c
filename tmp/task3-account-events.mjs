// Sandbox check for task 3 (account events): a confirmed top-up and a successful
// registration must reach the owner's Telegram exactly once.
//
// It runs a COPY of the server in tmp/task3-sandbox against a COPY of db.json,
// with the Bot API pointed at a local stub — the real database is never touched
// and no message ever leaves the machine.
import { createServer } from 'http'
import { spawn } from 'child_process'
import { readFileSync, writeFileSync, existsSync, rmSync, mkdirSync, copyFileSync, cpSync } from 'fs'
import { join } from 'path'

const SANDBOX = 'tmp/task3-sandbox'
// A self-contained copy of the server: the real db.json is only ever READ.
mkdirSync(SANDBOX, { recursive: true })
for (const file of [
  'server.js',
  'server-telegram.js',
  'server-tariff-routes.js',
  'server-receipts.js',
  'server-product-banner-orders.js',
  'server-product-banner.js',
  'server-home.js',
  'server-promo-pricing.js',
  'server-ad-promotions.js',
  'server-ads-payments.js',
  'server-ads-stats.js',
  'server-my-ads.js',
  'server-listing-quota.js',
  'admin.config.json',
]) {
  copyFileSync(file, join(SANDBOX, file))
}
cpSync('src', join(SANDBOX, 'src'), { recursive: true })

const DB = join(SANDBOX, 'db.json')
for (const f of ['db.json', '.session-secret']) {
  const p = join(SANDBOX, f)
  if (existsSync(p)) rmSync(p)
}

const base = JSON.parse(readFileSync('db.json', 'utf8'))
const now = Date.now()
const iso = (ms) => new Date(ms).toISOString()
const user = (base.users || [])[0]

const seed = {
  ...base,
  telegramSettings: [
    { id: 'telegram', enabled: true, adminChatId: '987654', updatedAt: iso(now) },
  ],
  telegramOutbox: [],
  adminNotifications: [],
  telegramNotification: [],
  telegramErrorLog: [],
  users: [user],
  wallets: [
    { id: 'w-seed', userId: user.id, balance: 100, currency: 'UAH', createdAt: iso(now), updatedAt: iso(now) },
  ],
  walletTransactions: [],
  topupRequests: [
    {
      id: 'tup-pending',
      code: 'BA-TEST01',
      userId: user.id,
      userName: user.name || '',
      userEmail: user.email || '',
      amount: 500,
      bonus: 10,
      credited: 510,
      promotionId: 'promo-seed',
      promotionTitle: 'Бонус за поповнення',
      method: 'card',
      methodLabel: 'Переказ на картку',
      status: 'claimed',
      createdAt: iso(now - 60_000),
      claimedAt: iso(now - 30_000),
      decidedAt: null,
      decidedBy: '',
      note: '',
    },
    {
      id: 'tup-rejected',
      code: 'BA-TEST02',
      userId: user.id,
      userName: user.name || '',
      amount: 300,
      bonus: 0,
      credited: 300,
      method: 'card',
      methodLabel: 'Переказ на картку',
      status: 'claimed',
      createdAt: iso(now - 50_000),
      claimedAt: iso(now - 20_000),
    },
  ],
}
writeFileSync(DB, JSON.stringify(seed, null, 2))

// --- the Bot API stub ------------------------------------------------------
const calls = []
const stub = createServer((req, res) => {
  let body = ''
  req.on('data', (c) => (body += c))
  req.on('end', () => {
    const method = String(req.url || '').split('/').pop()
    let text = ''
    try {
      const parsed = JSON.parse(body)
      text = String(parsed.text || parsed.caption || '')
    } catch {
      text = body
    }
    calls.push({ method, text })
    res.writeHead(200, { 'Content-Type': 'application/json' })
    if (method === 'getMe') return res.end(JSON.stringify({ ok: true, result: { id: 1, first_name: 'Bot', username: 'bot' } }))
    res.end(JSON.stringify({ ok: true, result: { message_id: 100 + calls.length } }))
  })
})
await new Promise((r) => stub.listen(0, '127.0.0.1', r))
const stubPort = stub.address().port

// --- a copy of the server, on its own port --------------------------------
const PORT = 4600 + Math.floor(Math.random() * 200)
const child = spawn(process.execPath, ['server.js'], {
  cwd: SANDBOX,
  env: {
    ...process.env,
    PORT: String(PORT),
    NODE_ENV: 'production',
    TELEGRAM_API_BASE: `http://127.0.0.1:${stubPort}`,
    TELEGRAM_BOT_TOKEN: '123456:TEST-TOKEN',
  },
  stdio: ['ignore', 'pipe', 'pipe'],
})
let log = ''
child.stdout.on('data', (d) => (log += d))
child.stderr.on('data', (d) => (log += d))

const api = (path, opts = {}) => fetch(`http://127.0.0.1:${PORT}${path}`, opts)
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

let ready = false
for (let i = 0; i < 60; i += 1) {
  try {
    const r = await api('/api/captcha')
    if (r.ok) {
      ready = true
      break
    }
  } catch {
    /* not up yet */
  }
  await wait(250)
}
if (!ready) {
  console.log('✘ server did not start\n' + log.slice(-2000))
  child.kill()
  stub.close()
  process.exit(1)
}

const check = (name, ok, extra = '') => console.log(`${ok ? '✔' : '✘'} ${name}${extra ? ` — ${extra}` : ''}`)

// --- admin sign-in --------------------------------------------------------
const config = JSON.parse(readFileSync(join(SANDBOX, 'admin.config.json'), 'utf8'))
const captcha = await (await api('/api/captcha')).json()
const login = await api('/api/admin/login', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ password: config.password, captchaId: captcha.id, captchaAnswer: '1' }),
})
const adminBody = await login.json()
check('admin signed in', login.ok && Boolean(adminBody.token), String(login.status))
const adminHeaders = { Authorization: `Bearer ${adminBody.token}`, 'Content-Type': 'application/json' }

// --- 1. a confirmed top-up -----------------------------------------------
const approve = await api('/api/admin/topup-requests/tup-pending/approve', {
  method: 'POST',
  headers: adminHeaders,
  body: JSON.stringify({}),
})
const approved = await approve.json()
check('top-up approved', approve.ok && approved.request?.status === 'approved', String(approve.status))
check('balance credited amount + bonus', approved.wallet?.balance === 610, JSON.stringify(approved.wallet?.balance))

const flush = await (await api('/api/admin/telegram/flush', { method: 'POST', headers: adminHeaders })).json()
check('queue delivered', flush.sent >= 1, JSON.stringify(flush))

const messages = calls.filter((c) => c.method === 'sendMessage')
const topupMsg = messages.find((m) => m.text.includes('Баланс поповнено'))
check('top-up message sent', Boolean(topupMsg))
if (topupMsg) {
  const t = topupMsg.text
  check('has emoji', t.includes('💰'))
  check('names the user', t.includes(user.name || user.email || ''), user.name)
  check('has the amount', t.includes('500 ₴'), t.match(/Сума поповнення:.*/)?.[0])
  check('has the bonus', t.includes('+10 ₴'))
  check('has the new balance', t.includes('Новий баланс: 610 ₴'))
  check('has the operation id', t.includes('tup-pending'))
  check('has the date and time', /Дата та час: \d{2}\.\d{2}\.\d{4}, \d{2}:\d{2}/.test(t), t.match(/Дата та час:.*/)?.[0])
}

// Re-processing the same request must be refused AND must not add a message.
const again = await api('/api/admin/topup-requests/tup-pending/approve', {
  method: 'POST',
  headers: adminHeaders,
  body: JSON.stringify({}),
})
check('second approve refused', again.status === 400 || again.status === 404, String(again.status))
await api('/api/admin/telegram/flush', { method: 'POST', headers: adminHeaders })
const topupMsgs = calls.filter((c) => c.method === 'sendMessage' && c.text.includes('Баланс поповнено'))
check('no duplicate top-up message', topupMsgs.length === 1, String(topupMsgs.length))

// A rejected request announces nothing.
const reject = await api('/api/admin/topup-requests/tup-rejected/reject', {
  method: 'POST',
  headers: adminHeaders,
  body: JSON.stringify({ note: 'Гроші не надійшли' }),
})
check('top-up rejected', reject.ok, String(reject.status))
await api('/api/admin/telegram/flush', { method: 'POST', headers: adminHeaders })
const rejectedMsgs = calls.filter((c) => c.method === 'sendMessage' && c.text.includes('Баланс поповнено'))
check('rejected top-up sends nothing', rejectedMsgs.length === 1, String(rejectedMsgs.length))

// --- 2. a successful registration -----------------------------------------
const regCaptcha = await (await api('/api/captcha')).json()
const register = await api('/api/auth/register', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    name: 'Олена Тестова',
    email: `olena.${Date.now()}@example.com`,
    password: 'secret123',
    phone: '+380671112233',
    captchaId: regCaptcha.id,
    captchaAnswer: '1',
  }),
})
const registered = await register.json()
check('registration succeeds', register.status === 201 && Boolean(registered.user?.id), String(register.status))

await api('/api/admin/telegram/flush', { method: 'POST', headers: adminHeaders })
const regMsg = calls.find((c) => c.method === 'sendMessage' && c.text.includes('новий користувач'))
check('registration message sent', Boolean(regMsg))
if (regMsg) {
  const t = regMsg.text
  check('has emoji', t.includes('🆕'))
  check('has the nickname', t.includes('@') || t.includes('Олена'), t.match(/Нікнейм:.*/)?.[0])
  check('has the account id', t.includes(registered.user.id))
  check('has the date and time', /Дата та час реєстрації: \d{2}\.\d{2}\.\d{4}, \d{2}:\d{2}/.test(t), t.match(/Дата та час реєстрації:.*/)?.[0])
}

// The journal must hold exactly two events: one top-up, one registration.
const journal = await (await api('/api/admin/telegram/log?limit=50', { headers: adminHeaders })).json()
const rows = journal.rows || []
check('journal: two account events', rows.filter((r) => r.eventType === 'balance_topup').length === 1 && rows.filter((r) => r.eventType === 'user_registered').length === 1, JSON.stringify(rows.map((r) => `${r.eventType}:${r.status}`)))

// A restart must not resend anything: the dedupe keys live in the database.
child.kill()
await wait(600)
const child2 = spawn(process.execPath, ['server.js'], {
  cwd: SANDBOX,
  env: {
    ...process.env,
    PORT: String(PORT),
    NODE_ENV: 'production',
    TELEGRAM_API_BASE: `http://127.0.0.1:${stubPort}`,
    TELEGRAM_BOT_TOKEN: '123456:TEST-TOKEN',
  },
  stdio: ['ignore', 'pipe', 'pipe'],
})
child2.stdout.on('data', () => {})
child2.stderr.on('data', () => {})
for (let i = 0; i < 60; i += 1) {
  try {
    const r = await api('/api/captcha')
    if (r.ok) break
  } catch {
    /* still booting */
  }
  await wait(250)
}
const sentBefore = calls.length
await wait(1200)
check('restart sends nothing new', calls.length === sentBefore, `${calls.length - sentBefore} extra`)

child2.kill()
stub.close()
console.log('\n--- server log tail ---')
console.log(log.split('\n').filter((l) => /error|telegram/i.test(l)).slice(-8).join('\n') || '(clean)')
