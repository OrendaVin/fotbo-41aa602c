// ── THE REQUISITES OF BANNER ADVERTISING — one row, one journal, one switch ──
//
// «Банерна реклама» → «Налаштування оплати реклами» is a screen, but the money
// itself lives here: the card a buyer of banner advertising transfers to, whether
// that card is being accepted today, and the record of who changed it and when.
//
//   GET   /api/banner-payment-settings               public  what a buyer may see
//   GET   /api/admin/banner-payment-settings         admin   the row + the journal
//   PUT   /api/admin/banner-payment-settings         admin   save the whole form
//   PATCH /api/admin/banner-payment-settings         admin   one field (the switch)
//   GET   /api/admin/banner-payment-settings/history admin   the journal on its own
//
// WHY THESE ADDRESSES ARE NOT A COLLECTION. `/api/banner-payment-settings` has
// two segments, so the generic `/api/:collection` guard below in server.js would
// never match it — but the routes are registered ABOVE that guard anyway, and the
// collection is listed as private in admin.config.json, so no door is left open
// by accident. The card number must never be readable by walking the raw API:
// `bannerPaymentSettings` is private, and this module is the only way in.
//
// WHY THE PUBLIC ANSWER IS BUILT AND NOT FILTERED. While payment is switched off
// the buyer receives an object that contains NO card number, NO bank and NO
// recipient — see `publicBannerPaymentSettings()`. Hiding happens where the
// answer is composed, so a future screen cannot forget to hide a field.
//
// NOTHING IS EVER DELETED. Stopping payment does not clear the card: the owner
// switches the row off, the buyer stops seeing it, and switching back on restores
// exactly what was there. Every real change is appended to
// `bannerPaymentSettingsHistory` with the values it moved FROM and TO — a card
// change is a money question, and «коли це сталося і хто це зробив» must be
// answerable years later.
//
// WHAT THIS MODULE DOES NOT TOUCH. The orders (`bannerOrders`), the receipts, the
// payments, the prices, the places, `adBanners`, VIP/ТОП and the tariff invoice's
// own `paymentSettings` row are not read or written here. The tariff invoice keeps
// reading its own row; banner advertising gets its own, which is what task 4 wires
// into the buyer's page.

import {
  BANNER_PAYMENT_CURRENCY,
  BANNER_PAYMENT_DEFAULTS,
  BANNER_PAYMENT_DEFAULT_INSTRUCTIONS,
  BANNER_PAYMENT_FIELDS,
  BANNER_PAYMENT_HISTORY_COLLECTION,
  BANNER_PAYMENT_HISTORY_LIMIT,
  BANNER_PAYMENT_SETTINGS_COLLECTION,
  BANNER_PAYMENT_SETTINGS_ID,
  BANNER_SERVICE_NAME,
  bannerPaymentChanges,
  bannerPaymentHistoryEntry,
  bannerPaymentStatus,
  formatCardNumber,
  maskCardNumber,
  normalizeBannerPaymentSettings,
  publicBannerPaymentSettings,
  sortBannerPaymentHistory,
  validateBannerPaymentSettings,
} from './src/lib/bannerPaymentSettings.js'

/** The two collections this module owns — nowhere else is written. */
export const BANNER_PAYMENT_COLLECTIONS = {
  settings: BANNER_PAYMENT_SETTINGS_COLLECTION,
  history: BANNER_PAYMENT_HISTORY_COLLECTION,
}

/** The fields a save may touch. Anything else in a payload is ignored. */
const WRITABLE_FIELDS = new Set([...BANNER_PAYMENT_FIELDS.map((field) => field.name), 'paymentsEnabled'])

const isPlainObject = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value)
const listOf = (db, key) => (Array.isArray(db?.[key]) ? db[key] : [])

// ---------------------------------------------------------------------------
// Reading and seeding
// ---------------------------------------------------------------------------

/** The stored row (if any) plus its tidied form. Never writes. */
export function readBannerPaymentRow(db) {
  const rows = listOf(db, BANNER_PAYMENT_SETTINGS_COLLECTION)
  const row =
    rows.find((candidate) => String(candidate?.id || '') === BANNER_PAYMENT_SETTINGS_ID) ||
    rows[0] ||
    null
  return { stored: Boolean(row), row, settings: normalizeBannerPaymentSettings(row) }
}

