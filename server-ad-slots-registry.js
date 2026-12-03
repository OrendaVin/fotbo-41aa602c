// ── THE PLACES OF «БАНЕРНА РЕКЛАМА» — one registry, one write door ──────────
//
// An advertising place is a strip a page reserves. The catalogue of places is
// DERIVED — src/lib/adSlotRegistry.js holds the templates the pages really
// mount, and db.json → `adSlots` holds only what the owner changed about them
// (the name, the sentence, the order, the switches and the seven numbers of the
// size). This module is the ONE door through which such a change may come:
//
//   GET   /api/ad-slots                      admin   the whole registry + counters
//   GET   /api/ad-slots/:key                 admin   one place + its journal
//   GET   /api/ad-slots/:key/history         admin   the journal alone
//   PATCH /api/ad-slots/:key                 admin   change a place (validated)
//
// WHY NOT THE GENERIC COLLECTION. `/api/adSlots/:id` already exists (the generic
// REST guard in server.js) and the older screens still write through it, so it
// keeps working untouched. What it CANNOT do is protect the invariants that make
// a place sellable: a width never wider than the column the layout reserves, a
// name a person can read, one switch instead of two contradictory ones — and a
// journal of who moved what, which is the only way «коли ви змінили розмір?» is
// answerable a year later. So this route validates, normalises and journals;
// the collection stays for everything that already uses it.
//
// NOTHING IS EVER DELETED. Disabling a place writes `visible: false` and keeps
// the row, its numbers and every banner that was ever sold to it. Its history is
// append-only (`adSlotHistory`), capped, and readable per place.
//
// WHAT THIS MODULE DOES NOT TOUCH: banners (`adBanners`), the banner journal,
// orders, receipts, payments, prices, the catalog, user accounts and the VIP/ТОП
// promotion system. It reads `adSlots`; it writes `adSlots`, `adSlotHistory` and
// one line of `auditLog`.
//
// THE SERVER HAS NO ROUTER. The real addresses a place covers (`pageRoutes`) are
// counted in the browser from src/lib/sitePages.js, so they are absent here and
// every other field is identical on both sides — it is the same module.

import {
  SLOT_TEMPLATES,
  adSlotByKey,
  applySlotEdit,
  buildAdSlotRegistry,
  normalizeSlotEdit,
  slotChangesText,
  slotFieldLabel,
  slotValueLabel,
  slotsCountLabel,
  slotTemplate,
} from './src/lib/adSlotRegistry.js'
import { summarizeSlotSizes } from './src/lib/bannerSize.js'

/** The journal of owner changes to places — one collection, appended only. */
export const AD_SLOT_HISTORY_COLLECTION = 'adSlotHistory'

/** How many journal lines are kept. Enough for years, small enough for db.json. */
export const AD_SLOT_HISTORY_LIMIT = 400

/** Where the owner's changes live. */
export const AD_SLOTS_COLLECTION = 'adSlots'

const isPlainObject = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value)
const listOf = (db, key) => (Array.isArray(db?.[key]) ? db[key] : [])
const text = (value) => (value == null ? '' : String(value).trim())

// ---------------------------------------------------------------------------
// Reading
// ---------------------------------------------------------------------------

/** The registry as it stands in one database read. Pure: never writes. */
export function adSlotRegistryOf(db = {}) {
  const database = isPlainObject(db) ? db : {}
  const rows = listOf(database, AD_SLOTS_COLLECTION)
  const registry = buildAdSlotRegistry({ rows })
  return {
    slots: registry.slots,
    summary: registry.summary,
    // The size layer counted from the same places: how many already carry a real
    // measured size and how many the owner changed from the layout's own.
    sizes: summarizeSlotSizes(registry.slots),
    sources: registry.sources,
    generatedAt: new Date().toISOString(),
  }
}

/** One place by key, from the registry, or null. */
export function adSlotOf(db, key) {
  return adSlotByKey(adSlotRegistryOf(db).slots, key)
}

/** The journal of one place (or of all of them), newest first. */
export function adSlotHistoryOf(db, { key = '', limit = 40 } = {}) {
  const wanted = text(key)
  const rows = listOf(db, AD_SLOT_HISTORY_COLLECTION)
    .filter((entry) => (wanted ? text(entry?.slotKey) === wanted : true))
    .slice()
    .sort((a, b) => String(b?.createdAt || '').localeCompare(String(a?.createdAt || '')))
  return typeof limit === 'number' && limit > 0 ? rows.slice(0, limit) : rows
}

// ---------------------------------------------------------------------------
// Who is at the panel
// ---------------------------------------------------------------------------

/**
 * The person behind a change: the same two doors this panel has — the shared
 * owner password (`admin`) and an account promoted to administrator.
 */
function actorOf(req, db, deps) {
  const fallback = { login: 'admin', name: 'Адміністратор' }
  if (typeof deps.sessionOf !== 'function') return fallback
  let session = null
  try {
    session = deps.sessionOf(req)
  } catch {
    session = null
  }
  if (!session) return fallback
  const login = text(session.subjectId) || 'admin'
  if (login === 'admin') return fallback
  const account = listOf(db, 'users').find((user) => String(user?.id) === login) || null
  const name = text(account?.name) || text(account?.login) || text(account?.email)
  return { login, name: name || 'Адміністратор' }
}

