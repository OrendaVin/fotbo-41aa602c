// Temporary check for the Telegram admin screen's server contract (task 4):
// the delivery-log and error endpoints, the per-event switches, the connection
// check and the test message — all admin-only, all against a sandbox copy of
// db.json, so the real base is never touched.
//
//   node tmp/tg-admin-ui-http-check.mjs
import { spawn } from 'child_process'
import { createServer } from 'http'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, symlinkSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { dirname, join, resolve } from 'path'
import { fileURLToPath } from 'url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const PORT = 3993
const BASE = `http://127.0.0.1:${PORT}`

// --- stub Telegram ---------------------------------------------------------
const calls = []
const stub = createServer((req, res) => {
  let body = ''
  req.on('data', (chunk) => (body += chunk))
  req.on('end', () => {
    const method = String(req.url || '').split('/').pop()
    calls.push({ method, body })
    res.writeHead(200, { 'Content-Type': 'application/json' })
    if (method === 'getMe') {
      return res.end(JSON.stringify({ ok: true, result: { id: 7, first_name: 'Market', username: 'market_bot' } }))
    }
    res.end(JSON.stringify({ ok: true, result: { message_id: 900 + calls.length } }))
  })
})
await new Promise((r) => stub.listen(0, '127.0.0.1', r))
const stubPort = stub.address().port

// --- sandbox copy of the server -------------------------------------------
const SANDBOX = mkdtempSync(join(tmpdir(), 'tg-admin-ui-http-'))
for (const name of ['server.js', 'db.json', 'admin.config.json', '.session-secret']) {
  cpSync(join(ROOT, name), join(SANDBOX, name))
}
for (const name of readdirSync(ROOT)) {
  if (/^server[-.].*\.js$/.test(name)) cpSync(join(ROOT, name), join(SANDBOX, name))
}
cpSync(join(ROOT, 'src'), join(SANDBOX, 'src'), { recursive: true })
mkdirSync(join(SANDBOX, 'public', 'uploads'), { recursive: true })
mkdirSync(join(SANDBOX, 'storage', 'receipts'), { recursive: true })
symlinkSync(join(ROOT, 'node_modules'), join(SANDBOX, 'node_modules'), 'dir')

const db = JSON.parse(readFileSync(join(SANDBOX, 'db.json'), 'utf8'))
const config = JSON.parse(readFileSync(join(SANDBOX, 'admin.config.json'), 'utf8'))
const at = (hoursAgo) => new Date(Date.now() - hoursAgo * 3600_000).toISOString()

db.telegramSettings = [
  {
    id: 'telegram',
    enabled: true,
    adminChatId: '987654321',
    notifyOnVip: true,
    notifyOnTop: true,
    notifyOnBoost: true,
    notifyOnTopup: true,
    notifyOnRegistration: true,
    notifyOnBanner: true,
    notifyOnOrder: true,
    notifyOnReceipt: true,
    notifyOnApprove: true,
    notifyOnReject: true,
    notifyOnExpiry: true,
    retryLimit: 6,
    retryBackoffMs: 60000,
  },
]
db.telegramOutbox = []
db.adminNotifications = []
db.telegramErrorLog = [
  {
    id: 'err-1',
    journalId: 'j-failed',
    dedupeKey: 'banner_purchase:BO-2',
    eventType: 'banner_purchase',
    kind: 'delivery',
    attempt: 6,
    error: 'Telegram відхилив токен бота',
    at: at(1),
  },
]
db.telegramNotification = [
  {
    id: 'j-sent',
    eventType: 'vip_purchase',
    dedupeKey: 'vip_purchase:PR-1',
    entityType: 'promotion',
    entityId: 'PR-1',
    userId: 'u-1',
    noticeId: 'n-sent',
    orderId: 'MKT-100001',
    title: 'Куплено VIP-розміщення',
    text: '👑 Куплено VIP-розміщення\n\nСума: 150 ₴',
    status: 'sent',
    attempts: 1,
    telegramMessageId: '55',
    lastError: '',
    createdAt: at(3),
    sentAt: at(3),
  },
  {
    id: 'j-failed',
    eventType: 'banner_purchase',
    dedupeKey: 'banner_purchase:BO-2',
    entityType: 'bannerOrder',
    entityId: 'BO-2',
    userId: 'u-2',
    noticeId: 'n-failed',
    orderId: 'TBN-100002',
    title: 'Куплено рекламний банер',
    text: '🖼️ Куплено рекламний банер\n\nТермін: 5 днів',
    status: 'failed',
    attempts: 6,
    telegramMessageId: '',
    lastError: 'Telegram відхилив токен бота',
    createdAt: at(2),
    sentAt: '',
  },
  {
    id: 'j-skipped',
    eventType: 'user_registered',
    dedupeKey: 'user_registered:u-9',
    entityType: 'user',
    entityId: 'u-9',
    userId: 'u-9',
    noticeId: 'n-skipped',
    orderId: '',
    title: 'Новий користувач на сайті',
    text: '🆕 Новий користувач\n\nНікнейм: @olena_k',
    status: 'skipped',
    attempts: 0,
    telegramMessageId: '',
    lastError: '',
    createdAt: at(5),
    sentAt: '',
  },
]
writeFileSync(join(SANDBOX, 'db.json'), JSON.stringify(db, null, 2))

