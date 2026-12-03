// Check of ONE notification: «новий користувач зареєструвався».
//
//   node scripts/registration-telegram-selftest.mjs
//
// What it proves, against the REAL server and a local stub of the Bot API:
//   • a successful registration writes exactly one notice into the panel and —
//     when the bot is configured — exactly one row into the Telegram queue;
//   • the message carries the headline, the nickname, the date and a link;
//   • the sender delivers it to the owner's chat id, with a receipt-free text
//     message, and the row settles as `sent`;
//   • asking twice for the same account adds nothing (no duplicates);
//   • with the bot switched off the notice still reaches the panel, and nothing
//     is queued — the previous kinds of notifications are untouched.
//
// db.json is copied before the run and put back afterwards, so no test account,
// notice or queue row survives it.
import { spawn } from 'child_process'
import { createServer } from 'http'
import { readFileSync, writeFileSync, renameSync } from 'fs'

const PORT = process.env.SELFTEST_PORT || 4137
const BASE = `http://127.0.0.1:${PORT}`
const DB_PATH = 'db.json'
const backup = readFileSync(DB_PATH, 'utf8')

let failures = 0
const check = (name, condition, detail = '') => {
  if (condition) {
    console.log(`  ✓ ${name}`)
    return
  }
  failures += 1
  console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`)
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const readDb = () => JSON.parse(readFileSync(DB_PATH, 'utf8'))
const writeDb = (db) => {
  const tmp = `${DB_PATH}.selftest-tmp`
  writeFileSync(tmp, JSON.stringify(db, null, 2))
  renameSync(tmp, DB_PATH)
}

// --- A stub Telegram: records every call, answers ok -----------------------
const calls = []
const stub = createServer((req, res) => {
  let body = ''
  req.on('data', (chunk) => (body += chunk))
  req.on('end', () => {
    const method = String(req.url || '').split('/').pop()
    let payload = {}
    try {
      payload = JSON.parse(body || '{}')
    } catch {
      payload = { raw: body.slice(0, 200) }
    }
    calls.push({ method, payload })
    res.writeHead(200, { 'Content-Type': 'application/json' })
    if (method === 'getMe') {
      return res.end(JSON.stringify({ ok: true, result: { id: 7, first_name: 'Market', username: 'market_bot' } }))
    }
    res.end(JSON.stringify({ ok: true, result: { message_id: calls.length } }))
  })
})
await new Promise((resolve) => stub.listen(0, '127.0.0.1', resolve))
const stubPort = stub.address().port

// The bot is configured, and it points at the stub — never at api.telegram.org.
// The token comes from the ENVIRONMENT (it is not part of the settings row any
// more), and the sending interval is switched off: this run drains the queue on
// demand.
const BOT_TOKEN = '123:TEST'
const seedDb = readDb()
seedDb.telegramSettings = [
  {
    ...(seedDb.telegramSettings?.[0] || { id: 'telegram' }),
    enabled: true,
    adminChatId: '987654',
    notifyOnOrder: true,
    notifyOnReceipt: true,
    notifyOnApprove: true,
    notifyOnReject: true,
    notifyOnExpiry: true,
  },
]
delete seedDb.telegramSettings[0].botToken
writeDb(seedDb)

const server = spawn('node', ['server.js'], {
  env: {
    ...process.env,
    PORT: String(PORT),
    TELEGRAM_API_BASE: `http://127.0.0.1:${stubPort}`,
    TELEGRAM_BOT_TOKEN: BOT_TOKEN,
    TELEGRAM_DISABLE: '1',
  },
  stdio: ['ignore', 'ignore', 'pipe'],
})
let serverErrors = ''
server.stderr.on('data', (chunk) => (serverErrors += chunk.toString()))
const stop = () => {
  try {
    server.kill('SIGTERM')
  } catch {
    /* already gone */
  }
}

async function waitForServer(attempts = 80) {
  for (let i = 0; i < attempts; i += 1) {
    try {
      const response = await fetch(`${BASE}/api/tariffs/plans`)
      if (response.ok) return true
    } catch {
      /* not up yet */
    }
    await sleep(300)
  }
  return false
}

const captchaId = async () => {
  const response = await fetch(`${BASE}/api/captcha`)
  const body = await response.json()
  return body.id
}