/** A journal line: what moved, from what, to what, by whom, and when. */
export function adSlotHistoryEntry({ slotKey, action, changes = [], before = {}, after = {}, actor, at }) {
  const stamp = text(at) || new Date().toISOString()
  return {
    id: `slot-${slotKey}-${stamp}-${Math.random().toString(36).slice(2, 8)}`,
    slotKey,
    action,
    changes,
    label: slotChangesText(changes),
    before: {
      name: text(before?.name),
      visible: before?.visible !== false,
      width: Number(before?.width) || 0,
      height: Number(before?.height) || 0,
    },
    after: {
      name: text(after?.name),
      visible: after?.visible !== false,
      width: Number(after?.width) || 0,
      height: Number(after?.height) || 0,
    },
    actorLogin: text(actor?.login) || 'admin',
    actorName: text(actor?.name) || 'Адміністратор',
    createdAt: stamp,
  }
}

/** The word the journal uses for this kind of change. */
function actionOf(changes = []) {
  const fields = (Array.isArray(changes) ? changes : []).map((change) => change.field)
  if (!fields.length) return 'unchanged'
  if (fields.every((field) => field === 'visible')) return 'visibility_changed'
  if (fields.every((field) => ['width', 'height', 'maxWidth', 'tabletMaxWidth', 'mobileMaxWidth', 'maxHeight', 'fitMode'].includes(field))) {
    return 'size_changed'
  }
  return 'place_updated'
}

// ---------------------------------------------------------------------------
// Writing
// ---------------------------------------------------------------------------

/**
 * Change one place.
 *
 * Returns `{ ok, status, error, errors, saved, slot, changes, history }`.
 *
 * A REJECTED CHANGE WRITES NOTHING — not the row, not the journal, not the
 * stamp, so a form with one bad number cannot half-save a place. A change that
 * moves nothing is not written either: opening a card and saving it twice must
 * not fill the journal with empty lines.
 */
export function saveAdSlot(db, key, patch, { actor = null } = {}) {
  const slotKey = text(key)
  if (!slotKey) return { ok: false, status: 400, error: 'Не вказано рекламне місце.' }

  const slots = adSlotRegistryOf(db).slots
  const current = adSlotByKey(slots, slotKey)
  if (!current) {
    return { ok: false, status: 404, error: 'Такого рекламного місця немає в реєстрі.' }
  }

  const edited = normalizeSlotEdit({ key: slotKey, current, patch })
  if (!edited.ok) {
    return { ok: false, status: 400, error: Object.values(edited.errors)[0], errors: edited.errors }
  }
  if (!Object.keys(edited.values).length) {
    return { ok: false, status: 400, error: 'Немає жодного поля для збереження.' }
  }

  const rows = listOf(db, AD_SLOTS_COLLECTION)
  const storedRow = rows.find((row) => text(row?.key || row?.id) === slotKey) || null
  const now = new Date().toISOString()
  const nextRow = applySlotEdit({
    key: slotKey,
    row: storedRow,
    values: edited.values,
    template: slotTemplate(slotKey),
    at: now,
  })

  // Nothing moved: the row keeps its old stamp and the journal stays as it is.
  if (!edited.changes.length) {
    return {
      ok: true,
      saved: false,
      slot: current,
      changes: [],
      history: adSlotHistoryOf(db, { key: slotKey, limit: 40 }),
      message: 'Змін немає — місце лишилося таким самим.',
    }
  }

  db[AD_SLOTS_COLLECTION] = storedRow
    ? rows.map((row) => (row === storedRow ? nextRow : row))
    : [...rows, nextRow]

  const entry = adSlotHistoryEntry({
    slotKey,
    action: actionOf(edited.changes),
    changes: edited.changes,
    before: current,
    after: { ...current, ...edited.values },
    actor,
    at: now,
  })
  db[AD_SLOT_HISTORY_COLLECTION] = [entry, ...listOf(db, AD_SLOT_HISTORY_COLLECTION)].slice(
    0,
    AD_SLOT_HISTORY_LIMIT
  )

  // One line of the general journal too: an owner scrolling `auditLog` must not
  // have to know that places keep their own log.
  db.auditLog = [
    ...listOf(db, 'auditLog'),
    {
      id: `${entry.id}-audit`,
      actorId: actor?.login || 'admin',
      actorRole: 'admin',
      action: 'ad_slot_updated',
      entity: AD_SLOTS_COLLECTION,
      entityId: slotKey,
      details: `${slotFieldLabel(edited.changes[0].field)}: ${slotValueLabel(
        edited.changes[0].field,
        edited.changes[0].before
      )} → ${slotValueLabel(edited.changes[0].field, edited.changes[0].after)}${
        edited.changes.length > 1 ? ` (і ще ${edited.changes.length - 1})` : ''
      }`,
      createdAt: now,
    },
  ].slice(-2000)

  const after = adSlotByKey(adSlotRegistryOf(db).slots, slotKey) || current

  return {
    ok: true,
    saved: true,
    slot: after,
    changes: edited.changes,
    history: adSlotHistoryOf(db, { key: slotKey, limit: 40 }),
    message: 'Місце збережено.',
  }
}

