// Seeds the owner's promotion settings: the price and the length of the two
// paid tiers (VIP and ТОП) and the bonus on a top-up.
//
//   node scripts/seed-promotion-settings.mjs
//
// Idempotent, and it never overwrites a decision the owner already made in the
// panel: the row is created once, and afterwards only keys that are missing are
// filled in. The defaults themselves live in src/lib/promotions.js, so the
// script, the server and the interface all read the same numbers.
import { readFileSync, writeFileSync, renameSync } from 'fs'
import {
  PROMOTION_SETTINGS_DEFAULTS,
  PROMOTION_SETTINGS_ID,
  normalizePromotionSettings,
} from '../src/lib/promotions.js'

const DB_PATH = 'db.json'
const db = JSON.parse(readFileSync(DB_PATH, 'utf8'))
const now = new Date().toISOString()

const rows = Array.isArray(db.promotionSettings) ? db.promotionSettings : []
const index = rows.findIndex((row) => String(row?.id) === PROMOTION_SETTINGS_ID)

if (index === -1) {
  db.promotionSettings = [
    { ...PROMOTION_SETTINGS_DEFAULTS, updatedAt: now },
    ...rows.filter((row) => String(row?.id) !== PROMOTION_SETTINGS_ID),
  ]
} else {
  db.promotionSettings = rows.map((row, i) => {
    if (i !== index) return row
    const next = { ...row }
    for (const [key, value] of Object.entries(PROMOTION_SETTINGS_DEFAULTS)) {
      if (key === 'id' || key === 'updatedAt') continue
      if (next[key] === undefined || next[key] === null) next[key] = value
    }
    // One comparable shape, so a hand-edited db.json cannot leave the site with
    // a negative price or a zero-day tier.
    return { ...normalizePromotionSettings(next), updatedAt: next.updatedAt || now }
  })
}

const tmp = `${DB_PATH}.tmp`
writeFileSync(tmp, JSON.stringify(db, null, 2))
renameSync(tmp, DB_PATH)

const saved = db.promotionSettings.find((row) => String(row?.id) === PROMOTION_SETTINGS_ID)
console.log(
  `promotion settings ready: VIP ${saved.vipPrice} ₴ / ${saved.vipDurationDays} дн (${saved.vipEnabled ? 'увімкнено' : 'вимкнено'}), ` +
    `ТОП ${saved.topPrice} ₴ / ${saved.topDurationDays} дн (${saved.topEnabled ? 'увімкнено' : 'вимкнено'}), ` +
    `бонус поповнення ${saved.topupBonusPercent} % (${saved.topupBonusEnabled ? 'увімкнено' : 'вимкнено'})`
)
