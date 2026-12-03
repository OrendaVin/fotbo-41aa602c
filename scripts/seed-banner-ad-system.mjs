// Seed/migration: the DATA FOUNDATION of «Банерна реклама».
//
//   node scripts/seed-banner-ad-system.mjs            (writes db.json)
//   node scripts/seed-banner-ad-system.mjs --dry      (only reports)
//
// This is not a demo seed. It invents NO banner, NO order, NO payment and NO
// receipt: a made-up order in a working database is a lie the owner has to
// reconcile with his bank. What it does is make sure the collections the
// advertising system is built on exist and are coherent, so the five tabs of the
// section have something true to read on their first day:
//
//   db.json → adSlots                          one row per place the layout
//                                              really mounts, carrying its
//                                              measured size (width, height and
//                                              the three display caps)
//   db.json → adSlotHistory                    the journal of owner changes —
//                                              created empty, never invented
//   db.json → adBanners / bannerHistory        the banners and their journal
//   db.json → bannerOrders                     every buyer contact in ONE shape
//                                              («+380 67 123 45 67», lowercase
//                                              e-mail, one-space name)
//   db.json → bannerFormSettings               the upload limits the form reads
//   db.json → bannerPaymentSettings + journal  delegated to
//                                              scripts/seed-banner-payment-settings.mjs
//                                              (one implementation, not a second)
//
// SAFE TO RE-RUN. A row the owner already edited wins, always: only a MISSING
// place is created, only a size that is missing or impossible is corrected (that
// step is `scripts/add-slot-banner-sizes.mjs`, reused rather than copied), and a
// contact already in the canonical shape is left alone. The second run reports
// «без змін» and writes nothing.
//
// WHAT IT NEVER TOUCHES: `categories`, `homeCategories`, the catalog sections,
// the listings, the price list, the promotions, VIP/ТОП, `topupSettings`,
// `paymentSettings` (the tariff invoice's own row), the receipts and the users.

import { readFileSync, renameSync, writeFileSync } from 'fs'
import { dirname, resolve } from 'path'
import { fileURLToPath } from 'url'

import { SLOT_TEMPLATES, buildAdSlotRegistry } from '../src/lib/adSlotRegistry.js'
import { DEFAULT_FORM_SETTINGS, FORM_SETTINGS_COLLECTION, FORM_SETTINGS_ID } from '../src/lib/bannerSchedule.js'
import { BANNER_PAYMENT_HISTORY_COLLECTION } from '../src/lib/bannerPaymentSettings.js'
import { formatUaPhone, isValidUaPhone, uaPhoneDigits } from '../src/lib/format.js'
// The two existing migrations this one builds on — imported, not copied, so the
// three scripts can never write three slightly different rows.
import { addSlotBannerSizes } from './add-slot-banner-sizes.mjs'
import { seedBannerPaymentSettings } from './seed-banner-payment-settings.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const DB_PATH = resolve(ROOT, 'db.json')

/** The journal of owner changes to advertising places. */
export const AD_SLOT_HISTORY_COLLECTION = 'adSlotHistory'

const isPlainObject = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value)
const text = (value) => (value == null ? '' : String(value).trim())

/** The columns a stored place carries — exactly what the panel and the site read. */
const SLOT_ROW_FIELDS = [
  'id',
  'key',
  'name',
  'label',
  'description',
  'pageType',
  'pageTypes',
  'pageKey',
  'pageRoute',
  'position',
  'placement',
  'deviceDesktop',
  'deviceMobile',
  'devices',
  'status',
  'visible',
  'width',
  'height',
  'maxWidth',
  'tabletMaxWidth',
  'mobileMaxWidth',
  'maxHeight',
  'fitMode',
  'ratio',
  'minHeight',
  'sortOrder',
  'isSystem',
  'createdAt',
  'updatedAt',
]