const jsonRequest = async (path, { method = 'GET', token, body } = {}) => {
  const response = await fetch(`${BASE}/api${path}`, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  })
  return { status: response.status, body: await response.json().catch(() => null) }
}

const registerUser = async (name, login) => {
  const response = await fetch(`${BASE}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name,
      login,
      email: `reg.${Date.now()}.${Math.random().toString(16).slice(2, 6)}@example.com`,
      password: 'MarketTest2026',
      captchaId: await captchaId(),
      captchaAnswer: '1',
    }),
  })
  return { status: response.status, body: await response.json().catch(() => null) }
}

try {
  if (!(await waitForServer())) {
    console.log('  ✗ сервер не піднявся')
    console.log(serverErrors.slice(0, 1500))
    stop()
    process.exit(1)
  }

  const config = JSON.parse(readFileSync('admin.config.json', 'utf8'))
  const login = await jsonRequest('/admin/login', {
    method: 'POST',
    body: { password: config.password, captchaId: await captchaId(), captchaAnswer: '1' },
  })
  const adminToken = login.body?.token
  check('власник увійшов у панель', Boolean(adminToken), JSON.stringify(login.body).slice(0, 200))

  // ---------------------------------------------------------------------
  console.log('1. Реєстрація нового користувача')
  // ---------------------------------------------------------------------
  const stamp = Date.now().toString(36).slice(-5)
  const nickname = `tester_${stamp}`
  const created = await registerUser('Олег Тестовий', nickname)
  check('акаунт створено', created.status === 201 && Boolean(created.body?.user?.id), JSON.stringify(created.body).slice(0, 200))
  const user = created.body?.user || {}
  const userId = String(user.id || '')

  const db = readDb()
  const notices = (db.adminNotifications || []).filter(
    (row) => String(row.type) === 'user_registered' && String(row.userId) === userId
  )
  check('у панелі рівно одне сповіщення про користувача', notices.length === 1, `знайдено ${notices.length}`)
  const notice = notices[0] || {}
  const text = String(notice.body || '')
  check(
    'заголовок «На сайті новий користувач»',
    text.includes('🆕 На сайті новий користувач — акаунт щойно створено.'),
    text
  )
  check('у тексті є нікнейм', text.includes(`@${nickname}`), text)
  check('у тексті є ID акаунта', text.includes(`ID акаунта: ${userId}`), text)
  check('у тексті є дата й час реєстрації', /Дата та час реєстрації: \d{2}\.\d{2}\.\d{4}, \d{2}:\d{2}/.test(text), text)
  check('у тексті є посилання', /Профіль: http:\/\/127\.0\.0\.1:\d+\/(admin\/users|seller)\//.test(text), text)
  check('посилання веде на картку цього користувача', text.includes(`/admin/users/${userId}`), text)

  const queue = (db.telegramOutbox || []).filter((row) => String(row.noticeId) === String(notice.id))
  check('у черзі рівно одне повідомлення', queue.length === 1, `знайдено ${queue.length}`)
  check('повідомлення чекає надсилання', String(queue[0]?.status || '') === 'queued', JSON.stringify(queue[0] || {}))
  check('у черзі той самий текст', String(queue[0]?.text || '') === text)
  check('чат — ID адміністратора', String(queue[0]?.chatId || '') === '987654')

  // ---------------------------------------------------------------------
  console.log('2. Бот доставляє повідомлення')
  // ---------------------------------------------------------------------
  const flush = await jsonRequest('/admin/telegram/flush', { method: 'POST', token: adminToken, body: {} })
  check('чергу відправлено', flush.status === 200, JSON.stringify(flush.body).slice(0, 200))

  const sentCall = calls.find((call) => call.method === 'sendMessage' && String(call.payload.text || '').includes(nickname))
  check('Telegram отримав повідомлення', Boolean(sentCall), JSON.stringify(calls.map((call) => call.method)))
  check('надіслано в чат адміністратора', String(sentCall?.payload.chat_id || '') === '987654')
  check('надіслано саме той текст', String(sentCall?.payload.text || '') === text)

  const afterSend = readDb()
  const sentRow = (afterSend.telegramOutbox || []).find((row) => String(row.id) === String(queue[0]?.id))
  check('рядок черги позначено як надісланий', String(sentRow?.status || '') === 'sent', JSON.stringify(sentRow || {}))
  const sentNotice = (afterSend.adminNotifications || []).find((row) => String(row.id) === String(notice.id))
  check('сповіщення в панелі позначено як надіслане', String(sentNotice?.telegram || '') === 'sent')

  // ---------------------------------------------------------------------
  console.log('3. Повторного повідомлення немає')
  // ---------------------------------------------------------------------
  const { notifyNewUser } = await import('../server-telegram.js')
  const deps = { readDb, writeDb }
  const fullUser = (readDb().users || []).find((row) => String(row.id) === userId)
  const again = notifyNewUser(deps, { user: fullUser, baseUrl: BASE })
  check('повторний виклик нічого не додає', again.duplicate === true && again.queued === false, JSON.stringify(again))

  const afterAgain = readDb()
  const totalNotices = (afterAgain.adminNotifications || []).filter(
    (row) => String(row.type) === 'user_registered' && String(row.userId) === userId
  ).length
  const totalRows = (afterAgain.telegramOutbox || []).filter((row) => String(row.noticeId) === String(notice.id)).length
  check('сповіщень про користувача досі одне', totalNotices === 1, `знайдено ${totalNotices}`)
  check('повідомлень у черзі досі одне', totalRows === 1, `знайдено ${totalRows}`)

  const second = await registerUser('Ірина Друга', `second_${stamp}`)
  check('другий акаунт створено', second.status === 201, JSON.stringify(second.body).slice(0, 150))
  const secondId = String(second.body?.user?.id || '')
  const both = readDb()
  const perUser = (both.adminNotifications || []).filter((row) => String(row.type) === 'user_registered')
  check('кожен користувач — окреме сповіщення', perUser.filter((row) => String(row.userId) === secondId).length === 1)
  check('чужі сповіщення не зачеплено', perUser.filter((row) => String(row.userId) === userId).length === 1)

  // ---------------------------------------------------------------------
  console.log('4. Попередні типи сповіщень не змінені')
  // ---------------------------------------------------------------------
  const settingsRow = (readDb().telegramSettings || [])[0] || {}
  check(
    'перемикачі бота ті самі',
    settingsRow.notifyOnOrder === true &&
      settingsRow.notifyOnReceipt === true &&
      settingsRow.notifyOnApprove === true &&
      settingsRow.notifyOnReject === true &&
      settingsRow.notifyOnExpiry === true &&
      settingsRow.enabled === true
  )

  // ---------------------------------------------------------------------
  console.log('5. Бот вимкнено — сповіщення все одно в панелі')
  // ---------------------------------------------------------------------
  const off = readDb()
  off.telegramSettings = [{ ...(off.telegramSettings || [])[0], enabled: false }]
  writeDb(off)

  const third = await registerUser('Третій Тест', `third_${stamp}`)
  check('третій акаунт створено', third.status === 201, JSON.stringify(third.body).slice(0, 150))
  const thirdId = String(third.body?.user?.id || '')
  const quiet = readDb()
  const quietNotice = (quiet.adminNotifications || []).filter(
    (row) => String(row.type) === 'user_registered' && String(row.userId) === thirdId
  )
  check('сповіщення в панелі записано', quietNotice.length === 1, `знайдено ${quietNotice.length}`)
  check('у Telegram нічого не поставлено в чергу', String(quietNotice[0]?.telegram || '') === 'skipped', JSON.stringify(quietNotice[0] || {}))
  const quietRows = (quiet.telegramOutbox || []).filter((row) => String(row.noticeId) === String(quietNotice[0]?.id))
  check('рядка в черзі немає', quietRows.length === 0, `знайдено ${quietRows.length}`)

  check('сервер не писав помилок', !/Error|UnhandledPromise/i.test(serverErrors), serverErrors.slice(0, 400))
} catch (error) {
  failures += 1
  console.log(`  ✗ помилка перевірки — ${error?.stack || error}`)
} finally {
  stop()
  stub.close()
  writeFileSync(DB_PATH, backup)
  console.log(failures === 0 ? '\nУсі перевірки пройдено.' : `\nПровалено перевірок: ${failures}`)
  process.exit(failures === 0 ? 0 : 1)
}
