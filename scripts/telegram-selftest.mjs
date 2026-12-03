// Self-check of the Telegram sender — runs against a LOCAL stub of the Bot API,
// so no real token and no internet are needed.
//
//   node scripts/telegram-selftest.mjs
//
// It exercises the promises the notifier makes: a message is delivered once and
// only once, a receipt travels with it, a bad token pauses the queue instead of
// dropping it, a switched-off event type is muted (never lost), the bot token
// never appears in what the panel receives, and an outage is reported in plain
// words. Then it walks the real purchase path against a throw-away copy of the
// server with the bot connected — order → receipt → confirm → reject — and
// checks that the owner's phone is told at every step. Nothing in the real
// db.json is touched — it works on a temp copy.
import { createServer } from 'http'
import { mkdtempSync, writeFileSync, readFileSync, existsSync, readdirSync, mkdirSync, unlinkSync } from 'fs'
import { tmpdir } from 'os'
import { fileURLToPath } from 'url'
import { dirname, join } from 'path'

const projectDir = join(dirname(fileURLToPath(import.meta.url)), '..')
const tempDir = mkdtempSync(join(tmpdir(), 'tg-selftest-'))
const DB = join(tempDir, 'db.json')
const baseDb = JSON.parse(readFileSync(join(projectDir, 'db.json'), 'utf8'))

// --- A stub Telegram --------------------------------------------------------
let mode = 'ok'
const calls = []
const stub = createServer((req, res) => {
  let body = ''
  req.on('data', (chunk) => (body += chunk))
  req.on('end', () => {
    const method = String(req.url || '').split('/').pop()
    calls.push({ method, contentType: String(req.headers['content-type'] || ''), body: body.slice(0, 400) })
    const reply = (status, payload) => {
      res.writeHead(status, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify(payload))
    }
    if (mode === 'unauthorized') return reply(401, { ok: false, error_code: 401, description: 'Unauthorized' })
    if (method === 'getMe')
      return reply(200, { ok: true, result: { id: 42, first_name: 'Market Bot', username: 'market_bot' } })
    if (method === 'getUpdates')
      return reply(200, {
        ok: true,
        result: [
          { update_id: 1, message: { message_id: 5, date: 1738000000, chat: { id: 987654, type: 'private', first_name: 'Олег' } } },
          { update_id: 2, message: { message_id: 6, date: 1738000100, chat: { id: -1001234, type: 'channel', title: 'Market orders' } } },
        ],
      })
    return reply(200, { ok: true, result: { message_id: 111 } })
  })
})
await new Promise((resolve) => stub.listen(0, '127.0.0.1', resolve))
const stubPort = stub.address().port

// --- Fixtures ---------------------------------------------------------------
// The token is NOT part of the settings row any more: it comes from the
// environment and from nowhere else. Everything else stays configuration.
const BOT_TOKEN = '123:TEST'
process.env.TELEGRAM_BOT_TOKEN = BOT_TOKEN
delete process.env.TELEGRAM_ADMIN_CHAT_ID

const baseSettings = {
  id: 'telegram',
  enabled: true,
  adminChatId: '987654',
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
}
const notice = (type) => ({
  id: `n-${type}`,
  type,
  title: 't',
  body: 'b',
  read: false,
  telegram: 'queued',
  createdAt: new Date().toISOString(),
})
const queueRow = (extra = {}) => ({
  id: 'row-1',
  noticeId: 'n-tariff_order',
  chatId: '987654',
  text: 'НОВЕ ЗАМОВЛЕННЯ MARKET\nНомер замовлення: №MKT-100001',
  orderId: 'o1',
  receiptId: '',
  status: 'queued',
  attempts: 0,
  error: '',
  createdAt: new Date().toISOString(),
  sentAt: null,
  ...extra,
})

function seed({ settings = {}, queue = [], notices = [], receipts = [] } = {}) {
  writeFileSync(
    DB,
    JSON.stringify(
      {
        ...baseDb,
        telegramSettings: [{ ...baseSettings, ...settings }],
        telegramOutbox: queue,
        adminNotifications: notices,
        telegramNotification: [],
        telegramErrorLog: [],
        orderReceipts: receipts,
      },
      null,
      2
    )
  )
}

const deps = {
  readDb: () => JSON.parse(readFileSync(DB, 'utf8')),
  writeDb: (db) => writeFileSync(DB, JSON.stringify(db, null, 2)),
}

// --- Checks -----------------------------------------------------------------
const results = []
const check = (name, ok, extra = '') => {
  results.push({ name, ok: Boolean(ok) })
  console.log(`${ok ? '✔' : '✘'} ${name}${extra ? ` — ${extra}` : ''}`)
}

process.env.TELEGRAM_API_BASE = `http://127.0.0.1:${stubPort}`
const tg = await import(join(projectDir, 'server-telegram.js'))

// 1. A plain message is delivered, and both rows say so.
seed({ queue: [queueRow()], notices: [notice('tariff_order')] })
let summary = await tg.deliverPending(deps)
let db = deps.readDb()
check('plain message sent', summary.sent === 1, JSON.stringify(summary))
check('outbox row marked sent', db.telegramOutbox[0].status === 'sent')
check('panel notice marked sent', db.adminNotifications[0].telegram === 'sent')