/** One registry place → the row db.json stores. */
function rowFromSlot(slot, stamp) {
  const row = {}
  SLOT_ROW_FIELDS.forEach((field) => {
    if (slot?.[field] !== undefined) row[field] = slot[field]
  })
  row.createdAt = text(slot?.createdAt) || stamp
  row.updatedAt = text(slot?.updatedAt) || stamp
  return row
}

/**
 * The contacts of one order in ONE shape.
 *
 * The banner order form (task 8) writes «+380 67 123 45 67», a lowercase e-mail
 * and a trimmed name; an order placed before that form existed may hold
 * «0671234567» or «Ivan@Example.com». Normalising here means the admin card, the
 * Telegram alert and the buyer's own lookup compare the same strings — without
 * touching the numbers themselves: a phone that is not a Ukrainian mobile is
 * left exactly as the buyer typed it, because guessing at it would be worse than
 * printing it as it is.
 */
function normalizedContacts(order) {
  const record = isPlainObject(order) ? order : {}
  const name = text(record.customerName ?? record.name)
    .replace(/\s+/g, ' ')
  const phoneRaw = text(record.phone)
  const phone =
    phoneRaw && isValidUaPhone(phoneRaw)
      ? formatUaPhone(phoneRaw)
      : phoneRaw
  const email = text(record.email).toLowerCase()
  return { name, phone, email }
}

/**
 * The migration, as a pure function over a database object.
 *
 * Exported so a check script can apply it to a copy and compare the result with
 * the file on disk — the same function, not a second description of it.
 */
export function seedBannerAdSystem(db, { stamp = new Date().toISOString() } = {}) {
  const database = isPlainObject(db) ? db : {}
  const report = {
    placesCreated: [],
    placesKept: 0,
    placesFilledSize: [],
    placesFixedSize: [],
    placesOrphan: [],
    collectionsCreated: [],
    formSettings: 'kept',
    ordersTouched: 0,
    payments: null,
  }

  // ── 1. The places: one stored row per mount point ─────────────────────────
  const rows = Array.isArray(database.adSlots) ? database.adSlots.slice() : []
  const byKey = new Map()
  rows.forEach((row) => {
    const key = text(row?.key || row?.id)
    if (key && !byKey.has(key)) byKey.set(key, row)
  })

  // The canonical list, so a place created here is byte-identical to what the
  // panel would have shown for it.
  const canonical = new Map(
    buildAdSlotRegistry({ rows }).slots.map((slot) => [slot.key, slot])
  )

  SLOT_TEMPLATES.forEach((template) => {
    if (byKey.has(template.key)) {
      report.placesKept += 1
      return
    }
    const slot = canonical.get(template.key)
    if (!slot) return
    rows.push(rowFromSlot(slot, stamp))
    report.placesCreated.push(template.key)
  })

  // A stored row whose page no longer mounts a strip is HISTORY, not rubbish:
  // it keeps its numbers, its name and every banner sold to it.
  rows.forEach((row) => {
    const key = text(row?.key || row?.id)
    if (key && !SLOT_TEMPLATES.some((template) => template.key === key)) {
      report.placesOrphan.push(key)
    }
  })

  database.adSlots = rows

  // ── 2. The sizes: a place never stays «0 × 0» ────────────────────────────
  // The existing migration does the arithmetic (and never widens a place past
  // the column its layout reserves). Reused as a function, not copied.
  const sized = addSlotBannerSizes(database, { stamp })
  database.adSlots = sized.rows
  report.placesFilledSize = sized.filled
  report.placesFixedSize = sized.updated

  // ── 3. The collections the five tabs read ────────────────────────────────
  const ensureList = (key) => {
    if (Array.isArray(database[key])) return
    database[key] = []
    report.collectionsCreated.push(key)
  }
  ;['adBanners', 'bannerHistory', 'bannerOrders', AD_SLOT_HISTORY_COLLECTION].forEach(ensureList)

  // ── 4. The form's limits (one row, the defaults) ─────────────────────────
  const formRows = Array.isArray(database[FORM_SETTINGS_COLLECTION])
    ? database[FORM_SETTINGS_COLLECTION]
    : []
  if (!formRows.some((row) => text(row?.id) === FORM_SETTINGS_ID) && !formRows.length) {
    database[FORM_SETTINGS_COLLECTION] = [{ ...DEFAULT_FORM_SETTINGS, createdAt: stamp, updatedAt: stamp }]
    report.formSettings = 'created'
  }

  // ── 5. The requisites — the existing seed, called not copied ─────────────
  const payment = seedBannerPaymentSettings(database, { stamp })
  report.payments = payment.report
  if (!Array.isArray(database[BANNER_PAYMENT_HISTORY_COLLECTION])) {
    database[BANNER_PAYMENT_HISTORY_COLLECTION] = []
    report.collectionsCreated.push(BANNER_PAYMENT_HISTORY_COLLECTION)
  }

  // ── 6. Buyer contacts, in one shape ──────────────────────────────────────
  if (Array.isArray(database.bannerOrders)) {
    database.bannerOrders = database.bannerOrders.map((order) => {
      if (!isPlainObject(order)) return order
      const contacts = normalizedContacts(order)
      const changed =
        text(order.customerName) !== contacts.name ||
        text(order.phone) !== contacts.phone ||
        text(order.email) !== contacts.email
      if (!changed) return order
      report.ordersTouched += 1
      return {
        ...order,
        customerName: contacts.name,
        phone: contacts.phone,
        email: contacts.email,
        updatedAt: text(order.updatedAt) || stamp,
      }
    })
  }

  return { db: database, report }
}

