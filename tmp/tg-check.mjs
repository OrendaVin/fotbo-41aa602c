// Temporary self-check of the Telegram sender against a local stub of the
// Bot API. Lives in /tmp — not part of the project.
import { createServer } from 'http'
import { mkdtempSync, writeFileSync, readFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'

const PROJECT = '/app' // overridden below
const projectDir = process.argv[2] || process.cwd()

const dir = mkdtempSync(join(tmpdir(), 'tg-'))
const DB = join(dir, 'db.json')

const calls = []
let mode = 'ok'

const stub = createServer((req, res) => {
  let body = ''
  req.on('data', (c) => (body += c))
  req.on('end', () => {
    const url = req.url || ''
    const method = url.split('/').pop()
    calls.push({ method, contentType: req.headers['content-type'] || '', body: body.slice(0, 400) })
    const json = (status, payload) => {
      res.writeHead(status, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify(payload))
    }
    if (mode === 'unauthorized') return json(401, { ok: false, error_code: 401, description: 'Unauthorized' })
    if (mode === 'chatnotfound') return json(400, { ok: false, description: 'Bad Request: chat not found' })
    if (method === 'getMe') return json(200, { ok: true, result: { id: 42, first_name: 'Market Bot', username: 'market_bot' } })
    if (method === 'getUpdates')
      return json(200, {
        ok: true,
        result: [
          { update_id: 1, message: { message_id: 5, date: 1738000000, chat: { id: 987654, type: 'private', first_name: 'Олег' } } },
          { update_id: 2, message: { message_id: 6, date: 1738000100, chat: { id: -1001234, type: 'channel', title: 'Market orders' } } },
        ],
      })
    return json(200, { ok: true, result: { message_id: 111 } })
  })
})

await new Promise((r) => stub.listen(0, '127.0.0.1', r))
const port = stub.address().port

const baseDb = JSON.parse(readFileSync(join(projectDir, 'db.json'), 'utf8'))

function seed(overrides = {}) {
  const db = {
    ...baseDb,
    telegramSettings: [
      {
        id: 'telegram',
        enabled: true,
        botToken: '123:TEST',
        adminChatId: '987654',
        notifyOnOrder: true,
        notifyOnReceipt: true,
        notifyOnApprove: true,
        notifyOnReject: true,
        notifyOnExpiry: true,
        ...(overrides.settings || {}),
      },
    ],
    telegramOutbox: overrides.queue || [],
    adminNotifications: overrides.notices || [],
    orderReceipts: overrides.receipts || [],
  }
  writeFileSync(DB, JSON.stringify(db, null, 2))
  return db
}

const deps = {
  readDb: () => JSON.parse(readFileSync(DB, 'utf8')),
  writeDb: (db) => writeFileSync(DB, JSON.stringify(db, null, 2)),
}

process.env.TELEGRAM_API_BASE = `http://127.0.0.1:${port}`
const tg = await import(join(projectDir, 'server-telegram.js'))

const results = []
const check = (name, cond, extra = '') => {
  results.push({ name, ok: Boolean(cond), extra })
  console.log(`${cond ? '✔' : '✘'} ${name}${extra ? ` — ${extra}` : ''}`)
}

const notice = (type) => ({
  id: 'n-' + type,
  type,
  title: 't',
  body: 'b',
  read: false,
  telegram: 'queued',
  createdAt: new Date().toISOString(),
})
const row = (extra = {}) => ({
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

// --- 1. plain message is delivered and both rows say so ---------------------
seed({ queue: [row()], notices: [notice('tariff_order')] })
let summary = await tg.deliverPending(deps)
let db = deps.readDb()
check('plain message sent', summary.sent === 1, JSON.stringify(summary))
check('outbox row marked sent', db.telegramOutbox[0].status === 'sent')
check('panel notice marked sent', db.adminNotifications[0].telegram === 'sent')
check('sendMessage was called', calls.some((c) => c.method === 'sendMessage'))

// --- 2. receipt travels with the message ------------------------------------
const fs = await import('fs')
const receiptsDir = join(projectDir, 'storage', 'receipts')
const receiptName = fs.existsSync(receiptsDir) ? fs.readdirSync(receiptsDir)[0] || '' : ''
if (receiptName) {
  calls.length = 0
  seed({
    queue: [row({ receiptId: 'r1', noticeId: 'n-tariff_receipt' })],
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
  summary = await tg.deliverPending(deps)
  db = deps.readDb()
  const fileCall = calls.find((c) => c.method === 'sendDocument' || c.method === 'sendPhoto')
  check('receipt attached', Boolean(fileCall), fileCall?.method || 'no file call')
  check('multipart was used', Boolean(fileCall?.contentType.includes('multipart/form-data')))
  check('attachment recorded', db.telegramOutbox[0].attached === true)
} else {
  console.log('· no receipt file in storage — attachment case skipped')
}

// --- 3. a bad token pauses instead of dropping the message -----------------
mode = 'unauthorized'
calls.length = 0
seed({ queue: [row({ id: 'row-3' })], notices: [notice('tariff_order')] })
summary = await tg.deliverPending(deps)
db = deps.readDb()
check('failure kept for retry', db.telegramOutbox[0].status === 'retry', db.telegramOutbox[0].error)
check('attempts counted', db.telegramOutbox[0].attempts === 1)
check('next attempt scheduled', Boolean(db.telegramOutbox[0].nextAttemptAt))
check(
  'error speaks plain Ukrainian',
  /токен/i.test(db.telegramOutbox[0].error || ''),
  db.telegramOutbox[0].error
)
check('not sent while retry is pending', (await tg.deliverPending(deps)).sent === 0)

// --- 4. after the last attempt the row gives up, the panel still shows it --
mode = 'ok'
seed({ queue: [row({ id: 'row-4', attempts: 5, status: 'retry' })], notices: [notice('tariff_order')] })
summary = await tg.deliverPending(deps, { force: true })
db = deps.readDb()
check('final failure marked', db.telegramOutbox[0].status === 'failed', db.telegramOutbox[0].error)
check('panel notice marked failed', db.adminNotifications[0].telegram === 'failed')

// --- 5. resend revives a failed row ---------------------------------------
calls.length = 0
summary = await tg.resendAll(deps)
db = deps.readDb()
check('failed row revived and sent', db.telegramOutbox[0].status === 'sent', JSON.stringify(summary))
check('reported as revived', summary.revived === 1)

// --- 6. a switched-off event type is muted, not lost ----------------------
seed({
  settings: { notifyOnOrder: false },
  queue: [row({ id: 'row-6' })],
  notices: [notice('tariff_order')],
})
summary = await tg.deliverPending(deps)
db = deps.readDb()
check('muted event not sent', summary.sent === 0 && db.telegramOutbox[0].status === 'muted')
check('muted notice flagged in the panel', db.adminNotifications[0].telegram === 'muted')

// --- 7. nothing is sent twice ---------------------------------------------
calls.length = 0
seed({ queue: [row({ id: 'row-7' })], notices: [notice('tariff_order')] })
const [first, second] = [await tg.deliverPending(deps), await tg.deliverPending(deps)]
check('single delivery', first.sent === 1 && second.sent === 0, `${first.sent}/${second.sent}`)
check('one API message call', calls.filter((c) => c.method === 'sendMessage').length === 1)

// --- 8. disabled bot leaves the queue alone -------------------------------
seed({
  settings: { enabled: false },
  queue: [row({ id: 'row-8' })],
  notices: [notice('tariff_order')],
})
summary = await tg.deliverPending(deps)
db = deps.readDb()
check('disabled bot sends nothing', summary.sent === 0 && summary.stop === 'disabled')
check('queue untouched', db.telegramOutbox[0].status === 'queued')

// --- 9. token never leaves the server -------------------------------------
seed({ queue: [], notices: [] })
const status = tg.telegramStatus(deps)
const payload = JSON.stringify(status)
check('status hides the token', !payload.includes('123:TEST'))
check('token preview shown', status.settings.tokenPreview === '••••TEST', status.settings.tokenPreview)
check('queue counters present', typeof status.queue.waiting === 'number')

// --- 10. a network outage is reported, not thrown -------------------------
process.env.TELEGRAM_API_BASE = 'http://127.0.0.1:1'
const offline = await import(`${join(projectDir, 'server-telegram.js')}?offline=1`)
seed({ queue: [row({ id: 'row-10' })], notices: [notice('tariff_order')] })
summary = await offline.deliverPending(deps)
db = deps.readDb()
check('offline keeps the message', db.telegramOutbox[0].status === 'retry')
check(
  'offline error explains itself',
  /зв’язку|зв'язку/i.test(db.telegramOutbox[0].error || ''),
  db.telegramOutbox[0].error
)

stub.close()
const failed = results.filter((r) => !r.ok)
console.log(`\n${results.length - failed.length}/${results.length} checks passed`)
process.exit(failed.length ? 1 : 0)
