// Quick check of the Telegram self-check over the panel's real routes.
// Runs on a throw-away copy of db.json — the shop's own data is untouched.
import express from 'express'
import { createServer } from 'http'
import { mkdtempSync, readFileSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { dirname, join } from 'path'
import { fileURLToPath } from 'url'

const projectDir = join(dirname(fileURLToPath(import.meta.url)), '..')
const tempDir = mkdtempSync(join(tmpdir(), 'tg-selfcheck-'))
const DB = join(tempDir, 'db.json')
const copy = () => JSON.parse(readFileSync(DB, 'utf8'))
const seedDb = () => JSON.parse(readFileSync(join(projectDir, 'db.json'), 'utf8'))

// A stub Telegram that can be switched between healthy and refused.
let mode = 'ok'
const calls = []
const stub = createServer((req, res) => {
  let body = ''
  req.on('data', (c) => (body += c))
  req.on('end', () => {
    const method = String(req.url || '').split('/').pop()
    calls.push(method)
    const reply = (status, payload) => {
      res.writeHead(status, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify(payload))
    }
    if (mode === 'unauthorized') return reply(401, { ok: false, error_code: 401, description: 'Unauthorized' })
    if (method === 'getMe') return reply(200, { ok: true, result: { id: 1, first_name: 'Market', username: 'market_bot' } })
    return reply(200, { ok: true, result: { message_id: 1 } })
  })
})
await new Promise((r) => stub.listen(0, '127.0.0.1', r))
process.env.TELEGRAM_API_BASE = `http://127.0.0.1:${stub.address().port}`
process.env.TELEGRAM_BOT_TOKEN = '111:SELFCHECK'

const deps = {
  readDb: copy,
  writeDb: (db) => writeFileSync(DB, JSON.stringify(db, null, 2)),
  isAuthed: (req) => String(req.headers.authorization || '') === 'Bearer test-token',
}
const { registerTelegramRoutes, startTelegramWorker, stopTelegramWorker } = await import(
  join(projectDir, 'server-telegram.js')
)

const app = express()
app.use(express.json())
registerTelegramRoutes(app, deps)
const server = createServer(app)
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const base = `http://127.0.0.1:${server.address().port}`

const results = []
const check = (name, ok, extra = '') => {
  results.push(Boolean(ok))
  console.log(`${ok ? '✔' : '✘'} ${name}${extra ? ` — ${extra}` : ''}`)
}

const call = async (path, { method = 'GET', auth = true } = {}) => {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: { ...(auth ? { Authorization: 'Bearer test-token' } : {}), 'Content-Type': 'application/json' },
    ...(method === 'POST' ? { body: '{}' } : {}),
  })
  return { status: res.status, json: await res.json().catch(() => null) }
}

// A fresh install: no bot configured.
const db = seedDb()
db.telegramSettings = [{ id: 'telegram', enabled: true, adminChatId: '', notifyOnVip: true }]
writeFileSync(DB, JSON.stringify(db, null, 2))

check('без токена адмінки маршрут закритий', (await call('/api/admin/telegram/self-check', { auth: false })).status === 401)
check('POST теж закритий без токена', (await call('/api/admin/telegram/self-check', { method: 'POST', auth: false })).status === 401)

const status = await call('/api/admin/telegram')
check('статус віддає самоперевірку', status.json && 'selfCheck' in status.json)
check('статус перелічує шість обов’язкових подій', (status.json.requiredEvents || []).length === 6)

const first = await call('/api/admin/telegram/self-check', { method: 'POST' })
check('перевірка відпрацювала', first.status === 200 && Array.isArray(first.json.checks), JSON.stringify(first.json?.summary))
check('сім-вісім перевірок у відповіді', first.json.checks.length >= 7, String(first.json.checks.length))
check('без Telegram ID — не пройдено', first.json.ok === false && first.json.problems.some((p) => p.key === 'chat'))
check('налаштування не вимкнено', copy().telegramSettings[0].enabled === true)

// Connect the bot and make Telegram healthy.
const connected = copy()
connected.telegramSettings[0].adminChatId = '424242'
writeFileSync(DB, JSON.stringify(connected, null, 2))
mode = 'ok'
// The real server starts this worker itself; here it has to be started so the
// «фоновий відправник» check judges the same thing it judges in production.
startTelegramWorker(deps, { tickMs: 600_000, sweepMs: 600_000 })
const second = await call('/api/admin/telegram/self-check', { method: 'POST' })
check('підключений бот — усе пройдено', second.json.ok === true, second.json.summary)
check('вердикт збережено в базі', copy().telegramSettings[0].selfCheck?.ok === true)
check('GET віддає збережений вердикт', (await call('/api/admin/telegram/self-check')).json.selfCheck.ok === true)
check('історія перевірок ведеться', (copy().telegramSettings[0].selfCheckHistory || []).length >= 2)

// Telegram refuses the token: alarm in the panel, integration still on.
const before = new Set((copy().adminNotifications || []).map((n) => n.id))
mode = 'unauthorized'
const third = await call('/api/admin/telegram/self-check', { method: 'POST' })
const after = copy()
const fresh = (after.adminNotifications || []).filter((n) => !before.has(n.id))
check('збій видно в перевірці', third.json.ok === false)
check('зʼявилось уведомлення власнику в панелі', fresh.some((n) => n.type === 'telegram_self_check'))
check('помилка в журналі помилок', (after.telegramErrorLog || []).some((r) => r.kind === 'self-check'))
check('бот лишився увімкненим', after.telegramSettings[0].enabled === true)
check('у чергу Telegram тривога не ставилась', (after.telegramOutbox || []).length === 0)
check('діагностика не світить токен', !JSON.stringify(third.json).includes('111:SELFCHECK'))

server.close()
stub.close()
stopTelegramWorker()
const failed = results.filter((ok) => !ok).length
console.log(`\n${results.length - failed}/${results.length} passed`)
if (failed) process.exit(1)
