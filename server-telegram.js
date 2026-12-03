// Telegram bot — the owner's phone as the second door of the admin panel.
//
// ONE transport for every notification the site sends to the owner:
//
//   business event  →  enqueueNotification()  →  { notice in the panel,
//                                                  journal row (the log),
//                                                  queue row (the message) }
//   queue row       →  deliverPending() → Bot API → back into the journal
//
// Rules this file keeps:
//   • the bot token comes from the TELEGRAM_BOT_TOKEN environment variable when
//     the server operator set one, and otherwise from the field «Токен бота» in
//     the owner's own admin panel (saved into this server's database). It is
//     never returned to a browser — the REST API strips the field, and the panel
//     only ever learns `tokenSet` and the last four characters;
//   • the admin chat id is configuration (the panel's field, or
//     TELEGRAM_ADMIN_CHAT_ID). Nothing else can be a destination;
//   • one event is announced once: every notification carries a dedupe key
//     (event type + order/payment/user id). The journal refuses a key it has
//     already seen, so re-processing a payment, a retried request or a restart
//     never sends a second message;
//   • nothing is lost when Telegram is unreachable. A failed send becomes
//     `retry` with a growing pause and then `failed` — the message stays in the
//     panel either way, the failure is written to an error log, and the owner
//     can resend with one click;
//   • a receipt that the buyer attached travels WITH the message (as a photo or
//     a document). If Telegram refuses the file, the text is still delivered;
//   • a row is claimed as `sending` before the network call, so two ticks (or a
//     restart) can never send the same message twice.
//
// Everything in the database is touched synchronously between the network calls
// (read db → mutate → write db), so the background worker can never overwrite a
// request that is being handled at the same moment.

import { existsSync, readFileSync } from 'fs'
import { basename, join, dirname } from 'path'
import { fileURLToPath } from 'url'
import { randomUUID } from 'crypto'

const __dirname = dirname(fileURLToPath(import.meta.url))
const RECEIPTS_DIR = join(__dirname, 'storage', 'receipts')

// --- Collections ------------------------------------------------------------
const SETTINGS = 'telegramSettings'
const OUTBOX = 'telegramOutbox'
const NOTICES = 'adminNotifications'
// The journal: one row per notification ever produced — the dedupe key, its
// event, its place in the queue and what Telegram answered. It is the delivery
// log the panel lists and the ledger that makes a duplicate impossible.
const JOURNAL = 'telegramNotification'
// Failed attempts, kept apart so the log survives a queue row being resent.
const ERRORS = 'telegramErrorLog'
const RECEIPTS = 'orderReceipts'
const AUDIT = 'auditLog'

// --- Limits -----------------------------------------------------------------
// The Bot API base is overridable so an automated check can point the sender at
// a local stub instead of the real Telegram.
const API_BASE = String(process.env.TELEGRAM_API_BASE || 'https://api.telegram.org').replace(/\/+$/, '')
const REQUEST_TIMEOUT_MS = 12_000
const MAX_ATTEMPTS = 6
const BATCH_PER_TICK = 6
const DEFAULT_TICK_MS = 15_000
const DEFAULT_SWEEP_MS = 5 * 60_000
const STALE_SENDING_MS = 2 * 60_000
const MESSAGE_LIMIT = 3800 // Bot API allows 4096 — leave room for the tail
const CAPTION_LIMIT = 1000 // and 1024 for a caption
const PHOTO_MAX_BYTES = 9 * 1024 * 1024 // sendPhoto is capped lower than documents
const DOC_MAX_BYTES = 45 * 1024 * 1024
const OUTBOX_KEEP = 1000
const JOURNAL_KEEP = 3000
const ERROR_KEEP = 500
const NOTICE_KEEP = 1000
const REPLAY_LIMIT = 20

// Retry pauses, in units of the base pause: 1, 3, 10, 30, 90 minutes by default.
// Short enough that a token fixed at breakfast delivers yesterday's orders by
// lunch, long enough that an outage does not hammer the Bot API.
const BACKOFF_STEPS = [1, 3, 10, 30, 90]
const DEFAULT_RETRY_LIMIT = MAX_ATTEMPTS
const DEFAULT_RETRY_BASE_MS = 60_000

// --- The self-check ---------------------------------------------------------
// A check the server runs on itself: after every start (= every site update),
// and then on its own clock. It is what turns «інтеграція жива» from a promise
// into a verdict with a date on it.
const SELF_CHECK_KEEP = 12 // history rows kept in the settings row
const SELF_CHECK_MS = 30 * 60_000 // a full check every half hour while healthy
const SELF_CHECK_RETRY_MS = 3 * 60_000 // and every three minutes while something is wrong
const SELF_CHECK_MAX_RETRY_MS = 30 * 60_000 // the retry pause never grows past this
const SELF_CHECK_POLL_MS = 60_000 // how often the clock above is consulted

// --- The bot's own token ----------------------------------------------------
//
// TWO doors, one secret:
//
//   1. the TELEGRAM_BOT_TOKEN environment variable — the door a hosting panel
//      or a server operator uses (kept: it still wins when it is set);
//   2. the field «Токен бота» in the owner's own admin panel, saved into the
//      SERVER's database. The owner has no terminal and no local copy of the
//      site, so an environment variable he cannot reach is not configuration
//      he can use. The token never travels back out: the REST API strips the
//      field from every read (see server.js), and the panel only ever learns
//      «задано» plus the last four characters.
const TOKEN_ENV = 'TELEGRAM_BOT_TOKEN'
const CHAT_ENV = 'TELEGRAM_ADMIN_CHAT_ID'

const envToken = () => String(process.env[TOKEN_ENV] || '').trim()
const envChat = () => String(process.env[CHAT_ENV] || '').trim()

/**
 * A Bot API token is `<bot id>:<rest>`. The shape is checked before anything is
 * stored or stored-and-sent, so half a pasted line is refused in words instead
 * of failing later as a silent queue.
 */
export function normalizeBotToken(value) {
  const token = String(value || '').replace(/\s+/g, '')
  if (!token) return ''
  return /^\d{5,16}:[A-Za-z0-9_-]{20,}$/.test(token) ? token : ''
}

/** The token the owner saved in the panel, if it is a usable one. */
const panelTokenOf = (row) => normalizeBotToken(row && row.botToken)

// ---------------------------------------------------------------------------
// What may be announced, how it looks, and which panel switch mutes it
// ---------------------------------------------------------------------------
//
// One table for the whole site: the six business events the owner asked for, the
// five steps of the tariff pipeline that already existed, each with its own
// emoji and its own switch in the panel. A type that is not listed here still
// travels (nothing is ever swallowed by an unknown name) — it simply has no
// switch and falls back to the neutral heading.
export const NOTIFY_EVENTS = {
  vip_purchase: { emoji: '👑', title: 'Куплено VIP-розміщення', flag: 'notifyOnVip' },
  top_purchase: { emoji: '🚀', title: 'Куплено ТОП-розміщення', flag: 'notifyOnTop' },
  listing_boost: { emoji: '🔼', title: 'Оголошення піднято в ТОП', flag: 'notifyOnBoost' },
  balance_topup: { emoji: '💰', title: 'Поповнення балансу', flag: 'notifyOnTopup' },
  user_registered: { emoji: '🆕', title: 'Новий користувач', flag: 'notifyOnRegistration' },
  banner_purchase: { emoji: '🖼️', title: 'Куплено рекламний банер', flag: 'notifyOnBanner' },
  // The тов-баннер order desk: a new order, a slip, an ended term. They were
  // queued by the banner engine before this table existed, so nobody could see
  // their human name in the journal, mute them, or replay them — they rode the
  // worker as unknown codes. Registering them here changes no message and no
  // moment of sending: it gives them the heading, the switch and the replay that
  // every other kind already had.
  banner_order: { emoji: '📥', title: 'Нове замовлення Тов-баннера', flag: 'notifyOnOrder' },
  banner_receipt: { emoji: '📎', title: 'Квитанція до замовлення Тов-баннера', flag: 'notifyOnReceipt' },
  banner_expired: { emoji: '⌛', title: 'Тов-баннер: строк показу минув', flag: 'notifyOnExpiry' },
  // The tariff pipeline that predates this stage — unchanged wording, unchanged
  // switches, so the existing flow keeps working exactly as it did.
  tariff_order: { emoji: '🧾', title: 'Нове замовлення тарифу', flag: 'notifyOnOrder' },
  tariff_receipt: { emoji: '📎', title: 'Квитанція на перевірку', flag: 'notifyOnReceipt' },
  tariff_paid: { emoji: '✅', title: 'Оплату підтверджено', flag: 'notifyOnApprove' },
  tariff_rejected: { emoji: '⛔', title: 'Оплату відхилено', flag: 'notifyOnReject' },
  tariff_expired: { emoji: '⌛', title: 'Термін дії завершився', flag: 'notifyOnExpiry' },
}

/** type → panel switch. Derived from the table above, never hand-kept. */
const EVENT_FLAG = Object.fromEntries(
  Object.entries(NOTIFY_EVENTS).map(([type, meta]) => [type, meta.flag])
)

/** Every switch the settings row understands, in the order the panel shows them. */
export const NOTIFY_FLAGS = [
  'notifyOnVip',
  'notifyOnTop',
  'notifyOnBoost',
  'notifyOnTopup',
  'notifyOnRegistration',
  'notifyOnBanner',
  'notifyOnOrder',
  'notifyOnReceipt',
  'notifyOnApprove',
  'notifyOnReject',
  'notifyOnExpiry',
]

