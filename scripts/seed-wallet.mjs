// Seeds the wallet layer: balances, their history and the top-up promotions.
//
//   node scripts/seed-wallet.mjs
//
// Idempotent: a wallet that already exists keeps its balance, a transaction is
// only added when the same one is not there yet, and the promotions are written
// once. Re-running the script never doubles anyone's money.
//
// It also REPAIRS a broken trail. The invariant of the whole wallet layer is
// that the balance equals the sum of the history, and that every row's
// `balanceAfter` is the balance right after that row. A smoke test that writes
// to the live db.json can leave rows behind that break it (a negative
// `balanceAfter`, a doubled top-up). When that is detected for a seeded
// account, its history is rebuilt from the story below — so the demo data is
// always believable and always adds up.
import { readFileSync, writeFileSync, renameSync } from 'fs'

const DB_PATH = 'db.json'
const db = JSON.parse(readFileSync(DB_PATH, 'utf8'))
const now = new Date().toISOString()
const daysAgo = (n) => new Date(Date.now() - n * 24 * 60 * 60 * 1000).toISOString()
const daysAhead = (n) => new Date(Date.now() + n * 24 * 60 * 60 * 1000).toISOString()

const users = db.users || []
const byEmail = (email) => users.find((user) => String(user.email || '').toLowerCase() === email)

// --- Balances ---------------------------------------------------------------
//
// The owner's own account holds the most: they are the one who promotes the
// catalog items. The two sellers have enough for a promotion or two, and one
// account is deliberately empty so the «не вистачає коштів» path is visible.
const WALLETS = [
  { email: 'verhoglyaq@gmail.com', balance: 1450 },
  { email: 'olena.kovalchuk@ukr.net', balance: 320 },
  { email: 'ihor.melnyk@gmail.com', balance: 120 },
  { email: 'maria.hnatiuk@i.ua', balance: 0 },
]

db.wallets = Array.isArray(db.wallets) ? db.wallets : []
db.walletTransactions = Array.isArray(db.walletTransactions) ? db.walletTransactions : []

for (const entry of WALLETS) {
  const user = byEmail(entry.email)
  if (!user) continue
  const existing = db.wallets.find((wallet) => String(wallet.userId) === String(user.id))
  if (existing) continue
  db.wallets.push({
    id: `seed-wallet-${user.id.slice(0, 8)}`,
    userId: user.id,
    balance: entry.balance,
    currency: 'UAH',
    createdAt: daysAgo(30),
    updatedAt: now,
  })
}

// --- History ----------------------------------------------------------------
//
// A believable trail: two top-ups, the bonus one of them earned, and the
// promotions that were paid from the balance. Rows are written in chronological
// order and `balanceAfter` is walked FORWARD from zero, so the last row always
// matches the wallet and the first one starts from an empty balance.
const HISTORY = [
  {
    email: 'verhoglyaq@gmail.com',
    rows: [
      { type: 'topup', amount: 1000, method: 'card', description: 'Поповнення балансу · Картка', at: daysAgo(21) },
      { type: 'bonus', amount: 100, description: 'Бонус за поповнення · +10% на перше поповнення', at: daysAgo(21) },
      { type: 'expense', amount: 99, description: 'Просування «Amazon палета 2» · 7 днів', at: daysAgo(14) },
      { type: 'topup', amount: 500, method: 'applepay', description: 'Поповнення балансу · Apple Pay', at: daysAgo(6) },
      { type: 'expense', amount: 49, description: 'Просування «Смартфон Samsung Galaxy S23, 256 ГБ» · 3 дні', at: daysAgo(3) },
    ],
  },
  {
    email: 'olena.kovalchuk@ukr.net',
    rows: [
      { type: 'topup', amount: 300, method: 'card', description: 'Поповнення балансу · Картка', at: daysAgo(12) },
      { type: 'bonus', amount: 30, description: 'Бонус за поповнення · +10% на перше поповнення', at: daysAgo(12) },
      { type: 'expense', amount: 10, description: 'Просування «Кросівки Nike Air Max 90» · 3 дні', at: daysAgo(9) },
    ],
  },
  {
    email: 'ihor.melnyk@gmail.com',
    rows: [
      { type: 'topup', amount: 120, method: 'googlepay', description: 'Поповнення балансу · Google Pay', at: daysAgo(4) },
    ],
  },
]

const isIn = (row) => row.type !== 'expense'
const netOf = (rows) =>
  rows.reduce((sum, row) => sum + (isIn(row) ? Number(row.amount) || 0 : -(Number(row.amount) || 0)), 0)

