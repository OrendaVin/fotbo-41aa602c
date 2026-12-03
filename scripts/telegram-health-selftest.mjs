// Self-check of the Telegram CORE — settings persistence, the real health check,
// the retry queue and the idempotent send log.
//
//   node scripts/telegram-health-selftest.mjs
//
// It talks to a LOCAL stub of the Bot API, so no real token and no internet are
// needed, and it works on a throw-away copy of db.json — the shop's own data is
// never touched. Every check below answers one question the owner asked:
//
//   • does the settings row survive a restart, and does it ever get reset?
//   • is the "connected" state proved by Telegram itself, or is it a badge?
//   • does a failed send wait and retry, instead of disappearing?
//   • can the same event ever be delivered twice?
//   • can the bot token leak into anything a browser receives?
import { createServer } from 'http'
import { mkdtempSync, readFileSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { fileURLToPath } from 'url'
import { dirname, join } from 'path'

const projectDir = join(dirname(fileURLToPath(import.meta.url)), '..')
const tempDir = mkdtempSync(join(tmpdir(), 'tg-health-'))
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
    calls.push({ method, body: body.slice(0, 300) })
    const reply = (status, payload) => {
      res.writeHead(status, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify(payload))
    }
    if (mode === 'unauthorized') {
      return reply(401, { ok: false, error_code: 401, description: 'Unauthorized' })
    }
    if (mode === 'down') return reply(500, { ok: false, error_code: 500, description: 'Bad Gateway' })
    if (method === 'getMe') {
      return reply(200, { ok: true, result: { id: 42, first_name: 'Market Bot', username: 'market_bot' } })
    }
    if (mode === 'chat-not-found') {
      return reply(400, { ok: false, error_code: 400, description: 'Bad Request: chat not found' })
    }
    return reply(200, { ok: true, result: { message_id: 777 } })
  })
})
await new Promise((resolve) => stub.listen(0, '127.0.0.1', resolve))
const stubPort = stub.address().port

const BOT_TOKEN = '987654:HEALTH-TEST-TOKEN'
process.env.TELEGRAM_API_BASE = `http://127.0.0.1:${stubPort}`
process.env.TELEGRAM_BOT_TOKEN = BOT_TOKEN
delete process.env.TELEGRAM_ADMIN_CHAT_ID
delete process.env.TELEGRAM_DISABLE

// --- Fixtures ---------------------------------------------------------------
const ALL_FLAGS = {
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
}
const settingsRow = (extra = {}) => ({
  id: 'telegram',
  enabled: true,
  adminChatId: '987654',
  retryLimit: 3,
  retryBackoffMs: 60000,
  ...ALL_FLAGS,
  ...extra,
})

const deps = {
  readDb: () => JSON.parse(readFileSync(DB, 'utf8')),
  writeDb: (db) => writeFileSync(DB, JSON.stringify(db, null, 2)),
}

function seed({ settings = [settingsRow()], outbox = [], journal = [], notices = [], errors = [] } = {}) {
  writeFileSync(
    DB,
    JSON.stringify(
      {
        ...baseDb,
        telegramSettings: settings,
        telegramOutbox: outbox,
        telegramNotification: journal,
        adminNotifications: notices,
        telegramErrorLog: errors,
      },
      null,
      2
    )
  )
}

const results = []
const check = (name, ok, extra = '') => {
  results.push({ name, ok: Boolean(ok) })
  console.log(`${ok ? '✔' : '✘'} ${name}${extra ? ` — ${extra}` : ''}`)
}

const tg = await import(join(projectDir, 'server-telegram.js'))

// ===========================================================================
// 1. The settings row: created once, never reset
// ===========================================================================
console.log('\n— Налаштування —')
seed({ settings: [] })
let made = tg.ensureTelegramSettings(deps)
check('рядок налаштувань створено, коли його немає', made.created === true && made.row.id === 'telegram')
check('бот увімкнено за замовчуванням', made.row.enabled === true)
check(
  'усі перемикачі подій увімкнено за замовчуванням',
  tg.NOTIFY_FLAGS.every((flag) => made.row[flag] === true),
  tg.NOTIFY_FLAGS.filter((flag) => made.row[flag] !== true).join(', ') || 'усі 11'
)