const server = spawn(process.execPath, ['server.js'], {
  cwd: SANDBOX,
  env: {
    ...process.env,
    PORT: String(PORT),
    TELEGRAM_API_BASE: `http://127.0.0.1:${stubPort}`,
    TELEGRAM_BOT_TOKEN: '123:TEST',
  },
  stdio: ['ignore', 'pipe', 'pipe'],
})
let serverOut = ''
server.stdout.on('data', (chunk) => (serverOut += chunk))
server.stderr.on('data', (chunk) => (serverOut += chunk))

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let failures = 0
const check = (name, ok, detail = '') => {
  console.log(`  ${ok ? '✓' : '✗'} ${name}${!ok && detail ? ` — ${detail}` : ''}`)
  if (!ok) failures += 1
}

for (let i = 0; i < 80; i += 1) {
  try {
    const response = await fetch(`${BASE}/api/tariff-plans`)
    if (response.status < 500) break
  } catch {
    /* not up yet */
  }
  await sleep(250)
}

if (String(serverOut).trim()) console.log('--- server output ---\n' + serverOut.slice(0, 1500))

// admin login (the site's CAPTCHA is a checkbox: the answer is always 1)
const captcha = await (await fetch(`${BASE}/api/captcha`)).json()
const login = await fetch(`${BASE}/api/admin/login`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ password: config.password, captchaId: captcha.id, captchaAnswer: '1' }),
})
const token = (await login.json()).token
check('admin can sign in', Boolean(token))

const auth = { Authorization: `Bearer ${token}` }
const getJson = async (path) => {
  const response = await fetch(`${BASE}${path}`, { headers: auth })
  return { status: response.status, body: await response.json().catch(() => null) }
}

console.log('\n— The log is admin-only —')
for (const path of ['/api/admin/telegram/log', '/api/admin/telegram/errors', '/api/admin/telegram']) {
  const anonymous = await fetch(`${BASE}${path}`)
  check(`${path} refuses a stranger`, anonymous.status === 401, String(anonymous.status))
}

console.log('\n— The delivery log —')
const log = await getJson('/api/admin/telegram/log')
check('the journal is readable for the admin', log.status === 200 && Array.isArray(log.body?.rows))
check('it keeps every announced event', log.body?.total === 3, String(log.body?.total))
check('newest first', log.body?.rows?.[0]?.id === 'j-failed', log.body?.rows?.map((r) => r.id).join(','))
check(
  'a row carries what the screen prints',
  ['eventType', 'status', 'attempts', 'lastError', 'createdAt', 'dedupeKey'].every(
    (key) => key in (log.body?.rows?.[0] || {})
  )
)
check('counters per state', log.body?.counts?.sent === 1 && log.body?.counts?.failed === 1 && log.body?.counts?.skipped === 1)

const failedOnly = await getJson('/api/admin/telegram/log?status=failed')
check('the status filter is applied by the server', failedOnly.body?.rows?.length === 1 && failedOnly.body.rows[0].id === 'j-failed')

const vipOnly = await getJson('/api/admin/telegram/log?eventType=vip_purchase')
check('the event filter is applied by the server', vipOnly.body?.rows?.length === 1 && vipOnly.body.rows[0].id === 'j-sent')

const limited = await getJson('/api/admin/telegram/log?limit=1')
check('the limit is respected', limited.body?.rows?.length === 1 && limited.body.total === 3)

console.log('\n— The failure journal —')
const errors = await getJson('/api/admin/telegram/errors?limit=10')
check('failures are listed', errors.body?.rows?.length === 1 && errors.body.rows[0].id === 'err-1')
check('a failure carries its reason', errors.body?.rows?.[0]?.error?.includes('Telegram'))

