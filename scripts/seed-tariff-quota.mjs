// Puts the publication allowance on the books for accounts that published
// before the tariff engine existed.
//
//   node scripts/seed-tariff-quota.mjs
//
// The rule is «the first two listings are free». A shop that already shows two
// listings has used them — otherwise every existing seller would silently get
// two more free rows the day the engine is switched on. Deletion never gives a
// publication back: this script only ever raises a counter, never lowers one.
import { readFileSync, writeFileSync, renameSync } from 'fs'
import { FREE_LISTINGS } from '../src/lib/tariffs.js'

const DB_PATH = 'db.json'
const db = JSON.parse(readFileSync(DB_PATH, 'utf8'))
const now = new Date().toISOString()

const LISTINGS = [
  'boxes',
  'pallets',
  'electronics',
  'clothing',
  'shoes',
  'furniture',
  'cars',
  'realestate',
  'services',
  'kids',
  'other',
]

const users = Array.isArray(db.users) ? db.users : []
const sellers = Array.isArray(db.sellers) ? db.sellers : []

// Every published listing, counted per account: a listing belongs to a shop,
// and the shop belongs to an account.
const published = new Map()
for (const collection of LISTINGS) {
  for (const row of Array.isArray(db[collection]) ? db[collection] : []) {
    const seller = sellers.find((item) => String(item.id) === String(row.sellerId))
    const userId = String(row.userId || seller?.userId || '')
    if (!userId) continue
    published.set(userId, (published.get(userId) || 0) + 1)
  }
}

const rows = Array.isArray(db.listingQuota) ? db.listingQuota : []
const byUser = new Map(rows.map((row) => [String(row.userId), row]))

let created = 0
let raised = 0

for (const user of users) {
  const userId = String(user.id)
  const count = published.get(userId) || 0
  const existing = byUser.get(userId)
  const used = Math.min(FREE_LISTINGS, count)

  if (!existing) {
    byUser.set(userId, {
      id: `quota-${userId}`,
      userId,
      freeLimit: FREE_LISTINGS,
      freeUsed: used,
      deviceKeys: [],
      createdAt: now,
      updatedAt: now,
    })
    created += 1
    continue
  }

  if (!Array.isArray(existing.deviceKeys)) existing.deviceKeys = []
  if (!Number.isFinite(Number(existing.freeLimit))) existing.freeLimit = FREE_LISTINGS
  if (used > Number(existing.freeUsed || 0)) {
    existing.freeUsed = used
    existing.updatedAt = now
    raised += 1
  }
}

db.listingQuota = [...byUser.values()]

const tmp = `${DB_PATH}.tmp`
writeFileSync(tmp, JSON.stringify(db, null, 2))
renameSync(tmp, DB_PATH)

console.log(
  `listingQuota ready: ${db.listingQuota.length} запис(ів), створено ${created}, піднято лічильник у ${raised}`
)
console.log(`Безкоштовних публікацій на акаунт: ${FREE_LISTINGS}`)