/** Walk the rows forward from an empty balance and stamp `balanceAfter`. */
function stampBalance(rows) {
  let running = 0
  return rows.map((row) => {
    running += isIn(row) ? Number(row.amount) || 0 : -(Number(row.amount) || 0)
    return { ...row, balanceAfter: running }
  })
}

/** Does this account's trail break the wallet invariant? */
function trailIsBroken(rows, balance) {
  if (rows.some((row) => Number(row.balanceAfter) < 0)) return true
  if (netOf(rows) !== (Number(balance) || 0)) return true
  const seen = new Set()
  for (const row of rows) {
    const key = [row.type, row.amount, row.description].join('|')
    if (seen.has(key)) return true
    seen.add(key)
  }
  return false
}

for (const group of HISTORY) {
  const user = byEmail(group.email)
  if (!user) continue
  const wallet = db.wallets.find((row) => String(row.userId) === String(user.id))
  if (!wallet) continue

  const mine = db.walletTransactions
    .filter((row) => String(row.userId) === String(user.id))
    .sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)))

  // A clean trail is left exactly as it is — real activity is never rewritten.
  if (mine.length > 0 && !trailIsBroken(mine, wallet.balance)) continue

  // Broken (or empty): rebuild this account's history from the story above.
  const rebuilt = stampBalance(
    group.rows.map((row, index) => ({
      id: `seed-tx-${user.id.slice(0, 6)}-${row.type}-${row.amount}-${index}`,
      userId: user.id,
      type: row.type,
      amount: row.amount,
      balanceAfter: 0,
      description: row.description,
      method: row.method || '',
      promotionId: '',
      listingId: '',
      createdAt: row.at,
    }))
  )

  db.walletTransactions = [
    ...db.walletTransactions.filter((row) => String(row.userId) !== String(user.id)),
    ...rebuilt,
  ]
  wallet.balance = netOf(rebuilt)
  wallet.updatedAt = now
}

// --- Top-up promotions ------------------------------------------------------
//
// One is running right now, so the banner is visible in the cabinet from the
// first minute; the second is switched off and waits for the owner to turn it
// on in the panel («Акції для поповнення»).
db.topupPromotions = Array.isArray(db.topupPromotions) ? db.topupPromotions : []

if (!db.topupPromotions.some((row) => row.id === 'seed-topup-10')) {
  db.topupPromotions.push({
    id: 'seed-topup-10',
    title: '+10% на поповнення балансу',
    description:
      'Поповніть баланс від 100 ₴ — і отримайте 10% зверху. Бонус зараховується одразу разом із поповненням, а витратити його можна на просування своїх об’явлень.',
    bonusType: 'percent',
    bonusValue: 10,
    minTopup: 100,
    maxBonus: 500,
    active: true,
    startsAt: daysAgo(7),
    endsAt: daysAhead(23),
    createdAt: daysAgo(7),
    updatedAt: now,
  })
}

if (!db.topupPromotions.some((row) => row.id === 'seed-topup-50')) {
  db.topupPromotions.push({
    id: 'seed-topup-50',
    title: '+50 ₴ до поповнення від 500 ₴',
    description:
      'Фіксований бонус для тих, хто поповнює баланс на 500 ₴ і більше. Увімкніть акцію в панелі, коли потрібно підштовхнути продавців до більших поповнень.',
    bonusType: 'fixed',
    bonusValue: 50,
    minTopup: 500,
    maxBonus: 0,
    active: false,
    startsAt: '',
    endsAt: '',
    createdAt: daysAgo(2),
    updatedAt: now,
  })
}

// Newest first, the way every screen reads the history.
db.walletTransactions.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))

const tmp = `${DB_PATH}.tmp`
writeFileSync(tmp, JSON.stringify(db, null, 2))
renameSync(tmp, DB_PATH)

// --- Report -----------------------------------------------------------------
for (const wallet of db.wallets) {
  const user = users.find((row) => String(row.id) === String(wallet.userId))
  const rows = db.walletTransactions.filter((row) => String(row.userId) === String(wallet.userId))
  const ok = netOf(rows) === Number(wallet.balance)
  console.log(
    `${ok ? 'OK  ' : 'BAD '} ${String(user?.email || wallet.userId).padEnd(26)} balance ${String(
      wallet.balance
    ).padStart(5)} ₴ · ${rows.length} rows · history sums to ${netOf(rows)} ₴`
  )
}
console.log(
  `wallets: ${db.wallets.length}, transactions: ${db.walletTransactions.length}, promotions: ${db.topupPromotions.length}`
)