// ---------------------------------------------------------------------------
// Routes
// ---------------------------------------------------------------------------

/**
 * Mount the registry. Registered ABOVE the generic `/api/:collection` guard in
 * server.js, or `/api/ad-slots` would be read as a collection named «ad-slots».
 */
export function registerAdSlotsRegistryRoutes(app, dependencies = {}) {
  const deps = dependencies || {}
  if (typeof deps.readDb !== 'function' || typeof deps.writeDb !== 'function') {
    throw new Error('registerAdSlotsRegistryRoutes: readDb and writeDb are required')
  }

  const adminOnly = (req, res) => {
    if (typeof deps.isAuthed === 'function' && deps.isAuthed(req)) return true
    res.status(401).json({ error: 'Сесія панелі завершилася — увійдіть у панель ще раз.' })
    return false
  }

  const readLimit =
    typeof deps.limiter === 'function'
      ? deps.limiter({ name: 'ad-slots', limit: 240, windowMs: 5 * 60 * 1000 })
      : (_req, _res, next) => next()
  const writeLimit =
    typeof deps.limiter === 'function'
      ? deps.limiter({ name: 'ad-slots-write', limit: 90, windowMs: 15 * 60 * 1000 })
      : (_req, _res, next) => next()

  // The registry: every place a banner may stand in, what it measures on each
  // screen, whether it is open, and how many of them carry an owned size.
  app.get('/api/ad-slots', readLimit, (req, res) => {
    if (!adminOnly(req, res)) return
    try {
      const db = deps.readDb()
      const registry = adSlotRegistryOf(db)
      res.set('Cache-Control', 'no-store')
      res.json({
        ...registry,
        labels: {
          total: slotsCountLabel(registry.summary.total),
          active: slotValueLabel('visible', true),
          disabled: slotValueLabel('visible', false),
        },
        historyTotal: listOf(db, AD_SLOT_HISTORY_COLLECTION).length,
        // The vocabulary a form needs, so no screen spells a position twice.
        meta: {
          templates: SLOT_TEMPLATES.length,
          historyLimit: AD_SLOT_HISTORY_LIMIT,
        },
      })
    } catch (error) {
      console.error('[ad-slots] не вдалося прочитати реєстр місць', error)
      res.status(500).json({ error: 'Не вдалося прочитати рекламні місця.' })
    }
  })

  // The journal of one place comes BEFORE `/:key` in spirit — Express matches on
  // the number of segments, so the two can never shadow each other.
  app.get('/api/ad-slots/:key/history', readLimit, (req, res) => {
    if (!adminOnly(req, res)) return
    try {
      const db = deps.readDb()
      res.set('Cache-Control', 'no-store')
      res.json({
        slotKey: text(req.params.key),
        history: adSlotHistoryOf(db, { key: req.params.key }),
        limit: AD_SLOT_HISTORY_LIMIT,
      })
    } catch (error) {
      console.error('[ad-slots] не вдалося прочитати журнал місця', error)
      res.status(500).json({ error: 'Не вдалося прочитати журнал змін місця.' })
    }
  })

  app.get('/api/ad-slots/:key', readLimit, (req, res) => {
    if (!adminOnly(req, res)) return
    try {
      const db = deps.readDb()
      const slot = adSlotOf(db, req.params.key)
      if (!slot) return res.status(404).json({ error: 'Такого рекламного місця немає в реєстрі.' })
      res.set('Cache-Control', 'no-store')
      res.json({ slot, history: adSlotHistoryOf(db, { key: req.params.key }) })
    } catch (error) {
      console.error('[ad-slots] не вдалося прочитати місце', error)
      res.status(500).json({ error: 'Не вдалося прочитати рекламне місце.' })
    }
  })

  app.patch('/api/ad-slots/:key', writeLimit, (req, res) => {
    if (!adminOnly(req, res)) return
    try {
      // The actor is resolved FIRST: naming the person touches the session, and a
      // session touch writes db.json. The snapshot we modify is taken after it,
      // so a save cannot roll back the stamp it just moved.
      const actor = actorOf(req, deps.readDb(), deps)
      const db = deps.readDb()
      const result = saveAdSlot(db, req.params.key, req.body || {}, { actor })

      if (!result.ok) {
        return res.status(result.status || 400).json({
          error: result.error,
          errors: result.errors || {},
        })
      }

      if (result.saved && typeof deps.writeDb === 'function') deps.writeDb(db)

      res.set('Cache-Control', 'no-store')
      res.json({
        saved: result.saved,
        slot: result.slot,
        changes: result.changes,
        history: result.history,
        summary: adSlotRegistryOf(db).summary,
        message: result.message,
      })
    } catch (error) {
      console.error('[ad-slots] не вдалося зберегти місце', error)
      res.status(500).json({ error: 'Не вдалося зберегти рекламне місце. Спробуйте ще раз.' })
    }
  })
}
