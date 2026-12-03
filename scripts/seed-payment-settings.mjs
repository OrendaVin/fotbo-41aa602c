// Bank details and the Telegram bot — the two settings rows the invoice page
// and the notifications read.
//
//   node scripts/seed-payment-settings.mjs
//
// Idempotent: a row that already exists keeps every value the owner typed in
// the panel, and only the keys it is missing are filled in. The first run
// copies the card the shop already uses for top-ups, so the invoice page shows
// real requisites from the very first order instead of empty boxes — nothing is
// printed in code, everything lives in db.json.
import { readFileSync, writeFileSync, renameSync } from 'fs'

const DB_PATH = 'db.json'
const db = JSON.parse(readFileSync(DB_PATH, 'utf8'))
const now = new Date().toISOString()

// --- Bank requisites --------------------------------------------------------

const topup = (Array.isArray(db.topupSettings) ? db.topupSettings : [])[0] || {}
const currentPayment = (Array.isArray(db.paymentSettings) ? db.paymentSettings : [])[0] || {}

// The invoice has its own instruction: the buyer of a PACKAGE transfers money
// and attaches a receipt on the same page, while a balance top-up asks for a
// short code in the comment instead. The two texts must never be swapped, so
// this row does not inherit the top-up wording — a fresh install gets the
// invoice text below, and whatever the owner then types wins.
const INVOICE_INSTRUCTIONS = [
  '1. Перекажіть суму на картку вище — у застосунку вашого банку.',
  '2. У призначенні платежу вкажіть рядок із рахунку: тариф і номер замовлення.',
  '3. Поверніться на цю сторінку й прикріпіть квитанцію — після перевірки тариф активується автоматично.',
].join('\n')

const payment = {
  id: currentPayment.id || 'payment',
  cardNumber: String(currentPayment.cardNumber ?? topup.cardNumber ?? ''),
  recipientName: String(currentPayment.recipientName ?? topup.cardHolder ?? ''),
  iban: String(currentPayment.iban ?? topup.iban ?? ''),
  bankName: String(currentPayment.bankName ?? topup.bank ?? ''),
  instructions: String(currentPayment.instructions || INVOICE_INSTRUCTIONS),
  updatedAt: currentPayment.updatedAt || now,
}
db.paymentSettings = [payment]

// --- Telegram bot -----------------------------------------------------------

const currentTelegram = (Array.isArray(db.telegramSettings) ? db.telegramSettings : [])[0] || {}

const telegram = {
  // Everything the owner already saved is kept — this seed only fills in the
  // fields it knows, never a token (that lives in the environment).
  ...currentTelegram,
  id: currentTelegram.id || 'telegram',
  // The bot stays off until the owner switches it on. The TOKEN is not part of
  // this row — it lives in the TELEGRAM_BOT_TOKEN environment variable.
  enabled: currentTelegram.enabled === true,
  adminChatId: String(currentTelegram.adminChatId || ''),
  notifyOnOrder: currentTelegram.notifyOnOrder !== false,
  notifyOnReceipt: currentTelegram.notifyOnReceipt !== false,
  notifyOnApprove: currentTelegram.notifyOnApprove !== false,
  notifyOnReject: currentTelegram.notifyOnReject !== false,
  notifyOnExpiry: currentTelegram.notifyOnExpiry !== false,
  updatedAt: currentTelegram.updatedAt || now,
}
if (telegram.botToken !== undefined) delete telegram.botToken
db.telegramSettings = [telegram]

// --- The queue the bot drains ----------------------------------------------

if (!Array.isArray(db.telegramOutbox)) db.telegramOutbox = []

const tmp = `${DB_PATH}.tmp`
writeFileSync(tmp, JSON.stringify(db, null, 2))
renameSync(tmp, DB_PATH)

const card = payment.cardNumber ? `…${payment.cardNumber.replace(/\s/g, '').slice(-4)}` : 'не вказана'
console.log(`paymentSettings ready: картка ${card}, отримувач «${payment.recipientName || '—'}»`)
console.log(
  `telegramSettings ready: бот ${telegram.enabled ? 'увімкнено' : 'вимкнено'}, токен ${
    process.env.TELEGRAM_BOT_TOKEN ? 'задано у змінній середовища' : 'не задано'
  }`
)
