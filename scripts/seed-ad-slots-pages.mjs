// Seed: the advertising PLACES of every page — the canonical ad-slot records.
//
//   node scripts/seed-ad-slots-pages.mjs
//
// WHAT IT WRITES
//
//   db.json → `adSlots`, one row per strip the site really mounts, in the shape
//   the registry defines (src/lib/adSlotRegistry.js):
//
//     { id, key, name, label, description,
//       pageType, pageTypes, pageKey, pageRoute,
//       position, placement,
//       deviceDesktop, deviceMobile, devices,
//       status, visible,
//       sizeDesktop, sizeMobile,
//       maxWidth, ratio, minHeight,
//       sortOrder, isSystem, createdAt, updatedAt }
//
// WHY IT IS A MIGRATION AND NOT A RESET
//
//   The template is CODE — it says which page carries a strip, where exactly it
//   sits and the room the layout reserved. The row is the OWNER'S: the name, the
//   sentence, the order, the on/off switch and the two device switches. So a row
//   that already exists keeps every value the owner changed, and only gains the
//   fields it did not have yet. Running this twice changes nothing the second
//   time — that is checked at the end and printed.
//
// WHAT IT NEVER TOUCHES
//
//   Banners (`adBanners`, `banners`, `productBanners`), requests, orders,
//   payments, prices, promotions, the catalog, the categories, VIP/ТОП. A place
//   is a place; this script connects names to strips and nothing else.
//
// A stored row whose key the registry no longer mounts is LEFT EXACTLY AS IT IS:
// the page that reserved the strip was removed, and the banners sold there have
// a history the owner still has to be able to read. The panel lists such a row
// as history; it draws nothing on the site.

import { readFileSync, writeFileSync, renameSync } from 'fs'
import { SLOT_TEMPLATES, buildAdSlotRegistry } from '../src/lib/adSlotRegistry.js'

const DB_PATH = 'db.json'

const now = new Date().toISOString()

// The four places the site had before this registry existed, and the order the
// old seed gave them: 10, 20, 30, 40. Those numbers described a site with four
// strips and now clash with the page order of twelve, so the FIRST run lines
// them up with their page (front page → catalog → listing → shops → content).
// Any other number is the owner's own and is left alone for ever after.
const LEGACY_ORDERS = new Set([10, 20, 30, 40])

/** The order the site itself puts this place in. */
function templateOrder(key) {
  return SLOT_TEMPLATES.find((template) => template.key === key)?.sortOrder || 999
}

/** The stored fields of one place, ready for db.json. */
function recordOf(slot, previous) {
  const createdAt = String(previous?.createdAt || now)
  const previousOrder = Number(previous?.sortOrder)
  const sortOrder =
    previous && Number.isFinite(previousOrder) && !LEGACY_ORDERS.has(previousOrder)
      ? previousOrder
      : templateOrder(slot.key)
  return {
    id: String(previous?.id || slot.key),
    key: slot.key,
    name: slot.name,
    // `label` stays because the storefront and the older panels read it.
    label: slot.name,
    description: slot.description,
    pageType: slot.pageType,
    pageTypes: slot.pageTypes,
    pageKey: slot.pageKey,
    pageRoute: slot.pageRoute,
    position: slot.position,
    placement: slot.placement,
    deviceDesktop: slot.deviceDesktop,
    deviceMobile: slot.deviceMobile,
    devices: slot.devices,
    // `visible` is the switch every screen writes; `status` is its mirror.
    status: slot.status,
    visible: slot.visible,
    sizeDesktop: slot.sizeDesktop,
    sizeMobile: slot.sizeMobile,
    maxWidth: slot.maxWidth,
    ratio: slot.ratio,
    minHeight: slot.minHeight,
    sortOrder,
    isSystem: true,
    createdAt,
    // The stamp moves only when something a visitor can notice has changed.
    updatedAt: changed(previous, slot) ? now : String(previous?.updatedAt || createdAt),
  }
}

/** Did the owner's row lose a fact the registry now knows differently? */
function changed(previous, slot) {
  if (!previous) return true
  const pairs = [
    ['name', previous.name || previous.label],
    ['description', previous.description],
    ['pageType', previous.pageType],
    ['position', previous.position],
    ['deviceDesktop', previous.deviceDesktop],
    ['deviceMobile', previous.deviceMobile],
    ['status', previous.status],
    ['sizeDesktop', previous.sizeDesktop],
    ['sizeMobile', previous.sizeMobile],
  ]
  return pairs.some(([field, value]) => value !== undefined && value !== slot[field])
}

export function seedAdSlots(db, { stamp = now } = {}) {
  const stored = Array.isArray(db.adSlots) ? db.adSlots : []
  const byKey = new Map()
  stored.forEach((row) => {
    const key = String(row?.key || row?.id || '').trim()
    if (key && !byKey.has(key)) byKey.set(key, row)
  })

  // The registry merged with the owner's rows: what the site and the panel
  // already see. Writing exactly these records is what keeps db.json in step
  // with the code without a second list anywhere.
  const { slots } = buildAdSlotRegistry({ rows: stored })

  const created = []
  const updated = []
  const kept = []

  const rows = slots
    .filter((slot) => !slot.orphan)
    .map((slot) => {
      const previous = byKey.get(slot.key) || null
      const record = recordOf(slot, previous)
      if (!previous) created.push(slot.key)
      else if (JSON.stringify(previous) !== JSON.stringify(record)) updated.push(slot.key)
      else kept.push(slot.key)
      return record
    })

  // A row the templates do not know is history — copied across untouched.
  stored.forEach((row) => {
    const key = String(row?.key || row?.id || '').trim()
    if (!key || slots.some((slot) => slot.key === key && !slot.orphan)) return
    rows.push(row)
  })

  rows.sort(
    (a, b) => (Number(a.sortOrder) || 0) - (Number(b.sortOrder) || 0) ||
      String(a.key).localeCompare(String(b.key))
  )

  return { rows, created, updated, kept, stamp }
}

// ── Run it ─────────────────────────────────────────────────────────────────
const executedDirectly =
  process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('seed-ad-slots-pages.mjs')

if (executedDirectly) {
  const db = JSON.parse(readFileSync(DB_PATH, 'utf8'))
  const before = JSON.stringify(db.adSlots || [])
  const { rows, created, updated, kept } = seedAdSlots(db)

  db.adSlots = rows
  const after = JSON.stringify(rows)

  if (before !== after) {
    const tmp = `${DB_PATH}.tmp`
    writeFileSync(tmp, JSON.stringify(db, null, 2))
    renameSync(tmp, DB_PATH)
  }

  const active = rows.filter((row) => row.visible !== false).length
  console.log(`adSlots: ${rows.length} місць — ${created.length} створено, ${updated.length} оновлено, ${kept.length} без змін.`)
  console.log(`adSlots: ${active} активних, ${rows.length - active} вимкнених.`)
  console.log(before === after ? 'db.json не змінився — сід уже застосований.' : 'db.json оновлено.')
  if (created.length) console.log(`нові місця: ${created.join(', ')}`)
  if (updated.length) console.log(`оновлені місця: ${updated.join(', ')}`)
}