/** Writes the database back atomically — a crash mid-write cannot truncate it. */
function writeDbFile(db) {
  const tmp = `${DB_PATH}.tmp`
  writeFileSync(tmp, JSON.stringify(db, null, 2))
  renameSync(tmp, DB_PATH)
}

// ── Running the file directly ─────────────────────────────────────────────
const isDirectRun =
  process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))

if (isDirectRun) {
  const dry = process.argv.includes('--dry')
  const before = readFileSync(DB_PATH, 'utf8')
  const db = JSON.parse(before)
  const { db: next, report } = seedBannerAdSystem(db)

  console.log('Банерна реклама: дані')
  console.log(
    `  · місця: ${next.adSlots.length} у базі — ${report.placesCreated.length} створено, ${report.placesKept} уже були`
  )
  if (report.placesCreated.length) console.log(`    створено: ${report.placesCreated.join(', ')}`)
  if (report.placesFilledSize.length) console.log(`    розмір додано: ${report.placesFilledSize.join(', ')}`)
  if (report.placesFixedSize.length) console.log(`    розмір виправлено: ${report.placesFixedSize.join(', ')}`)
  if (report.placesOrphan.length) {
    console.log(`    поза макетом (історія збережена): ${report.placesOrphan.join(', ')}`)
  }
  console.log(
    `  · колекції: ${report.collectionsCreated.length ? report.collectionsCreated.join(', ') : 'уже на місці'}`
  )
  console.log(`  · ліміти форми: ${report.formSettings === 'created' ? 'створено' : 'уже налаштовані'}`)
  console.log(
    `  · реквізити оплати: ${report.payments.settings === 'created' ? 'створено' : 'уже налаштовані'}`
  )
  console.log(
    `  · контакти замовлень: ${report.ordersTouched ? `оновлено ${report.ordersTouched}` : 'уже в одному вигляді'}`
  )

  const after = JSON.stringify(next, null, 2)
  if (dry) {
    console.log(after === before ? '  · --dry: змін немає' : '  · --dry: db.json НЕ записано')
  } else if (after === before) {
    console.log('  · db.json не змінився')
  } else {
    writeDbFile(next)
    console.log('  · db.json записано')
  }
}