// The owner turns two switches off and saves. A second boot must keep that.
const off = seed({ settings: [settingsRow({ enabled: false, notifyOnVip: false, adminChatId: '111222' })] })
void off
const again = tg.ensureTelegramSettings(deps)
const afterBoot = deps.readDb().telegramSettings[0]
check('існуючий рядок не перезаписується', again.created === false)
check('вимкнений бот не вмикається сам', afterBoot.enabled === false)
check('вимкнений перемикач не вмикається сам', afterBoot.notifyOnVip === false)
check('Telegram ID збережено', afterBoot.adminChatId === '111222')
check(
  'решта перемикачів залишилась увімкненою',
  afterBoot.notifyOnTop !== false && afterBoot.notifyOnTopup !== false
)

// ===========================================================================
// 2. The real health check — Telegram answers, not a badge
// ===========================================================================
console.log('\n— Перевірка зв’язку —')
seed({ settings: [settingsRow()] })

delete process.env.TELEGRAM_BOT_TOKEN
let health = await tg.checkTelegramHealth(deps)
check('без токена — чесний статус «токен не задано»', health.ok === false && health.status === 'token-missing')
check(
  'це записано в налаштування',
  deps.readDb().telegramSettings[0].lastHealthStatus === 'token-missing'
)
process.env.TELEGRAM_BOT_TOKEN = BOT_TOKEN

seed({ settings: [settingsRow()] })
mode = 'unauthorized'
health = await tg.checkTelegramHealth(deps)
check('відхилений токен — не «працює»', health.ok === false && health.status === 'token-rejected', health.error)
check(
  'невдача збережена в налаштуваннях',
  deps.readDb().telegramSettings[0].lastHealthStatus === 'token-rejected' &&
    deps.readDb().telegramSettings[0].lastCheckOk === false
)
check(
  'невдача потрапила в журнал помилок',
  deps.readDb().telegramErrorLog.some((row) => row.kind === 'health')
)
mode = 'ok'

seed({ settings: [settingsRow({ adminChatId: '' })] })
health = await tg.checkTelegramHealth(deps)
check('без Telegram ID — «чат не вказано»', health.ok === false && health.status === 'chat-missing')

seed({ settings: [settingsRow({ enabled: false })] })
health = await tg.checkTelegramHealth(deps)
check('вимкнений бот не фарбується зеленим', health.ok === false && health.status === 'switch-off')

// A clean check: Telegram confirmed the bot, so the identity is stored.
seed({ settings: [settingsRow()] })
calls.length = 0
health = await tg.checkTelegramHealth(deps)
check('бот підтверджений Telegram', health.ok === true && health.status === 'ok')
check('ім’я бота збережено', deps.readDb().telegramSettings[0].botUsername === '@market_bot')
check('особистого повідомлення під час перевірки не надіслано', calls.filter((c) => c.method === 'sendMessage').length === 0)

// The check survives a "restart": a new read of the file still knows the answer.
const stored = tg.telegramHealthOf(deps.readDb())
check('вердикт переживає перезапуск', stored.ok === true && stored.status === 'ok' && Boolean(stored.at))

// A chat that Telegram refuses is a failure even when the bot itself is fine.
seed({ settings: [settingsRow()] })
mode = 'chat-not-found'
health = await tg.checkTelegramHealth(deps, { sendTest: true })
check('недоступний чат — не «працює»', health.ok === false && health.status === 'chat-unreachable', health.error)
check('пояснення зрозуміле', /Чат не знайдено/i.test(health.error))
mode = 'ok'

seed({ settings: [settingsRow()] })
calls.length = 0
health = await tg.checkTelegramHealth(deps, { sendTest: true })
check(
  'тестове повідомлення дійшло одного разу',
  health.ok === true && health.sent === true && calls.filter((c) => c.method === 'sendMessage').length === 1
)