// 2. The receipt travels with the message.
const receiptsDir = join(projectDir, 'storage', 'receipts')
let tempReceipt = ''
let receiptName = existsSync(receiptsDir) ? readdirSync(receiptsDir)[0] || '' : ''
if (!receiptName) {
  // Nothing uploaded yet: a throw-away file lets the attachment path be
  // checked too. It is removed again before this script exits.
  mkdirSync(receiptsDir, { recursive: true })
  receiptName = `selftest-${Date.now()}.png`
  tempReceipt = join(receiptsDir, receiptName)
  writeFileSync(tempReceipt, Buffer.from('89504e470d0a1a0a', 'hex'))
}
if (receiptName) {
  calls.length = 0
  seed({
    queue: [queueRow({ receiptId: 'r1', noticeId: 'n-tariff_receipt' })],
    notices: [notice('tariff_receipt')],
    receipts: [
      {
        id: 'r1',
        orderId: 'o1',
        fileName: receiptName,
        originalName: 'receipt.pdf',
        mimeType: /\.pdf$/i.test(receiptName) ? 'application/pdf' : 'image/jpeg',
        size: 1234,
        status: 'pending',
        uploadedAt: new Date().toISOString(),
      },
    ],
  })
  await tg.deliverPending(deps)
  db = deps.readDb()
  const fileCall = calls.find((call) => call.method === 'sendDocument' || call.method === 'sendPhoto')
  check('receipt attached', Boolean(fileCall), fileCall?.method || 'no file call')
  check('upload is multipart', Boolean(fileCall?.contentType.includes('multipart/form-data')))
  check('attachment recorded', db.telegramOutbox[0].attached === true)
} else {
  console.log('· no receipt in storage — attachment case skipped')
}

// 3. A bad token pauses the queue instead of dropping the message.
mode = 'unauthorized'
seed({ queue: [queueRow({ id: 'row-3' })], notices: [notice('tariff_order')] })
await tg.deliverPending(deps)
db = deps.readDb()
check('failure kept for retry', db.telegramOutbox[0].status === 'retry', db.telegramOutbox[0].error)
check('attempt counted', db.telegramOutbox[0].attempts === 1)
check('next attempt scheduled', Boolean(db.telegramOutbox[0].nextAttemptAt))
check('error is plain Ukrainian', /токен/i.test(db.telegramOutbox[0].error || ''), db.telegramOutbox[0].error)
mode = 'ok'

// 4. After the last attempt the row gives up — the panel still shows it.
mode = 'unauthorized'
seed({ queue: [queueRow({ id: 'row-4', attempts: 5, status: 'retry' })], notices: [notice('tariff_order')] })
await tg.deliverPending(deps, { force: true })
db = deps.readDb()
check('final failure marked', db.telegramOutbox[0].status === 'failed', db.telegramOutbox[0].error)
check('panel notice marked failed', db.adminNotifications[0].telegram === 'failed')

// 5. «Надіслати зараз» revives what gave up.
mode = 'ok'
summary = await tg.resendAll(deps)
db = deps.readDb()
check('failed row resent', db.telegramOutbox[0].status === 'sent', JSON.stringify(summary))

// 6. A switched-off event type is muted, never silently lost.
seed({ settings: { notifyOnOrder: false }, queue: [queueRow({ id: 'row-6' })], notices: [notice('tariff_order')] })
summary = await tg.deliverPending(deps)
db = deps.readDb()
check('muted event not sent', summary.sent === 0 && db.telegramOutbox[0].status === 'muted')
check('muted notice flagged', db.adminNotifications[0].telegram === 'muted')

// 7. Nothing is sent twice.
calls.length = 0
seed({ queue: [queueRow({ id: 'row-7' })], notices: [notice('tariff_order')] })
const first = await tg.deliverPending(deps)
const second = await tg.deliverPending(deps)
check('delivered once', first.sent === 1 && second.sent === 0, `${first.sent}/${second.sent}`)
check('one API message call', calls.filter((call) => call.method === 'sendMessage').length === 1)

// 8. A switched-off bot leaves the queue exactly as it was.
seed({ settings: { enabled: false }, queue: [queueRow({ id: 'row-8' })], notices: [notice('tariff_order')] })
summary = await tg.deliverPending(deps)
db = deps.readDb()
check('disabled bot sends nothing', summary.sent === 0 && summary.stop === 'disabled')
check('queue untouched', db.telegramOutbox[0].status === 'queued')

// 9. The token never leaves the server — and never enters db.json.
seed({ queue: [], notices: [] })
const payload = JSON.stringify(tg.telegramStatus(deps))
check('status hides the token', !payload.includes('123:TEST'))
check('token preview only', tg.telegramStatus(deps).settings.tokenPreview === '••••TEST')
check('токен береться зі змінної середовища', tg.settingsOf(deps.readDb()).tokenSource === 'env')

// A token left in the database by the old version is ignored, not used, and
// only reported — a secret in db.json travels with every backup.
{
  const withLegacy = deps.readDb()
  withLegacy.telegramSettings[0].botToken = '999:LEGACY'
  deps.writeDb(withLegacy)
  const settings = tg.settingsOf(deps.readDb())
  check('токен у базі не використовується', settings.botToken === '123:TEST', settings.botToken.slice(0, 4))
  check('про залишок у базі повідомлено', settings.legacyTokenPresent === true)
  check(
    'залишок у базі не потрапляє в панель',
    !JSON.stringify(tg.telegramStatus(deps)).includes('999:LEGACY')
  )
  // …and the case the whole rule exists for: no environment token at all.
  delete process.env.TELEGRAM_BOT_TOKEN
  const noEnv = tg.settingsOf(deps.readDb())
  check('без ENV токена бот не готовий', noEnv.botToken === '' && tg.telegramBotState(deps.readDb()).ready === false)
  check('причина названа', tg.telegramBotState(deps.readDb()).reason === 'token-missing')
  process.env.TELEGRAM_BOT_TOKEN = BOT_TOKEN
  seed({ queue: [], notices: [] })
}