/**
 * The row a database without one starts with — taken from the requisites the
 * site already uses today, not invented.
 *
 * The buyer of banner advertising has been paying to the card in `topupSettings`
 * all along (see AUDIT_BANNER_PAYMENTS.md §3). Copying it here means the day this
 * module ships, the payment page shows the SAME number it showed yesterday: the
 * owner gets a form to edit, not a page that stopped working. Exported so the seed
 * script and the lazy first read produce one and the same row.
 */
export function buildSeededBannerPaymentSettings(db, { stamp = new Date().toISOString() } = {}) {
  const source = listOf(db, 'topupSettings')[0] || {}
  const seeded = normalizeBannerPaymentSettings({
    recipientName: source.cardHolder || '',
    bankName: source.bank || '',
    cardNumber: source.cardNumber || '',
    iban: source.iban || '',
    // The CARD is copied, the WORDING is not: the top-up row's instruction tells
    // the reader that the money lands on their balance and mentions a request
    // code, which is true for a top-up and false for a banner order. The banner
    // page starts with the sentence that describes ITS flow — pay, quote the
    // order number, attach the receipt — and the owner can rewrite it in the tab.
    instructions: BANNER_PAYMENT_DEFAULT_INSTRUCTIONS,
    // The site is selling today; a row that has never been saved is not a
    // decision to stop taking money.
    paymentsEnabled: source.enabled !== false,
  })
  return { ...seeded, updatedAt: stamp, updatedBy: '' }
}

/**
 * Make sure the row exists, seeding a fresh database once.
 *
 * Deliberately lazy, like the price list: the first read — from the panel or from
 * a buyer's payment page — writes the starting row, so a db.json that predates
 * this screen needs no migration step to be correct.
 */
function ensureBannerPaymentSettings(deps, db) {
  const { stored, settings } = readBannerPaymentRow(db)
  if (stored) return settings

  const seeded = buildSeededBannerPaymentSettings(db)
  db[BANNER_PAYMENT_SETTINGS_COLLECTION] = [seeded]
  if (!Array.isArray(db[BANNER_PAYMENT_HISTORY_COLLECTION])) {
    db[BANNER_PAYMENT_HISTORY_COLLECTION] = []
  }
  if (typeof deps.writeDb === 'function') deps.writeDb(db)
  return normalizeBannerPaymentSettings(seeded)
}

/** The journal, newest first — the whole thing or the first `limit` lines. */
export function bannerPaymentHistoryOf(db, { limit } = {}) {
  const rows = sortBannerPaymentHistory(listOf(db, BANNER_PAYMENT_HISTORY_COLLECTION))
  return typeof limit === 'number' && limit > 0 ? rows.slice(0, limit) : rows
}

// ---------------------------------------------------------------------------
// Who is at the panel
// ---------------------------------------------------------------------------

/**
 * The person behind the request: an account id and the name a human reads.
 *
 * This panel has two ways in — the shared owner password (`subjectId: 'admin'`)
 * and an account promoted to administrator (see the sign-in route in server.js).
 * The journal names both honestly: «Адміністратор» for the shared door, the
 * account's own name for the other, so a screenshot of the journal answers «хто
 * поміняв картку» without anyone having to guess.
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

  const login = String(session.subjectId || 'admin')
  if (login === 'admin') return fallback

  const account = listOf(db, 'users').find((user) => String(user.id) === login) || null
  const name = String(account?.name || account?.login || account?.email || '').trim()
  return { login, name: name || 'Адміністратор' }
}

// ---------------------------------------------------------------------------
// Writing
// ---------------------------------------------------------------------------

/** Only the fields a save is allowed to move, and only the ones it sent. */
function writablePayload(payload) {
  const out = {}
  if (!isPlainObject(payload)) return out
  Object.keys(payload).forEach((key) => {
    if (WRITABLE_FIELDS.has(key)) out[key] = payload[key]
  })
  return out
}

/**
 * Save the row: validate, keep what did not change, journal what did.
 *
 * A rejected payload changes NOTHING at all — not the row, not the journal, not
 * the stamp. A payload that changes nothing is not written either, so a page
 * opened twice and saved twice does not fill the journal with empty lines.
 */
