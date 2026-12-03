// Throw-away check: saving a working bot in the panel must hand the waiting
// queue over AT ONCE, not at the next background tick (20 s).
import { spawn } from 'child_process'
import { createServer } from 'http'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, symlinkSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { dirname, join, resolve } from 'path'
import { fileURLToPath } from 'url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const PORT = 3997
const BASE = `http://127.0.0.1:${PORT}`

// --- stub Telegram ---------------------------------------------------------
const calls = []
const stub = createServer((req, res) => {
  let body = ''
  req.on('data', (chunk) => (body += chunk))
  req.on('end', () => {
    const method = String(req.url || '').split('/').pop()
    calls.push({ method, body: body.slice(0, 120) })
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ ok: true, result: { message_id: 7 } }))
  })
})
await new Promise((r) => stub.listen(0, '127.0.0.1', r))
const stubPort = stub.address().port

// --- sandbox copy of the server -------------------------------------------
const SANDBOX = mkdtempSync(join(tmpdir(), 'tg-save-flush-'))
for (const name of ['server.js', 'db.json', 'admin.config.json', '.session-secret']) {
  cpSync(join(ROOT, name), join(SANDBOX, name))
}
for (const name of readdirSync(ROOT)) {
  if (/^server[-.].*\.js$/.test(name)) cpSync(join(ROOT, name), join(SANDBOX, name))
}
cpSync(join(ROOT, 'src', 'lib'), join(SANDBOX, 'src', 'lib'), { recursive: true })
mkdirSync(join(SANDBOX, 'public', 'uploads'), { recursive: true })
mkdirSync(join(SANDBOX, 'storage', 'receipts'), { recursive: true })
symlinkSync(join(ROOT, 'node_modules'), join(SANDBOX, 'node_modules'), 'dir')

const db = JSON.parse(readFileSync(join(SANDBOX, 'db.json'), 'utf8'))
const config = JSON.parse(readFileSync(join(SANDBOX, 'admin.config.json'), 'utf8'))
db.telegramSettings = [
  {
    id: 'telegram',
    enabled: false,
    botToken: '',
    adminChatId: '',
    notifyOnOrder: true,
    notifyOnReceipt: true,
    notifyOnApprove: true,
    notifyOnReject: true,
    notifyOnExpiry: true,
  },
]
db.telegramOutbox = [
  {
    id: 'row-waiting',
    noticeId: 'notice-waiting',
    chatId: '',
    text: 'НОВЕ ЗАМОВЛЕННЯ MARKET\n\nНомер замовлення: №MKT-100500',
    orderId: 'o1',
    receiptId: '',
    status: 'queued',
    attempts: 0,
    error: '',
    createdAt: new Date().toISOString(),
    sentAt: null,
  },
]
db.adminNotifications = [
  {
    id: 'notice-waiting',
    type: 'tariff_order',
    title: 'Нове замовлення №MKT-100500',
    body: 'НОВЕ ЗАМОВЛЕННЯ MARKET\n\nНомер замовлення: №MKT-100500',
    orderId: 'o1',
    receiptId: '',
    read: false,
    telegram: 'skipped',
    createdAt: new Date().toISOString(),
  },
]
writeFileSync(join(SANDBOX, 'db.json'), JSON.stringify(db, null, 2))

const server = spawn(process.execPath, ['server.js'], {
  cwd: SANDBOX,
  env: { ...process.env, PORT: String(PORT), TELEGRAM_API_BASE: `http://127.0.0.1:${stubPort}` },
  stdio: ['ignore', 'pipe', 'pipe'],
})
let serverOut = ''
server.stdout.on('data', (chunk) => (serverOut += chunk))
server.stderr.on('data', (chunk) => (serverOut += chunk))

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const results = []
const check = (name, ok, detail = '') => {
  results.push({ name, ok })
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`)
}

for (let i = 0; i < 60; i += 1) {
  try {
    const response = await fetch(`${BASE}/api/tariff-plans`)
    if (response.status < 500) break
  } catch {
    /* not up yet */
  }
  await sleep(250)
}

// admin login (the site's CAPTCHA is a checkbox: the answer is always 1)
const captcha = await (await fetch(`${BASE}/api/captcha`)).json()
const login = await fetch(`${BASE}/api/admin/login`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ password: config.password, captchaId: captcha.id, captchaAnswer: '1' }),
})
const loginBody = await login.json()
const token = loginBody.token
check('admin login', Boolean(token))

const payload = {
  enabled: true,
  botToken: '123:TEST',
  adminChatId: '987654',
  notifyOnOrder: true,
  notifyOnReceipt: true,
  notifyOnApprove: true,
  notifyOnReject: true,
  notifyOnExpiry: true,
}
const save = await fetch(`${BASE}/api/admin/telegram-settings`, {
  method: 'PATCH',
  headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
  body: JSON.stringify(payload),
})
const saved = await save.json()
check('settings saved', save.status === 200 && saved.enabled === true)
check('the answer carries no token', !JSON.stringify(saved).includes('123:TEST'))

// the background tick is 20 s — anything delivered now came from the save
await sleep(1500)
check('a waiting message left at once', calls.some((call) => call.method === 'sendMessage'), calls.map((c) => c.method).join(','))
check('it went to the saved chat', calls.some((call) => call.body.includes('987654')))

const after = JSON.parse(readFileSync(join(SANDBOX, 'db.json'), 'utf8'))
const row = after.telegramOutbox.find((item) => item.id === 'row-waiting')
check('the queue row is marked sent', row?.status === 'sent', row?.status)
const notice = after.adminNotifications.find((item) => item.id === 'notice-waiting')
check('the panel notice says sent', notice?.telegram === 'sent', notice?.telegram)

check('no crash on stderr', !/Error|TypeError|ReferenceError/.test(serverOut), serverOut.slice(0, 200))

const failed = results.filter((item) => !item.ok).length
console.log(`\n${results.length - failed}/${results.length} checks passed`)
server.kill('SIGTERM')
stub.close()
process.exit(failed ? 1 : 0)
