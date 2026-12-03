// Seed/migration: the requisites banner advertising is paid to, and their journal.
//
//   node scripts/seed-banner-payment-settings.mjs
//
// WHAT IT WRITES — and nothing else
//
//   db.json → `bannerPaymentSettings`          ONE row (id «bannerPayments»): the
//                                              recipient, the bank, the card, the
//                                              IBAN, the instruction and the
//                                              «прийом оплати» switch.
//
//   db.json → `bannerPaymentSettingsHistory`   an empty list when the collection
//                                              does not exist yet. No invented
//                                              events: the journal starts with the
//                                              owner's first real change.
//
// WHERE THE STARTING NUMBERS COME FROM
//
//   The card that banner advertising is paid to today lives in `topupSettings` —
//   the same row the payment page has been reading all along (see
//   AUDIT_BANNER_PAYMENTS.md §3). The seed COPIES it: recipient, bank, card,
//   IBAN, instruction and the on/off state. That means the day this ships, a
//   buyer's payment page shows the SAME number it showed yesterday. The owner
//   gets a form to edit, not a page that stopped working.
//
//   Nothing is invented and nothing is picked by taste: if `topupSettings` has no
//   card, the row starts empty WITH PAYMENT SWITCHED OFF — a page that can take
//   money with no number to transfer to would be worse than a page that says
//   nothing.
//
// SAFE TO RE-RUN. A row the owner already saved wins, always: the second run
// reports «уже налаштовано» and writes nothing. A field the owner deliberately
// cleared is not filled back in either — only a MISSING row is seeded.
//
// WHAT IT NEVER TOUCHES: `topupSettings` and `paymentSettings` (the top-up and
// the tariff invoice keep their own reqisites), `bannerOrders`, the receipts,
// the payments, `adBanners`, `adSlots`, the prices, the promotions and VIP/ТОП.

import { readFileSync, renameSync, writeFileSync } from 'fs'
import { dirname, resolve } from 'path'
import { fileURLToPath } from 'url'

import {
  BANNER_PAYMENT_HISTORY_COLLECTION,
  BANNER_PAYMENT_SETTINGS_COLLECTION,
  BANNER_PAYMENT_SETTINGS_ID,
  bannerPaymentsOpen,
  maskCardNumber,
} from '../src/lib/bannerPaymentSettings.js'
// The row-builder lives in the server module — ONE implementation, shared with
// the lazy first read, so the seed and the running site can never produce two
// different starting rows. That module imports nothing but the rules above, so
// loading it here starts no server.
import { buildSeededBannerPaymentSettings } from '../server-banner-payment-settings.js'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const DB_PATH = resolve(ROOT, 'db.json')

const isPlainObject = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value)

/**
 * The migration, as a pure function over a database object.
 *
 * Exported so a check script can apply it to a copy and compare the result with
 * the file on disk — the same function, not a second description of it.
 */
export function seedBannerPaymentSettings(db, { stamp = new Date().toISOString() } = {}) {
  const database = isPlainObject(db) ? db : {}
  const report = { settings: 'kept', history: 'kept', seeded: null }

  const rows = Array.isArray(database[BANNER_PAYMENT_SETTINGS_COLLECTION])
    ? database[BANNER_PAYMENT_SETTINGS_COLLECTION]
    : []
  const existing =
    rows.find((row) => String(row?.id || '') === BANNER_PAYMENT_SETTINGS_ID) || rows[0] || null

  if (!existing) {
    const source = (Array.isArray(database.topupSettings) ? database.topupSettings : [])[0] || {}
    const cardNumber = String(source.cardNumber || '')
    const fresh = buildSeededBannerPaymentSettings(database, { stamp })

    // No card anywhere means there is nothing to accept money with. The row is
    // still created (so the panel has a form to fill in), but switched OFF — and
    // the owner has to turn it on deliberately, after typing a number.
    if (!cardNumber.replace(/\D/g, '')) fresh.paymentsEnabled = false

    database[BANNER_PAYMENT_SETTINGS_COLLECTION] = [...rows, fresh]
    report.settings = 'created'
    report.seeded = {
      from: 'topupSettings',
      cardNumberMask: maskCardNumber(fresh.cardNumber),
      paymentsEnabled: fresh.paymentsEnabled,
    }
  }

  if (!Array.isArray(database[BANNER_PAYMENT_HISTORY_COLLECTION])) {
    database[BANNER_PAYMENT_HISTORY_COLLECTION] = []
    report.history = 'created'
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
  const db = JSON.parse(readFileSync(DB_PATH, 'utf8'))
  const { db: next, report } = seedBannerPaymentSettings(db)

  const settingsLine =
    report.settings === 'created'
      ? 'створено реквізити банерної реклами'
      : 'реквізити банерної реклами вже налаштовані'
  const historyLine =
    report.history === 'created' ? 'створено журнал змін' : 'журнал змін уже на місці'

  console.log('Оплата банерної реклами: дані')
  console.log(`  · ${settingsLine}`)
  console.log(`  · ${historyLine}`)

  if (report.seeded) {
    const row = next[BANNER_PAYMENT_SETTINGS_COLLECTION][0]
    console.log(`  · номер картки: ${report.seeded.cardNumberMask || 'не вказано'}`)
    console.log(`  · прийом оплати: ${bannerPaymentsOpen(row) ? 'відкрито' : 'зупинено'}`)
    console.log(`  · джерело: ${report.seeded.from} (та сама картка, що й досі)`)
  }

  if (report.settings !== 'kept' || report.history === 'created') {
    writeDbFile(next)
    console.log('  · db.json записано')
  } else {
    console.log('  · db.json не змінювався')
  }
}