export function saveBannerPaymentSettings(deps, db, payload, { actor, partial = false } = {}) {
  const before = ensureBannerPaymentSettings(deps, db)
  const incoming = writablePayload(payload)

  // A PATCH with no known field is a client mistake, not a silent no-op.
  if (partial && !Object.keys(incoming).length) {
    return { ok: false, status: 400, error: 'Немає жодного поля для збереження.' }
  }

  const candidate = { ...before }
  Object.keys(incoming).forEach((key) => {
    candidate[key] = key === 'cardNumber' ? formatCardNumber(incoming[key]) : incoming[key]
  })
  // A boolean arriving as a string from a form still means what it says.
  if (incoming.paymentsEnabled !== undefined) {
    candidate.paymentsEnabled = incoming.paymentsEnabled !== false && incoming.paymentsEnabled !== 'false'
  }

  const checked = validateBannerPaymentSettings(candidate)
  if (!checked.ok) {
    return { ok: false, status: 400, error: checked.error, errors: checked.errors }
  }

  const now = new Date().toISOString()
  const next = {
    ...checked.settings,
    id: BANNER_PAYMENT_SETTINGS_ID,
    updatedAt: now,
    updatedBy: String(actor?.name || 'Адміністратор').slice(0, 120),
  }

  const changes = bannerPaymentChanges(before, next)
  if (!changes.length) {
    // Nothing moved: the row keeps its old stamp, and the journal stays as it is.
    return {
      ok: true,
      saved: false,
      settings: before,
      changes: [],
      history: bannerPaymentHistoryOf(db, { limit: 40 }),
    }
  }

  db[BANNER_PAYMENT_SETTINGS_COLLECTION] = [next]

  const entry = bannerPaymentHistoryEntry({
    before,
    after: next,
    changes,
    actor,
    at: now,
    action: changes.some((change) => change.field === 'paymentsEnabled')
      ? 'payment_access_changed'
      : 'requisites_changed',
  })
  db[BANNER_PAYMENT_HISTORY_COLLECTION] = [entry, ...listOf(db, BANNER_PAYMENT_HISTORY_COLLECTION)].slice(
    0,
    BANNER_PAYMENT_HISTORY_LIMIT
  )

  // The general panel journal gets one line too: «хто і коли» belongs with every
  // other administrator action, and an owner scrolling `auditLog` must not have
  // to know that money has its own log as well.
  db.auditLog = [
    ...listOf(db, 'auditLog'),
    {
      id: `${entry.id}-audit`,
      actorId: actor?.login || 'admin',
      actorRole: 'admin',
      action: 'banner_payment_settings_saved',
      entity: BANNER_PAYMENT_SETTINGS_COLLECTION,
      entityId: BANNER_PAYMENT_SETTINGS_ID,
      details: changes
        .map((change) =>
          change.field === 'paymentsEnabled'
            ? `Прийом оплати → ${change.after === false ? 'зупинено' : 'відкрито'}`
            : `${change.label}: ${change.before || '—'} → ${change.after || '—'}`
        )
        .join('; ')
        .slice(0, 900),
      createdAt: now,
    },
  ].slice(-2000)

  if (typeof deps.writeDb === 'function') deps.writeDb(db)

  return {
    ok: true,
    saved: true,
    settings: next,
    changes,
    entry,
    history: bannerPaymentHistoryOf(db, { limit: 40 }),
  }
}

// ---------------------------------------------------------------------------
// The two answers a screen needs
// ---------------------------------------------------------------------------

/** Everything the panel's tab renders: the row, the switch, the journal, the fields. */
function adminPayload(db, settings) {
  return {
    settings: {
      ...settings,
      cardNumberMask: maskCardNumber(settings.cardNumber),
    },
    status: bannerPaymentStatus(settings),
    history: bannerPaymentHistoryOf(db, { limit: 40 }),
    meta: {
      // The form renders these, so a label, a limit or a hint is never spelled
      // a second time in a component.
      fields: BANNER_PAYMENT_FIELDS,
      defaults: BANNER_PAYMENT_DEFAULTS,
      serviceName: BANNER_SERVICE_NAME,
      currency: BANNER_PAYMENT_CURRENCY,
      historyLimit: BANNER_PAYMENT_HISTORY_LIMIT,
      settingsId: BANNER_PAYMENT_SETTINGS_ID,
      historyTotal: listOf(db, BANNER_PAYMENT_HISTORY_COLLECTION).length,
      generatedAt: new Date().toISOString(),
    },
  }
}

/**
 * Mount the requisites. Registered ABOVE the generic `/api/:collection` guard in
 * server.js, so `/api/banner-payment-settings` is never read as a collection.
 */
