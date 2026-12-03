// Seed/migration: the banner form's own settings row, and the history log.
//
//   node scripts/seed-banner-form-settings.mjs
//
// WHAT IT WRITES — and nothing else
//
//   db.json → `bannerFormSettings`   ONE row (id «bannerForm»): which file types
//                                    the upload accepts, the size cap, the
//                                    minimum picture width and how many history
//                                    entries one banner keeps. Missing fields are
//                                    filled from src/lib/bannerSchedule.js, so
//                                    the rules the panel prints and the rules the
//                                    server applies are the same numbers.
//
//   db.json → `bannerHistory`        an empty list if the collection does not
//                                    exist yet. No invented events: the log
//                                    starts with the owner's first real change.
//
//   db.json → `adBanners`            ONLY missing fields on rows that already
//                                    exist — never a new banner, never a deleted
//                                    one, never a changed picture, link, price or
//                                    date. A banner bought before the form
//                                    existed gets the three fields the form needs
//                                    to describe it honestly:
//                                      status    «published»/«paused» — the
//                                                decision its `enabled` flag
//                                                already meant;
//                                      pageType  the kind of page its place
//                                                stands on (the registry's own
//                                                answer);
//                                      pageId    «type:<kind>» — «every page of
//                                                that kind», which is exactly
//                                                what such a banner has always
//                                                done.
//                                    Its `enabled`, `startsAt`, `endsAt`,
//                                    `imageUrl`, `href` and `orderId` stay
//                                    untouched, so the storefront keeps showing
//                                    it without a single change.
//
// SAFE TO RE-RUN. A field the owner already filled — or changed — wins. The
// second run reports «уже налаштовано» and writes nothing.
//
// WHAT IT NEVER TOUCHES: the categories, the ad places (`adSlots`, task 4/5),
// the prices, the orders, the receipts, the payments, VIP/ТОП, and `banners`
// (the older side-rail collection, which is a different thing and is not part of
// the banner section).

import { readFileSync, renameSync, writeFileSync } from 'fs'
import { dirname, resolve } from 'path'
import { fileURLToPath } from 'url'

import { buildAdSlotRegistry } from '../src/lib/adSlotRegistry.js'
import {
  BANNER_COLLECTION,
  BANNER_HISTORY_COLLECTION,
  DEFAULT_FORM_SETTINGS,
  FORM_SETTINGS_COLLECTION,
  FAMILY_PAGE_PREFIX,
  formSettings,
} from '../src/lib/bannerSchedule.js'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const DB_PATH = resolve(ROOT, 'db.json')

const isPlainObject = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value)

/**
 * The migration, as a pure function over a database object.
 *
 * Exported so the check scripts can apply it to a copy and compare the result
 * with the file on disk — the same function, not a second description of it.
 */
export function seedBannerForm(db, { stamp = new Date().toISOString() } = {}) {
  const database = isPlainObject(db) ? db : {}
  const report = { settings: 'kept', history: 'kept', banners: [], created: [] }

  // ── 1. The settings row ────────────────────────────────────────────────
  const storedRows = Array.isArray(database[FORM_SETTINGS_COLLECTION])
    ? database[FORM_SETTINGS_COLLECTION]
    : []
  const existing = storedRows.find((row) => String(row?.id || '') === DEFAULT_FORM_SETTINGS.id) || null

  if (!existing) {
    const fresh = {
      ...formSettings({}),
      id: DEFAULT_FORM_SETTINGS.id,
      updatedAt: stamp,
      createdAt: stamp,
    }
    database[FORM_SETTINGS_COLLECTION] = [...storedRows, fresh]
    report.settings = 'created'
  } else {
    // A row that predates a rule takes the rule's default — the panel must not
    // read `undefined` for a limit and fall back to a different number later.
    const merged = formSettings(existing)
    const changed =
      JSON.stringify(merged) !== JSON.stringify({ ...DEFAULT_FORM_SETTINGS, ...existing })
    if (changed && !existing.updatedAt) {
      database[FORM_SETTINGS_COLLECTION] = storedRows.map((row) =>
        row === existing ? { ...merged, updatedAt: stamp } : row
      )
      report.settings = 'completed'
    }
  }

  // ── 2. The history log exists (empty, with no invented events) ──────────
  if (!Array.isArray(database[BANNER_HISTORY_COLLECTION])) {
    database[BANNER_HISTORY_COLLECTION] = []
    report.history = 'created'
  }

  // ── 3. The rows that already exist get the fields the form reads ───────
  const slots = buildAdSlotRegistry({
    rows: Array.isArray(database.adSlots) ? database.adSlots : [],
  }).slots
  const banners = Array.isArray(database[BANNER_COLLECTION]) ? database[BANNER_COLLECTION] : []

  database[BANNER_COLLECTION] = banners.map((row) => {
    if (!isPlainObject(row)) return row
    const next = { ...row }
    const added = []

    if (!String(next.status || '').trim()) {
      next.status = next.enabled === false ? 'paused' : 'published'
      added.push('status')
    }

    const key = String(next.slotKey || next.slot || '')
    const slot = slots.find((candidate) => candidate.key === key || candidate.id === key) || null

    if (!String(next.pageType || '').trim() && slot) {
      const kinds = Array.isArray(slot.pageTypes) ? slot.pageTypes : [slot.pageType]
      const kind = kinds.find((type) => type && type !== 'global') || ''
      if (kind) {
        next.pageType = kind
        added.push('pageType')
      }
    }
    if (!String(next.pageId || '').trim() && String(next.pageType || '').trim()) {
      next.pageId = `${FAMILY_PAGE_PREFIX}${next.pageType}`
      added.push('pageId')
    }
    if (next.price == null) {
      next.price = 0
      added.push('price')
    }
    if (!String(next.title || '').trim()) {
      next.title = String(next.name || '').trim() || 'Банер без назви'
      added.push('title')
    }

    if (added.length) {
      report.banners.push({ id: String(next.id || ''), added })
      report.created.push(String(next.id || ''))
    }
    return next
  })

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
  const { db: next, report } = seedBannerForm(db)

  const settingsLine =
    report.settings === 'created'
      ? 'створено налаштування форми'
      : report.settings === 'completed'
        ? 'доповнено налаштування форми'
        : 'налаштування форми вже на місці'
  const historyLine =
    report.history === 'created' ? 'створено журнал змін' : 'журнал змін уже на місці'

  const changed = report.banners.length
  console.log('Форма банера: дані')
  console.log(`  · ${settingsLine}`)
  console.log(`  · ${historyLine}`)
  console.log(
    changed
      ? `  · доповнено ${changed} раніше створених банерів (без зміни картинок, цін і строків)`
      : '  · усі раніше створені банери вже описані — нічого не змінено'
  )
  report.banners.forEach((row) => console.log(`      ${row.id}: + ${row.added.join(', ')}`))

  if (report.settings !== 'kept' || report.history === 'created' || changed) {
    writeDbFile(next)
    console.log('  · db.json записано')
  } else {
    console.log('  · db.json не змінювався')
  }
}
