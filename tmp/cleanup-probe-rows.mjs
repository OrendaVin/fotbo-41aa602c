// Remove the rows a write-probe left in the real db.json.
//
// The audit harness puts db.json back itself, but the site's own server (the
// live preview) may answer a background request with the probe's rows still in
// the file and write them back a moment later. So the working copy is checked
// against a snapshot taken before the probes and every row that is not in that
// snapshot — in the collections a probe can write — is dropped.
import { readFileSync, writeFileSync } from 'fs'

const db = JSON.parse(readFileSync('db.json', 'utf8'))
const clean = JSON.parse(readFileSync('tmp/audit-db-copy.json', 'utf8'))

const SUSPECT = [
  'bannerOrders',
  'productBanners',
  'adPromotions',
  'adPromotionEvents',
  'adOrderEvents',
  'adOrderPriceSnapshots',
  'auditLog',
  'adminNotifications',
  'orderReceipts',
  'telegramOutbox',
  'userNotices',
]

let dropped = 0
for (const key of SUSPECT) {
  const current = Array.isArray(db[key]) ? db[key] : []
  const known = Array.isArray(clean[key]) ? clean[key] : []
  const keep = new Set(known.map((row) => String(row?.id ?? '')))
  const next = current.filter((row) => keep.has(String(row?.id ?? '')))
  if (next.length !== current.length) {
    console.log(`${key}: ${current.length} → ${next.length}`)
    dropped += current.length - next.length
  }
  db[key] = next
}

writeFileSync('db.json', JSON.stringify(db, null, 2))
console.log(`dropped ${dropped} row(s)`)