// The token never leaves the server.
seed({ settings: [settingsRow()] })
await tg.checkTelegramHealth(deps)
const payload = JSON.stringify(tg.telegramStatus(deps))
check('токен не потрапляє в те, що читає панель', !payload.includes(BOT_TOKEN))
check('видно лише останні 4 символи', tg.telegramStatus(deps).settings.tokenPreview === '••••OKEN')
check('стан зв’язку є у відповіді панелі', tg.telegramStatus(deps).health.status === 'ok')

// ===========================================================================
// 3. The retry queue — a failure waits, then leaves
// ===========================================================================
console.log('\n— Черга та повтори —')
process.env.TELEGRAM_API_BASE = 'http://127.0.0.1:1'
const downModule = await import(`${join(projectDir, 'server-telegram.js')}?down=1`)
seed({
  settings: [settingsRow({ retryLimit: 3, retryBackoffMs: 60000 })],
  journal: [{ id: 'j1', eventType: 'vip_purchase', dedupeKey: 'vip_purchase:l1', status: 'queued', attempts: 0, createdAt: new Date().toISOString() }],
  outbox: [{ id: 'q1', journalId: 'j1', dedupeKey: 'vip_purchase:l1', eventType: 'vip_purchase', chatId: '987654', text: 'x', status: 'queued', attempts: 0, createdAt: new Date().toISOString() }],
})
let summary = await downModule.deliverPending(deps)
let row = deps.readDb().telegramOutbox[0]
check('невдала спроба не втрачає повідомлення', summary.retried === 1 && row.status === 'retry')
check('після збою призначено час наступної спроби', Boolean(row.nextAttemptAt) && new Date(row.nextAttemptAt) > new Date())
check(
  'кількість спроб збережено',
  row.attempts === 1 && deps.readDb().telegramNotification[0].attempts === 1
)

// Forced flush ignores the pause — that is «Надіслати зараз».
process.env.TELEGRAM_API_BASE = `http://127.0.0.1:${stubPort}`
const onlineModule = await import(`${join(projectDir, 'server-telegram.js')}?online=1`)
calls.length = 0
summary = await onlineModule.deliverPending(deps, { force: true })
check('після відновлення зв’язку повідомлення пішло', summary.sent === 1, JSON.stringify(summary))
check('рядок черги позначено надісланим', deps.readDb().telegramOutbox[0].status === 'sent')
check('у журналі теж «надіслано»', deps.readDb().telegramNotification[0].status === 'sent')

// ===========================================================================
// 4. The idempotent send log — one event, one message, ever
// ===========================================================================
console.log('\n— Дублікати —')
seed({
  settings: [settingsRow()],
  journal: [
    {
      id: 'j2',
      eventType: 'top_purchase',
      dedupeKey: 'top_purchase:l2',
      status: 'sent',
      attempts: 1,
      telegramMessageId: '555',
      sentAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    },
  ],
  outbox: [
    { id: 'q2', journalId: 'j2', dedupeKey: 'top_purchase:l2', eventType: 'top_purchase', chatId: '987654', text: 'x', status: 'queued', attempts: 0, createdAt: new Date().toISOString() },
    { id: 'q3', journalId: 'j2', dedupeKey: 'top_purchase:l2', eventType: 'top_purchase', chatId: '987654', text: 'x', status: 'queued', attempts: 0, createdAt: new Date().toISOString() },
  ],
})
calls.length = 0
summary = await onlineModule.deliverPending(deps, { force: true, resetFailed: true })
check('уже надіслана подія не надсилається вдруге', calls.filter((c) => c.method === 'sendMessage').length === 0, JSON.stringify(summary))
check(
  'дублікати закрито без мережі',
  deps.readDb().telegramOutbox.every((item) => item.status === 'sent' && item.duplicateOfJournal === true)
)