export function registerBannerPaymentSettingsRoutes(app, dependencies = {}) {
  const deps = dependencies || {}
  if (typeof deps.readDb !== 'function' || typeof deps.writeDb !== 'function') {
    throw new Error('registerBannerPaymentSettingsRoutes: readDb and writeDb are required')
  }

  const adminOnly = (req, res) => {
    if (typeof deps.isAuthed === 'function' && deps.isAuthed(req)) return true
    res.status(401).json({ error: 'Сесія панелі завершилася — увійдіть у панель ще раз.' })
    return false
  }

  const writeLimit =
    typeof deps.limiter === 'function'
      ? deps.limiter({ name: 'banner-payment-settings', limit: 60, windowMs: 15 * 60 * 1000 })
      : (_req, _res, next) => next()

  // -------------------------------------------------------------------------
  // PUBLIC — what a buyer may see right now.
  //
  // The buyer's payment page (task 4) calls this instead of holding a card
  // number anywhere in the front-end. Closed means the answer contains no
  // requisites at all, so an out-of-date page cannot show a stale number.
  // -------------------------------------------------------------------------
  app.get('/api/banner-payment-settings', (req, res) => {
    try {
      const db = deps.readDb()
      const settings = ensureBannerPaymentSettings(deps, db)
      res.set('Cache-Control', 'no-store')
      res.json(publicBannerPaymentSettings(settings))
    } catch (error) {
      console.error('[banner-payment-settings] не вдалося прочитати реквізити', error)
      res.status(500).json({ error: 'Не вдалося прочитати реквізити оплати.' })
    }
  })

  // -------------------------------------------------------------------------
  // ADMIN — the row, the switch and the journal.
  // -------------------------------------------------------------------------
  app.get('/api/admin/banner-payment-settings', (req, res) => {
    if (!adminOnly(req, res)) return
    try {
      const db = deps.readDb()
      const settings = ensureBannerPaymentSettings(deps, db)
      res.set('Cache-Control', 'no-store')
      res.json(adminPayload(db, settings))
    } catch (error) {
      console.error('[banner-payment-settings] не вдалося прочитати налаштування', error)
      res.status(500).json({ error: 'Не вдалося прочитати налаштування оплати.' })
    }
  })

  app.get('/api/admin/banner-payment-settings/history', (req, res) => {
    if (!adminOnly(req, res)) return
    try {
      const db = deps.readDb()
      ensureBannerPaymentSettings(deps, db)
      res.set('Cache-Control', 'no-store')
      res.json({
        history: bannerPaymentHistoryOf(db),
        limit: BANNER_PAYMENT_HISTORY_LIMIT,
      })
    } catch (error) {
      console.error('[banner-payment-settings] не вдалося прочитати журнал', error)
      res.status(500).json({ error: 'Не вдалося прочитати журнал змін.' })
    }
  })

  // -------------------------------------------------------------------------
  // ADMIN — save.
  //
  // PUT saves the whole form, PATCH sends one field (the switch). Both merge over
  // the stored row, so a form that was open for an hour cannot erase a change
  // made from another tab with a field it never sent — and both go through the
  // same validation, journal and audit line.
  // -------------------------------------------------------------------------
  const save = (partial) => (req, res) => {
    if (!adminOnly(req, res)) return
    try {
      // The actor is resolved FIRST, from its own read: naming the person touches
      // the session, and a session touch writes db.json. Taking the snapshot we
      // are about to modify after that write is what keeps this save from
      // rolling back the stamp it just touched.
      const actor = actorOf(req, deps.readDb(), deps)
      const db = deps.readDb()
      const result = saveBannerPaymentSettings(deps, db, req.body || {}, { actor, partial })

      if (!result.ok) {
        return res.status(result.status || 400).json({
          error: result.error,
          errors: result.errors || {},
        })
      }

      res.set('Cache-Control', 'no-store')
      res.json({
        ...adminPayload(db, result.settings),
        saved: result.saved,
        changes: result.changes,
        // A save that changed nothing still answers with the row, so the panel
        // re-renders the same truth instead of reporting a failure.
        message: result.saved
          ? 'Налаштування збережено.'
          : 'Змін немає — налаштування лишилися тими самими.',
      })
    } catch (error) {
      console.error('[banner-payment-settings] не вдалося зберегти налаштування', error)
      res.status(500).json({ error: 'Не вдалося зберегти налаштування оплати. Спробуйте ще раз.' })
    }
  }

  app.put('/api/admin/banner-payment-settings', writeLimit, save(false))
  app.patch('/api/admin/banner-payment-settings', writeLimit, save(true))
}
