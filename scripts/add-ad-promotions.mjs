// Adds the advertising campaign store — РЕКЛАМА › Акції та знижки.
//
//   node scripts/add-ad-promotions.mjs
//
// THREE COLLECTIONS, NOTHING ELSE:
//   adPromotions           one row per campaign (service, discount, terms, window);
//   adPromotionEvents      its journal: created, changed, paused, resumed, ended
//                          early, extended;
//   adOrderPriceSnapshots  the price that was actually charged on an order.
//
// IT SEEDS NO DISCOUNT. A campaign invented by a migration would quietly change
// the price of real listings, so the store starts EMPTY: the owner creates the
// first campaign in the panel, and until then every price is exactly the price
// list's. That is also why this script never touches `promotionTariffs` — a
// campaign is a layer over the price list, never a rewrite of it.
//
// IDEMPOTENT. A second run reports «без змін» and writes nothing. Rows that
// already exist are kept as they are; a campaign that no longer parses (an
// unknown service, a zero discount, a broken window) is reported and left in
// place, so the owner can fix it in the panel instead of losing it silently.
//
// Run it as many times as you like.

import { readFileSync, writeFileSync, renameSync } from 'fs'

import {
  AD_PROMOTION_COLLECTIONS,
  formatKyivStamp,
  liveAdStatus,
  normalizeAdPromotions,
} from '../src/lib/adPromotions.js'

const DB_PATH = 'db.json'
const db = JSON.parse(readFileSync(DB_PATH, 'utf8'))

const { promotions: PROMOTIONS, events: EVENTS, snapshots: SNAPSHOTS } = AD_PROMOTION_COLLECTIONS

const changes = []

const ensureCollection = (name) => {
  if (Array.isArray(db[name])) return false
  db[name] = []
  changes.push(`створено порожню колекцію ${name}`)
  return true
}

ensureCollection(PROMOTIONS)
ensureCollection(EVENTS)
ensureCollection(SNAPSHOTS)

// A row that does not parse is the owner's data, not ours to delete — report it.
const stored = Array.isArray(db[PROMOTIONS]) ? db[PROMOTIONS] : []
const parsed = normalizeAdPromotions(stored)
const broken = stored.length - parsed.length

// ---------------------------------------------------------------------------
// Report
// ---------------------------------------------------------------------------

const rows = parsed
const counts = { active: 0, scheduled: 0, paused: 0, ended: 0 }
const now = Date.now()
for (const promotion of rows) counts[liveAdStatus(promotion, now)] += 1

const snapshots = Array.isArray(db[SNAPSHOTS]) ? db[SNAPSHOTS] : []
const events = Array.isArray(db[EVENTS]) ? db[EVENTS] : []

if (changes.length) {
  const temp = `${DB_PATH}.tmp`
  writeFileSync(temp, JSON.stringify(db, null, 2))
  renameSync(temp, DB_PATH)
}

console.log('Акції та знижки — рекламні кампанії MARKET')
console.log(`  кампаній у базі: ${rows.length} (діє ${counts.active}, заплановано ${counts.scheduled}, вимкнено ${counts.paused}, завершено ${counts.ended})`)
console.log(`  подій у журналі: ${events.length}`)
console.log(`  зафіксованих цін у замовленнях: ${snapshots.length}`)
if (broken > 0) {
  console.log(`  УВАГА: ${broken} рядок(ів) не вдалося прочитати — виправте їх у панелі`)
}
for (const promotion of rows.slice(0, 10)) {
  const status = liveAdStatus(promotion, now)
  console.log(
    `  · ${promotion.serviceShortLabel}: ${promotion.title} — ${promotion.discountType === 'fixed' ? `${promotion.discountValue} ₴` : `${promotion.discountValue} %`}, ${formatKyivStamp(promotion.startsAt)} – ${formatKyivStamp(promotion.endsAt)} (${status})`,
  )
}
console.log(changes.length ? `Змінено: ${changes.join('; ')}` : 'Без змін — усе вже на місці')