// The same business event announced twice by the caller: the ledger refuses it.
seed({ settings: [settingsRow()] })
const first = onlineModule.enqueueNotification(deps, {
  eventType: 'balance_topup',
  entityType: 'topup',
  entityId: 'tp-1',
  lines: ['Сума: 200 ₴'],
})
const second = onlineModule.enqueueNotification(deps, {
  eventType: 'balance_topup',
  entityType: 'topup',
  entityId: 'tp-1',
  lines: ['Сума: 200 ₴'],
})
const ledger = deps.readDb()
check('перша подія поставлена в чергу', first.queued === true && first.duplicate === false)
check('повтор тієї самої операції відхилено', second.duplicate === true && second.queued === false)
check('у черзі один рядок', ledger.telegramOutbox.length === 1)
check('у журналі один рядок', ledger.telegramNotification.length === 1)
check('у панелі одне сповіщення', ledger.adminNotifications.length === 1)
check(
  'ключ дедуплікації — тип і об’єкт',
  ledger.telegramNotification[0].dedupeKey === 'balance_topup:tp-1'
)

// A duplicate is refused even after the first message has gone out.
calls.length = 0
await onlineModule.deliverPending(deps, { force: true })
const third = onlineModule.enqueueNotification(deps, {
  eventType: 'balance_topup',
  entityType: 'topup',
  entityId: 'tp-1',
  lines: ['Сума: 200 ₴'],
})
check('після відправки повтор теж відхилено', third.duplicate === true)
check('другого повідомлення немає', calls.filter((c) => c.method === 'sendMessage').length === 1)

// ===========================================================================
// 5. Restart — the queue, the ledger and the settings are all on disk
// ===========================================================================
console.log('\n— Перезапуск —')
seed({ settings: [settingsRow()] })
onlineModule.enqueueNotification(deps, { eventType: 'user_registered', entityId: 'u-9', lines: ['Новий акаунт'] })
const beforeRestart = deps.readDb()
check('подія чекає в черзі до відправки', beforeRestart.telegramOutbox.length === 1 && beforeRestart.telegramOutbox[0].status === 'queued')

const restarted = await import(`${join(projectDir, 'server-telegram.js')}?restart=1`)
calls.length = 0
summary = await restarted.deliverPending(deps, { force: true })
check('після перезапуску черга доїжджає', summary.sent === 1)
check('рядок журналу зберігся', deps.readDb().telegramNotification.length === 1)

const settingsAfterRestart = restarted.settingsOf(deps.readDb())
check(
  'налаштування після перезапуску ті самі',
  settingsAfterRestart.enabled === true &&
    settingsAfterRestart.adminChatId === '987654' &&
    settingsAfterRestart.notifyOnVip !== false
)

// ===========================================================================
// 6. The self-check — the server's verdict on its own integration
// ===========================================================================
//
// The owner's rule: after every update of the site the bot must be checked
// itself, and a problem must never be answered by switching the integration
// off. Everything below is the same file the server runs on its own clock.
console.log('\n— Самоперевірка —')

// A row written before `enabled` existed (an older version, a rebuilt
// collection) means ON — an update must never silence the bot by accident.
seed({ settings: [{ id: 'telegram', adminChatId: '987654', ...ALL_FLAGS }] })
check('рядок без ключа enabled вважається увімкненим', tg.settingsOf(deps.readDb()).enabled === true)
const repaired = tg.ensureTelegramSettings(deps)
check('відсутній ключ дописано', repaired.repaired.includes('enabled') === true)
check('і в базі він тепер увімкнений', deps.readDb().telegramSettings[0].enabled === true)

// The owner's own OFF is never flipped back by the repair.
seed({ settings: [settingsRow({ enabled: false, notifyOnVip: false })] })
const keptOff = tg.ensureTelegramSettings(deps)
check('явно вимкнений бот не вмикається сам', keptOff.repaired.length === 0)
check('вимкнений перемикач не переписується', deps.readDb().telegramSettings[0].notifyOnVip === false)

// A configured, healthy bot: every check passes, and the verdict is stored.
seed({ settings: [settingsRow()] })
mode = 'ok'
tg.startTelegramWorker(deps, { tickMs: 600_000, sweepMs: 600_000 })
let self = await tg.runSelfCheck(deps, { live: true, source: 'check' })
tg.stopTelegramWorker()
check('усі перевірки пройдено', self.ok === true, self.summary)
check(
  'перевірено шість типів подій, токен, чат і транспорт',
  ['settings', 'switch', 'token', 'chat', 'events', 'event-switches', 'transport', 'worker'].every((key) =>
    self.checks.some((row) => row.key === key)
  )
)
const storedCheck = tg.selfCheckOf(deps.readDb())
check('вердикт збережено в налаштуваннях', storedCheck.ok === true && Boolean(storedCheck.at))
check('вердикт переживає перезапуск', tg.telegramStatus(deps).selfCheck.ok === true)

