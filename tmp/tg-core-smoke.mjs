// quick smoke test of the new transport core (temp check, deleted after use)
import { createServer } from 'http'
import { mkdtempSync, writeFileSync, readFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'

const calls = []
const stub = createServer((req, res) => {
  let body = ''
  req.on('data', (c) => (body += c))
  req.on('end', () => {
    const method = String(req.url || '').split('/').pop()
    calls.push({ method, body })
    res.writeHead(200, { 'Content-Type': 'application/json' })
    if (method === 'getMe') return res.end(JSON.stringify({ ok: true, result: { id: 1, first_name: 'B', username: 'b_bot' } }))
    res.end(JSON.stringify({ ok: true, result: { message_id: 42 } }))
  })
})
await new Promise((r) => stub.listen(0, '127.0.0.1', r))
process.env.TELEGRAM_API_BASE = `http://127.0.0.1:${stub.address().port}`
process.env.TELEGRAM_BOT_TOKEN = '123:TEST'
delete process.env.TELEGRAM_ADMIN_CHAT_ID

const dir = mkdtempSync(join(tmpdir(), 'core-'))
const DB = join(dir, 'db.json')
const base = JSON.parse(readFileSync('./db.json', 'utf8'))
writeFileSync(DB, JSON.stringify({ ...base, telegramSettings: [{ id: 'telegram', enabled: true, adminChatId: '987654' }], telegramOutbox: [], adminNotifications: [], telegramNotification: [], telegramErrorLog: [] }, null, 2))
const deps = { readDb: () => JSON.parse(readFileSync(DB, 'utf8')), writeDb: (db) => writeFileSync(DB, JSON.stringify(db, null, 2)) }

const tg = await import('../server-telegram.js')
const check = (name, ok, extra = '') => console.log(`${ok ? '✔' : '✘'} ${name}${extra ? ` — ${extra}` : ''}`)

const s = tg.settingsOf(deps.readDb())
check('token from env', s.botToken === '123:TEST' && s.tokenSource === 'env')
check('chat from settings', s.adminChatId === '987654' && s.chatIdSource === 'settings')
check('status hides token', !JSON.stringify(tg.telegramStatus(deps)).includes('123:TEST'))

const first = tg.enqueueNotification(deps, {
  eventType: 'vip_purchase', entityType: 'listing', entityId: 'L1', userId: 'u1',
  lines: ['Оголошення: Тест', 'Сума: 150 ₴'],
})
check('queued once', first.queued === true && first.duplicate === false, JSON.stringify(first.status))
const again = tg.enqueueNotification(deps, { eventType: 'vip_purchase', entityType: 'listing', entityId: 'L1', lines: ['x'] })
check('duplicate refused', again.duplicate === true)
let db = deps.readDb()
check('one queue row', db.telegramOutbox.length === 1, String(db.telegramOutbox.length))
check('message has emoji + lines', db.telegramOutbox[0].text.includes('👑') && db.telegramOutbox[0].text.includes('Сума: 150 ₴'), db.telegramOutbox[0].text)

let summary = await tg.deliverPending(deps)
db = deps.readDb()
check('delivered', summary.sent === 1, JSON.stringify(summary))
check('journal sent', db.telegramNotification[0].status === 'sent' && db.telegramNotification[0].telegramMessageId === '42', JSON.stringify(db.telegramNotification[0]))
check('notice sent', db.adminNotifications[0].telegram === 'sent')

// muted event
const muted = tg.enqueueNotification(deps, { eventType: 'top_purchase', entityId: 'L2', lines: ['x'] })
db = deps.readDb()
db.telegramSettings[0].notifyOnTop = false
deps.writeDb(db)
const muted2 = tg.enqueueNotification(deps, { eventType: 'top_purchase', entityId: 'L3', lines: ['x'] })
check('muted type not queued', muted2.queued === false && muted2.status === 'muted', JSON.stringify(muted2.status))

// retry + error log
db = deps.readDb()
db.telegramSettings[0].notifyOnTop = true
db.telegramOutbox = [{ id: 'r1', noticeId: 'n1', journalId: '', dedupeKey: '', text: 'x', status: 'queued', attempts: 0, createdAt: new Date().toISOString() }]
deps.writeDb(db)
process.env.TELEGRAM_API_BASE = 'http://127.0.0.1:1'
const offline = await import('../server-telegram.js?offline=1')
summary = await offline.deliverPending(deps)
process.env.TELEGRAM_API_BASE = 'http://127.0.0.1:0'

db = deps.readDb()
check('retry on outage', db.telegramOutbox[0].status === 'retry', db.telegramOutbox[0].error)
check('journal retry', db.telegramNotification.find((r) => r.dedupeKey?.startsWith('notice:r1'))?.status === 'retry', JSON.stringify(db.telegramNotification.map((r) => r.status)))
check('error log written', db.telegramErrorLog.length >= 1, JSON.stringify(db.telegramErrorLog[0]))
check('journal keeps every event', db.telegramNotification.length === 4, String(db.telegramNotification.length))
const log = tg.notificationJournal(deps, { limit: 5 })
check('delivery log lists rows', log.rows.length === 4, JSON.stringify(log.counts))

// replay of switched-off bot
process.env.TELEGRAM_API_BASE = `http://127.0.0.1:${stub.address().port}`
db = deps.readDb()
db.telegramOutbox = []
db.adminNotifications = [{ id: 'sk1', type: 'tariff_order', title: 't', body: 'b', telegram: 'skipped', createdAt: new Date().toISOString() }]
deps.writeDb(db)
const replay = tg.replaySkipped(deps)
check('replay queues skipped', replay.queued === 1, JSON.stringify(replay))
check('replay marks journal', deps.readDb().telegramNotification.some((r) => r.noticeId === 'sk1' && r.status === 'queued'))

stub.close()
console.log('done')