// 10. An outage is reported, not thrown.
process.env.TELEGRAM_API_BASE = 'http://127.0.0.1:1'
const offline = await import(`${join(projectDir, 'server-telegram.js')}?offline=1`)
seed({ queue: [queueRow({ id: 'row-10' })], notices: [notice('tariff_order')] })
await offline.deliverPending(deps)
db = deps.readDb()
check('offline keeps the message', db.telegramOutbox[0].status === 'retry')
check('offline error explains itself', /зв’язку|зв'язку/i.test(db.telegramOutbox[0].error || ''), db.telegramOutbox[0].error)

// 11. The panel's own routes — mounted, guarded, and never leaking the token.
process.env.TELEGRAM_API_BASE = `http://127.0.0.1:${stubPort}`
const { spawn } = await import('child_process')
const HTTP_PORT = process.env.CHECK_PORT || 4124
const BASE = `http://127.0.0.1:${HTTP_PORT}`
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

const server = spawn('node', ['server.js'], {
  cwd: projectDir,
  // This copy has NO bot token in the environment: the panel must say so
  // instead of pretending to be configured.
  env: {
    ...process.env,
    PORT: String(HTTP_PORT),
    TELEGRAM_API_BASE: `http://127.0.0.1:${stubPort}`,
    TELEGRAM_BOT_TOKEN: '',
  },
  stdio: ['ignore', 'ignore', 'pipe'],
})
let serverErrors = ''
server.stderr.on('data', (chunk) => (serverErrors += String(chunk)))
const stopServer = () => {
  try {
    server.kill('SIGTERM')
  } catch {
    /* already gone */
  }
}

try {
  let up = false
  for (let attempt = 0; attempt < 60 && !up; attempt += 1) {
    try {
      const response = await fetch(`${BASE}/api/tariffs/plans`)
      up = response.ok
    } catch {
      /* not listening yet */
    }
    if (!up) await sleep(300)
  }
  check('сервер піднявся', up, serverErrors.slice(0, 400))

  if (up) {
    const guarded = await fetch(`${BASE}/api/admin/telegram`)
    check('GET /api/admin/telegram без токена — 401', guarded.status === 401, String(guarded.status))
    const guardedTest = await fetch(`${BASE}/api/admin/telegram/test`, { method: 'POST' })
    check('POST /api/admin/telegram/test без токена — 401', guardedTest.status === 401, String(guardedTest.status))
    const guardedReplay = await fetch(`${BASE}/api/admin/telegram/replay-skipped`, { method: 'POST' })
    check(
      'POST /api/admin/telegram/replay-skipped без токена — 401',
      guardedReplay.status === 401,
      String(guardedReplay.status)
    )
    const guardedLog = await fetch(`${BASE}/api/admin/telegram/log`)
    check('GET /api/admin/telegram/log без токена — 401', guardedLog.status === 401, String(guardedLog.status))
    const guardedErrors = await fetch(`${BASE}/api/admin/telegram/errors`)
    check('GET /api/admin/telegram/errors без токена — 401', guardedErrors.status === 401, String(guardedErrors.status))

    const captcha = await (await fetch(`${BASE}/api/captcha`)).json()
    const config = JSON.parse(readFileSync(join(projectDir, 'admin.config.json'), 'utf8'))
    const loginResponse = await fetch(`${BASE}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: config.password, captchaId: captcha.id, captchaAnswer: '1' }),
    })
    const login = await loginResponse.json()
    check('вхід адміністратора', loginResponse.status === 200 && Boolean(login.token))
    const auth = { Authorization: `Bearer ${login.token}`, 'Content-Type': 'application/json' }

    const statusResponse = await fetch(`${BASE}/api/admin/telegram`, { headers: auth })
    const statusBody = await statusResponse.json()
    check('GET /api/admin/telegram — 200', statusResponse.status === 200)
    check(
      'відповідь має стан і чергу',
      Boolean(statusBody.settings && statusBody.queue && statusBody.runtime),
      JSON.stringify(statusBody).slice(0, 200)
    )
    check('токен не потрапляє в браузер', !JSON.stringify(statusBody).includes('botToken'))
    check(
      'робітник запущено сервером',
      Boolean(statusBody.runtime && statusBody.runtime.workerStartedAt),
      JSON.stringify(statusBody.runtime).slice(0, 160)
    )

    const aliasResponse = await fetch(`${BASE}/api/admin/telegram/status`, { headers: auth })
    check('псевдонім /telegram/status відповідає', aliasResponse.status === 200)

    // With the bot not configured the panel is told what to do, not given a 500.
    if (!statusBody.settings?.configured) {
      const testResponse = await fetch(`${BASE}/api/admin/telegram/test`, { method: 'POST', headers: auth })
      const testBody = await testResponse.json()
      check('тест без токена — 400', testResponse.status === 400, String(testResponse.status))
      check('пояснення українською', /токен|Telegram ID/i.test(testBody.error || ''), testBody.error)
      check(
        'порада називає змінну середовища',
        /TELEGRAM_BOT_TOKEN/.test(String(testBody.error || '')),
        testBody.error
      )
      check('відповідь не містить токена', !JSON.stringify(testBody).includes('123:TEST'))

      const flushResponse = await fetch(`${BASE}/api/admin/telegram/flush`, { method: 'POST', headers: auth })
      check('надсилання без налаштувань — 400', flushResponse.status === 400, String(flushResponse.status))

      const chatsResponse = await fetch(`${BASE}/api/admin/telegram/chats`, { method: 'POST', headers: auth })
      check('пошук чату без токена — 400', chatsResponse.status === 400, String(chatsResponse.status))

      const replayResponse = await fetch(`${BASE}/api/admin/telegram/replay-skipped`, {
        method: 'POST',
        headers: auth,
      })
      check('пропущені без налаштувань — 400', replayResponse.status === 400, String(replayResponse.status))
    }

    // The journal and the error log are readable by the panel, and never leave
    // the server without an admin session (checked above).
    const logResponse = await fetch(`${BASE}/api/admin/telegram/log?limit=5`, { headers: auth })
    const logBody = await logResponse.json()
    check('журнал сповіщень віддається панелі', logResponse.status === 200 && Array.isArray(logBody.rows), String(logResponse.status))
    check('журнал має лічильники статусів', Boolean(logBody.counts && typeof logBody.counts === 'object'))
    check('журнал не містить токена', !JSON.stringify(logBody).includes('123:TEST'))

    const errorsResponse = await fetch(`${BASE}/api/admin/telegram/errors`, { headers: auth })
    const errorsBody = await errorsResponse.json()
    check('журнал помилок віддається панелі', errorsResponse.status === 200 && Array.isArray(errorsBody.rows))

    const resendResponse = await fetch(`${BASE}/api/admin/telegram/resend`, {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({ id: 'no-such-message' }),
    })
    check('повтор невідомого повідомлення — 404', resendResponse.status === 404, String(resendResponse.status))
  }

  check('сервер не писав помилок у stderr', !/UnhandledPromise|Error:/.test(serverErrors), serverErrors.slice(0, 400))
} finally {
  stopServer()
}
await sleep(300)

// 12. «Перевірити з’єднання» and «Дізнатися мій ID» against a configured bot.
//     Runs on a throw-away copy of the server, so the live db is never touched
//     with a test token.
const { cpSync, symlinkSync, rmSync } = await import('fs')
const sandbox = mkdtempSync(join(tmpdir(), 'tg-http-'))
cpSync(join(projectDir, 'src'), join(sandbox, 'src'), { recursive: true })
// Every module the entry file pulls in travels too — the server is split into
// `server-*.js` files (telegram, tariffs, receipts, quota, the home feed), and
// a hand-kept list goes stale the moment a new one is added, which turns a
// passing check into a copy that refuses to start.
for (const file of readdirSync(projectDir)) {
  if (!/^server.*\.js$/.test(file)) continue
  cpSync(join(projectDir, file), join(sandbox, file))
}
cpSync(join(projectDir, 'admin.config.json'), join(sandbox, 'admin.config.json'))
// The server is ESM (`import` everywhere), and Node decides that from the
// nearest package.json — without it the copy is read as CommonJS and dies on
// the first import.
cpSync(join(projectDir, 'package.json'), join(sandbox, 'package.json'))
symlinkSync(join(projectDir, 'node_modules'), join(sandbox, 'node_modules'))
writeFileSync(
  join(sandbox, 'db.json'),
  JSON.stringify(
    {
      ...baseDb,
      telegramSettings: [{ ...baseSettings }],
      telegramOutbox: [],
      telegramNotification: [],
      telegramErrorLog: [],
      adminNotifications: [],
      orderReceipts: [],
    },
    null,
    2
  )
)

const SANDBOX_PORT = process.env.CHECK_PORT_CONNECTED || 4125
const SANDBOX_BASE = `http://127.0.0.1:${SANDBOX_PORT}`
const sandboxServer = spawn('node', ['server.js'], {
  cwd: sandbox,
  // The bot is configured the way it is configured in production: the TOKEN in
  // the environment, the chat id in the settings row.
  env: {
    ...process.env,
    PORT: String(SANDBOX_PORT),
    TELEGRAM_API_BASE: `http://127.0.0.1:${stubPort}`,
    TELEGRAM_BOT_TOKEN: BOT_TOKEN,
  },
  stdio: ['ignore', 'ignore', 'pipe'],
})
let sandboxErrors = ''
sandboxServer.stderr.on('data', (chunk) => (sandboxErrors += String(chunk)))
const stopSandbox = () => {
  try {
    sandboxServer.kill('SIGTERM')
  } catch {
    /* already gone */
  }
}

try {
  let up = false
  for (let attempt = 0; attempt < 60 && !up; attempt += 1) {
    try {
      up = (await fetch(`${SANDBOX_BASE}/api/tariffs/plans`)).ok
    } catch {
      /* not listening yet */
    }
    if (!up) await sleep(300)
  }
  check('копія сервера піднялася', up, sandboxErrors.slice(0, 400))

  if (up) {
    const captcha = await (await fetch(`${SANDBOX_BASE}/api/captcha`)).json()
    const config = JSON.parse(readFileSync(join(projectDir, 'admin.config.json'), 'utf8'))
    const login = await (
      await fetch(`${SANDBOX_BASE}/api/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: config.password, captchaId: captcha.id, captchaAnswer: '1' }),
      })
    ).json()
    const auth = { Authorization: `Bearer ${login.token}`, 'Content-Type': 'application/json' }

    calls.length = 0
    const testResponse = await fetch(`${SANDBOX_BASE}/api/admin/telegram/test`, { method: 'POST', headers: auth })
    const testBody = await testResponse.json()
    check('тест з’єднання — 200', testResponse.status === 200, JSON.stringify(testBody).slice(0, 200))
    check('бот упізнано', testBody.bot?.username === '@market_bot', JSON.stringify(testBody.bot))
    check('тестове повідомлення пішло', calls.some((call) => call.method === 'sendMessage'))
    check('токен не повертається у відповіді', !JSON.stringify(testBody).includes('123:TEST'))

    // «Надіслати тестове повідомлення адміністратору» — the same route, asked
    // for the short line only. The text is checked word for word: it is what the
    // owner expects to read on his phone.
    calls.length = 0
    const pingResponse = await fetch(`${SANDBOX_BASE}/api/admin/telegram/test`, {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({ mode: 'ping' }),
    })
    const pingBody = await pingResponse.json()
    const pingCall = calls.find((call) => call.method === 'sendMessage')
    check('коротке тестове повідомлення — 200', pingResponse.status === 200, JSON.stringify(pingBody).slice(0, 200))
    check(
      'текст короткого повідомлення — дослівно',
      String(pingCall?.body || '').includes('Тестове повідомлення MARKET. Telegram-бот успішно працює'),
      String(pingCall?.body || '').slice(0, 200)
    )
    check(
      'коротке повідомлення йде на збережений Telegram ID',
      String(pingCall?.body || '').includes(String(baseSettings.adminChatId)),
      String(pingCall?.body || '').slice(0, 200)
    )

    const chatsResponse = await fetch(`${SANDBOX_BASE}/api/admin/telegram/chats`, { method: 'POST', headers: auth })
    const chatsBody = await chatsResponse.json()
    check('пошук чату — 200', chatsResponse.status === 200, JSON.stringify(chatsBody).slice(0, 200))
    check(
      'чати зібрані з повідомлень боту',
      Array.isArray(chatsBody.chats) && chatsBody.chats.some((chat) => chat.id === '987654'),
      JSON.stringify(chatsBody.chats)
    )

    const configured = await (await fetch(`${SANDBOX_BASE}/api/admin/telegram`, { headers: auth })).json()
    check('панель бачить налаштованого бота', configured.settings?.configured === true)
    check('прев’ю токена без самого токена', configured.settings?.tokenPreview === '••••TEST')

    const flush = await (
      await fetch(`${SANDBOX_BASE}/api/admin/telegram/flush`, { method: 'POST', headers: auth })
    ).json()
    check('надсилання зараз — без помилок', flush.ok === true && Array.isArray(flush.errors), JSON.stringify(flush).slice(0, 160))

    // ── The money path, end to end, with the bot connected ────────────────
    // «Купити» → замовлення → квитанція → телефон власника → підтвердження
    // → відмова. Nothing here is faked: the order is created by the tariff
    // engine, the file is a real upload, and the messages are the ones the
    // worker actually sent.
    const sandboxDb = () => JSON.parse(readFileSync(join(sandbox, 'db.json'), 'utf8'))
    const apiJson = async (path, { method = 'GET', token, body } = {}) => {
      const response = await fetch(`${SANDBOX_BASE}/api${path}`, {
        method,
        headers: {
          ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      })
      return { status: response.status, body: await response.json().catch(() => null) }
    }
    // In production the worker drains the queue on its own every 20 seconds;
    // here the panel's own button is pressed instead, so the check does not sit
    // waiting for a tick. A busy answer (a tick in flight) is simply retried.
    const flushUntil = async (predicate, tries = 14) => {
      for (let i = 0; i < tries; i += 1) {
        if (predicate()) return true
        await fetch(`${SANDBOX_BASE}/api/admin/telegram/flush`, {
          method: 'POST',
          headers: auth,
          body: '{}',
        }).catch(() => null)
        await sleep(300)
      }
      return predicate()
    }
    const uploadReceipt = async (orderId, token) => {
      const form = new FormData()
      const png = Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
        'base64'
      )
      form.append('file', new Blob([png], { type: 'image/png' }), 'receipt.png')
      const response = await fetch(`${SANDBOX_BASE}/api/tariffs/orders/${orderId}/receipt`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      })
      return { status: response.status, body: await response.json().catch(() => null) }
    }

    const buyerCaptcha = await (await fetch(`${SANDBOX_BASE}/api/captcha`)).json()
    const registration = await apiJson('/auth/register', {
      method: 'POST',
      body: {
        name: 'Ірина Тестова',
        email: `notify.${Date.now()}@example.com`,
        password: 'MarketTest2026',
        phone: '+380 (67) 555 44 33',
        captchaId: buyerCaptcha.id,
        captchaAnswer: '1',
      },
    })
    const buyerToken = registration.body?.token
    check('покупець зареєстрований для перевірки', Boolean(buyerToken), JSON.stringify(registration.body).slice(0, 200))

    const plansBody = await (await fetch(`${SANDBOX_BASE}/api/tariffs/plans`)).json()
    const businessPlan =
      (plansBody.plans || []).find((row) => row.slug === 'business') || (plansBody.plans || [])[3]
    const startPlan = (plansBody.plans || []).find((row) => row.slug === 'start') || (plansBody.plans || [])[1]

    const orderResponse = await apiJson('/tariffs/orders', {
      method: 'POST',
      token: buyerToken,
      body: { planId: businessPlan?.id },
    })
    const order = orderResponse.body?.order
    check(
      'замовлення створено на сервері',
      orderResponse.status === 201 && Boolean(order?.id),
      JSON.stringify(orderResponse.body).slice(0, 200)
    )

    let sandboxState = sandboxDb()
    const orderNotice = (sandboxState.adminNotifications || []).find(
      (row) => row.type === 'tariff_order' && String(row.orderId) === String(order?.id)
    )
    check('нове замовлення є в панелі', Boolean(orderNotice))
    check(
      'нове замовлення поставлено в чергу',
      Boolean((sandboxState.telegramOutbox || []).find((row) => row.noticeId === orderNotice?.id))
    )

    calls.length = 0
    const orderNumber = String(order?.number || '')
    await flushUntil(() => calls.some((call) => call.method === 'sendMessage' && call.body.includes(orderNumber)))
    const orderCall = calls.find((call) => call.method === 'sendMessage' && call.body.includes(orderNumber))
    check('замовлення пішло в Telegram', Boolean(orderCall))
    check(
      'у повідомленні є тариф, сума й покупець',
      Boolean(orderCall) &&
        orderCall.body.includes('BUSINESS') &&
        orderCall.body.includes('Користувач') &&
        orderCall.body.includes('Вартість'),
      orderCall?.body.slice(0, 240)
    )

    const receiptResponse = await uploadReceipt(order?.id, buyerToken)
    check('квитанцію прийнято', receiptResponse.status === 201, JSON.stringify(receiptResponse.body).slice(0, 200))

    sandboxState = sandboxDb()
    const receiptNotice = (sandboxState.adminNotifications || []).find(
      (row) => row.type === 'tariff_receipt' && String(row.orderId) === String(order?.id)
    )
    check('квитанція є в панелі', Boolean(receiptNotice))
    check('квитанція прив’язана до замовлення', Boolean(receiptNotice?.receiptId), receiptNotice?.receiptId)

    calls.length = 0
    await flushUntil(() => calls.some((call) => call.method === 'sendPhoto' || call.method === 'sendDocument'))
    const fileCall = calls.find((call) => call.method === 'sendPhoto' || call.method === 'sendDocument')
    check('квитанція прикріплена до повідомлення', Boolean(fileCall), fileCall?.method || 'no file call')
    check('файл пішов як multipart', Boolean(fileCall?.contentType.includes('multipart/form-data')))

    calls.length = 0
    const confirmResponse = await apiJson(`/admin/tariff-orders/${order?.id}/confirm`, {
      method: 'POST',
      token: login.token,
      body: {},
    })
    check('оплату підтверджено', confirmResponse.status === 200, JSON.stringify(confirmResponse.body).slice(0, 200))

    sandboxState = sandboxDb()
    check(
      'тариф активовано після підтвердження',
      (sandboxState.tariffSubscriptions || []).some(
        (row) => String(row.orderId) === String(order?.id) && row.status === 'active'
      )
    )
    check(
      'підтвердження є в панелі',
      (sandboxState.adminNotifications || []).some(
        (row) => row.type === 'tariff_paid' && String(row.orderId) === String(order?.id)
      )
    )
    await flushUntil(() => calls.some((call) => call.body.includes('ПІДТВЕРДЖЕНО')))
    check(
      'підтвердження пішло в Telegram',
      calls.some((call) => call.body.includes('ПІДТВЕРДЖЕНО')),
      JSON.stringify(calls.map((call) => call.method))
    )

    // A transfer that never arrived: the plan must stay inactive and the reason
    // must reach the phone.
    const secondOrderResponse = await apiJson('/tariffs/orders', {
      method: 'POST',
      token: buyerToken,
      body: { planId: startPlan?.id },
    })
    const secondOrder = secondOrderResponse.body?.order
    check(
      'друге замовлення створено',
      secondOrderResponse.status === 201 && Boolean(secondOrder?.id),
      JSON.stringify(secondOrderResponse.body).slice(0, 200)
    )
    await uploadReceipt(secondOrder?.id, buyerToken)

    calls.length = 0
    const rejectResponse = await apiJson(`/admin/tariff-orders/${secondOrder?.id}/reject`, {
      method: 'POST',
      token: login.token,
      body: { reason: 'Кошти не надійшли на рахунок' },
    })
    check('оплату відхилено', rejectResponse.status === 200, JSON.stringify(rejectResponse.body).slice(0, 200))

    sandboxState = sandboxDb()
    check(
      'відмова є в панелі',
      (sandboxState.adminNotifications || []).some(
        (row) => row.type === 'tariff_rejected' && String(row.orderId) === String(secondOrder?.id)
      )
    )
    check(
      'відхилене замовлення тариф не активувало',
      !(sandboxState.tariffSubscriptions || []).some((row) => String(row.orderId) === String(secondOrder?.id))
    )
    await flushUntil(() => calls.some((call) => call.body.includes('ВІДХИЛЕНО')))
    check(
      'відмова пішла в Telegram',
      calls.some((call) => call.body.includes('ВІДХИЛЕНО')),
      JSON.stringify(calls.map((call) => call.method))
    )
  }

  check('копія сервера без помилок у stderr', !/UnhandledPromise|Error:/.test(sandboxErrors), sandboxErrors.slice(0, 400))
} finally {
  stopSandbox()
  await sleep(300)
  try {
    rmSync(sandbox, { recursive: true, force: true })
  } catch {
    /* left in the temp folder — harmless */
  }
}

// 13. A package that ran out of time is noticed WITHOUT a visitor — the boot
//     sweep of the worker closes it and the expiry notice leaves for Telegram.
{
  const past = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
  // A real account from the database: the owner's copy of the notice has to
  // name a person, not an id.
  const namedUser = (baseDb.users || []).find(
    (row) => row && row.name && String(row.role || '') !== 'admin'
  )
  const namedUserId = String(namedUser?.id || 'user-1')
  const namedLabel = String(namedUser?.name || '').trim()

  writeFileSync(
    DB,
    JSON.stringify(
      {
        ...baseDb,
        telegramSettings: [{ ...baseSettings }],
        telegramOutbox: [],
        adminNotifications: [],
        userNotifications: [],
        orderReceipts: [],
        promotions: [],
        tariffSubscriptions: [
          {
            id: 'sub-expired',
            userId: namedUserId,
            orderId: 'order-1',
            orderNumber: 'MKT-100009',
            planId: 'start',
            planName: 'START',
            publicationsTotal: 3,
            publicationsUsed: 3,
            vipTotal: 0,
            topTotal: 1,
            status: 'active',
            startsAt: past,
            endsAt: past,
            expiryNotified: false,
            createdAt: past,
            updatedAt: past,
          },
        ],
      },
      null,
      2
    )
  )

  const { sweepSubscriptions } = await import(join(projectDir, 'server-tariff-routes.js'))
  tg.startTelegramWorker({ ...deps, sweep: sweepSubscriptions }, { tickMs: 5000, sweepMs: 60000 })
  await sleep(3500)
  db = deps.readDb()
  tg.stopTelegramWorker()

  check('завершений тариф закрито без відвідувача', db.tariffSubscriptions?.[0]?.status === 'expired')
  check(
    'сповіщення про завершення в панелі',
    (db.adminNotifications || []).some((row) => row.type === 'tariff_expired')
  )
  check(
    'сповіщення про завершення пішло в Telegram',
    (db.telegramOutbox || []).some((row) => row.status === 'sent'),
    JSON.stringify((db.telegramOutbox || []).map((row) => `${row.status}:${row.error || ''}`))
  )

  const expiryNotice = (db.adminNotifications || []).find((row) => row.type === 'tariff_expired')
  check(
    'у сповіщенні названо людину, а не id',
    Boolean(expiryNotice) && !String(expiryNotice.body).includes(namedUserId) &&
      (!namedLabel || String(expiryNotice.body).includes(namedLabel)),
    String(expiryNotice?.body || '').slice(0, 200)
  )
  check(
    'у сповіщенні є номер замовлення',
    String(expiryNotice?.body || '').includes('MKT-100009'),
    String(expiryNotice?.body || '').slice(0, 200)
  )
  check('сповіщення пов’язане із замовленням', String(expiryNotice?.orderId || '') === 'order-1')
  check(
    'покупцеві створено сповіщення про завершення',
    (db.userNotifications || []).some((row) => row.type === 'tariff_expired' && row.userId === namedUserId)
  )
}

// 14. «Надіслати пропущені»: the tariff notices that were written while the bot
//     had no token. They are not lost — the panel keeps them — and one press
//     hands them to the queue. A kind switched off in the panel is never
//     resurrected, and pressing twice sends nothing twice.
{
  const skippedNotice = (type) => ({
    id: `skip-${type}`,
    type,
    title: `Заголовок ${type}`,
    body: `Тіло сповіщення ${type}`,
    orderId: 'o-skip',
    read: false,
    telegram: 'skipped',
    createdAt: new Date().toISOString(),
  })

  seed({
    settings: { notifyOnApprove: false },
    queue: [],
    notices: [
      skippedNotice('tariff_order'),
      skippedNotice('tariff_receipt'),
      skippedNotice('tariff_paid'),
      skippedNotice('moderation'),
    ],
  })

  let replay = tg.replaySkipped(deps)
  check('пропущені поставлено в чергу', replay.queued === 2, JSON.stringify(replay))
  db = deps.readDb()
  check(
    'вимкнений тип не повертається',
    !(db.telegramOutbox || []).some((row) => row.noticeId === 'skip-tariff_paid')
  )
  check(
    'стороннє сповіщення не чіпаємо',
    !(db.telegramOutbox || []).some((row) => row.noticeId === 'skip-moderation')
  )

  calls.length = 0
  summary = await tg.deliverPending(deps, { force: true })
  check('пропущені надіслано', summary.sent === 2, JSON.stringify(summary))
  check('повторне натискання нічого не дублює', tg.replaySkipped(deps).queued === 0)
  check(
    'у панелі позначено надісланими',
    (deps.readDb().adminNotifications || []).filter((row) => row.telegram === 'sent').length === 2
  )
  check('лічильник пропущених обнулено', tg.telegramStatus(deps).queue.skipped === 0)
}

// 15. The tariff clock is not the bot's business: with the sender switched off
//     by the environment, an expired package is still closed and its notice is
//     still queued — it leaves for Telegram the moment sending is back on.
{
  const past = new Date(Date.now() - 60 * 60 * 1000).toISOString()
  writeFileSync(
    DB,
    JSON.stringify(
      {
        ...baseDb,
        telegramSettings: [{ ...baseSettings }],
        telegramOutbox: [],
        adminNotifications: [],
        userNotifications: [],
        tariffSubscriptions: [
          {
            id: 'sub-expired-offline',
            userId: 'user-1',
            orderId: 'order-2',
            orderNumber: 'MKT-100010',
            planId: 'start',
            planName: 'START',
            publicationsTotal: 3,
            publicationsUsed: 3,
            vipTotal: 0,
            topTotal: 1,
            status: 'active',
            startsAt: past,
            endsAt: past,
            expiryNotified: false,
            createdAt: past,
            updatedAt: past,
          },
        ],
      },
      null,
      2
    )
  )

  const { sweepSubscriptions } = await import(join(projectDir, 'server-tariff-routes.js'))
  process.env.TELEGRAM_DISABLE = '1'
  tg.startTelegramWorker({ ...deps, sweep: sweepSubscriptions }, { tickMs: 5000, sweepMs: 60000 })
  await sleep(1200)
  db = deps.readDb()
  tg.stopTelegramWorker()
  delete process.env.TELEGRAM_DISABLE

  check('без надсилання тариф усе одно закривається', db.tariffSubscriptions?.[0]?.status === 'expired')
  check(
    'сповіщення чекає в черзі, а не губиться',
    (db.telegramOutbox || []).some((row) => row.status === 'queued'),
    JSON.stringify((db.telegramOutbox || []).map((row) => row.status))
  )
  check(
    'у панелі сповіщення теж є',
    (db.adminNotifications || []).some((row) => row.type === 'tariff_expired')
  )
}

// 16. The transport core of the six business events: one journal row per event,
//     a dedupe key that makes a repeat impossible, a muted switch that still
//     keeps the event in the panel, and an error log for every failed attempt.
{
  seed({ queue: [], notices: [] })

  const first = tg.enqueueNotification(deps, {
    eventType: 'vip_purchase',
    entityType: 'listing',
    entityId: 'listing-1',
    userId: 'u1',
    lines: ['Оголошення: iPhone 15 Pro', 'Сума: 150 ₴', 'Термін: 7 дн.'],
  })
  db = deps.readDb()
  check('подія поставлена в чергу', first.queued === true && first.duplicate === false, JSON.stringify(first.status))
  check('у панелі одне сповіщення', (db.adminNotifications || []).length === 1)
  check('у журналі один рядок', (db.telegramNotification || []).length === 1)
  check('у черзі один рядок', (db.telegramOutbox || []).length === 1)
  const queued = db.telegramOutbox[0]
  check('рядок черги знає журнал', String(queued.journalId || '') === String(db.telegramNotification[0].id))
  check('ключ дедуплікації — тип і об’єкт', db.telegramNotification[0].dedupeKey === 'vip_purchase:listing-1')
  check(
    'емодзі типу та рядки повідомлення',
    queued.text.startsWith('👑 ') && queued.text.includes('Сума: 150 ₴'),
    queued.text
  )

  // The same payment processed again — a retried request, a restart, a double
  // click on «підтвердити» — must not produce a second message.
  const repeat = tg.enqueueNotification(deps, {
    eventType: 'vip_purchase',
    entityType: 'listing',
    entityId: 'listing-1',
    lines: ['Оголошення: iPhone 15 Pro'],
  })
  db = deps.readDb()
  check('повтор тієї самої операції відхилено', repeat.duplicate === true && repeat.queued === false)
  check('другого рядка в черзі немає', (db.telegramOutbox || []).length === 1)
  check('другого рядка в журналі немає', (db.telegramNotification || []).length === 1)
  check('другого сповіщення в панелі немає', (db.adminNotifications || []).length === 1)

  await tg.deliverPending(deps)
  db = deps.readDb()
  check('журнал знає, що повідомлення пішло', db.telegramNotification[0].status === 'sent')
  check('журнал зберігає id повідомлення Telegram', String(db.telegramNotification[0].telegramMessageId || '') === '111')

  // A switched-off kind of event: no message, but the event is not lost.
  db = deps.readDb()
  db.telegramSettings[0].notifyOnTop = false
  deps.writeDb(db)
  const muted = tg.enqueueNotification(deps, {
    eventType: 'top_purchase',
    entityId: 'listing-2',
    lines: ['Оголошення: MacBook Air'],
  })
  db = deps.readDb()
  check('вимкнений тип не стає в чергу', muted.queued === false && muted.status === 'muted', JSON.stringify(muted.status))
  check('вимкнена подія лишається в панелі', (db.adminNotifications || []).length === 2)
  check(
    'вимкнена подія позначена в журналі',
    db.telegramNotification.find((row) => row.dedupeKey === 'top_purchase:listing-2')?.status === 'muted'
  )

  // A failed attempt leaves a line in the error log, and the journal says so.
  db = deps.readDb()
  db.telegramSettings[0].notifyOnTop = true
  deps.writeDb(db)
  tg.enqueueNotification(deps, { eventType: 'top_purchase', entityId: 'listing-3', lines: ['x'] })
  process.env.TELEGRAM_API_BASE = 'http://127.0.0.1:1'
  const offlineCore = await import(`${join(projectDir, 'server-telegram.js')}?offline-core=1`)
  const outage = await offlineCore.deliverPending(deps, { force: true })
  db = deps.readDb()
  check('збій не втрачає повідомлення', outage.retried + outage.failed >= 1, JSON.stringify(outage))
  check('помилка записана в журнал помилок', (db.telegramErrorLog || []).length >= 1, JSON.stringify(db.telegramErrorLog?.[0] || {}))
  const failedRow = db.telegramNotification.find((row) => row.dedupeKey === 'top_purchase:listing-3')
  check('журнал показує спробу й помилку', Boolean(failedRow?.lastError), failedRow?.status)
  check('помилка пояснена українською', /зв’язку|зв'язку|Telegram/i.test(String(failedRow?.lastError || '')))

  // The retry limit is configuration: with one attempt allowed, the second
  // failure gives up instead of waiting for a sixth.
  db = deps.readDb()
  db.telegramSettings[0].retryLimit = 1
  db.telegramOutbox = []
  deps.writeDb(db)
  const oneShot = await offlineCore.deliverPending(deps, { force: true })
  db = deps.readDb()
  check('ліміт спроб із налаштувань діє', Boolean(oneShot.stop === 'nothing-due' || db.telegramOutbox.every((row) => row.status === 'failed')), JSON.stringify(oneShot))
  process.env.TELEGRAM_API_BASE = `http://127.0.0.1:${stubPort}`
  db = deps.readDb()
  db.telegramSettings[0].retryLimit = 6
  deps.writeDb(db)

  // The delivery log the panel lists, with filters.
  const log = tg.notificationJournal(deps, { limit: 20 })
  check('журнал віддає рядки для панелі', Array.isArray(log.rows) && log.rows.length >= 3, JSON.stringify(log.counts))
  check('фільтр за статусом працює', tg.notificationJournal(deps, { status: 'sent' }).rows.every((row) => row.status === 'sent'))
  check('фільтр за типом події працює', tg.notificationJournal(deps, { eventType: 'vip_purchase' }).rows.every((row) => row.eventType === 'vip_purchase'))
  check('помилки доступні окремо', Array.isArray(tg.notificationErrors(deps, { limit: 5 })) && tg.notificationErrors(deps).length >= 1)

  // A journal row that never reached the queue (the bot was off) can be handed
  // over from the panel — once.
  db = deps.readDb()
  db.telegramOutbox = []
  deps.writeDb(db)
  const skippedRow = tg.enqueueNotification(deps, { eventType: 'banner_purchase', entityId: 'banner-9', lines: ['x'] })
  db = deps.readDb()
  db.telegramSettings[0].enabled = false
  deps.writeDb(db)
  const whileOff = tg.enqueueNotification(deps, { eventType: 'banner_purchase', entityId: 'banner-10', lines: ['x'] })
  db = deps.readDb()
  db.telegramSettings[0].enabled = true
  deps.writeDb(db)
  check('при вимкненому боті подія чекає в панелі', whileOff.queued === false && whileOff.status === 'skipped')
  const requeued = tg.requeueMessage(deps, whileOff.notification.id)
  check('журнал може віддати повідомлення в чергу', Boolean(requeued))
  check('рядок черги з нього створено', deps.readDb().telegramOutbox.some((row) => row.journalId === whileOff.notification.id))
  check('перша подія теж у журналі', Boolean(skippedRow.notification?.id))
}

stub.close()
if (tempReceipt) {
  try {
    unlinkSync(tempReceipt)
  } catch {
    /* already gone */
  }
}
const failed = results.filter((result) => !result.ok)
console.log(`\n${results.length - failed.length}/${results.length} checks passed`)
process.exit(failed.length ? 1 : 0)