// A broken token: the check fails honestly, and NOTHING is switched off.
seed({ settings: [settingsRow()] })
mode = 'unauthorized'
tg.startTelegramWorker(deps, { tickMs: 600_000, sweepMs: 600_000 })
self = await tg.runSelfCheck(deps, { live: true, source: 'boot' })
const afterFail = deps.readDb()
check('проблема транспорту видно в перевірці', self.ok === false && self.alarm === true, self.summary)
check('інтеграцію не вимкнено', afterFail.telegramSettings[0].enabled === true)
check('перемикачі подій не змінені', afterFail.telegramSettings[0].notifyOnVip !== false)
check('проблема потрапила в журнал помилок', (afterFail.telegramErrorLog || []).some((row) => row.kind === 'self-check'))
check(
  'власник бачить її в панелі',
  (afterFail.adminNotifications || []).some((row) => row.type === 'telegram_self_check')
)
check('у Telegram ця тривога не ставиться в чергу', (afterFail.telegramOutbox || []).length === 0)

// The connection comes back by itself: the next check passes and says so once.
mode = 'ok'
const recovered = await tg.runSelfCheck(deps, { live: true, source: 'auto-recovery' })
tg.stopTelegramWorker()
const afterRecover = deps.readDb()
check('зв’язок відновлено автоматично', recovered.ok === true, recovered.summary)
check(
  'власник дізнається про відновлення',
  (afterRecover.adminNotifications || []).some((row) => row.type === 'telegram_recovered')
)

// A shop that has not connected a bot yet is not "broken": the list is honest,
// but no alarm is raised and the panel is not filled with warnings.
seed({ settings: [settingsRow()] })
delete process.env.TELEGRAM_BOT_TOKEN
self = await tg.runSelfCheck(deps, { live: true, source: 'boot' })
const fresh = deps.readDb()
check('без токена перевірка чесно каже, чого бракує', self.ok === false && self.problems.some((row) => row.key === 'token'))
check('але тривоги немає', self.alarm === false && (fresh.adminNotifications || []).length === 0)
process.env.TELEGRAM_BOT_TOKEN = BOT_TOKEN

// The retry pause: short after a failure, longer while it lasts, half an hour
// when everything is fine — a restart can never make it hammer the Bot API.
const withCheck = (at, ok, failures) => {
  const base = deps.readDb()
  return { ...base, telegramSettings: [{ ...(base.telegramSettings || [])[0], selfCheck: { at, ok, failures } }] }
}
const minutesAgo = (minutes) => new Date(Date.now() - minutes * 60_000).toISOString()
check('після збою повтор через 3 хвилини', tg.selfCheckDue(withCheck(minutesAgo(5), false, 1)).due === true)
check('частіше за паузу не перевіряє', tg.selfCheckDue(withCheck(minutesAgo(1), false, 1)).due === false)
check('здорового бота — раз на півгодини', tg.selfCheckDue(withCheck(minutesAgo(10), true, 0)).due === false)
check('і через 31 хвилину — знову', tg.selfCheckDue(withCheck(minutesAgo(31), true, 0)).due === true)
check(
  'пауза зростає із кожною невдачею',
  tg.selfCheckDue(withCheck(minutesAgo(1), false, 4)).waitMs > tg.selfCheckDue(withCheck(minutesAgo(1), false, 1)).waitMs
)

// The check never leaks the secret — not into the status, not into the log.
check('токен не потрапляє в самоперевірку', !JSON.stringify(tg.telegramStatus(deps)).includes(BOT_TOKEN))

stub.close()

// --- Summary ----------------------------------------------------------------
const failed = results.filter((row) => !row.ok)
console.log(`\n${results.length - failed.length}/${results.length} checks passed`)
if (failed.length) {
  console.log(failed.map((row) => `✘ ${row.name}`).join('\n'))
  process.exit(1)
}
