// Seeds the REAL top-up flow: the card the money is transferred to, and two
// example requests so the owner's queue is not empty on the first visit.
//
//   node scripts/seed-topup-requests.mjs
//
// Idempotent: the settings row is written once (and never overwrites a card the
// owner has already edited in the panel), and a demo request is only added when
// its code is not in the database yet.
//
// The card is taken from the checkout settings — the same card the shop already
// shows on its payment page — so there is ONE place the money goes to.
import { readFileSync, writeFileSync, renameSync } from 'fs'

const DB_PATH = 'db.json'
const db = JSON.parse(readFileSync(DB_PATH, 'utf8'))
const now = new Date().toISOString()
const daysAgo = (n) => new Date(Date.now() - n * 24 * 60 * 60 * 1000).toISOString()

const checkout = (db.checkoutSettings || [])[0] || {}
const cardNumber = String(checkout.paymentCardNumber || '5355 5714 1684 1005').trim()
const cardHolder = String(checkout.paymentCardHolder || 'BoxAmazon').trim()

db.topupSettings = Array.isArray(db.topupSettings) ? db.topupSettings : []
if (!db.topupSettings.length) {
  db.topupSettings.push({
    id: 'topup',
    cardNumber,
    cardHolder,
    bank: '',
    instructions:
      '1. Перекажіть суму на картку вище у застосунку вашого банку.\n2. У коментарі до переказу вкажіть код заявки — так ми знайдемо ваш платіж.\n3. Поверніться на сайт і натисніть «Я переказав(ла)». Ми перевіримо надходження і зарахуємо гроші на баланс.',
    note: 'Зазвичай перевіряємо протягом кількох годин у робочий час. Якщо гроші не прийшли за добу — напишіть нам.',
    enabled: true,
    updatedAt: now,
  })
}

const users = db.users || []
const byEmail = (email) =>
  users.find((user) => String(user.email || '').toLowerCase() === email)

db.topupRequests = Array.isArray(db.topupRequests) ? db.topupRequests : []

const DEMO = [
  {
    code: 'BA-7K4M2Q',
    email: 'olena.kovalchuk@ukr.net',
    amount: 200,
    bonus: 20,
    credited: 220,
    promotionId: 'seed-topup-10',
    promotionTitle: '+10% на поповнення балансу',
    method: 'card',
    methodLabel: 'Картка',
    status: 'claimed',
    createdAt: daysAgo(1),
    claimedAt: daysAgo(1),
  },
  {
    code: 'BA-9T3XPD',
    email: 'ihor.melnyk@gmail.com',
    amount: 500,
    bonus: 0,
    credited: 500,
    promotionId: '',
    promotionTitle: '',
    method: 'card',
    methodLabel: 'Картка',
    status: 'rejected',
    createdAt: daysAgo(4),
    claimedAt: daysAgo(4),
    decidedAt: daysAgo(3),
    note: 'Переказ не надійшов — уточніть, будь ласка, суму та час оплати.',
  },
]

for (const demo of DEMO) {
  if (db.topupRequests.some((row) => row.code === demo.code)) continue
  const user = byEmail(demo.email)
  if (!user) continue
  db.topupRequests.push({
    id: `seed-topup-request-${demo.code.toLowerCase()}`,
    code: demo.code,
    userId: user.id,
    userName: user.name || '',
    userEmail: user.email || '',
    amount: demo.amount,
    bonus: demo.bonus,
    credited: demo.credited,
    promotionId: demo.promotionId,
    promotionTitle: demo.promotionTitle,
    method: demo.method,
    methodLabel: demo.methodLabel,
    status: demo.status,
    cardNumber,
    cardHolder,
    createdAt: demo.createdAt,
    claimedAt: demo.claimedAt || null,
    decidedAt: demo.decidedAt || null,
    decidedBy: demo.decidedAt ? 'admin' : '',
    note: demo.note || '',
  })
}

const tmp = `${DB_PATH}.tmp`
writeFileSync(tmp, JSON.stringify(db, null, 2))
renameSync(tmp, DB_PATH)

console.log(
  `topupSettings: ${db.topupSettings.length} row(s), card ${cardNumber} · topupRequests: ${db.topupRequests.length} row(s)`
)
