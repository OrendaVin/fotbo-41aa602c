// Puts a few listings on the two paid storeys of the home page, so the owner
// can SEE the layout before anyone buys a placement:
//
//   node scripts/seed-home-tiers.mjs
//
// Two VIP listings (first row) and two ТОП listings (second row), each with a
// running expiry date.
//
// Idempotent AND self-healing: a placement that is still running is left exactly
// as it is, while one whose date has already passed gets a fresh window instead
// of staying dead forever. That matters because the demo rows are written once
// and read for weeks — without the refresh, a week after the seed the home page
// shows two empty rows and nothing says why.
//
// `promotedUntil` is written alongside `promotionTier`/`promotionExpiresAt`
// because the older screens (the seller's cabinet, the promotion dialog) still
// read that field.
import { readFileSync, writeFileSync, renameSync } from 'fs'

import { tierLabel } from '../src/lib/listingTiers.js'

const DB_PATH = 'db.json'
const db = JSON.parse(readFileSync(DB_PATH, 'utf8'))
const now = Date.now()
const DAY = 24 * 60 * 60 * 1000

const COLLECTIONS = [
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

// Who goes where. A listing is addressed by its id, so the script never depends
// on the order of the collection. These are demo listings only — a real paid
// promotion the owner sells goes through the tariff system, never through here.
const PLAN = [
  { id: '23233931-cb9d-4db3-a2e7-e836a763cb69', tier: 'vip', days: 7 }, // Amazon paleta 1
  { id: 'seed-electronics-samsung-galaxy-s23-256', tier: 'vip', days: 7 }, // Samsung Galaxy S23
  { id: 'adf476e2-8fc7-40e2-bb07-b772a436e875', tier: 'top', days: 7 }, // Amazon paleta 3
  { id: 'seed-shoes-nike-air-max-42', tier: 'top', days: 7 }, // Nike Air Max
]

const TIERS = new Set(['vip', 'top'])
const tierOf = (row) => {
  const tier = String(row?.promotionTier || '').toLowerCase()
  return TIERS.has(tier) ? tier : ''
}
const expiryOf = (row) => row?.promotionExpiresAt || row?.promotedUntil || ''
const isLive = (row) => {
  const time = new Date(expiryOf(row)).getTime()
  return Number.isFinite(time) && time > now
}

// How many rows of each storey are running right now. A storey holds two
// listings, so the seed never fills one beyond that.
const live = { vip: 0, top: 0 }
for (const collection of COLLECTIONS) {
  for (const row of Array.isArray(db[collection]) ? db[collection] : []) {
    const tier = tierOf(row)
    if (tier && isLive(row)) live[tier] += 1
  }
}

const refreshed = []
const kept = []

for (const collection of COLLECTIONS) {
  const rows = Array.isArray(db[collection]) ? db[collection] : []
  db[collection] = rows.map((row) => {
    const plan = PLAN.find((entry) => entry.id === String(row.id))
    if (!plan) return row

    // A running placement is the owner's business — never overwritten.
    if (isLive(row)) {
      kept.push(`${row.name} · ${tierLabel(tierOf(row))} до ${new Date(expiryOf(row)).toLocaleDateString('uk-UA')}`)
      return row
    }

    // A placement bought through the tariff system (it names the allocation it
    // came from) is left expired: renewing it here would hand out a paid row
    // for free. Only the plain demo rows are looked after by this script.
    if (row.promotionAllocationId) return row

    // The tier stays what it was (or becomes the planned one); only the date is
    // renewed, so an expired demo row does not silently vanish from the page.
    const tier = tierOf(row) || plan.tier
    if (live[tier] >= 2) return row

    const until = new Date(now + plan.days * DAY).toISOString()
    live[tier] += 1
    refreshed.push(`${row.name} → ${tierLabel(tier)} до ${new Date(until).toLocaleDateString('uk-UA')}`)

    return {
      ...row,
      promotionTier: tier,
      promotionExpiresAt: until,
      promotedUntil: until,
    }
  })
}

const tmp = `${DB_PATH}.tmp`
writeFileSync(tmp, JSON.stringify(db, null, 2))
renameSync(tmp, DB_PATH)

if (refreshed.length) {
  console.log(`home tiers refreshed:\n  ${refreshed.join('\n  ')}`)
} else {
  console.log('home tiers already running — nothing to change')
}
if (kept.length) console.log(`already on the front page:\n  ${kept.join('\n  ')}`)
console.log(`running now: ${live.vip} VIP · ${live.top} ТОП`)
