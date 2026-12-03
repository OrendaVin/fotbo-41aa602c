// Seed/migration: give every advertising place its MEASURED size.
//
//   node scripts/add-slot-banner-sizes.mjs
//
// WHAT IT WRITES
//
//   db.json → `adSlots`, seven numbers per place — and nothing else:
//
//     { width, height,            the picture's own size, px
//       maxWidth,                 widest it may be drawn on a computer
//       tabletMaxWidth,           the same cap for a tablet
//       mobileMaxWidth,           the same cap for a phone
//       maxHeight,                optional ceiling (0 = none)
//       fitMode,                  «contain» or «fill-width»
//       ratio }                   the proportion those numbers imply
//
// WHY IT IS A MIGRATION AND NOT A RESET
//
//   Before this step a place only carried the room its layout reserved
//   (`maxWidth` + a proportion such as `6/1`). The arithmetic that turns those
//   into pixels lives in src/lib/bannerSize.js, and it produces EXACTLY the size
//   the site already draws — 1240 × 207 for a 6:1 strip, 600 × 150 for the grid
//   band. So running this changes nothing a visitor sees: it makes explicit what
//   the layout already decided, and hands the owner the fields to change it.
//
//   A row that already has a size keeps every number the owner set. Only fields
//   that are missing (or that are impossible — a width of 0, a cap wider than the
//   page column) are filled in. Running this twice changes nothing the second
//   time, and the script says so.
//
// WHAT IT NEVER TOUCHES
//
//   Banners (`adBanners`, `banners`, `productBanners`), requests, orders,
//   payments, prices, promotions, the catalog, the categories, VIP/ТОП. It reads
//   no banner at all: a place is a place, and a size is not a sale.
//
// A stored row whose page no longer mounts a strip (an `orphan`) is NOT dropped:
// it keeps its history and takes its own stored column as the reference, so its
// numbers stay meaningful in the panel.

import { readFileSync, renameSync, writeFileSync } from 'fs'
import { SLOT_TEMPLATES } from '../src/lib/adSlotRegistry.js'
import { SLOT_SIZE_FIELDS, resolveSlotSize } from '../src/lib/bannerSize.js'

const DB_PATH = 'db.json'
const now = new Date().toISOString()

/** The room the layout reserves for this key — or the row's own, if its page is gone. */
function referenceFor(row) {
  const key = String(row?.key || row?.id || '').trim()
  const template = SLOT_TEMPLATES.find((slot) => slot.key === key)
  if (template) return template
  return {
    maxWidth: Number(row?.maxWidth) || 1240,
    ratio: String(row?.ratio || '8/1'),
  }
}

/** The seven numbers a place should store, resolved and clamped. */
function sizeOf(row) {
  const size = resolveSlotSize(row, referenceFor(row))
  return {
    width: size.width,
    height: size.height,
    maxWidth: size.maxWidth,
    tabletMaxWidth: size.tabletMaxWidth,
    mobileMaxWidth: size.mobileMaxWidth,
    maxHeight: size.maxHeight,
    fitMode: size.fitMode,
    ratio: size.ratio,
  }
}

/**
 * Fills the size of every stored place.
 *
 * Exported so the check script can apply the same migration to a copy of the
 * database and compare the result with the file on disk.
 */
export function addSlotBannerSizes(db, { stamp = now } = {}) {
  const rows = Array.isArray(db.adSlots) ? db.adSlots : []
  const filled = []
  const updated = []
  const kept = []

  const next = rows.map((row) => {
    if (!row || typeof row !== 'object') return row
    const key = String(row.key || row.id || '').trim()
    const size = sizeOf(row)
    const missing = !(Number(row.width) > 0 && Number(row.height) > 0)
    const changed =
      SLOT_SIZE_FIELDS.some((field) => row[field] !== size[field]) || row.ratio !== size.ratio

    if (!changed) {
      kept.push(key)
      return row
    }
    if (missing) filled.push(key)
    else updated.push(key)

    return {
      ...row,
      ...size,
      // The stamp moves only when a number a visitor can notice has changed.
      updatedAt: String(row.updatedAt || stamp),
    }
  })

  return { rows: next, filled, updated, kept, stamp }
}

// ── Run it ─────────────────────────────────────────────────────────────────
const executedDirectly =
  process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('add-slot-banner-sizes.mjs')

if (executedDirectly) {
  const db = JSON.parse(readFileSync(DB_PATH, 'utf8'))
  const { rows, filled, updated, kept } = addSlotBannerSizes(db)
  const before = JSON.stringify(db.adSlots || [])
  db.adSlots = rows
  const after = JSON.stringify(rows)

  if (before !== after) {
    const tmp = `${DB_PATH}.tmp`
    writeFileSync(tmp, JSON.stringify(db, null, 2))
    renameSync(tmp, DB_PATH)
  }

  console.log(
    `adSlots: ${rows.length} місць — ${filled.length} отримали розмір, ${updated.length} виправлено, ${kept.length} без змін.`
  )
  if (filled.length) console.log(`розмір додано: ${filled.join(', ')}`)
  if (updated.length) console.log(`виправлено: ${updated.join(', ')}`)
  console.log(
    before === after ? 'db.json не змінився — розміри вже записані.' : 'db.json оновлено.'
  )
}
