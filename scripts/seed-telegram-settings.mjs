// Prepares everything the Telegram bot needs — once, and without a secret.
//
// What it does:
//   • creates `telegramSettings[0]` with the notifications switched ON and every
//     kind of event switched on, so the panel opens with a clean, honest form
//     instead of missing keys — and an update or a repair never silences the
//     bot behind the owner's back;
//   • makes sure the collections the bot works with are admin-only and are
//     never part of the public REST surface;
//   • REMOVES a bot token left in the database by an older version. The token
//     lives only in the TELEGRAM_BOT_TOKEN environment variable now: a secret in
//     db.json travels with every backup and every copy of the project.
//
// It never overwrites a chat id, a switch or a retry policy the owner saved.
// Idempotent: running it twice changes nothing the second time.
import { readFileSync, writeFileSync } from 'fs'
import { fileURLToPath } from 'url'
import { dirname, join } from 'path'

const __dirname = dirname(fileURLToPath(import.meta.url))
const DB_PATH = join(__dirname, '..', 'db.json')
const CONFIG_PATH = join(__dirname, '..', 'admin.config.json')

const DEFAULTS = {
  id: 'telegram',
  // Notifications are ON from the very first boot — the owner's rule. The bot
  // still cannot send anything until TELEGRAM_BOT_TOKEN is in the environment
  // and a chat id is saved, so «увімкнено» here never promises a message that
  // could not exist: it means nothing switches this integration off by default.
  enabled: true,
  adminChatId: '',
  // The six business events of this stage, each with its own switch.
  notifyOnVip: true,
  notifyOnTop: true,
  notifyOnBoost: true,
  notifyOnTopup: true,
  notifyOnRegistration: true,
  notifyOnBanner: true,
  // The tariff pipeline that came before them — unchanged.
  notifyOnOrder: true,
  notifyOnReceipt: true,
  notifyOnApprove: true,
  notifyOnReject: true,
  notifyOnExpiry: true,
  // Six attempts, first pause one minute — the panel can change both.
  retryLimit: 6,
  retryBackoffMs: 60000,
}

// Things the bot needs but must never hand to a browser.
const PRIVATE_COLLECTIONS = [
  'telegramSettings',
  'telegramOutbox',
  'telegramNotification',
  'telegramErrorLog',
  'adminNotifications',
]

const db = JSON.parse(readFileSync(DB_PATH, 'utf8'))
const changes = []

if (!Array.isArray(db.telegramSettings)) {
  db.telegramSettings = []
  changes.push('створено колекцію telegramSettings')
}

const existing = db.telegramSettings.find((row) => row && String(row.id) === DEFAULTS.id)

if (!existing) {
  db.telegramSettings = [
    { ...DEFAULTS, updatedAt: new Date().toISOString() },
    ...db.telegramSettings.filter(Boolean),
  ]
  changes.push('додано рядок налаштувань бота (сповіщення увімкнено, без токена)')
} else {
  // Fill in only what is missing — a saved chat id or switch stays untouched.
  const filled = []
  for (const [key, value] of Object.entries(DEFAULTS)) {
    if (existing[key] === undefined) {
      existing[key] = value
      filled.push(key)
    }
  }
  if (filled.length) changes.push(`заповнено: ${filled.join(', ')}`)

  // The token is not configuration of this site any more. A copy left in the
  // database is removed here: it must not travel with a backup.
  if (existing.botToken !== undefined) {
    delete existing.botToken
    changes.push('прибрано токен бота з бази — він задається лише у змінній середовища')
  }
}

if (!Array.isArray(db.telegramOutbox)) {
  db.telegramOutbox = []
  changes.push('створено порожню чергу telegramOutbox')
}
if (!Array.isArray(db.telegramNotification)) {
  db.telegramNotification = []
  changes.push('створено журнал сповіщень telegramNotification (ключі дедуплікації)')
}
if (!Array.isArray(db.telegramErrorLog)) {
  db.telegramErrorLog = []
  changes.push('створено журнал помилок надсилання telegramErrorLog')
}
if (!Array.isArray(db.adminNotifications)) {
  db.adminNotifications = []
  changes.push('створено порожній список adminNotifications')
}

// The receipt files must never be public, and the queue is between the server
// and Telegram only.
for (const key of ['orderReceipts', 'tariffOrders', 'tariffSubscriptions', 'auditLog']) {
  if (!Array.isArray(db[key])) {
    db[key] = []
    changes.push(`створено порожню колекцію ${key}`)
  }
}

if (changes.length) {
  writeFileSync(DB_PATH, JSON.stringify(db, null, 2) + '\n')
}

// admin.config.json: the bot's rows are private reads.
const config = JSON.parse(readFileSync(CONFIG_PATH, 'utf8'))
const priv = new Set(config.privateCollections || [])
const missing = PRIVATE_COLLECTIONS.filter((name) => !priv.has(name))
if (missing.length) {
  config.privateCollections = [...(config.privateCollections || []), ...missing]
  writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2) + '\n')
}

console.log(
  changes.length
    ? `Telegram settings ready:\n • ${changes.join('\n • ')}`
    : 'Telegram settings already in place — nothing to do'
)
if (missing.length) console.log(`Locked as admin-only: ${missing.join(', ')}`)
console.log(
  `Notifications stay switched ON: the bot starts sending as soon as TELEGRAM_BOT_TOKEN is set in the server environment and a chat id is saved in the panel (see TELEGRAM_BOT.md).`
)
