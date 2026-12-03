// Seeds the SERVICE-payment flow — the ones a seller pays for a listing:
// VIP, ТОП or a place in a catalogue row.
//
//   node scripts/seed-service-payments.mjs
//
// Why these rows exist: «Оплата послуги» is its own screen (/payment/:kind/:id),
// and the owner's queue should not be empty the first time they open it. The
// rows carry exactly the fields the new screen and the panel read — the chosen
// listing, the service, its term, the payment purpose printed on the receipt,
// the reference code and the card the money goes to.
//
// Idempotent: a row is written only when its id is not in db.json yet, so
// running the script again never duplicates a payment and never touches a row
// the owner has already confirmed or rejected.
//
// Card requisites come from `topupSettings` — the ONE card the shop shows on
// every payment screen — and are copied onto each request, so a request keeps
// the card it was created with even if the owner changes the card later.
import { readFileSync, writeFileSync, renameSync } from 'fs'

const DB_PATH = 'db.json'
const db = JSON.parse(readFileSync(DB_PATH, 'utf8'))
const now = Date.now()
const hoursAgo = (n) => new Date(now - n * 60 * 60 * 1000).toISOString()

// --- The card every transfer goes to ----------------------------------------
// Written once and never overwritten: the card the owner has already edited in
// the panel stays his.
db.topupSettings = Array.isArray(db.topupSettings) ? db.topupSettings : []
if (!db.topupSettings.length) {
  db.topupSettings.push({
    id: 'topup',
    cardNumber: '5355 5714 1684 1005',
    cardHolder: 'Lavka',
    bank: '',
    instructions:
      '1. Перекажіть суму на картку вище у застосунку вашого банку.\n2. У коментарі до переказу вкажіть код заявки — так ми знайдемо ваш платіж.\n3. Поверніться на сайт і натисніть «Я переказав(ла)». Ми перевіримо надходження і зарахуємо гроші на баланс.',
    note: 'Зазвичай перевіряємо протягом кількох годин у робочий час. Якщо гроші не прийшли за добу — напишіть нам.',
    enabled: true,
    updatedAt: new Date(now).toISOString(),
  })
}
const settings = db.topupSettings[0]
const card = {
  cardNumber: String(settings.cardNumber || '').trim(),
  cardHolder: String(settings.cardHolder || '').trim(),
  iban: String(settings.iban || '').trim(),
}

// --- The two demo payments ---------------------------------------------------
// Both point at listings that really exist and belong to real seller accounts,
// so «Підтвердити» in the panel works end to end: the promotion starts on the
// listing the buyer paid for.
const DEMO = [
  {
    id: 'seed-service-payment-vip',
    email: 'olena.kovalchuk@ukr.net',
    listingId: 'seed-electronics-samsung-galaxy-s23-256',
    collection: 'electronics',
    tier: 'vip',
    tierBadge: 'VIP-об’явлення',
    serviceLabel: 'VIP-розміщення',
    days: 7,
    amount: 149,
    // «№59256» — the listing number printed in «Призначення платежу».
    shortNumber: '59256',
    reference: 'BA-VP4K72',
    status: 'claimed',
    createdAt: hoursAgo(5),
    claimedAt: hoursAgo(4),
  },
  {
    id: 'seed-service-payment-top',
    email: 'ihor.melnyk@gmail.com',
    listingId: 'seed-electronics-lenovo-ideapad-5-512',
    collection: 'electronics',
    tier: 'top',
    tierBadge: 'ТОП-об’явлення',
    serviceLabel: 'ТОП-розміщення',
    days: 7,
    amount: 79,
    shortNumber: '61047',
    reference: 'BA-TL8Q3N',
    status: 'pending',
    createdAt: hoursAgo(2),
    claimedAt: null,
  },
]

const users = db.users || []
const userByEmail = (email) =>
  users.find((user) => String(user.email || '').toLowerCase() === String(email).toLowerCase())

const findListing = (collection, id) =>
  (db[collection] || []).find((row) => String(row.id) === String(id)) || null

db.paymentRequests = Array.isArray(db.paymentRequests) ? db.paymentRequests : []
const known = new Set(db.paymentRequests.map((row) => String(row.id)))

const added = []
for (const demo of DEMO) {
  if (known.has(demo.id)) continue
  const user = userByEmail(demo.email)
  const listing = findListing(demo.collection, demo.listingId)
  if (!user || !listing) continue

  // «№59256» — the listing number the payment screen prints in «Призначення
  // платежу», so the buyer copies the same line into the transfer comment.
  const shortNumber = demo.shortNumber

  db.paymentRequests.unshift({
    id: demo.id,
    kind: 'promotion',
    kindLabel: 'Реклама об’явлення',
    serviceType: 'promotion',
    tier: demo.tier,
    tierBadge: demo.tierBadge,
    serviceLabel: demo.serviceLabel,
    reference: demo.reference,
    userId: user.id,
    userName: user.name || '',
    userEmail: user.email || '',
    amount: demo.amount,
    title: listing.name,
    productId: listing.id,
    productTitle: listing.name,
    refId: listing.id,
    collection: demo.collection,
    sellerId: listing.sellerId || user.sellerId || '',
    durationDays: demo.days,
    days: demo.days,
    paymentPurpose: `Оплата ${demo.tierBadge} №${shortNumber} Lavka`,
    status: demo.status,
    // No receipt file is invented: the queue shows the code the buyer writes in
    // the transfer comment, and the owner checks the bank statement with it.
    receiptUrl: '',
    cardNumber: card.cardNumber,
    cardHolder: card.cardHolder,
    iban: card.iban,
    createdAt: demo.createdAt,
    claimedAt: demo.claimedAt,
    decidedAt: null,
    decidedBy: '',
    note: '',
  })
  added.push(`${demo.reference} · ${demo.serviceLabel} · ${demo.amount} ₴`)
}

// Atomic write: a crash mid-write must not truncate db.json.
const tmp = `${DB_PATH}.tmp`
writeFileSync(tmp, `${JSON.stringify(db, null, 2)}\n`)
renameSync(tmp, DB_PATH)

console.log(
  added.length
    ? `Додано оплат послуг: ${added.length}\n  ${added.join('\n  ')}`
    : 'Оплати послуг уже є в базі — нічого не додано.'
)
console.log(`Картка для переказів: ${card.cardNumber} · ${card.cardHolder}`)