console.log('\n— Per-event switches —')
const patch = (body) =>
  fetch(`${BASE}/api/admin/telegram-settings`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', ...auth },
    body: JSON.stringify(body),
  }).then(async (response) => ({ status: response.status, body: await response.json() }))

const saved = await patch({ notifyOnVip: false, notifyOnBanner: false, notifyOnTopup: false })
check('the switches save', saved.status === 200)
check(
  'the six business events are part of the answer',
  ['notifyOnVip', 'notifyOnTop', 'notifyOnBoost', 'notifyOnTopup', 'notifyOnRegistration', 'notifyOnBanner'].every(
    (key) => typeof saved.body?.[key] === 'boolean'
  )
)
check('a switched-off event comes back off', saved.body?.notifyOnVip === false && saved.body?.notifyOnBanner === false)
check('the others stay on', saved.body?.notifyOnTop === true && saved.body?.notifyOnRegistration === true)

const stored = JSON.parse(readFileSync(join(SANDBOX, 'db.json'), 'utf8')).telegramSettings[0]
check('the switches reach the database', stored.notifyOnVip === false && stored.notifyOnBanner === false)
check('the answer never carries the token', !JSON.stringify(saved.body).includes('123:TEST'))

await patch({ notifyOnVip: true, notifyOnBanner: true, notifyOnTopup: true })

console.log('\n— Connection check and test message —')
const before = calls.length
const ping = await fetch(`${BASE}/api/admin/telegram/test`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', ...auth },
  body: JSON.stringify({ mode: 'ping' }),
}).then(async (response) => ({ status: response.status, body: await response.json() }))

check('the short test is accepted', ping.status === 200 && ping.body?.ok === true, String(ping.status))
check('Telegram was actually asked twice (getMe + sendMessage)', calls.length - before >= 2, calls.slice(before).map((c) => c.method).join(','))
check('the test message went to the saved chat', calls.some((call) => String(call.body).includes('987654321')))
check('the message says the bot works', calls.some((call) => String(call.body).includes('Telegram-бот успішно працює')))
check('the check is recorded as good', ping.body?.settings?.lastCheckOk === true)
check('the answer shows no token', !JSON.stringify(ping.body).includes('123:TEST'))

const check2 = await fetch(`${BASE}/api/admin/telegram/test`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', ...auth },
  body: JSON.stringify({}),
}).then(async (response) => ({ status: response.status, body: await response.json() }))
check('the full connection report is accepted', check2.status === 200 && check2.body?.ok === true)
check('it names the bot', String(check2.body?.bot?.username || '').includes('market_bot'))

console.log('\n— Resend from the log —')
const resend = await fetch(`${BASE}/api/admin/telegram/resend`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', ...auth },
  body: JSON.stringify({ id: 'j-failed' }),
}).then(async (response) => ({ status: response.status, body: await response.json() }))
check('a failed row can be queued again', resend.status === 200, String(resend.status))

// «Ще раз» in the log does exactly what the screen does: requeue, then drain
// the queue at once (`all: false` — the other failures stay untouched).
const drained = await fetch(`${BASE}/api/admin/telegram/flush`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', ...auth },
  body: JSON.stringify({ all: false }),
}).then(async (response) => ({ status: response.status, body: await response.json() }))
check('the queue drains on the same press', drained.status === 200 && Number(drained.body?.sent) >= 1, JSON.stringify(drained.body?.sent))

await sleep(500)
const afterResend = JSON.parse(readFileSync(join(SANDBOX, 'db.json'), 'utf8'))
const revived = afterResend.telegramNotification.find((row) => row.id === 'j-failed')
check('the resent message reaches Telegram', revived?.status === 'sent', JSON.stringify(revived?.status))
check('and keeps its single journal row', afterResend.telegramNotification.filter((row) => row.id === 'j-failed').length === 1)
check('no duplicate row for the same order', afterResend.telegramNotification.filter((row) => row.dedupeKey === 'banner_purchase:BO-2').length === 1)

check('the server logged no crash', !/TypeError|ReferenceError|UnhandledPromise/.test(serverOut), serverOut.slice(0, 300))

console.log(`\n${failures ? `${failures} check(s) failed` : 'all checks passed'}`)
server.kill('SIGTERM')
stub.close()
process.exit(failures ? 1 : 0)
