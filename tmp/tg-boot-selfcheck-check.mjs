// Does the server check itself on START? This starts a throw-away copy of the
// real server (its own db copy) against a local Telegram stub and reads the
// verdict the boot-check wrote — the same thing that happens after a deploy.
import { spawn } from 'child_process'
import { createServer } from 'http'
import { cpSync, mkdtempSync, readFileSync, readdirSync, symlinkSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { dirname, join } from 'path'
import { fileURLToPath } from 'url'

const projectDir = join(dirname(fileURLToPath(import.meta.url)), '..')
const baseDb = JSON.parse(readFileSync(join(projectDir, 'db.json'), 'utf8'))
const config = JSON.parse(readFileSync(join(projectDir, 'admin.config.json'), 'utf8'))
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const results = []
const check = (name, ok, extra = '') => {
  results.push(Boolean(ok))
  console.log(`${ok ? '✔' : '✘'} ${name}${extra ? ` — ${extra}` : ''}`)
}

function sandbox() {
  const dir = mkdtempSync(join(tmpdir(), 'tg-boot-'))
  cpSync(join(projectDir, 'src'), join(dir, 'src'), { recursive: true })
  for (const file of readdirSync(projectDir)) {
    if (/^server.*\.js$/.test(file)) cpSync(join(projectDir, file), join(dir, file))
  }
  cpSync(join(projectDir, 'admin.config.json'), join(dir, 'admin.config.json'))
  cpSync(join(projectDir, 'package.json'), join(dir, 'package.json'))
  symlinkSync(join(projectDir, 'node_modules'), join(dir, 'node_modules'))
  writeFileSync(
    join(dir, 'db.json'),
    JSON.stringify(
      {
        ...baseDb,
        telegramSettings: [{ id: 'telegram', enabled: true, adminChatId: '555777', notifyOnVip: true }],
        telegramOutbox: [],
        telegramNotification: [],
        telegramErrorLog: [],
        adminNotifications: [],
      },
      null,
      2
    )
  )
  return dir
}

async function runCase({ mode, port, token }) {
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
      if (method === 'getMe') return reply(200, { ok: true, result: { id: 3, first_name: 'Market', username: 'market_bot' } })
      return reply(200, { ok: true, result: { message_id: 9 } })
    })
  })
  await new Promise((r) => stub.listen(0, '127.0.0.1', r))

  const dir = sandbox()
  const server = spawn('node', ['server.js'], {
    cwd: dir,
    env: {
      ...process.env,
      PORT: String(port),
      TELEGRAM_API_BASE: `http://127.0.0.1:${stub.address().port}`,
      TELEGRAM_BOT_TOKEN: token,
      TELEGRAM_ADMIN_CHAT_ID: '',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  let log = ''
  server.stdout.on('data', (c) => (log += String(c)))
  server.stderr.on('data', (c) => (log += String(c)))

  const base = `http://127.0.0.1:${port}`
  let adminToken = ''
  for (let i = 0; i < 60; i += 1) {
    try {
      const answer = await fetch(`${base}/api/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: config.password }),
      })
      if (answer.ok) {
        adminToken = (await answer.json()).token
        break
      }
    } catch {
      /* not up yet */
    }
    await sleep(250)
  }
  // The boot check fires three seconds after `listen`.
  await sleep(4500)

  const get = async (path) =>
    (await fetch(`${base}${path}`, { headers: { Authorization: `Bearer ${adminToken}` } })).json()

  const status = await get('/api/admin/telegram')
  const db = JSON.parse(readFileSync(join(dir, 'db.json'), 'utf8'))

  server.kill('SIGTERM')
  stub.close()
  return { status, db, log, calls }
}

// ── healthy bot ────────────────────────────────────────────────────────────
const healthy = await runCase({ mode: 'ok', port: 4711, token: '222:BOOTCHECK' })
check('самоперевірка виконалась сама після старту', Boolean(healthy.status?.selfCheck?.at), healthy.status?.selfCheck?.summary)
check('джерело — «після запуску сайту»', healthy.status?.selfCheck?.source === 'boot', healthy.status?.selfCheck?.source)
check('усі перевірки пройдено', healthy.status?.selfCheck?.ok === true)
check('вісім перевірок у збереженому вердикті', (healthy.status?.selfCheck?.checks || []).length === 8)
check('бот залишився увімкненим', healthy.db.telegramSettings[0].enabled === true)
check('у журнал сервера виведено вердикт', /self-check \(boot\)/.test(healthy.log))
check('повідомлень у чат під час перевірки не було', !healthy.calls.includes('sendMessage'))

// ── broken token ───────────────────────────────────────────────────────────
const broken = await runCase({ mode: 'unauthorized', port: 4712, token: '333:BOOTCHECK' })
check('збій видно після старту', broken.status?.selfCheck?.ok === false, broken.status?.selfCheck?.summary)
check('у панелі зʼявилось уведомлення власнику', broken.db.adminNotifications.some((n) => n.type === 'telegram_self_check'))
check('помилка в журналі помилок', broken.db.telegramErrorLog.some((r) => r.kind === 'self-check'))
check('інтеграцію не вимкнено', broken.db.telegramSettings[0].enabled === true)
check('перемикачі подій не змінені', broken.db.telegramSettings[0].notifyOnVip !== false)
check('у чергу тривога не ставилась', broken.db.telegramOutbox.length === 0)
check('журнал пише причину', /Відхилено|токен/i.test(broken.status?.selfCheck?.summary || broken.log))

const failed = results.filter((ok) => !ok).length
console.log(`\n${results.length - failed}/${results.length} passed`)
if (failed) process.exit(1)
