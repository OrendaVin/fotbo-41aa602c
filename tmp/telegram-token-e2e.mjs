// Temporary check: can the owner actually connect the bot from the panel?
//
//   node tmp/telegram-token-e2e.mjs
//
// Starts a real `node server.js` on a spare port, against a stub Bot API, with a
// BACKED-UP db.json (restored at the end no matter what). Walks the panel's own
// calls: paste the token → saved & verified → the token survives saving the
// switches → it is never handed back through the generic REST API → a garbage
// token is refused in words.
import { spawn } from 'child_process'
import { createServer } from 'http'
import { readFileSync, writeFileSync } from 'fs'

const PORT = 4187
const BASE = `http://127.0.0.1:${PORT}`
const BACKUP = readFileSync('db.json', 'utf8')
const config = JSON.parse(readFileSync('admin.config.json', 'utf8'))

let failures = 0
const check = (name, ok, detail = '') => {
  if (ok) console.log(`  ✓ ${name}`)
  else {
    failures += 1
    console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`)
  }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// ── Stub Telegram ───────────────────────────────────────────────────────────
const calls = []
const stub = createServer((req, res) => {
  const method = String(req.url || '').split('/').pop()
  calls.push(method)
  const reply = (status, payload) => {
    res.writeHead(status, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify(payload))
  }
  const token = String(req.url || '').match(/^\/bot([^/]+)\//)?.[1] || ''
  if (!token || token.endsWith('WRONG')) {
    return reply(401, { ok: false, error_code: 401, description: 'Unauthorized' })
  }
  if (method === 'getMe') {
    return reply(200, { ok: true, result: { id: 42, first_name: 'Market Bot', username: 'market_bot' } })
  }
  return reply(200, { ok: true, result: { message_id: 9 } })
})
await new Promise((r) => stub.listen(0, '127.0.0.1', r))

const env = { ...process.env, PORT: String(PORT), NODE_ENV: 'production' }
env.TELEGRAM_API_BASE = `http://127.0.0.1:${stub.address().port}`
delete env.TELEGRAM_BOT_TOKEN
delete env.TELEGRAM_ADMIN_CHAT_ID

const server = spawn('node', ['server.js'], { env, stdio: ['ignore', 'ignore', 'pipe'] })
const stderr = []
server.stderr.on('data', (chunk) => stderr.push(String(chunk)))

let token = ''
const api = async (path, { method = 'GET', body } = {}) => {
  const response = await fetch(`${BASE}/api${path}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  const data = await response.json().catch(() => null)
  return { status: response.status, data }
}

const GOOD = '8123456789:AAH-test-token-for-the-panel-9ZxQ'

try {
  for (let i = 0; i < 80; i += 1) {
    try {
      const r = await fetch(`${BASE}/api/tariffs/plans`)
      if (r.ok) break
    } catch {
      /* not up yet */
    }
    await sleep(250)
  }

  const captcha = await (await fetch(`${BASE}/api/captcha`)).json().catch(() => null)
  const login = await api('/admin/login', {
    method: 'POST',
    body: { password: config.password, captchaId: captcha?.id, captchaAnswer: '1' },
  })
  token = login.data?.token || ''
  check('вхід адміністратора', Boolean(token), JSON.stringify(login.data))

  // ── What the panel sees before anything is pasted ─────────────────────────
  const before = await api('/admin/telegram-settings')
  check('до налаштування токена немає', before.data?.tokenSet === false, JSON.stringify(before.data?.tokenSource))

  // ── A garbage token is refused in words ───────────────────────────────────
  const bad = await api('/admin/telegram/token', { method: 'POST', body: { token: 'мой-телефон-050' } })
  check('сміття замість токена — 400 із поясненням', bad.status === 400 && /токен/i.test(bad.data?.error || ''), `${bad.status} ${bad.data?.error || ''}`)

  // ── The real paste ────────────────────────────────────────────────────────
  const saved = await api('/admin/telegram/token', { method: 'POST', body: { token: GOOD } })
  check('токен збережено й перевірено', saved.status === 200 && saved.data?.verified === true, JSON.stringify(saved.data).slice(0, 300))
  check('ім’я бота повернулось', saved.data?.bot?.username === '@market_bot', JSON.stringify(saved.data?.bot))
  check('у відповіді немає самого токена', !JSON.stringify(saved.data || {}).includes('AAH-test-token'), 'токен просочено')
  check('панель бачить «задано ••••»', saved.data?.settings?.tokenSet === true && saved.data?.settings?.tokenPreview?.endsWith(GOOD.slice(-4)), JSON.stringify(saved.data?.settings?.tokenPreview))
  check('джерело токена — панель', saved.data?.settings?.tokenSource === 'panel', String(saved.data?.settings?.tokenSource))

  const stored = JSON.parse(readFileSync('db.json', 'utf8')).telegramSettings[0]
  check('токен лежить у базі сайту', stored.botToken === GOOD, String(stored.botToken || '—'))

  // ── The generic REST API must not hand the secret back ───────────────────
  const viaRest = await api('/telegramSettings')
  check('REST не віддає токен навіть адміністратору', !JSON.stringify(viaRest.data || {}).includes('AAH-test-token'), JSON.stringify(viaRest.data).slice(0, 200))
  check('REST каже лише «збережено» + хвіст', viaRest.data?.[0]?.botTokenSaved === true && viaRest.data?.[0]?.botTokenTail === GOOD.slice(-4))

  // ── Saving the switches must not wipe the token ──────────────────────────
  const switches = await api('/admin/telegram-settings', {
    method: 'PATCH',
    body: { enabled: true, adminChatId: '987654', notifyOnVip: true, notifyOnTop: true },
  })
  check('перемикачі збережено', switches.status === 200, `status ${switches.status}`)
  check('після збереження токен на місці', switches.data?.tokenSet === true, JSON.stringify(switches.data?.tokenSource))
  check('Telegram ID збережено', switches.data?.adminChatId === '987654', String(switches.data?.adminChatId))
  const stillThere = JSON.parse(readFileSync('db.json', 'utf8')).telegramSettings[0]
  check('у базі токен не стерто збереженням перемикачів', stillThere.botToken === GOOD, String(stillThere.botToken || '—'))

  // ── Bot is now ready and the self-check agrees ───────────────────────────
  const selfCheck = await api('/admin/telegram/self-check', { method: 'POST', body: {} })
  const tokenItem = selfCheck.data?.selfCheck?.checks?.find((item) => item.key === 'token')
  check(
    'самоперевірка бачить токен із панелі',
    tokenItem?.ok === true && /панел/i.test(tokenItem?.detail || ''),
    JSON.stringify(tokenItem)
  )

  const status = await api('/admin/telegram')
  check('бот готовий надсилати', status.data?.ready === true, String(status.data?.reason))

  const test = await api('/admin/telegram/test', { method: 'POST', body: { mode: 'ping' } })
  check('тестове повідомлення пішло в Telegram', test.status === 200 && test.data?.ok === true, JSON.stringify(test.data?.error || ''))
  check('запит у stub справді був', calls.includes('sendMessage'), calls.join(','))

  // ── Removal ──────────────────────────────────────────────────────────────
  const cleared = await api('/admin/telegram/token', { method: 'POST', body: { clear: true } })
  check('токен можна видалити', cleared.data?.settings?.tokenSet === false, JSON.stringify(cleared.data?.settings?.tokenSet))

  // ── A token Telegram refuses is still stored, with an honest warning ─────
  const WRONG = '8123456789:AAHaaaaaaaaaaaaaaaaaaaaaaaaaaaWRONG'
  const wrong = await api('/admin/telegram/token', { method: 'POST', body: { token: WRONG } })
  check('невірний токен — не «перевірено»', wrong.data?.verified === false && Boolean(wrong.data?.warning), JSON.stringify(wrong.data).slice(0, 200))
  const wrongStored = JSON.parse(readFileSync('db.json', 'utf8')).telegramSettings[0]
  check('але токен збережено, щоб його можна було виправити', wrongStored.botToken === WRONG, String(wrongStored.botToken || '—'))
} catch (err) {
  failures += 1
  console.log('  ✗ виняток:', err?.message || err)
} finally {
  server.kill()
  stub.close()
  writeFileSync('db.json', BACKUP)
  if (stderr.length) console.log('\nserver stderr:\n' + stderr.join('').slice(0, 1500))
  console.log(failures ? `\n${failures} перевірок не пройдено` : '\nусі перевірки пройдено')
  process.exit(failures ? 1 : 0)
}