const humanBytes = (bytes) => {
  const size = Number(bytes) || 0
  if (size < 1024) return `${size} Б`
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} КБ`
  return `${(size / (1024 * 1024)).toFixed(1)} МБ`
}

const nowIso = () => new Date().toISOString()
const whole = (value) => Math.max(0, Math.round(Number(value) || 0))
const rowsOf = (db, key) => (Array.isArray(db[key]) ? db[key] : [])

/** Cut a string without breaking the last word in half. */
function clip(text, limit) {
  const value = String(text || '')
  if (value.length <= limit) return value
  const cut = value.slice(0, limit - 1)
  const space = cut.lastIndexOf(' ')
  return `${(space > limit * 0.6 ? cut.slice(0, space) : cut).trimEnd()}…`
}

function brandName(db) {
  const row = rowsOf(db, 'siteTexts').find((item) => item && item.key === 'brand.name')
  return String(row?.value || 'Market').trim() || 'Market'
}

// ===========================================================================
// Settings
// ===========================================================================

/**
 * The bot's own view of the settings row.
 *
 * The token comes from the environment when the operator set one, otherwise
 * from the panel field the owner saved (`tokenSource`: 'env' | 'panel'). It is
 * never returned to a browser by this module — `safeSettings()` masks it down to
 * the last four characters.
 */
export function settingsOf(db) {
  const row = rowsOf(db, SETTINGS)[0] || {}
  const fromEnv = envToken()
  const fromPanel = panelTokenOf(row)
  const token = fromEnv || fromPanel
  const storedChat = String(row.adminChatId || '').trim()
  const fallbackChat = envChat()

  const settings = {
    // Missing means ON, never OFF. A row written by an older version, by a
    // repair script or by a half-finished update has no `enabled` key — and a
    // shop owner who never touched the switch must not lose his notifications
    // because of it. Only an explicit `false` (a deliberate press in the panel)
    // switches the bot off.
    enabled: row.enabled !== false,
    botToken: token,
    tokenSource: fromEnv ? 'env' : fromPanel ? 'panel' : '',
    // A token the owner saved in the panel is real configuration now — it is
    // used, not ignored. This flag only marks the one confusing case: the
    // server ALSO has TELEGRAM_BOT_TOKEN set, so the environment wins and the
    // panel token sits unused. The panel says so instead of leaving the owner
    // wondering which one is in force.
    storedTokenPresent: Boolean(fromPanel),
    legacyTokenPresent: Boolean(fromEnv) && Boolean(fromPanel) && fromPanel !== fromEnv,
    adminChatId: storedChat || fallbackChat,
    chatIdSource: storedChat ? 'settings' : fallbackChat ? 'env' : '',
    retryLimit: Math.min(10, Math.max(1, whole(row.retryLimit) || DEFAULT_RETRY_LIMIT)),
    retryBackoffMs: Math.min(
      3_600_000,
      Math.max(5_000, whole(row.retryBackoffMs) || DEFAULT_RETRY_BASE_MS)
    ),
    lastCheckAt: String(row.lastCheckAt || ''),
    lastCheckOk: row.lastCheckOk === true,
    // The real health check — the result of the last getMe call the server made
    // against the Bot API. It is stored so a restart does not erase the fact
    // that the token stopped working three hours ago.
    lastHealthAt: String(row.lastHealthAt || ''),
    lastHealthStatus: String(row.lastHealthStatus || ''),
    lastError: String(row.lastError || ''),
    // Who the bot is, as Telegram itself answered the last time it answered.
    // Shown with the date of the check — never as a live "connected" badge.
    botId: String(row.botId || ''),
    botName: String(row.botName || ''),
    botUsername: String(row.botUsername || ''),
    updatedAt: String(row.updatedAt || ''),
  }
  for (const flag of NOTIFY_FLAGS) settings[flag] = row[flag] !== false
  return settings
}

/**
 * Every switch ON, the bot ON — the state a settings row is created in.
 *
 * The token still decides whether anything can actually leave (it lives in the
 * environment), so "enabled: true" here never means a message is invented: it
 * means the owner has not switched the bot off, which is the default he asked
 * for ("уведомления должны быть включены по умолчанию").
 */
export const DEFAULT_TELEGRAM_SETTINGS = {
  id: 'telegram',
  enabled: true,
  adminChatId: '',
  retryLimit: DEFAULT_RETRY_LIMIT,
  retryBackoffMs: DEFAULT_RETRY_BASE_MS,
  ...Object.fromEntries(NOTIFY_FLAGS.map((flag) => [flag, true])),
}

/**
 * Guarantee the settings row exists — and never touch the one that does.
 *
 * This is the piece that makes the integration survive restarts, re-seeds and
 * repair scripts: whoever boots first creates the row with everything ON, and
 * every later call is a no-op. No value the owner saved is ever overwritten, no
 * switch is reset, and the token is not involved at all.
 *
 * Returns { row, created }.
 */
export function ensureTelegramSettings(deps) {
  const db = deps.readDb()
  const rows = rowsOf(db, SETTINGS)
  const existing = rows[0]
  if (existing && typeof existing === 'object') {
    // THE ROW THAT IS THERE IS REPAIRED, NEVER REPLACED.
    //
    // Only keys that are ABSENT are filled in — a site update that adds a new
    // event type, a repair script that rebuilt the collection, an older version
    // that had no `enabled` key: all of them would otherwise leave the owner
    // with a bot that is silently «вимкнено». A value the owner saved (including
    // an explicit `false`) is never touched, so this can neither switch the bot
    // back on behind his back nor switch it off.
    const repaired = []
    const next = { ...existing, id: existing.id || 'telegram' }
    if (next.enabled === undefined) {
      next.enabled = DEFAULT_TELEGRAM_SETTINGS.enabled
      repaired.push('enabled')
    }
    for (const flag of NOTIFY_FLAGS) {
      if (next[flag] === undefined) {
        next[flag] = true
        repaired.push(flag)
      }
    }
    if (next.retryLimit === undefined) next.retryLimit = DEFAULT_RETRY_LIMIT
    if (next.retryBackoffMs === undefined) next.retryBackoffMs = DEFAULT_RETRY_BASE_MS

    if (repaired.length) {
      next.updatedAt = nowIso()
      rows[0] = next
      db[SETTINGS] = rows
      deps.writeDb(db)
    }
    return { row: next, created: false, repaired }
  }

  const row = { ...DEFAULT_TELEGRAM_SETTINGS, createdAt: nowIso(), updatedAt: nowIso() }
  db[SETTINGS] = [row]
  deps.writeDb(db)
  return { row, created: true, repaired: [] }
}

const isReady = (settings) => Boolean(settings.enabled && settings.botToken && settings.adminChatId)

/** Why the bot cannot speak right now. '' means it can. */
export function notReadyReason(settings) {
  if (!settings.enabled) return 'switch-off'
  if (!settings.botToken) return 'token-missing'
  if (!settings.adminChatId) return 'chat-missing'
  return ''
}

/**
 * The bot's readiness, in one line, for any module that has to decide whether a
 * notice becomes a queue row — the tariff engine, the banner orders.
 */
export function telegramBotState(db) {
  const settings = settingsOf(db)
  return {
    settings,
    ready: isReady(settings),
    reason: notReadyReason(settings),
    chatId: settings.adminChatId,
    retryLimit: settings.retryLimit,
    retryBackoffMs: settings.retryBackoffMs,
  }
}

/** Is this kind of message switched on in the panel? Unknown kinds always pass. */
function isWanted(settings, type) {
  const flag = EVENT_FLAG[String(type || '')]
  if (!flag) return true
  return settings[flag] !== false
}

/** What a browser is allowed to learn about the bot — never the token. */
export function safeSettings(settings) {
  const token = settings.botToken
  const answer = {
    enabled: settings.enabled,
    configured: isReady(settings),
    reason: notReadyReason(settings),
    tokenEnvName: TOKEN_ENV,
    tokenSet: Boolean(token),
    tokenPreview: token ? `••••${token.slice(-4)}` : '',
    tokenSource: settings.tokenSource || '',
    tokenStoredInPanel: settings.storedTokenPresent === true,
    legacyTokenPresent: settings.legacyTokenPresent === true,
    adminChatId: settings.adminChatId,
    chatIdSource: settings.chatIdSource || '',
    retryLimit: settings.retryLimit,
    retryBackoffMs: settings.retryBackoffMs,
    lastCheckAt: settings.lastCheckAt,
    lastCheckOk: settings.lastCheckOk,
    lastHealthAt: settings.lastHealthAt || '',
    lastHealthStatus: settings.lastHealthStatus || '',
    lastError: settings.lastError || '',
    bot: settings.botUsername || settings.botName
      ? { id: settings.botId || '', name: settings.botName || '', username: settings.botUsername || '' }
      : null,
  }
  for (const flag of NOTIFY_FLAGS) answer[flag] = settings[flag] !== false
  return answer
}

/** Write a patch into the settings row without ever touching a token. */
function patchSettings(deps, patch = {}) {
  const db = deps.readDb()
  const rows = rowsOf(db, SETTINGS)
  const current = rows[0] || { id: 'telegram' }
  const next = { ...current, id: current.id || 'telegram' }
  for (const flag of NOTIFY_FLAGS) {
    if (patch[flag] !== undefined) next[flag] = patch[flag] === true
  }
  if (patch.enabled !== undefined) next.enabled = patch.enabled === true
  if (patch.adminChatId !== undefined) {
    next.adminChatId = String(patch.adminChatId).replace(/[^\d-]/g, '').slice(0, 24)
  }
  if (patch.retryLimit !== undefined) {
    next.retryLimit = Math.min(10, Math.max(1, whole(patch.retryLimit) || DEFAULT_RETRY_LIMIT))
  }
  if (patch.retryBackoffMs !== undefined) {
    next.retryBackoffMs = Math.min(
      3_600_000,
      Math.max(5_000, whole(patch.retryBackoffMs) || DEFAULT_RETRY_BASE_MS)
    )
  }
  if (patch.lastCheckAt !== undefined) next.lastCheckAt = String(patch.lastCheckAt || '')
  // The bot token — a secret, so it only moves when somebody explicitly hands
  // one over. An empty value removes the stored one (the panel's «Видалити»).
  if (patch.botToken !== undefined) {
    const clean = normalizeBotToken(patch.botToken)
    if (clean) next.botToken = clean
    else delete next.botToken
  }
  if (patch.clearToken === true) delete next.botToken
  if (patch.lastCheckOk !== undefined) next.lastCheckOk = patch.lastCheckOk === true
  if (patch.lastHealthAt !== undefined) next.lastHealthAt = String(patch.lastHealthAt || '')
  if (patch.lastHealthStatus !== undefined) next.lastHealthStatus = String(patch.lastHealthStatus || '')
  if (patch.lastError !== undefined) next.lastError = String(patch.lastError || '').slice(0, 400)
  if (patch.botId !== undefined) next.botId = String(patch.botId || '')
  if (patch.botName !== undefined) next.botName = String(patch.botName || '')
  if (patch.botUsername !== undefined) next.botUsername = String(patch.botUsername || '')
  // The self-check's own result: written by runSelfCheck, read by the panel.
  if (patch.selfCheck !== undefined) next.selfCheck = patch.selfCheck || null
  if (patch.selfCheckHistory !== undefined) {
    next.selfCheckHistory = Array.isArray(patch.selfCheckHistory)
      ? patch.selfCheckHistory.slice(0, SELF_CHECK_KEEP)
      : []
  }
  next.updatedAt = nowIso()

  if (rows.length) rows[0] = next
  else rows.push(next)
  db[SETTINGS] = rows
  deps.writeDb(db)
  return next
}

/** The retry policy the queue obeys right now (the panel may change it). */
function retryPolicy(settings) {
  return {
    limit: Math.min(10, Math.max(1, whole(settings?.retryLimit) || DEFAULT_RETRY_LIMIT)),
    base: Math.min(3_600_000, Math.max(5_000, whole(settings?.retryBackoffMs) || DEFAULT_RETRY_BASE_MS)),
  }
}

/** How long to wait before attempt number `attempt` (1 = the first failure). */
function backoffFor(attempt, policy) {
  const step = BACKOFF_STEPS[Math.min(Math.max(attempt, 1) - 1, BACKOFF_STEPS.length - 1)]
  return Math.round(step * policy.base)
}

// ===========================================================================
// The Bot API
// ===========================================================================

/** Turn an API answer into something the owner can act on. */
function describeFailure(result) {
  const detail = String(result?.description || '')
  const status = Number(result?.status) || 0
  if (result?.network) {
    if (result.timedOut) return 'Telegram не відповів вчасно — спробуємо ще раз автоматично'
    return 'Немає зв’язку з api.telegram.org. Перевірте інтернет на сервері'
  }
  if (status === 401 || /unauthorized/i.test(detail)) {
    return `Telegram відхилив токен бота. Перевірте змінну середовища ${TOKEN_ENV}`
  }
  if (status === 404 && /not found/i.test(detail)) {
    return 'Бота з таким токеном не знайдено — перевірте, чи токен не відкликано в @BotFather'
  }
  if (/chat not found/i.test(detail)) {
    return 'Чат не знайдено. Напишіть своєму боту /start і перевірте Telegram ID адміністратора'
  }
  if (/bot was blocked|user is deactivated/i.test(detail)) {
    return 'Бот заблокований у цьому чаті — розблокуйте його в Telegram'
  }
  if (/too many requests/i.test(detail)) {
    return 'Telegram просить зачекати: забагато повідомлень. Спробуємо пізніше'
  }
  return detail || 'Telegram не прийняв повідомлення'
}

/**
 * One Bot API call. `files` turns the request into multipart/form-data — the
 * only way to attach a receipt.
 */
async function callApi(token, method, payload = {}, files = null) {
  if (!token) return { ok: false, error: 'Токен бота не задано — вставте його в панелі «Telegram-бот»', network: false }
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
  const url = `${API_BASE}/bot${token}/${method}`

  try {
    let body
    const headers = {}
    if (files && files.length) {
      body = new FormData()
      for (const [key, value] of Object.entries(payload)) {
        if (value === undefined || value === null) continue
        body.append(key, String(value))
      }
      for (const file of files) {
        body.append(file.field, new Blob([file.buffer], { type: file.type }), file.name)
      }
    } else {
      body = JSON.stringify(payload || {})
      headers['Content-Type'] = 'application/json'
    }

    const response = await fetch(url, { method: 'POST', headers, body, signal: controller.signal })
    const raw = await response.text()
    let data = {}
    try {
      data = raw ? JSON.parse(raw) : {}
    } catch {
      data = { ok: false, description: raw.slice(0, 300) }
    }
    if (!response.ok || data.ok === false) {
      const failure = {
        ok: false,
        status: response.status,
        description: String(data.description || `HTTP ${response.status}`),
        parameters: data.parameters || null,
        network: false,
      }
      failure.error = describeFailure(failure)
      return failure
    }
    return { ok: true, result: data.result }
  } catch (err) {
    const timedOut = err?.name === 'AbortError'
    const failure = {
      ok: false,
      timedOut,
      network: true,
      // ENOTFOUND / EAI_AGAIN / ECONNREFUSED all mean the same thing to a shop
      // owner: the server cannot reach Telegram right now.
      code: String(err?.cause?.code || err?.code || ''),
      description: timedOut ? 'AbortError' : String(err?.message || err),
    }
    failure.error = describeFailure(failure)
    return failure
  } finally {
    clearTimeout(timer)
  }
}

function botInfo(result) {
  if (!result) return null
  return {
    id: String(result.id || ''),
    name: String(result.first_name || ''),
    username: result.username ? `@${result.username}` : '',
  }
}

// ===========================================================================
// The health check — the honest answer to «бот працює?»
// ===========================================================================
//
// Telegram is the only authority on whether the bot works. This asks it, and
// then writes the answer down. Three things follow from that:
//
//   • there is no fake "connected" badge. A green state exists only when
//     api.telegram.org itself answered `getMe` with our bot in the last check;
//   • the answer survives a restart — it is stored in the settings row, so the
//     panel can say "last check failed at 14:32" even after the server rebooted;
//   • the check never switches the integration off. A failure is recorded and
//     reported; the queue keeps its messages and retries them on its own.

/** Persist one health answer — used by the check and by the panel's test route. */
function recordHealth(deps, { ok, status, error = '', bot = null, checkedAt = nowIso() }) {
  patchSettings(deps, {
    lastHealthAt: checkedAt,
    lastHealthStatus: String(status || (ok ? 'ok' : 'error')),
    lastError: ok ? '' : error,
    lastCheckAt: checkedAt,
    lastCheckOk: ok === true,
    ...(bot
      ? { botId: bot.id || '', botName: bot.name || '', botUsername: bot.username || '' }
      : {}),
  })
  return checkedAt
}

/**
 * Ask Telegram who the bot is and remember the answer.
 *
 * Sends NO message unless `sendTest` is true — a check the server runs on its
 * own clock must never fill the owner's chat with pings. It writes only the
 * facts: token present, bot identity, chat id, switch state, verdict, time.
 *
 * `ok` is true only when Telegram confirmed the bot AND a chat is configured
 * AND the bot is switched on. Any failure is returned in words the owner can
 * act on (the same wording the panel shows).
 */
export async function checkTelegramHealth(deps, options = {}) {
  const db = deps.readDb()
  const settings = settingsOf(db)
  const checkedAt = nowIso()

  // Nothing to ask Telegram when there is no token at all: say so plainly,
  // without pretending the API was unreachable.
  if (!settings.botToken) {
    recordHealth(deps, {
      ok: false,
      status: 'token-missing',
      error: 'Токен бота не задано. Вставте його в панелі «Telegram-бот» (поле «Токен бота») або в змінній середовища сервера',
      checkedAt,
    })
    return {
      ok: false,
      status: 'token-missing',
      error: `Токен бота не задано (${TOKEN_ENV})`,
      checkedAt,
      bot: null,
      sent: false,
      settings: safeSettings(settingsOf(deps.readDb())),
    }
  }

  const me = await callApi(settings.botToken, 'getMe')
  if (!me.ok) {
    const failureDb = deps.readDb()
    logFailure(failureDb, { journal: { eventType: 'connection_test' }, kind: 'health', error: me.error })
    deps.writeDb(failureDb)
    recordHealth(deps, { ok: false, status: 'token-rejected', error: me.error, checkedAt })
    state.lastError = me.error
    state.lastErrorAt = checkedAt
    return {
      ok: false,
      status: 'token-rejected',
      error: me.error,
      detail: me.description || '',
      checkedAt,
      bot: null,
      sent: false,
      settings: safeSettings(settingsOf(deps.readDb())),
    }
  }

  const bot = botInfo(me.result)
  state.lastBot = bot

  if (!settings.adminChatId) {
    recordHealth(deps, {
      ok: false,
      status: 'chat-missing',
      error: 'Вкажіть Telegram ID адміністратора — кому надсилати сповіщення',
      bot,
      checkedAt,
    })
    return {
      ok: false,
      status: 'chat-missing',
      error: 'Вкажіть Telegram ID адміністратора — кому надсилати сповіщення',
      checkedAt,
      bot,
      sent: false,
      settings: safeSettings(settingsOf(deps.readDb())),
    }
  }

  // The bot is real and a destination exists. A switched-off bot is not broken —
  // but it is also not working, and the panel must not paint it green.
  if (!settings.enabled) {
    recordHealth(deps, {
      ok: false,
      status: 'switch-off',
      error: 'Сповіщення вимкнено перемикачем у налаштуваннях',
      bot,
      checkedAt,
    })
    return {
      ok: false,
      status: 'switch-off',
      error: 'Сповіщення вимкнено перемикачем у налаштуваннях',
      checkedAt,
      bot,
      sent: false,
      settings: safeSettings(settingsOf(deps.readDb())),
    }
  }

  if (options.sendTest !== true) {
    recordHealth(deps, { ok: true, status: 'ok', bot, checkedAt })
    return {
      ok: true,
      status: 'ok',
      error: '',
      checkedAt,
      bot,
      sent: false,
      settings: safeSettings(settingsOf(deps.readDb())),
    }
  }

  const brand = brandName(db)
  const sent = await callApi(settings.botToken, 'sendMessage', {
    chat_id: settings.adminChatId,
    text: String(
      options.text ||
        `✅ ${brand.toUpperCase()} — перевірка зв’язку. Бот ${bot.username || bot.name} на місці, сповіщення надходять сюди`
    ).slice(0, MESSAGE_LIMIT),
    disable_web_page_preview: true,
  })
  if (!sent.ok) {
    const failDb = deps.readDb()
    logFailure(failDb, { journal: { eventType: 'connection_test' }, kind: 'health', error: sent.error })
    deps.writeDb(failDb)
    recordHealth(deps, { ok: false, status: 'chat-unreachable', error: sent.error, bot, checkedAt })
    state.lastError = sent.error
    state.lastErrorAt = checkedAt
    return {
      ok: false,
      status: 'chat-unreachable',
      error: sent.error,
      detail: sent.description || '',
      checkedAt,
      bot,
      sent: false,
      settings: safeSettings(settingsOf(deps.readDb())),
    }
  }

  state.lastSentAt = nowIso()
  recordHealth(deps, { ok: true, status: 'ok', bot, checkedAt })
  return {
    ok: true,
    status: 'ok',
    error: '',
    checkedAt,
    bot,
    sent: true,
    messageId: sent.result?.message_id ? String(sent.result.message_id) : '',
    settings: safeSettings(settingsOf(deps.readDb())),
  }
}

/** The stored verdict, as the panel reads it — no network involved. */
export function telegramHealthOf(db) {
  const settings = settingsOf(db)
  return {
    at: settings.lastHealthAt || '',
    status: settings.lastHealthStatus || (settings.lastCheckAt ? (settings.lastCheckOk ? 'ok' : 'error') : ''),
    ok: settings.lastHealthStatus ? settings.lastHealthStatus === 'ok' : settings.lastCheckOk === true,
    error: settings.lastError || '',
    bot: settings.botUsername || settings.botName
      ? { id: settings.botId || '', name: settings.botName || '', username: settings.botUsername || '' }
      : null,
    ready: isReady(settings),
    reason: notReadyReason(settings),
  }
}

// ===========================================================================
// The self-check — «чи все на місці?», asked by the server itself
// ===========================================================================
//
// The owner's requirement, in one sentence: notifications must keep working
// after an update, and nobody must find out about a broken bot by noticing a
// silent phone. So the server checks itself:
//
//   • after EVERY start — that is, after every deploy, restart or update;
//   • then on its own clock: a full check every half hour while healthy, and a
//     retry with a growing pause while something is wrong (3, 6, 12 … up to 30
//     minutes), so a lost connection recovers without a single click;
//   • from the panel's «Перевірити зараз».
//
// What it verifies is exactly the owner's list: the settings row is there, the
// switch is on, the token is in the environment, the chat id is set, all six
// event types are wired and switched on, the transport really answers (getMe,
// no message), and the sender is running in this process.
//
// TWO RULES THIS CHECK NEVER BREAKS:
//   1. it never switches anything off. A failure is written down and reported;
//      the queue keeps its messages and retries them on its own;
//   2. it never invents a problem out of a missing token. A shop that has not
//      connected a bot yet is not broken — it is not set up yet, and the panel
//      already says so in its own words.

/** The six events the owner asked to be told about, in the order he listed them. */
export const REQUIRED_EVENTS = [
  { type: 'vip_purchase', label: 'VIP-розміщення' },
  { type: 'top_purchase', label: 'ТОП-розміщення' },
  { type: 'listing_boost', label: 'Підняття в ТОП' },
  { type: 'balance_topup', label: 'Поповнення балансу' },
  { type: 'user_registered', label: 'Новий користувач' },
  { type: 'banner_purchase', label: 'Рекламний банер' },
]

/** The stored verdict, as the panel and the worker read it — no network. */
export function selfCheckOf(db) {
  const settingsRow = rowsOf(db, SETTINGS)[0] || {}
  const saved = settingsRow.selfCheck && typeof settingsRow.selfCheck === 'object' ? settingsRow.selfCheck : null
  const history = Array.isArray(settingsRow.selfCheckHistory) ? settingsRow.selfCheckHistory : []
  if (!saved) {
    return { at: '', ok: null, source: '', checks: [], problems: [], failures: 0, history: history.slice(0, SELF_CHECK_KEEP) }
  }
  return {
    at: String(saved.at || ''),
    ok: saved.ok === true,
    source: String(saved.source || ''),
    checks: Array.isArray(saved.checks) ? saved.checks : [],
    problems: (Array.isArray(saved.problems) ? saved.problems : []).map((item) =>
      typeof item === 'string' ? { key: item, label: item, detail: '' } : item
    ),
    failures: whole(saved.failures),
    summary: String(saved.summary || ''),
    history: history.slice(0, SELF_CHECK_KEEP),
  }
}

/** A row in the panel's notice list — the channel that works when Telegram does not. */
function panelNotice(db, { type, title, body }) {
  const notice = {
    id: randomUUID(),
    type,
    title,
    body,
    userId: '',
    orderId: '',
    receiptId: '',
    read: false,
    // Written straight into the panel: this notice exists precisely because the
    // phone may be unreachable, so it is not queued for Telegram.
    telegram: 'skipped',
    createdAt: nowIso(),
  }
  db[NOTICES] = [notice, ...rowsOf(db, NOTICES)].slice(0, NOTICE_KEEP)
  return notice
}

/**
 * Run the whole check and store the verdict.
 *
 * `live: true` asks Telegram who the bot is (getMe — no message). `live: false`
 * judges the transport by the last stored answer, which is what the panel shows
 * when it merely redraws.
 *
 * Returns { at, ok, source, checks, problems, failures, changed, alarm, summary }.
 */
export async function runSelfCheck(deps, options = {}) {
  const live = options.live !== false
  const source = String(options.source || 'manual')
  const at = nowIso()

  // A missing row is repaired here, not reported: it is a state the server can
  // fix by itself, and an update that rebuilt the collection must not leave the
  // owner with a bot that answers «вимкнено».
  try {
    ensureTelegramSettings(deps)
  } catch (err) {
    console.error('[telegram] self-check could not ensure settings:', err?.message || err)
  }

  const db = deps.readDb()
  const settings = settingsOf(db)
  const checks = []
  const push = (key, label, ok, detail = '', hint = '') => {
    checks.push({ key, label, ok: Boolean(ok), detail: String(detail || ''), hint: String(hint || '') })
  }

  push(
    'settings',
    'Рядок налаштувань на місці',
    rowsOf(db, SETTINGS).length > 0,
    rowsOf(db, SETTINGS).length ? 'зберігається в базі сайту' : 'рядок відсутній',
    'Рядок створюється сам під час старту сервера'
  )

  push(
    'switch',
    'Сповіщення увімкнено',
    settings.enabled,
    settings.enabled ? 'перемикач увімкнено' : 'вимкнено перемикачем у панелі',
    'Увімкніть «Сповіщення»: сама інтеграція не вимикається ні оновленням, ні перезапуском'
  )

  push(
    'token',
    'Токен бота задано',
    Boolean(settings.botToken),
    settings.botToken
      ? settings.tokenSource === 'env'
        ? `збережено у змінній середовища ${TOKEN_ENV}`
        : 'збережено в панелі «Telegram-бот»'
      : 'не задано',
    'Вставте токен із @BotFather у панелі «Telegram-бот» — він зберігається на сервері й у браузер не повертається'
  )

  push(
    'chat',
    'Telegram ID адміністратора',
    Boolean(settings.adminChatId),
    settings.adminChatId ? `ID ${settings.adminChatId}` : 'не вказано',
    'Натисніть «Дізнатися мій ID», підставте його та збережіть налаштування'
  )

  const notWired = REQUIRED_EVENTS.filter((item) => !NOTIFY_EVENTS[item.type]).map((item) => item.label)
  push(
    'events',
    'Шість типів подій підключено',
    notWired.length === 0,
    notWired.length
      ? `не підключено: ${notWired.join(', ')}`
      : REQUIRED_EVENTS.map((item) => NOTIFY_EVENTS[item.type].emoji).join(' '),
    'VIP, ТОП, підняття, поповнення балансу, реєстрація й рекламний банер — кожен зі своїм оформленням'
  )

  const switchedOff = REQUIRED_EVENTS.filter((item) => !isWanted(settings, item.type)).map((item) => item.label)
  push(
    'event-switches',
    'Усі шість перемикачів увімкнено',
    switchedOff.length === 0,
    switchedOff.length ? `вимкнено: ${switchedOff.join(', ')}` : 'усі шість увімкнено',
    'Вимкнений перемикач не ламає бота — цей тип просто не йде на телефон'
  )

  // The transport: only Telegram can answer whether the bot works. A missing
  // token is not "unreachable" — it is "nothing to ask with", and that is said
  // separately so the two are never confused.
  let health = telegramHealthOf(deps.readDb())
  if (live && settings.botToken) {
    try {
      await checkTelegramHealth(deps)
    } catch (err) {
      console.error('[telegram] self-check transport failed:', err?.message || err)
    }
    health = telegramHealthOf(deps.readDb())
  }
  const transportOk = settings.botToken ? health.ok === true : false
  push(
    'transport',
    'Серверна відправка',
    transportOk,
    !settings.botToken
      ? 'немає токена — перевірити неможливо'
      : health.ok
        ? `Telegram підтвердив бота ${health.bot?.username || health.bot?.name || ''}`.trim()
        : health.error || 'остання перевірка не вдалася',
    'Перевіряється запитом getMe, без повідомлень у ваш чат'
  )

  const deliveryOff = process.env.TELEGRAM_DISABLE === '1'
  const workerOn = Boolean(state.timer) || Boolean(state.workerStartedAt)
  push(
    'worker',
    'Фоновий відправник',
    workerOn && !deliveryOff,
    deliveryOff ? 'надсилання призупинено змінною TELEGRAM_DISABLE' : workerOn ? 'працює на сервері' : 'не запущено в цьому процесі',
    'Відправник піднімається сам під час старту сервера і розбирає чергу кожні 20 секунд'
  )

  const problems = checks.filter((check) => !check.ok)
  const ok = problems.length === 0
  const previous = selfCheckOf(db)
  const problemKeys = problems.map((check) => check.key)
  const previousKeys = previous.problems.map((item) => item.key)
  const changed = problemKeys.join(',') !== previousKeys.join(',')
  const failures = ok ? 0 : whole(previous.failures) + 1

  // A problem worth waking the owner for: the bot is switched on and has a
  // token, yet something in the chain does not work. «Токен не задано» on a shop
  // that never connected a bot, and a switch the owner pressed himself, are
  // configurations — not breakage — and stay silent.
  const alarmProblems =
    settings.enabled && settings.botToken ? problems.filter((check) => check.key !== 'switch') : []
  const alarm = alarmProblems.length > 0

  const summary = ok
    ? 'Усі перевірки пройдено'
    : `Не пройдено ${problems.length} з ${checks.length}: ${problems.map((check) => check.label).join(', ')}`

  const entry = {
    at,
    ok,
    source,
    failures,
    summary,
    problems: problems.map((check) => ({ key: check.key, label: check.label, detail: check.detail })),
    checks,
  }

  const write = deps.readDb()
  const rows = rowsOf(write, SETTINGS)
  const current = rows[0] || { id: 'telegram' }
  const history = [
    { at, ok, source, problems: problemKeys },
    ...(Array.isArray(current.selfCheckHistory) ? current.selfCheckHistory : []),
  ].slice(0, SELF_CHECK_KEEP)
  const next = {
    ...current,
    id: current.id || 'telegram',
    selfCheck: entry,
    selfCheckHistory: history,
    updatedAt: nowIso(),
  }
  if (rows.length) rows[0] = next
  else rows.push(next)
  write[SETTINGS] = rows

  let noticed = ''
  if (alarm && changed) {
    // The failure, in the words the owner can act on — one row per CHANGE of the
    // problem, so a broken token does not fill the log with the same line every
    // three minutes.
    logFailure(write, {
      journal: { id: '', dedupeKey: `self_check:${problemKeys.join('|')}`, eventType: 'self_check' },
      kind: 'self-check',
      attempt: failures,
      error: alarmProblems.map((check) => `${check.label}: ${check.detail}`).join('; '),
    })
    panelNotice(write, {
      type: 'telegram_self_check',
      title: 'Перевірка Telegram-бота не пройдена',
      body: [
        `🔔 Автоматична перевірка (${source === 'boot' ? 'після запуску сайту' : source === 'auto-recovery' ? 'повторна, зв’язок не відновлено' : 'за розкладом'}) знайшла проблему.`,
        '',
        ...alarmProblems.map((check) => `• ${check.label}: ${check.detail}`),
        '',
        'Інтеграція не вимкнена — повідомлення чекають у черзі й підуть, щойно зв’язок відновиться.',
        'Стан і кнопка «Перевірити зараз» — у розділі «Реклама» → «Telegram-бот».',
      ].join('\n'),
    })
    noticed = 'problem'
  } else if (!alarm && previous.ok === false && previous.at) {
    // Recovery is good news and is worth exactly one line: the owner learns that
    // the silence is over without opening anything.
    panelNotice(write, {
      type: 'telegram_recovered',
      title: 'Telegram-бот знову працює',
      body: [
        '✅ Зв’язок відновлено автоматично — втручання не потрібно.',
        '',
        `Перевірка пройдена: ${at}`,
        'Повідомлення, що чекали в черзі, надсилаються далі.',
      ].join('\n'),
    })
    noticed = 'recovered'
  }

  deps.writeDb(write)

  // One line per check in the server log — the same verdict the panel shows.
  // A failure is a warning, never a shutdown: the queue keeps its messages.
  const logLine = `[telegram] self-check (${source}): ${summary}`
  if (ok) console.log(logLine)
  else console.warn(logLine)

  return {
    at,
    ok,
    source,
    checks,
    problems: entry.problems,
    failures,
    changed,
    alarm,
    noticed,
    summary,
  }
}

/**
 * Is a check due right now? While something is wrong the pause grows
 * exponentially (3 → 6 → 12 … minutes, capped at half an hour), so a Telegram
 * outage is retried often enough to recover on its own and rarely enough not to
 * hammer the API. A healthy bot is checked every half hour.
 */
export function selfCheckDue(db, now = Date.now()) {
  const previous = selfCheckOf(db)
  const last = previous.at ? new Date(previous.at).getTime() : 0
  if (!last || !Number.isFinite(last)) return { due: true, waitMs: 0 }
  const unhealthy = previous.ok !== true
  const waitMs = unhealthy
    ? Math.min(SELF_CHECK_RETRY_MS * 2 ** Math.max(0, whole(previous.failures) - 1), SELF_CHECK_MAX_RETRY_MS)
    : SELF_CHECK_MS
  return { due: now - last >= waitMs, waitMs }
}

// ===========================================================================
// Receipts
// ===========================================================================

/**
 * The file behind one receipt, ready to attach. Returns null when it cannot be
 * read (deleted, or too large for a bot upload) — the message then goes alone.
 *
 * `orderId` is the order the message is about: when both are known, a receipt
 * that belongs to a DIFFERENT order is refused. The receipt of one buyer must
 * never travel to a notification about another buyer's money.
 */
function resolveReceipt(deps, receiptId, orderId = '') {
  if (!receiptId) return null
  const db = deps.readDb()
  const receipt = rowsOf(db, RECEIPTS).find((row) => String(row.id) === String(receiptId))
  if (!receipt || !receipt.fileName) return null
  if (orderId && receipt.orderId && String(receipt.orderId) !== String(orderId)) return null

  // The stored name is generated by the server, but a path is still resolved
  // through basename so a doctored row can never point outside the folder.
  const name = basename(String(receipt.fileName))
  const path = join(RECEIPTS_DIR, name)
  if (!existsSync(path)) return null

  try {
    const buffer = readFileSync(path)
    if (!buffer.length || buffer.length > DOC_MAX_BYTES) return null
    const type = String(receipt.mimeType || 'application/octet-stream')
    return {
      buffer,
      name: String(receipt.originalName || name).slice(0, 120),
      type,
      isImage: /^image\/(jpeg|png)$/i.test(type),
      size: buffer.length,
    }
  } catch {
    return null
  }
}

// ===========================================================================
// The journal — dedupe, history, delivery log
// ===========================================================================

const journalKey = (eventType, entityId) => `${eventType}:${entityId}`

/** The journal row of a queue row, by its id, its key or its notice. */
function journalIndexFor(journal, row, notice = null) {
  const byId = row?.journalId
    ? journal.findIndex((item) => String(item.id) === String(row.journalId))
    : -1
  if (byId !== -1) return byId
  if (row?.dedupeKey) {
    const byKey = journal.findIndex((item) => String(item.dedupeKey) === String(row.dedupeKey))
    if (byKey !== -1) return byKey
  }
  const noticeId = row?.noticeId || notice?.id
  if (noticeId) {
    return journal.findIndex((item) => String(item.noticeId) === String(noticeId))
  }
  return -1
}

/** Keep a journal row in step with what happened to the message. */
function syncJournal(journal, index, patch) {
  if (index === -1 || index >= journal.length) return null
  journal[index] = { ...journal[index], ...patch, updatedAt: nowIso() }
  return journal[index]
}

/** The delivery log the panel reads: newest first, filterable. */
export function notificationJournal(deps, options = {}) {
  const db = deps.readDb()
  const rows = rowsOf(db, JOURNAL)
  const status = String(options.status || '')
  const eventType = String(options.eventType || '')
  const limit = Math.min(Math.max(whole(options.limit) || 50, 1), 200)

  const filtered = rows
    .filter((row) => (status ? String(row.status || '') === status : true))
    .filter((row) => (eventType ? String(row.eventType || '') === eventType : true))
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))

  const counts = {}
  for (const row of rows) {
    const key = String(row.status || 'skipped')
    counts[key] = (counts[key] || 0) + 1
  }

  return {
    total: rows.length,
    counts,
    rows: filtered.slice(0, limit).map((row) => ({
      id: row.id,
      eventType: row.eventType || '',
      dedupeKey: row.dedupeKey || '',
      entityType: row.entityType || '',
      entityId: row.entityId || '',
      userId: row.userId || '',
      title: row.title || '',
      text: clip(String(row.text || ''), 400),
      status: row.status || 'skipped',
      attempts: whole(row.attempts),
      lastError: String(row.lastError || ''),
      telegramMessageId: String(row.telegramMessageId || ''),
      orderId: row.orderId || '',
      receiptId: row.receiptId || '',
      noticeId: row.noticeId || '',
      createdAt: row.createdAt || '',
      sentAt: row.sentAt || '',
    })),
  }
}

/** The last failures, each with the attempt number and the wording shown. */
export function notificationErrors(deps, options = {}) {
  const db = deps.readDb()
  const limit = Math.min(Math.max(whole(options.limit) || 30, 1), 200)
  return rowsOf(db, ERRORS)
    .slice()
    .sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')))
    .slice(0, limit)
    .map((row) => ({
      id: row.id,
      journalId: row.journalId || '',
      dedupeKey: row.dedupeKey || '',
      eventType: row.eventType || '',
      kind: row.kind || 'delivery',
      attempt: whole(row.attempt),
      error: String(row.error || ''),
      at: row.at || '',
    }))
}

/** One line in the error log — the record that survives a resent message. */
function logFailure(db, { journal, kind = 'delivery', attempt = 0, error = '' }) {
  if (!error) return
  const row = {
    id: randomUUID(),
    journalId: journal?.id || '',
    dedupeKey: journal?.dedupeKey || '',
    eventType: journal?.eventType || '',
    kind,
    attempt: whole(attempt),
    error: String(error).slice(0, 400),
    at: nowIso(),
  }
  db[ERRORS] = [row, ...rowsOf(db, ERRORS)].slice(0, ERROR_KEEP)
}

/**
 * announce ONE business event.
 *
 * This is the only door a business event needs: give it a type, the thing the
 * event is about (entityType + entityId), and the lines the owner should read.
 * It writes, in a single database write:
 *   • the panel's notice (so the panel lists it even when Telegram is off),
 *   • the journal row — with the dedupe key that makes a repeat impossible,
 *   • the queue row, when the bot is configured and this event is switched on.
 *
 * Returns { ok, queued, duplicate, status, notification, notice }.
 */
export function enqueueNotification(deps, event = {}) {
  const type = String(event.eventType || '').trim()
  if (!type) return { ok: false, error: 'Не вказано тип події' }

  const entityType = String(event.entityType || '').trim()
  const entityId = String(event.entityId || event.orderId || '').trim()
  const dedupeKey = String(event.dedupeKey || '').trim() || journalKey(type, entityId || randomUUID())

  const db = deps.readDb()
  const journal = rowsOf(db, JOURNAL)
  const existing = journal.find((row) => String(row.dedupeKey) === dedupeKey)
  if (existing) {
    // The same operation, seen again: re-processing a payment, a repeated
    // request, a restart. Nothing is written and nothing is sent twice.
    return {
      ok: true,
      queued: false,
      duplicate: true,
      status: existing.status || 'skipped',
      notification: existing,
      noticeId: existing.noticeId || '',
    }
  }

  const settings = settingsOf(db)
  const meta = NOTIFY_EVENTS[type] || {}
  const title = String(event.title || meta.title || 'Подія на сайті').trim()
  const lines = Array.isArray(event.lines) ? event.lines : []
  const given = String(event.text || '').trim()
  const text = given
    ? given
    : [
        `${meta.emoji || '🔔'} ${title}`,
        '',
        ...lines.map((line) => (line === null || line === undefined ? '' : String(line))),
      ].join('\n')

  const createdAt = String(event.createdAt || '').trim() || nowIso()
  const wanted = isWanted(settings, type)
  const ready = isReady(settings)
  const status = !wanted ? 'muted' : ready ? 'queued' : 'skipped'

  const notice = {
    id: randomUUID(),
    type,
    title,
    body: text,
    userId: String(event.userId || ''),
    orderId: String(event.orderId || ''),
    receiptId: String(event.receiptId || ''),
    read: false,
    telegram: status === 'queued' ? 'queued' : status,
    createdAt,
  }

  const journalRow = {
    id: randomUUID(),
    eventType: type,
    dedupeKey,
    entityType,
    entityId,
    userId: notice.userId,
    noticeId: notice.id,
    orderId: notice.orderId,
    receiptId: notice.receiptId,
    title,
    text,
    status,
    attempts: 0,
    telegramMessageId: '',
    lastError: '',
    createdAt,
    sentAt: null,
    updatedAt: createdAt,
  }

  db[NOTICES] = [notice, ...rowsOf(db, NOTICES)].slice(0, NOTICE_KEEP)
  db[JOURNAL] = [journalRow, ...journal].slice(0, JOURNAL_KEEP)

  if (status === 'queued') {
    const queued = {
      id: randomUUID(),
      noticeId: notice.id,
      journalId: journalRow.id,
      dedupeKey,
      eventType: type,
      chatId: settings.adminChatId,
      text,
      orderId: notice.orderId,
      receiptId: notice.receiptId,
      type,
      status: 'queued',
      attempts: 0,
      error: '',
      createdAt,
      sentAt: null,
    }
    db[OUTBOX] = [queued, ...rowsOf(db, OUTBOX)].slice(0, OUTBOX_KEEP)
  }

  deps.writeDb(db)
  return {
    ok: true,
    queued: status === 'queued',
    duplicate: false,
    status,
    reason: status === 'queued' ? '' : status === 'muted' ? 'muted' : notReadyReason(settings),
    notification: journalRow,
    notice,
  }
}

// ===========================================================================
// Delivery
// ===========================================================================

/** In-memory picture of the worker — the panel's status line. */
const state = {
  running: false,
  workerStartedAt: null,
  lastTickAt: null,
  lastSentAt: null,
  lastErrorAt: null,
  lastError: '',
  lastSweepAt: null,
  lastSweepError: '',
  lastBot: null,
  tickMs: DEFAULT_TICK_MS,
  ticks: 0,
  delivered: 0,
  failed: 0,
  timer: null,
  sweepTimer: null,
  selfCheckTimer: null,
  bootCheckTimer: null,
}

const dueAt = (row) => {
  const at = row?.nextAttemptAt ? new Date(row.nextAttemptAt).getTime() : 0
  return Number.isFinite(at) ? at : 0
}

/**
 * Claim the next message that may leave right now. The claim is written before
 * the network call, so two ticks (or a restart) can never send the same row
 * twice. Everything here is synchronous: no request can slip in mid-mutation.
 */
function claimNext(deps, options = {}) {
  const { force = false, resetFailed = false, skip = null } = options
  const db = deps.readDb()
  const settings = settingsOf(db)

  if (!settings.enabled) return { stop: 'disabled', settings }
  if (!settings.botToken) return { stop: 'token-missing', settings }
  if (!settings.adminChatId) return { stop: 'chat-missing', settings }

  const now = Date.now()
  const rows = rowsOf(db, OUTBOX)
  const notices = rowsOf(db, NOTICES)
  const journal = rowsOf(db, JOURNAL)

  let changed = false
  let muted = 0
  let claimed = null
  let claimedType = ''

  const candidates = rows
    .map((row, index) => ({ row, index }))
    .filter(({ row }) => {
      // A message already attempted in this pass is not picked again: one
      // failure must not consume every retry left for it.
      if (skip && skip.has(String(row.id))) return false
      const status = String(row.status || 'queued')
      if (status === 'queued' || status === 'retry' || status === 'sending') return true
      if (status === 'failed' && resetFailed) return true
      return false
    })
    .sort((a, b) => String(a.row.createdAt || '').localeCompare(String(b.row.createdAt || '')))

  for (const { row, index } of candidates) {
    // A row left in `sending` by a crash is picked up again once its claim is
    // old — anything newer may still be in the middle of its request.
    if (row.status === 'sending') {
      const lockedAt = row.lockedAt ? new Date(row.lockedAt).getTime() : 0
      if (lockedAt && now - lockedAt < STALE_SENDING_MS) continue
    }
    if (!force && dueAt(row) > now) continue

    const notice = notices.find((item) => String(item.id) === String(row.noticeId))
    const type = String(notice?.type || row.eventType || row.type || '')

    // Every message belongs to a journal row — including the ones queued by an
    // older version that had no journal. One is created here, so the delivery
    // log is complete from the first send on.
    let jIndex = journalIndexFor(journal, row, notice)
    if (jIndex === -1) {
      journal.unshift({
        id: row.journalId || randomUUID(),
        eventType: type,
        dedupeKey: row.dedupeKey || `notice:${row.noticeId || row.id}`,
        entityType: '',
        entityId: '',
        userId: String(notice?.userId || ''),
        noticeId: String(row.noticeId || ''),
        orderId: String(row.orderId || ''),
        receiptId: String(row.receiptId || ''),
        title: String(notice?.title || ''),
        text: String(row.text || ''),
        status: String(row.status || 'queued'),
        attempts: whole(row.attempts),
        telegramMessageId: '',
        lastError: String(row.error || ''),
        createdAt: String(row.createdAt || nowIso()),
        sentAt: null,
        updatedAt: nowIso(),
      })
      jIndex = 0
      changed = true
    }
    const journalRow = journal[jIndex]

    // The transport-level half of the dedupe promise. The journal is the ledger
    // that decides whether an event was ever announced; if it says "sent", a
    // second queue row for the same event (a replayed notice, a duplicated row
    // from an older version, a manual repeat that was already delivered) is
    // closed here without touching the network. A resend is not blocked by
    // this: requeueMessage and resendAll put the journal back to "queued" first.
    if (String(journalRow.status || '') === 'sent' && row.status !== 'sending') {
      rows[index] = {
        ...row,
        status: 'sent',
        sentAt: row.sentAt || journalRow.sentAt || nowIso(),
        error: '',
        messageId: journalRow.telegramMessageId || row.messageId || '',
        settledAt: nowIso(),
        duplicateOfJournal: true,
      }
      changed = true
      continue
    }

    if (!isWanted(settings, type)) {
      rows[index] = {
        ...row,
        status: 'muted',
        error: 'Цей тип сповіщень вимкнено в налаштуваннях',
        settledAt: nowIso(),
      }
      syncJournal(journal, jIndex, { status: 'muted', lastError: rows[index].error })
      if (notice && String(notice.id) === String(row.noticeId)) notice.telegram = 'muted'
      muted += 1
      changed = true
      continue
    }

    const baseAttempts = resetFailed && row.status === 'failed' ? 0 : whole(row.attempts)
    claimed = {
      ...row,
      journalId: journalRow.id,
      dedupeKey: row.dedupeKey || journalRow.dedupeKey,
      eventType: type,
      attempts: baseAttempts + 1,
      status: 'sending',
      lockedAt: nowIso(),
      lastAttemptAt: nowIso(),
      error: '',
    }
    rows[index] = claimed
    syncJournal(journal, jIndex, {
      status: 'sending',
      attempts: claimed.attempts,
      lastError: '',
    })
    claimedType = type
    changed = true
    break
  }

  if (changed) {
    db[OUTBOX] = rows
    db[NOTICES] = notices
    db[JOURNAL] = journal.slice(0, JOURNAL_KEEP)
    deps.writeDb(db)
  }

  if (claimed) return { row: claimed, settings, noticeType: claimedType, muted }
  return { stop: muted > 0 ? 'muted' : 'nothing-due', settings, muted }
}

/** Write the queue back, newest kept, and the panel's notices with it. */
function saveQueue(deps, db, rows, notices, journal) {
  db[OUTBOX] = rows.slice(0, OUTBOX_KEEP)
  db[NOTICES] = notices.slice(0, NOTICE_KEEP)
  if (journal) db[JOURNAL] = journal.slice(0, JOURNAL_KEEP)
  deps.writeDb(db)
}

/** Write the result of one send back into the queue, the journal and the notice. */
function settle(deps, row, outcome) {
  const db = deps.readDb()
  const rows = rowsOf(db, OUTBOX)
  const index = rows.findIndex((item) => String(item.id) === String(row.id))
  if (index === -1) return 'gone'

  const current = rows[index]
  const attempts = whole(current.attempts)
  const notices = rowsOf(db, NOTICES)
  const notice = notices.find((item) => String(item.id) === String(current.noticeId))
  const journal = rowsOf(db, JOURNAL)
  const jIndex = journalIndexFor(journal, current, notice)
  const settings = settingsOf(db)

  if (outcome.ok) {
    rows[index] = {
      ...current,
      status: 'sent',
      sentAt: nowIso(),
      error: '',
      attached: outcome.attached === true,
      via: outcome.via || 'sendMessage',
      messageId: outcome.messageId ? String(outcome.messageId) : '',
      lockedAt: null,
    }
    syncJournal(journal, jIndex, {
      status: 'sent',
      attempts,
      sentAt: rows[index].sentAt,
      telegramMessageId: rows[index].messageId,
      lastError: '',
    })
    if (notice) notice.telegram = 'sent'
    state.lastSentAt = rows[index].sentAt
    state.delivered += 1
    saveQueue(deps, db, rows, notices, journal)
    return 'sent'
  }

  const error = String(outcome.error || 'Помилка надсилання').slice(0, 400)
  state.lastError = error
  state.lastErrorAt = nowIso()
  logFailure(db, {
    journal: journal[jIndex] || { id: current.journalId, dedupeKey: current.dedupeKey, eventType: current.eventType },
    kind: 'delivery',
    attempt: attempts,
    error,
  })

  if (attempts >= retryPolicy(settings).limit) {
    rows[index] = { ...current, status: 'failed', error, settledAt: nowIso(), lockedAt: null }
    syncJournal(journal, jIndex, { status: 'failed', attempts, lastError: error })
    if (notice) notice.telegram = 'failed'
    state.failed += 1
    saveQueue(deps, db, rows, notices, journal)
    return 'failed'
  }

  const pause = backoffFor(attempts, retryPolicy(settings))
  rows[index] = {
    ...current,
    status: 'retry',
    error,
    nextAttemptAt: new Date(Date.now() + pause).toISOString(),
    lockedAt: null,
  }
  syncJournal(journal, jIndex, {
    status: 'retry',
    attempts,
    lastError: error,
    nextAttemptAt: rows[index].nextAttemptAt,
  })
  if (notice) notice.telegram = 'retry'
  state.failed += 1
  saveQueue(deps, db, rows, notices, journal)
  return 'retry'
}

/** Send one claimed row: the receipt first (when there is one), then the text. */
async function sendRow(deps, row, settings) {
  // The owner's saved chat wins over the one frozen into the row: if the
  // destination changed, new messages must go to the new place.
  const chatId = String(settings.adminChatId || row.chatId || '')
  const text = String(row.text || '').trim() || `${brandName(deps.readDb())}: нове замовлення`
  const receipt = resolveReceipt(deps, row.receiptId, row.orderId)

  if (receipt) {
    const asPhoto = receipt.isImage && receipt.size <= PHOTO_MAX_BYTES
    const method = asPhoto ? 'sendPhoto' : 'sendDocument'
    const field = asPhoto ? 'photo' : 'document'
    const withFile = await callApi(
      settings.botToken,
      method,
      { chat_id: chatId, caption: clip(text, CAPTION_LIMIT) },
      [{ field, buffer: receipt.buffer, name: receipt.name, type: receipt.type }]
    )
    if (withFile.ok) {
      return {
        ok: true,
        via: method,
        attached: true,
        messageId: withFile.result?.message_id,
      }
    }
    // Telegram refused the file — the notice itself still has to arrive.
    const fallback = await callApi(settings.botToken, 'sendMessage', {
      chat_id: chatId,
      text: clip(
        `${text}\n\nКвитанцію (${receipt.name}, ${humanBytes(receipt.size)}) не вдалося прикріпити — відкрийте її в панелі.`,
        MESSAGE_LIMIT
      ),
      disable_web_page_preview: true,
    })
    if (fallback.ok) {
      return {
        ok: true,
        via: 'sendMessage',
        attached: false,
        messageId: fallback.result?.message_id,
      }
    }
    return { ok: false, error: describeFailure(fallback) }
  }

  const sent = await callApi(settings.botToken, 'sendMessage', {
    chat_id: chatId,
    text: clip(text, MESSAGE_LIMIT),
    disable_web_page_preview: true,
  })
  if (sent.ok) return { ok: true, via: 'sendMessage', messageId: sent.result?.message_id }
  return { ok: false, error: describeFailure(sent) }
}

const emptySummary = () => ({
  ok: true,
  sent: 0,
  retried: 0,
  failed: 0,
  muted: 0,
  processed: 0,
  stop: '',
  errors: [],
})

/**
 * Drain the queue. Called by the worker every tick and by the panel's
 * «Надіслати зараз» button. Never runs twice at once.
 */
export async function deliverPending(deps, options = {}) {
  if (state.running) return { ...emptySummary(), ok: false, busy: true }
  state.running = true
  const limit = Math.min(Math.max(whole(options.limit) || BATCH_PER_TICK, 1), 25)
  const summary = emptySummary()
  // One attempt per message per pass: a failing row must not burn through its
  // retries (or its retry limit) inside a single press of «Надіслати зараз».
  const tried = new Set()

  try {
    for (let step = 0; step < limit; step += 1) {
      const claim = claimNext(deps, { ...options, skip: tried })
      if (claim.muted) summary.muted += claim.muted
      if (claim.stop === 'disabled' || claim.stop === 'token-missing' || claim.stop === 'chat-missing') {
        summary.stop = claim.stop
        break
      }
      if (!claim.row) {
        if (claim.stop === 'muted') continue
        summary.stop = claim.stop
        break
      }
      tried.add(String(claim.row.id))

      summary.processed += 1
      let outcome
      try {
        outcome = await sendRow(deps, claim.row, claim.settings)
      } catch (err) {
        outcome = { ok: false, error: String(err?.message || err) }
      }
      const settled = settle(deps, claim.row, outcome)
      if (settled === 'sent') summary.sent += 1
      else if (settled === 'retry') {
        summary.retried += 1
        summary.errors.push(outcome.error || '')
      } else if (settled === 'failed') {
        summary.failed += 1
        summary.errors.push(outcome.error || '')
      }
    }
  } catch (err) {
    summary.ok = false
    summary.errors.push(String(err?.message || err))
    state.lastError = String(err?.message || err)
    state.lastErrorAt = nowIso()
  } finally {
    state.running = false
    state.lastTickAt = nowIso()
    state.ticks += 1
  }

  return summary
}

/** Force everything waiting — including rows that already gave up — out again. */
export async function resendAll(deps) {
  const db = deps.readDb()
  const rows = rowsOf(db, OUTBOX)
  const journal = rowsOf(db, JOURNAL)
  let revived = 0
  db[OUTBOX] = rows.map((row) => {
    if (String(row.status) !== 'failed') return row
    revived += 1
    return { ...row, status: 'retry', attempts: 0, nextAttemptAt: null, error: '', lockedAt: null }
  })
  if (revived) {
    db[JOURNAL] = journal.map((item) =>
      String(item.status) === 'failed'
        ? { ...item, status: 'queued', attempts: 0, lastError: '', updatedAt: nowIso() }
        : item
    )
    deps.writeDb(db)
  }
  const summary = await deliverPending(deps, { force: true, resetFailed: true })
  return { ...summary, revived }
}

/**
 * Re-queue a single message from the panel — by the queue row's id or by the
 * journal row's id (the panel lists the journal).
 */
export function requeueMessage(deps, id) {
  const db = deps.readDb()
  const rows = rowsOf(db, OUTBOX)
  const journal = rowsOf(db, JOURNAL)
  const wanted = String(id || '')
  const index = rows.findIndex(
    (row) =>
      String(row.id) === wanted ||
      String(row.journalId || '') === wanted ||
      String(row.dedupeKey || '') === wanted
  )

  let row = index === -1 ? null : rows[index]
  if (!row) {
    // A journal row that never reached the queue (written while the bot was not
    // configured) can be handed over from the panel too.
    const jRow = journal.find((item) => String(item.id) === wanted || String(item.dedupeKey) === wanted)
    if (!jRow) return null
    const settings = settingsOf(db)
    row = {
      id: randomUUID(),
      noticeId: jRow.noticeId || '',
      journalId: jRow.id,
      dedupeKey: jRow.dedupeKey || '',
      eventType: jRow.eventType || '',
      chatId: settings.adminChatId,
      text: String(jRow.text || ''),
      orderId: jRow.orderId || '',
      receiptId: jRow.receiptId || '',
      type: jRow.eventType || '',
      status: 'queued',
      attempts: 0,
      error: '',
      createdAt: jRow.createdAt || nowIso(),
      sentAt: null,
    }
    db[OUTBOX] = [row, ...rows].slice(0, OUTBOX_KEEP)
  } else {
    rows[index] = {
      ...row,
      status: 'queued',
      attempts: 0,
      error: '',
      nextAttemptAt: null,
      lockedAt: null,
    }
    row = rows[index]
    db[OUTBOX] = rows
  }

  const jIndex = journalIndexFor(journal, row)
  syncJournal(journal, jIndex, { status: 'queued', attempts: 0, lastError: '' })
  db[JOURNAL] = journal.slice(0, JOURNAL_KEEP)
  deps.writeDb(db)
  return row
}

// ===========================================================================
// A new account on the site
// ===========================================================================

/** «12.11.2026, 14:32» in Kyiv time — every date the bot writes looks like this. */
function stamp(value) {
  const date = value ? new Date(value) : new Date()
  if (Number.isNaN(date.getTime())) return ''
  const parts = new Intl.DateTimeFormat('uk-UA', {
    timeZone: 'Europe/Kyiv',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).formatToParts(date)
  const pick = (type) => parts.find((part) => part.type === type)?.value || ''
  return `${pick('day')}.${pick('month')}.${pick('year')}, ${pick('hour')}:${pick('minute')}`
}

/**
 * Someone has just created an account — tell the owner once.
 *
 * The account itself is already written when this is called, so a failure here
 * can never cost the visitor his registration. And it can never be announced
 * twice: the journal's dedupe key is the account's id.
 *
 * The link points at the account's public shop page when one exists, and at its
 * card in the panel otherwise — the owner always gets somewhere he can click.
 */
export function notifyNewUser(deps, { user, baseUrl = '' } = {}) {
  if (!user || !user.id) return { queued: false, duplicate: false }

  const db = deps.readDb()

  // Accounts announced before the journal existed: their notice is still there,
  // so they are not announced again.
  const seen = rowsOf(db, NOTICES).some(
    (notice) =>
      String(notice.type || '') === 'user_registered' &&
      String(notice.userId || '') === String(user.id)
  )
  if (seen) return { queued: false, duplicate: true }

  const base = String(baseUrl || '').replace(/\/+$/, '')

  const nickname = String(user.login || '').trim()
  const fullName = String(user.name || '').trim()
  const who = nickname
    ? `@${nickname}${fullName && fullName !== nickname ? ` (${fullName})` : ''}`
    : fullName || 'без імені'

  // A shop page exists only for an approved seller; at registration it almost
  // never does, and then the panel card is the link that actually works.
  const shop = rowsOf(db, 'sellers').find(
    (row) =>
      String(row.userId || '') === String(user.id) &&
      String(row.status || '') === 'approved' &&
      String(row.slug || '').trim()
  )
  const link = shop
    ? `${base}/seller/${shop.slug}`
    : base
      ? `${base}/admin/users/${user.id}`
      : ''

  const lines = [
    '🆕 На сайті новий користувач — акаунт щойно створено.',
    '',
    `Нікнейм: ${who}`,
    `ID акаунта: ${String(user.id)}`,
    `Дата та час реєстрації: ${stamp(user.createdAt)}`,
  ]
  if (link) lines.push(`Профіль: ${link}`)

  const result = enqueueNotification(deps, {
    eventType: 'user_registered',
    entityType: 'user',
    entityId: String(user.id),
    userId: String(user.id),
    title: 'Новий користувач на сайті',
    text: lines.join('\n'),
    dedupeKey: `user_registered:${user.id}`,
    createdAt: user.createdAt,
  })

  return {
    queued: result.queued === true,
    duplicate: result.duplicate === true,
    status: result.status || '',
    notice: result.notice || null,
  }
}

/**
 * «Надіслати пропущені» — the notices that arrived before the bot worked.
 *
 * Every event is always written into the panel, but a Telegram message can only
 * be queued once the token (environment) and a chat exist. So everything that
 * happened while the owner was still setting the bot up sits as `skipped`:
 * honest, but invisible on his phone. This hands those notices to the queue —
 * once, and only while their event type is switched on right now, so a muted
 * kind is never resurrected behind the owner's back.
 *
 * At most REPLAY_LIMIT messages per press: a shop that took twenty orders before
 * setup should not get twenty push notifications in one second. The rest stay
 * waiting for the next press, and the answer says how many are left.
 */
export function replaySkipped(deps) {
  const db = deps.readDb()
  const settings = settingsOf(db)
  if (!isReady(settings)) return { queued: 0, remaining: 0, reason: 'not-ready' }

  const notices = rowsOf(db, NOTICES)
  const outbox = rowsOf(db, OUTBOX)
  const journal = rowsOf(db, JOURNAL)
  const claimed = new Set(outbox.map((row) => String(row.noticeId || '')).filter(Boolean))

  const eligible = notices.filter((notice) => {
    // Only announced events: a notice of another kind (moderation, a chat flag)
    // has no place on the owner's phone and was never meant for it.
    if (!EVENT_FLAG[String(notice.type || '')]) return false
    if (String(notice.telegram || 'skipped') !== 'skipped') return false
    if (claimed.has(String(notice.id))) return false
    if (!isWanted(settings, notice.type)) return false
    return Boolean(String(notice.body || notice.title || '').trim())
  })
  if (!eligible.length) return { queued: 0, remaining: 0 }

  const fresh = eligible.slice(0, REPLAY_LIMIT).map((notice) => {
    notice.telegram = 'queued'

    // The journal row follows the notice: the same key, the same wording, so a
    // replayed notice can never turn into a second copy later.
    let jIndex = journal.findIndex((item) => String(item.noticeId) === String(notice.id))
    if (jIndex === -1) {
      journal.unshift({
        id: randomUUID(),
        eventType: String(notice.type || ''),
        dedupeKey: `notice:${notice.id}`,
        entityType: '',
        entityId: '',
        userId: String(notice.userId || ''),
        noticeId: String(notice.id),
        orderId: String(notice.orderId || ''),
        receiptId: String(notice.receiptId || ''),
        title: String(notice.title || ''),
        text: String(notice.body || notice.title || ''),
        status: 'queued',
        attempts: 0,
        telegramMessageId: '',
        lastError: '',
        createdAt: notice.createdAt || nowIso(),
        sentAt: null,
        updatedAt: nowIso(),
      })
      jIndex = 0
    } else {
      syncJournal(journal, jIndex, { status: 'queued', attempts: 0, lastError: '' })
    }

    return {
      id: randomUUID(),
      noticeId: notice.id,
      journalId: journal[jIndex].id,
      dedupeKey: journal[jIndex].dedupeKey,
      eventType: String(notice.type || ''),
      chatId: settings.adminChatId,
      text: String(notice.body || notice.title || '').trim(),
      orderId: String(notice.orderId || ''),
      receiptId: String(notice.receiptId || ''),
      type: String(notice.type || ''),
      status: 'queued',
      attempts: 0,
      error: '',
      createdAt: notice.createdAt || nowIso(),
      sentAt: null,
      replayed: true,
    }
  })

  db[OUTBOX] = [...fresh, ...outbox].slice(0, OUTBOX_KEEP)
  db[NOTICES] = notices
  db[JOURNAL] = journal.slice(0, JOURNAL_KEEP)
  deps.writeDb(db)
  return { queued: fresh.length, remaining: Math.max(0, eligible.length - fresh.length) }
}

// ===========================================================================
// What the panel reads
// ===========================================================================

/** Counters and the last few attempts, without any secret in the payload. */
export function telegramStatus(deps) {
  const db = deps.readDb()
  const settings = settingsOf(db)
  const rows = rowsOf(db, OUTBOX)
  const journal = rowsOf(db, JOURNAL)

  const counts = { queued: 0, retry: 0, sending: 0, sent: 0, failed: 0, muted: 0 }
  for (const row of rows) {
    const status = String(row.status || 'queued')
    if (counts[status] === undefined) counts[status] = 0
    counts[status] += 1
  }

  const journalCounts = { queued: 0, sending: 0, retry: 0, sent: 0, failed: 0, muted: 0, skipped: 0 }
  for (const row of journal) {
    const status = String(row.status || 'skipped')
    if (journalCounts[status] === undefined) journalCounts[status] = 0
    journalCounts[status] += 1
  }

  const sorted = [...rows].sort((a, b) =>
    String(b.lastAttemptAt || b.createdAt || '').localeCompare(String(a.lastAttemptAt || a.createdAt || ''))
  )
  const lastSent = sorted.find((row) => row.status === 'sent') || null
  const lastProblem = sorted.find((row) => row.status === 'failed' || row.status === 'retry') || null
  const notices = rowsOf(db, NOTICES)
  const typeOf = (row) => {
    if (!row) return ''
    const notice = notices.find((item) => String(item.id) === String(row.noticeId))
    return String(notice?.type || row.eventType || row.type || '')
  }

  // Notices that were written while the bot could not send — the owner can hand
  // them to the queue with one press once the token is in place.
  const queuedNotices = new Set(rows.map((row) => String(row.noticeId || '')).filter(Boolean))
  const skipped = notices.filter(
    (notice) =>
      Boolean(EVENT_FLAG[String(notice.type || '')]) &&
      String(notice.telegram || 'skipped') === 'skipped' &&
      !queuedNotices.has(String(notice.id)) &&
      isWanted(settings, notice.type) &&
      Boolean(String(notice.body || notice.title || '').trim())
  ).length

  const trim = (row) =>
    row
      ? {
          id: row.id,
          noticeId: row.noticeId || '',
          journalId: row.journalId || '',
          dedupeKey: row.dedupeKey || '',
          type: typeOf(row),
          status: row.status || 'queued',
          text: clip(String(row.text || ''), 220),
          attempts: whole(row.attempts),
          error: String(row.error || ''),
          orderId: row.orderId || '',
          receiptId: row.receiptId || '',
          attached: row.attached === true,
          createdAt: row.createdAt || '',
          sentAt: row.sentAt || '',
          nextAttemptAt: row.nextAttemptAt || '',
        }
      : null

  const lastCheckAt = settings.lastCheckAt

  return {
    settings: safeSettings(settings),
    ready: isReady(settings),
    reason: notReadyReason(settings),
    queue: {
      ...counts,
      waiting: counts.queued + counts.retry + counts.sending,
      skipped,
      total: rows.length,
    },
    journal: { ...journalCounts, total: journal.length },
    retry: retryPolicy(settings),
    lastSent: trim(lastSent),
    lastProblem: trim(lastProblem),
    recent: sorted.slice(0, 10).map(trim),
    recentErrors: notificationErrors(deps, { limit: 10 }),
    lastCheck: lastCheckAt ? { at: lastCheckAt, ok: settings.lastCheckOk === true } : null,
    // The real verdict of the last getMe call, stored on the server so it
    // outlives a restart. Never a guess.
    health: telegramHealthOf(db),
    // The server's own answer to «чи все на місці?» — the same check it runs
    // after every start and then on its own clock. `null` means it has not run
    // yet in this installation.
    selfCheck: selfCheckOf(db),
    // What the check verifies, so the panel draws the list the server judges —
    // never a second, hand-kept copy that could drift away from the code.
    requiredEvents: REQUIRED_EVENTS,
    nextSelfCheck: selfCheckDue(db).waitMs,
    runtime: {
      running: state.running,
      workerStartedAt: state.workerStartedAt,
      lastTickAt: state.lastTickAt,
      lastSentAt: state.lastSentAt,
      lastError: state.lastError,
      lastErrorAt: state.lastErrorAt,
      lastSweepAt: state.lastSweepAt,
      lastSweepError: state.lastSweepError,
      delivered: state.delivered,
      failed: state.failed,
      ticks: state.ticks,
      intervalMs: state.tickMs,
      apiBase: API_BASE.replace(/^https?:\/\//, ''),
      bot: state.lastBot,
    },
  }
}

// ===========================================================================
// Routes — the panel checks the bot, sends a test, drains the queue
// ===========================================================================

function auditLine(deps, { action, details }) {
  const db = deps.readDb()
  const row = {
    id: randomUUID(),
    actorId: 'admin',
    actorRole: 'admin',
    action: String(action || ''),
    entity: 'telegramSettings',
    entityId: 'telegram',
    details: String(details || '').slice(0, 2000),
    createdAt: nowIso(),
  }
  db[AUDIT] = [row, ...rowsOf(db, AUDIT)].slice(0, 3000)
  deps.writeDb(db)
  return row
}

const noLimiter = () => (_req, _res, next) => next()

const TOKEN_HINT =
  'Токен бота вставляють у панелі «Telegram-бот», у полі «Токен бота» (або задають змінною середовища сервера)'

/**
 * Mounts the bot's own endpoints. They are admin-only and live on their own
 * paths, so they never collide with the tariff settings routes.
 *
 *   GET  /api/admin/telegram                     status, counters, recent sends
 *   GET  /api/admin/telegram/log                 the journal (delivery log)
 *   GET  /api/admin/telegram/errors              the last failures
 *   POST /api/admin/telegram/test                «Перевірити з’єднання»
 *   POST /api/admin/telegram/chats               «Дізнатися мій Telegram ID»
 *   POST /api/admin/telegram/flush               «Надіслати зараз» (revives failures)
 *   POST /api/admin/telegram/resend  { id }      repeat one message
 *   POST /api/admin/telegram/replay-skipped      «Надіслати пропущені»
 *   POST /api/admin/telegram/token   { token }   save the token pasted in the panel
 *
 * The stored switches and the chat id are read and saved by the panel through
 * /api/admin/telegram-settings (server-tariff-routes.js). The TOKEN has its own
 * route (below) because it must never travel back to the browser, and because
 * saving one is the moment to ask Telegram whether it is even good.
 */
export function registerTelegramRoutes(app, deps) {
  const limiter = typeof deps.limiter === 'function' ? deps.limiter : noLimiter
  const adminOnly = (req, res) => {
    if (deps.isAuthed(req)) return true
    res.status(401).json({ error: 'Unauthorized' })
    return false
  }

  // Everything the panel needs to draw the Telegram block.
  const statusRoute = (req, res) => {
    if (!adminOnly(req, res)) return
    res.set('Cache-Control', 'no-store')
    res.json(telegramStatus(deps))
  }
  app.get(['/api/admin/telegram', '/api/admin/telegram/status', '/api/admin/telegram-status'], statusRoute)

  // ── The token, pasted by the owner ──────────────────────────────────────
  //
  // The owner has no terminal: a token he cannot put anywhere is a bot that
  // never speaks. This route is where he pastes it. Three rules make that safe:
  //
  //   • it is written to the SERVER's database (a private collection behind the
  //     admin login; the generic API strips the field from every read), so it
  //     never enters the site bundle or a browser's memory;
  //   • the answer carries only `••••1234` — the panel can prove it is set
  //     without ever being able to read it back;
  //   • the token is checked against Telegram right away (`getMe`), so a wrong
  //     or truncated paste is answered with a sentence, not with silence.
  //
  // POST { token: '123456789:AA…' }  → save + verify
  // POST { clear: true }             → remove the stored token
  const tokenRoute = async (req, res) => {
    if (!adminOnly(req, res)) return
    res.set('Cache-Control', 'no-store')
    const body = req.body || {}

    if (body.clear === true) {
      patchSettings(deps, { clearToken: true })
      auditLine(deps, { action: 'telegram_token_removed', details: 'токен бота видалено з панелі' })
      return res.json({
        ok: true,
        cleared: true,
        message: 'Токен видалено. Бот не надсилатиме повідомлень, доки не вставити новий.',
        settings: safeSettings(settingsOf(deps.readDb())),
      })
    }

    const token = normalizeBotToken(body.token)
    if (!token) {
      return res.status(400).json({
        error:
          'Це не схоже на токен бота. Токен виглядає так: 123456789:AAH… — скопіюйте рядок із @BotFather повністю, без пробілів.',
      })
    }

    // Saved first, verified second: Telegram being unreachable from the server
    // must not throw away the token the owner just pasted. If the check fails,
    // the answer says so (`verified: false`) and the panel shows the reason —
    // the same message the queue will report later anyway.
    patchSettings(deps, { botToken: token })
    const me = await callApi(token, 'getMe')

    if (!me.ok) {
      state.lastError = me.error
      state.lastErrorAt = nowIso()
      recordHealth(deps, { ok: false, status: 'token-rejected', error: me.error })
      auditLine(deps, {
        action: 'telegram_token_saved',
        details: `токен збережено в панелі, перевірка не пройдена: ${me.description || me.error}`,
      })
      return res.json({
        ok: true,
        verified: false,
        warning: me.error,
        detail: me.description || '',
        message: `Токен збережено, але Telegram його не підтвердив: ${me.error}`,
        settings: safeSettings(settingsOf(deps.readDb())),
      })
    }

    const bot = botInfo(me.result)
    state.lastBot = bot
    recordHealth(deps, { ok: true, status: 'ok', bot })
    auditLine(deps, {
      action: 'telegram_token_saved',
      details: `токен збережено в панелі, бот ${bot.username || bot.name}`,
    })

    const fresh = settingsOf(deps.readDb())
    // Everything that waited for a token leaves now — the owner should not have
    // to wonder whether the queue woke up.
    if (fresh.enabled && fresh.adminChatId) {
      deliverPending(deps, { limit: 5 }).catch((err) => {
        console.error('[telegram] delivery after saving the token failed:', err?.message || err)
      })
    }

    res.json({
      ok: true,
      verified: true,
      bot,
      message: fresh.adminChatId
        ? `Токен збережено. Бот ${bot.username || bot.name} відповів — натисніть «Перевірити з’єднання», щоб отримати тестове повідомлення.`
        : `Токен збережено. Бот ${bot.username || bot.name} відповів — тепер натисніть «Дізнатися мій ID» і збережіть свій Telegram ID.`,
      settings: safeSettings(settingsOf(deps.readDb())),
    })
  }
  app.post(
    ['/api/admin/telegram/token', '/api/admin/telegram/token-save'],
    limiter({ name: 'telegram-token', limit: 20, windowMs: 10 * 60 * 1000 }),
    tokenRoute
  )

  // The real health check. GET only reports what the last check found; POST asks
  // Telegram again (getMe) and stores the verdict. `sendTest: true` adds one
  // real message — that is the only way to prove the CHAT works, and it is
  // never done on its own.
  const healthRoute = async (req, res) => {
    if (!adminOnly(req, res)) return
    res.set('Cache-Control', 'no-store')
    if (req.method === 'GET') return res.json({ ok: true, health: telegramHealthOf(deps.readDb()) })
    const result = await checkTelegramHealth(deps, { sendTest: req.body?.sendTest === true })
    auditLine(deps, {
      action: result.ok ? 'telegram_health_ok' : 'telegram_health_failed',
      details: `${result.status}${result.error ? `: ${result.error}` : ''}`,
    })
    res.status(result.ok ? 200 : 502).json(result)
  }
  app.get('/api/admin/telegram/health', healthRoute)
  app.post(
    '/api/admin/telegram/health',
    limiter({ name: 'telegram-health', limit: 20, windowMs: 10 * 60 * 1000 }),
    healthRoute
  )

  // The self-check. GET reports the last stored verdict (the one the server
  // reached by itself after the start); POST runs the whole check again right
  // now — settings, switch, token, chat, the six events, the transport and the
  // sender — and stores the result. It never switches the integration off.
  const selfCheckRoute = async (req, res) => {
    if (!adminOnly(req, res)) return
    res.set('Cache-Control', 'no-store')
    if (req.method === 'GET') return res.json({ ok: true, selfCheck: selfCheckOf(deps.readDb()) })
    const result = await runSelfCheck(deps, { live: true, source: 'manual' })
    auditLine(deps, {
      action: result.ok ? 'telegram_self_check_ok' : 'telegram_self_check_failed',
      details: result.summary,
    })
    res.json(result)
  }
  app.get('/api/admin/telegram/self-check', selfCheckRoute)
  app.post(
    '/api/admin/telegram/self-check',
    limiter({ name: 'telegram-self-check', limit: 30, windowMs: 10 * 60 * 1000 }),
    selfCheckRoute
  )

  // The delivery log: one row per event the site ever announced, with the
  // dedupe key, the attempt count, the last error and Telegram's message id.
  app.get('/api/admin/telegram/log', (req, res) => {    if (!adminOnly(req, res)) return
    res.set('Cache-Control', 'no-store')
    res.json(
      notificationJournal(deps, {
        limit: req.query?.limit,
        status: req.query?.status,
        eventType: req.query?.eventType,
      })
    )
  })

  // Failures, kept apart from the queue so they survive a resend.
  app.get('/api/admin/telegram/errors', (req, res) => {
    if (!adminOnly(req, res)) return
    res.set('Cache-Control', 'no-store')
    res.json({ rows: notificationErrors(deps, { limit: req.query?.limit }) })
  })

  // «Перевірити з’єднання»: asks Telegram who the bot is and sends one real
  // message, so the owner learns about a bad token in the panel, not from a
  // missed order.
  const testRoute = async (req, res) => {
    if (!adminOnly(req, res)) return

    const db = deps.readDb()
    const settings = settingsOf(db)
    if (!settings.botToken) {
      return res.status(400).json({
        error: `Токен бота не задано. ${TOKEN_HINT}`,
        settings: safeSettings(settings),
        tokenEnvName: TOKEN_ENV,
      })
    }
    if (!settings.adminChatId) {
      return res.status(400).json({
        error: 'Вкажіть Telegram ID адміністратора — кому надсилати сповіщення',
        settings: safeSettings(settings),
      })
    }

    const me = await callApi(settings.botToken, 'getMe')
    if (!me.ok) {
      state.lastError = me.error
      state.lastErrorAt = nowIso()
      recordHealth(deps, { ok: false, status: 'token-rejected', error: me.error })
      const failedDb = deps.readDb()
      logFailure(failedDb, { journal: { eventType: 'connection_test' }, kind: 'test', error: me.error })
      deps.writeDb(failedDb)
      auditLine(deps, { action: 'telegram_test_failed', details: `Токен перевірено: ${me.description}` })
      return res.status(502).json({
        ok: false,
        error: me.error,
        detail: me.description,
        settings: safeSettings(settingsOf(deps.readDb())),
      })
    }

    state.lastBot = botInfo(me.result)
    const brand = brandName(db)
    // Two test messages, one endpoint.
    //
    // `mode: 'ping'` — the panel's «Надіслати тестове повідомлення адміністратору»:
    // one short line that says only whether the bot can reach the phone.
    //
    // No mode — «Перевірити з’єднання»: the longer report with the bot's name and
    // the list of events that will arrive here.
    const ping = String(req.body?.mode || '') === 'ping'
    const text = ping
      ? `Тестове повідомлення ${brand.toUpperCase()}. Telegram-бот успішно працює`
      : [
          `✅ ${brand.toUpperCase()} — Telegram підключено`,
          '',
          `Бот: ${botInfo(me.result).username || botInfo(me.result).name}`,
          `Час перевірки: ${new Date().toLocaleString('uk-UA', { timeZone: 'Europe/Kyiv' })}`,
          '',
          'Сюди будуть приходити нові замовлення тарифів, квитанції на перевірку,',
          'підтвердження оплат і завершення терміну дії тарифів.',
        ].join('\n')

    const sent = await callApi(settings.botToken, 'sendMessage', {
      chat_id: settings.adminChatId,
      text,
      disable_web_page_preview: true,
    })
    if (!sent.ok) {
      state.lastError = sent.error
      state.lastErrorAt = nowIso()
      recordHealth(deps, {
        ok: false,
        status: 'chat-unreachable',
        error: describeFailure(sent),
        bot: botInfo(me.result),
      })
      const failDb = deps.readDb()
      logFailure(failDb, { journal: { eventType: 'connection_test' }, kind: 'test', error: sent.error })
      deps.writeDb(failDb)
      auditLine(deps, {
        action: 'telegram_test_failed',
        details: `Бот ${botInfo(me.result).username}, чат ${settings.adminChatId}: ${sent.description}`,
      })
      return res.status(502).json({
        ok: false,
        error: describeFailure(sent),
        detail: sent.description,
        bot: botInfo(me.result),
        settings: safeSettings(settingsOf(deps.readDb())),
      })
    }

    state.lastSentAt = nowIso()
    recordHealth(deps, { ok: true, status: 'ok', bot: botInfo(me.result) })
    auditLine(deps, {
      action: 'telegram_test_sent',
      details: `${ping ? 'Коротке тестове повідомлення' : 'Тестове повідомлення'} надіслано в чат ${settings.adminChatId}`,
    })
    res.json({
      ok: true,
      message: ping
        ? `Тестове повідомлення надіслано на Telegram ID ${settings.adminChatId} — перевірте Telegram`
        : 'Тестове повідомлення надіслано — перевірте Telegram',
      text,
      bot: botInfo(me.result),
      settings: safeSettings(settingsOf(deps.readDb())),
      status: telegramStatus(deps),
    })
  }
  app.post(
    ['/api/admin/telegram/test', '/api/admin/telegram-test'],
    limiter({ name: 'telegram-test', limit: 10, windowMs: 10 * 60 * 1000 }),
    testRoute
  )

  // «Надіслати зараз»: drain everything waiting, including rows that gave up.
  const flushRoute = async (req, res) => {
    if (!adminOnly(req, res)) return
    const settings = settingsOf(deps.readDb())
    if (!isReady(settings)) {
      return res.status(400).json({
        error:
          notReadyReason(settings) === 'token-missing'
            ? `Токен бота не задано. ${TOKEN_HINT}`
            : 'Спочатку увімкніть сповіщення та вкажіть Telegram ID адміністратора',
        settings: safeSettings(settings),
      })
    }
    const summary =
      req.body?.all === false
        ? await deliverPending(deps, { force: true })
        : await resendAll(deps)
    if (summary.sent) {
      auditLine(deps, {
        action: 'telegram_queue_flushed',
        details: `Надіслано ${summary.sent} сповіщень, у черзі залишилось ${telegramStatus(deps).queue.waiting}`,
      })
    }
    res.json({ ...summary, status: telegramStatus(deps) })
  }
  app.post(
    ['/api/admin/telegram/flush', '/api/admin/telegram-flush'],
    limiter({ name: 'telegram-flush', limit: 20, windowMs: 10 * 60 * 1000 }),
    flushRoute
  )

  // Repeat one message the owner is looking at.
  app.post('/api/admin/telegram/resend', (req, res) => {
    if (!adminOnly(req, res)) return
    const id = String(req.body?.id || '')
    if (!id) return res.status(400).json({ error: 'Не вказано повідомлення' })
    const row = requeueMessage(deps, id)
    if (!row) return res.status(404).json({ error: 'Повідомлення не знайдено' })
    auditLine(deps, { action: 'telegram_message_requeued', details: `Повідомлення ${id}` })
    res.json({ row, status: telegramStatus(deps) })
  })

  // «Надіслати пропущені»: everything that happened before the bot was set up.
  const replayRoute = async (req, res) => {
    if (!adminOnly(req, res)) return
    const settings = settingsOf(deps.readDb())
    if (!isReady(settings)) {
      return res.status(400).json({
        error:
          notReadyReason(settings) === 'token-missing'
            ? `Токен бота не задано. ${TOKEN_HINT}`
            : 'Спочатку увімкніть сповіщення та вкажіть Telegram ID адміністратора',
        settings: safeSettings(settings),
      })
    }
    const replayed = replaySkipped(deps)
    if (replayed.reason === 'not-ready') {
      return res.status(400).json({ error: 'Бот ще не налаштований', ...replayed })
    }
    const summary = replayed.queued ? await deliverPending(deps, { force: true }) : null
    if (replayed.queued) {
      auditLine(deps, {
        action: 'telegram_skipped_replayed',
        details: `Поставлено в чергу ${replayed.queued}, надіслано ${summary?.sent || 0}, залишилось ${replayed.remaining}`,
      })
    }
    res.json({ ...replayed, summary, status: telegramStatus(deps) })
  }
  app.post(
    ['/api/admin/telegram/replay-skipped', '/api/admin/telegram-replay-skipped'],
    limiter({ name: 'telegram-replay', limit: 20, windowMs: 10 * 60 * 1000 }),
    replayRoute
  )

  // «Дізнатися мій Telegram ID»: reads the updates of the bot, so the owner
  // does not have to hunt for the number in a third-party app. It only works
  // while no webhook is set — which is exactly this bot's setup.
  const chatsRoute = async (req, res) => {
    if (!adminOnly(req, res)) return
    const settings = settingsOf(deps.readDb())
    if (!settings.botToken) {
      return res.status(400).json({ error: `Токен бота не задано. ${TOKEN_HINT}` })
    }

    const me = await callApi(settings.botToken, 'getMe')
    if (!me.ok) return res.status(502).json({ ok: false, error: me.error, detail: me.description })

    const updates = await callApi(settings.botToken, 'getUpdates', { limit: 100, timeout: 0 })
    if (!updates.ok) {
      return res.status(502).json({
        ok: false,
        error: describeFailure(updates),
        detail: updates.description,
        bot: botInfo(me.result),
      })
    }

    const seen = new Map()
    for (const update of Array.isArray(updates.result) ? updates.result : []) {
      const message = update.message || update.channel_post || update.edited_message || null
      if (!message || !message.chat) continue
      const chat = message.chat
      const title =
        chat.title ||
        [chat.first_name, chat.last_name].filter(Boolean).join(' ') ||
        chat.username ||
        'Без назви'
      const row = {
        id: String(chat.id),
        title,
        username: chat.username ? `@${chat.username}` : '',
        type: String(chat.type || ''),
        lastMessageAt: message.date ? new Date(message.date * 1000).toISOString() : '',
      }
      seen.set(row.id, { ...(seen.get(row.id) || {}), ...row })
    }

    const chats = [...seen.values()].sort((a, b) =>
      String(b.lastMessageAt || '').localeCompare(String(a.lastMessageAt || ''))
    )
    res.json({
      ok: true,
      bot: botInfo(me.result),
      chats,
      hint: chats.length
        ? 'Натисніть на свій чат, щоб підставити ID у налаштування'
        : 'Напишіть своєму боту будь-яке повідомлення в Telegram (або /start), а потім натисніть «Оновити»',
    })
  }
  app.post(
    ['/api/admin/telegram/chats', '/api/admin/telegram-chats'],
    limiter({ name: 'telegram-chats', limit: 20, windowMs: 10 * 60 * 1000 }),
    chatsRoute
  )
}

// ===========================================================================
// The worker
// ===========================================================================

/** Let the tariff clock run without a visitor: expired packages must be noticed. */
function sweepNow(deps) {
  if (typeof deps.sweep !== 'function') return false
  try {
    const db = deps.readDb()
    const changed = deps.sweep(db)
    if (changed) deps.writeDb(db)
    state.lastSweepAt = nowIso()
    state.lastSweepError = ''
    return Boolean(changed)
  } catch (err) {
    state.lastSweepAt = nowIso()
    state.lastSweepError = String(err?.message || err)
    console.error('[telegram] tariff sweep failed:', state.lastSweepError)
    return false
  }
}

/**
 * Start the background sender. Idempotent: a second call (or a hot reload)
 * does not create a second timer.
 *
 * Two clocks are started here, and they are deliberately independent:
 *   • the sender drains the outbox — it needs a token, so it can be switched off;
 *   • the sweep closes expired packages — it needs nothing but a clock, and a
 *     shop that never touches Telegram must still see a package end on time.
 */
export function startTelegramWorker(deps, options = {}) {
  if (state.timer || state.sweepTimer || state.selfCheckTimer || state.bootCheckTimer) {
    return { started: false, reason: 'already-running', startedAt: state.workerStartedAt }
  }

  // The settings row is guaranteed to exist before anything else looks at it —
  // with every switch ON and the bot ON, and without ever touching a row the
  // owner already saved. A missing row after a repair script is therefore not a
  // silent "notifications off".
  try {
    ensureTelegramSettings(deps)
  } catch (err) {
    console.error('[telegram] could not ensure settings row:', err?.message || err)
  }

  const deliveryOff = process.env.TELEGRAM_DISABLE === '1'
  const tickMs = Math.max(5_000, Number(options.tickMs) || DEFAULT_TICK_MS)
  const sweepMs = Math.max(60_000, Number(options.sweepMs) || DEFAULT_SWEEP_MS)
  state.workerStartedAt = nowIso()
  state.tickMs = tickMs

  const readSettings = () => {
    try {
      return settingsOf(deps.readDb())
    } catch {
      return null
    }
  }

  const tick = async () => {
    if (state.running) return
    const settings = readSettings()
    if (!settings) return
    if (!isReady(settings)) return // everything keeps waiting in the panel
    const summary = await deliverPending(deps)
    if (summary.sent) console.log(`[telegram] sent ${summary.sent} notification(s)`)
    if (summary.failed && summary.errors.length) {
      console.warn(`[telegram] delivery problem: ${summary.errors[summary.errors.length - 1]}`)
    }
  }

  if (deliveryOff) {
    console.log('[telegram] sending disabled by TELEGRAM_DISABLE=1 — the tariff clock still runs')
  } else {
    state.timer = setInterval(() => {
      tick().catch((err) => console.error('[telegram] tick failed:', err))
    }, tickMs)
    if (typeof state.timer.unref === 'function') state.timer.unref()
  }

  if (typeof deps.sweep === 'function') {
    state.sweepTimer = setInterval(() => sweepNow(deps), sweepMs)
    if (typeof state.sweepTimer.unref === 'function') state.sweepTimer.unref()
    // A package that ended while the server was down is swept on boot, before
    // the first delivery tick, so its notification is in the queue already.
    sweepNow(deps)
  }

  // -------------------------------------------------------------------------
  // The self-check clock
  // -------------------------------------------------------------------------
  //
  // One timer, two moods: while everything works it runs the check every half
  // hour; while something is wrong it retries after 3, 6, 12 … minutes (capped
  // at half an hour), so a lost connection is restored by the server itself and
  // the owner never has to discover the outage by accident. `selfCheckDue`
  // holds the pause, so a restart cannot make it hammer the Bot API.
  if (!deliveryOff) {
    state.selfCheckTimer = setInterval(() => {
      let due = { due: false }
      let previously = null
      try {
        const snapshot = deps.readDb()
        previously = selfCheckOf(snapshot)
        due = selfCheckDue(snapshot)
      } catch {
        return
      }
      if (!due.due) return
      runSelfCheck(deps, {
        live: true,
        source: previously && previously.ok === false && previously.at ? 'auto-recovery' : 'periodic',
      }).catch((err) => console.error('[telegram] self-check failed:', err?.message || err))
    }, SELF_CHECK_POLL_MS)
    if (typeof state.selfCheckTimer.unref === 'function') state.selfCheckTimer.unref()
  }

  const settings = readSettings()
  if (deliveryOff) {
    return { started: true, startedAt: state.workerStartedAt, tickMs, sweepMs, delivery: 'disabled-by-env' }
  }
  if (settings && isReady(settings)) {
    console.log('[telegram] worker running — notifications go to the owner’s chat')
    setTimeout(() => {
      tick().catch((err) => console.error('[telegram] first tick failed:', err))
    }, 1_500)
  } else {
    const reason = settings ? notReadyReason(settings) : 'unknown'
    if (reason === 'token-missing') {
      console.log(
        `[telegram] worker idle — ${TOKEN_ENV} is not set. Notifications stay in the panel until the token is in the environment.`
      )
    } else {
      console.log('[telegram] worker idle — bot not configured, notifications stay in the panel')
    }
  }

  // ONE automatic check right after every start.
  //
  // This is what an update of the site looks like from here: the process is
  // new, so the integration is PROVED again instead of being assumed. It runs
  // whether or not the bot is configured — a shop that never connected one gets
  // a complete list of what is missing rather than an empty card — and it never
  // switches anything off: a failure is written down, the queue keeps waiting
  // and the next check comes by itself.
  state.bootCheckTimer = setTimeout(() => {
    state.bootCheckTimer = null
    runSelfCheck(deps, { live: true, source: 'boot' }).catch((err) =>
      console.error('[telegram] start-up self-check failed:', err?.message || err)
    )
  }, 3_000)
  if (typeof state.bootCheckTimer.unref === 'function') state.bootCheckTimer.unref()

  return { started: true, startedAt: state.workerStartedAt, tickMs, sweepMs }
}

/** Stop every timer (used by the server's own checks and by tests). */
export function stopTelegramWorker() {
  if (state.timer) clearInterval(state.timer)
  if (state.sweepTimer) clearInterval(state.sweepTimer)
  if (state.selfCheckTimer) clearInterval(state.selfCheckTimer)
  if (state.bootCheckTimer) clearTimeout(state.bootCheckTimer)
  state.timer = null
  state.sweepTimer = null
  state.selfCheckTimer = null
  state.bootCheckTimer = null
  state.workerStartedAt = null
}

/** For the seed script and the automated check. */
export const TELEGRAM_COLLECTIONS = { SETTINGS, OUTBOX, NOTICES, JOURNAL, ERRORS, RECEIPTS, AUDIT }
export const TELEGRAM_ENV = { TOKEN: TOKEN_ENV, CHAT: CHAT_ENV }
export { describeFailure as describeTelegramFailure, callApi as callTelegramApi }
