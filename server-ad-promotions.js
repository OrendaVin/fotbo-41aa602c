// Advertising campaigns — the routes behind РЕКЛАМА › Акції та знижки.
//
// SIX SERVICES, INDEPENDENT CAMPAIGNS, ONE DISCOUNT PER PURCHASE. Every campaign
// belongs to one advertising service and to the terms of that service the owner
// picked, so a discount on VIP can never touch ТОП, a banner or a bump. When two
// campaigns cover the same term the buyer gets the better of the two — never
// both — and that decision is made by `resolveAdPrice()` in
// src/lib/adPromotions.js, the same function the panel previews with and the
// checkout charges with.
//
// THE PRICE LIST IS NOT TOUCHED. A campaign is a layer over the prices of
// РЕКЛАМА › Ціни та тарифи: it never rewrites them, so the day the campaign ends
// the base price is simply what it always was — no cron job, no rollback.
//
// THREE COLLECTIONS, and nothing else in db.json is written:
//   adPromotions          one row per campaign;
//   adPromotionEvents     its journal (created, changed, paused, resumed,
//                         ended early, extended);
//   adOrderPriceSnapshots the price that was ACTUALLY charged on an order, kept
//                         with the order's id so history stays truthful after
//                         the owner changes a price or ends a campaign.
//
// WHO READS WHAT:
//   GET  /api/ad-promotions              public — live campaigns and, per term,
//                                                  the price a buyer pays now;
//   GET  /api/ad-promotions/quote        public — one purchase, priced now;
//   GET  /api/admin/ad-promotions        admin  — every campaign + its journal;
//   POST /api/admin/ad-promotions        admin  — create;
//   PATCH /api/admin/ad-promotions/:id   admin  — edit;
//   POST /api/admin/ad-promotions/:id/pause | resume | end | extend
//   DELETE /api/admin/ad-promotions/:id  admin  — only a campaign nobody paid for.
//
// The module owns no data of its own: `registerAdPromotionRoutes` receives the
// helpers server.js already has (readDb, writeDb, the admin session), so there is
// exactly one implementation of reading and writing the database.

import { randomUUID } from 'crypto'

import { loadPromotionPricing } from './server-promo-pricing.js'
import {
  PRICING_CURRENCY,
  pricingServiceDef,
  tariffsFor,
  tariffId,
} from './src/lib/promotionPricing.js'
import {
  AD_PROMOTION_COLLECTIONS,
  AD_PROMOTION_EVENT_LABELS,
  AD_PROMOTION_EVENT_LIMIT,
  AD_PROMOTION_TIMEZONE,
  AD_PRICE_SNAPSHOT_LIMIT,
  adPromotionAuditLine,
  adPromotionSummary,
  buildAdPriceSnapshot,
  formatKyivDateTime,
  liveAdStatus,
  normalizeAdPromotion,
  normalizeAdPromotions,
  publicAdPromotion,
  resolveAdPrice,
  serviceOffers,
  storedStatusFor,
  toIsoMoment,
  validateAdPromotionInput,
} from './src/lib/adPromotions.js'

const PROMOTIONS = AD_PROMOTION_COLLECTIONS.promotions
const EVENTS = AD_PROMOTION_COLLECTIONS.events
const SNAPSHOTS = AD_PROMOTION_COLLECTIONS.snapshots
const AUDIT = 'auditLog'

/** The collection names, for the tests and for a caller that needs them. */
export const AD_PROMOTION_STORE = {
  promotions: PROMOTIONS,
  events: EVENTS,
  snapshots: SNAPSHOTS,
}

// ---------------------------------------------------------------------------
// Reading and writing the store
// ---------------------------------------------------------------------------

/** Every stored campaign, normalised. A row that does not parse is dropped. */
export function loadAdPromotions(db) {
  return normalizeAdPromotions(db?.[PROMOTIONS])
}

/** The price list the campaigns sit on top of — the same store the panel edits. */
function pricingStateOf(db) {
  return loadPromotionPricing(db).state
}

function appendEvent(db, promotionId, type, payload = {}, now = new Date().toISOString()) {
  const row = {
    id: randomUUID(),
    promotionId: String(promotionId || ''),
    type,
    label: AD_PROMOTION_EVENT_LABELS[type] || type,
    at: now,
    actor: 'admin',
    payload,
  }
  db[EVENTS] = [row, ...(Array.isArray(db[EVENTS]) ? db[EVENTS] : [])].slice(
    0,
    AD_PROMOTION_EVENT_LIMIT,
  )
  return row
}

function appendAudit(db, action, entityId, details, now = new Date().toISOString()) {
  db[AUDIT] = [
    ...(Array.isArray(db[AUDIT]) ? db[AUDIT] : []),
    {
      id: randomUUID(),
      actorId: 'admin',
      actorRole: 'admin',
      action,
      entity: PROMOTIONS,
      entityId: String(entityId || ''),
      details: String(details || '').slice(0, 900),
      createdAt: now,
    },
  ].slice(-2000)
}

// ---------------------------------------------------------------------------
// The price of one purchase — the ONE rule the checkout shares with the panel
// ---------------------------------------------------------------------------

/**
 * Price one advertising purchase at this moment.
 *
 * `basePrice` is passed by the caller when it already knows it (the price list
 * quote it is about to charge); when it is not, the price list is asked. The
 * answer always carries both prices, so a screen can show the struck-through
 * base price and the amount actually charged from ONE object.
 *
 * Returns null only when the purchase itself makes no sense (no service).
 */
export function quoteAdPrice(
  db,
  { serviceKey = '', planId = '', days = 0, basePrice = null, now = Date.now() } = {},
) {
  const def = pricingServiceDef(serviceKey)
  if (!def) return null

  let base = basePrice
  if (base === null || base === undefined) {
    const state = pricingStateOf(db)
    const tariff = tariffsFor(state, def.code).find(
      (row) => row.active && row.days === Math.round(Number(days) || 0),
    )
    base = tariff ? tariff.price : 0
  }

  return resolveAdPrice({
    basePrice: base,
    serviceKey: def.code,
    planId,
    days,
    promotions: loadAdPromotions(db),
    now,
  })
}

/**
 * Keep the price that was actually charged, with the order it belongs to.
 *
 * One row per order and service: a receipt is re-read, a page is refreshed, a
 * payment is confirmed twice — none of that may turn into two history lines for
 * one purchase. Returns the stored row (the existing one when it was already
 * there).
 */
export function recordAdPriceSnapshot(db, snapshot) {
  if (!snapshot || snapshot.finalPrice === undefined) return null
  if (!snapshot.orderId) return null
  const rows = Array.isArray(db[SNAPSHOTS]) ? db[SNAPSHOTS] : []
  const key = `${snapshot.orderId}|${snapshot.serviceKey}|${snapshot.planId}|${snapshot.days}`
  const existing = rows.find(
    (row) =>
      `${row.orderId}|${row.serviceKey}|${row.planId}|${row.days}` === key,
  )
  if (existing) return existing

  const row = { id: randomUUID(), ...snapshot }
  db[SNAPSHOTS] = [row, ...rows].slice(0, AD_PRICE_SNAPSHOT_LIMIT)
  return row
}

/** The snapshot of one order, when the panel wants to print what was charged. */
export function adPriceSnapshotOf(db, orderId) {
  return (
    (Array.isArray(db?.[SNAPSHOTS]) ? db[SNAPSHOTS] : []).find(
      (row) => String(row.orderId) === String(orderId),
    ) || null
  )
}

/**
 * A snapshot built from a quote — the shape `server.js` writes at the moment an
 * order is created. Kept here so every purchase path records the same fields.
 */
export const adSnapshotFor = (quote, { orderId = '', kind = '', at } = {}) =>
  buildAdPriceSnapshot({
    orderId,
    kind,
    serviceKey: quote?.serviceKey,
    planId: quote?.planId,
    days: quote?.days,
    quote,
    at,
  })

// ---------------------------------------------------------------------------
// Payloads
// ---------------------------------------------------------------------------

/** The buyer's payload: what is discounted right now, and what it costs. */
function publicPayload(db, now = Date.now()) {
  const state = pricingStateOf(db)
  const promotions = loadAdPromotions(db)

  const live = promotions
    .map((promotion) => ({ promotion, status: liveAdStatus(promotion, now) }))
    .filter((row) => row.status === 'active' || row.status === 'scheduled')

  const offers = {}
  for (const service of state.services) {
    const own = serviceOffers({
      serviceKey: service.code,
      tariffs: tariffsFor(state, service.code),
      promotions,
      now,
    })
    if (own.tariffs.length) offers[service.code] = own
  }

  return {
    timezone: AD_PROMOTION_TIMEZONE,
    currency: PRICING_CURRENCY,
    now: new Date(now).toISOString(),
    promotions: live.map((row) => publicAdPromotion(row.promotion, now)),
    offers,
  }
}

/** The panel's payload: every campaign with its state, plus the journal. */
function adminPayload(db, now = Date.now()) {
  const state = pricingStateOf(db)
  const promotions = loadAdPromotions(db)
  const events = (Array.isArray(db[EVENTS]) ? db[EVENTS] : []).slice(0, 60)
  const snapshots = (Array.isArray(db[SNAPSHOTS]) ? db[SNAPSHOTS] : []).slice(0, 20)

  // What a campaign can be pointed at: the live terms of every service, with
  // the base price the discount applies to. The panel builds its term picker
  // and its «base → promo» preview from this one list.
  const services = state.services.map((service) => ({
    code: service.code,
    label: service.label,
    shortLabel: service.shortLabel,
    enabled: service.enabled,
    tariffs: tariffsFor(state, service.code)
      .filter((tariff) => tariff.active)
      .map((tariff) => ({
        planId: tariffId(service.code, tariff.days),
        days: tariff.days,
        price: tariff.price,
      })),
  }))

  const counts = { active: 0, scheduled: 0, paused: 0, ended: 0 }
  const rows = promotions.map((promotion) => {
    const summary = adPromotionSummary(promotion, now)
    counts[summary.status] = (counts[summary.status] || 0) + 1
    return summary
  })

  return {
    timezone: AD_PROMOTION_TIMEZONE,
    currency: PRICING_CURRENCY,
    now: new Date(now).toISOString(),
    promotions: rows,
    counts,
    services,
    events,
    snapshots,
    updatedAt:
      promotions
        .map((promotion) => promotion.updatedAt)
        .filter(Boolean)
        .sort()
        .pop() || null,
  }
}

// ---------------------------------------------------------------------------
// Routes
// ---------------------------------------------------------------------------

/**
 * Mount the campaign engine. Registered ABOVE the generic `/api/:collection`
 * guard in server.js, so these addresses are never read as a collection.
 */
export function registerAdPromotionRoutes(app, deps) {
  const isAdmin = (req, res) => {
    if (deps.isAuthed(req)) return true
    res.status(401).json({ error: 'Unauthorized' })
    return false
  }

  const writeLimit =
    typeof deps.limiter === 'function'
      ? deps.limiter({ name: 'ad-promotions', limit: 60, windowMs: 15 * 60 * 1000 })
      : (req, res, next) => next()

  // -------------------------------------------------------------------------
  // PUBLIC — what a buyer sees: the live campaigns and the price of each term.
  // -------------------------------------------------------------------------
  app.get('/api/ad-promotions', (req, res) => {
    res.set('Cache-Control', 'no-store')
    res.json(publicPayload(deps.readDb()))
  })

  // One purchase, priced now. Used by a dialog that shows one term.
  app.get('/api/ad-promotions/quote', (req, res) => {
    const serviceKey = String(req.query.service || req.query.serviceKey || '').trim()
    const days = Math.round(Number(req.query.days) || 0)
    const planId = String(req.query.plan || req.query.planId || '').trim()
    const db = deps.readDb()
    const quote = quoteAdPrice(db, { serviceKey, planId, days })
    if (!quote) return res.status(404).json({ error: 'Невідома рекламна послуга' })
    res.set('Cache-Control', 'no-store')
    res.json({
      ...quote,
      onSale: quote.basePrice > 0,
      timezone: AD_PROMOTION_TIMEZONE,
      endsAtLabel: quote.endsAtLabel ? formatKyivDateTime(quote.endsAt) : '',
    })
  })

  // -------------------------------------------------------------------------
  // ADMIN — every campaign, its journal and the live price list it sits on.
  // -------------------------------------------------------------------------
  app.get('/api/admin/ad-promotions', (req, res) => {
    if (!isAdmin(req, res)) return
    res.set('Cache-Control', 'no-store')
    res.json(adminPayload(deps.readDb()))
  })

  // Create one campaign.
  app.post('/api/admin/ad-promotions', writeLimit, (req, res) => {
    if (!isAdmin(req, res)) return

    const db = deps.readDb()
    const state = pricingStateOf(db)
    const checked = validateAdPromotionInput(req.body || {}, { tariffs: state.tariffs })
    if (!checked.ok) return res.status(400).json({ error: checked.error })

    const now = new Date()
    const promotion = {
      id: randomUUID(),
      ...checked.promotion,
      status: storedStatusFor({ ...checked.promotion, status: 'scheduled' }, now.getTime()),
      endedEarly: false,
      endedAt: '',
      createdBy: 'admin',
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    }

    const stored = normalizeAdPromotion(promotion)
    if (!stored) return res.status(400).json({ error: 'Не вдалося зберегти акцію — перевірте дані' })

    db[PROMOTIONS] = [stored, ...(Array.isArray(db[PROMOTIONS]) ? db[PROMOTIONS] : [])]
    appendEvent(db, stored.id, 'created', { promotion: adPromotionAuditLine(stored) }, now.toISOString())
    appendAudit(db, 'advertising_promotion_created', stored.id, adPromotionAuditLine(stored), now.toISOString())
    deps.writeDb(db)

    res.status(201).json({ promotion: adPromotionSummary(stored), ...adminPayload(deps.readDb()) })
  })

  // Edit one campaign. The window, the discount and the terms may all change;
  // a campaign the owner paused or ended stays paused or ended until he says
  // otherwise (the dedicated actions below).
  app.patch('/api/admin/ad-promotions/:id', writeLimit, (req, res) => {
    if (!isAdmin(req, res)) return

    const db = deps.readDb()
    const rows = loadAdPromotions(db)
    const existing = rows.find((row) => row.id === String(req.params.id))
    if (!existing) return res.status(404).json({ error: 'Акцію не знайдено' })

    const state = pricingStateOf(db)
    const input = { ...existing, ...(req.body || {}) }
    const checked = validateAdPromotionInput(input, { tariffs: state.tariffs })
    if (!checked.ok) return res.status(400).json({ error: checked.error })

    const now = new Date()
    const status = ['paused', 'ended'].includes(existing.status)
      ? existing.status
      : storedStatusFor({ ...checked.promotion, status: 'scheduled' }, now.getTime())

    const next = normalizeAdPromotion({
      ...existing,
      ...checked.promotion,
      status,
      updatedAt: now.toISOString(),
      // Changing the window of a campaign that ended by its end date reopens it,
      // which is exactly what the owner means by moving the end into the future.
      ...(existing.status === 'ended' && !existing.endedEarly
        ? { endedEarly: false, endedAt: '', status: storedStatusFor({ ...checked.promotion, status: 'scheduled' }, now.getTime()) }
        : {}),
    })
    if (!next) return res.status(400).json({ error: 'Не вдалося зберегти акцію — перевірте дані' })

    db[PROMOTIONS] = rows.map((row) => (row.id === next.id ? next : row))
    appendEvent(db, next.id, 'updated', { promotion: adPromotionAuditLine(next), before: adPromotionAuditLine(existing) }, now.toISOString())
    appendAudit(db, 'advertising_promotion_updated', next.id, adPromotionAuditLine(next), now.toISOString())
    deps.writeDb(db)

    res.json({ promotion: adPromotionSummary(next), ...adminPayload(deps.readDb()) })
  })

  /**
   * The lifecycle actions. Each one writes ONE event and ONE audit line, and
   * none of them touches a price: a paused campaign simply stops being applied.
   */
  const lifecycle = (action) => (req, res) => {
    if (!isAdmin(req, res)) return

    const db = deps.readDb()
    const rows = loadAdPromotions(db)
    const index = rows.findIndex((row) => row.id === String(req.params.id))
    if (index === -1) return res.status(404).json({ error: 'Акцію не знайдено' })
    const existing = rows[index]
    const now = new Date()
    const at = now.toISOString()

    let next = existing
    if (action === 'pause') {
      if (existing.status === 'paused') return res.json({ promotion: adPromotionSummary(existing), ...adminPayload(db) })
      next = { ...existing, status: 'paused', updatedAt: at }
    }

    if (action === 'resume') {
      next = normalizeAdPromotion({
        ...existing,
        status: storedStatusFor({ ...existing, status: 'scheduled' }, now.getTime()),
        endedEarly: false,
        endedAt: '',
        updatedAt: at,
      })
    }

    if (action === 'end') {
      next = { ...existing, status: 'ended', endedEarly: true, endedAt: at, updatedAt: at }
    }

    if (action === 'extend') {
      const requested = toIsoMoment(req.body?.endsAt)
      const extraDays = Math.max(0, Math.round(Number(req.body?.days) || 0))
      const currentEnd = new Date(existing.endsAt).getTime()
      const floor = Math.max(Number.isFinite(currentEnd) ? currentEnd : 0, now.getTime())

      let nextEnd = requested
      if (!nextEnd && extraDays > 0) nextEnd = new Date(floor + extraDays * 24 * 60 * 60 * 1000).toISOString()
      if (!nextEnd) {
        return res.status(400).json({ error: 'Вкажіть нову дату завершення або кількість днів' })
      }
      if (new Date(nextEnd).getTime() <= new Date(existing.startsAt).getTime()) {
        return res.status(400).json({ error: 'Завершення акції має бути пізніше за її початок' })
      }
      if (new Date(nextEnd).getTime() <= currentEnd) {
        return res.status(400).json({ error: 'Новий строк має бути довшим за поточний' })
      }

      next = normalizeAdPromotion({
        ...existing,
        endsAt: nextEnd,
        // Extending is the owner saying «run it again»: an ended campaign — by
        // its end date or ended early — comes back to life in its window.
        status: storedStatusFor({ ...existing, endsAt: nextEnd, status: 'scheduled' }, now.getTime()),
        endedEarly: false,
        endedAt: '',
        updatedAt: at,
      })
    }

    if (!next) return res.status(400).json({ error: 'Не вдалося змінити акцію' })

    db[PROMOTIONS] = rows.map((row) => (row.id === next.id ? next : row))
    const type = action === 'pause' ? 'paused' : action === 'resume' ? 'resumed' : action === 'end' ? 'ended_early' : 'extended'
    appendEvent(
      db,
      next.id,
      type,
      { promotion: adPromotionAuditLine(next), endsAt: next.endsAt },
      at,
    )
    appendAudit(db, `advertising_promotion_${type}`, next.id, adPromotionAuditLine(next), at)
    deps.writeDb(db)

    res.json({ promotion: adPromotionSummary(next), ...adminPayload(deps.readDb()) })
  }

  app.post('/api/admin/ad-promotions/:id/pause', writeLimit, lifecycle('pause'))
  app.post('/api/admin/ad-promotions/:id/resume', writeLimit, lifecycle('resume'))
  app.post('/api/admin/ad-promotions/:id/end', writeLimit, lifecycle('end'))
  app.post('/api/admin/ad-promotions/:id/extend', writeLimit, lifecycle('extend'))

  /**
   * Remove a campaign that never applied to anything.
   *
   * A campaign somebody already paid under is history, not a draft: deleting it
   * would leave a snapshot pointing at a campaign that no longer exists, so the
   * answer is «завершіть її» instead.
   */
  app.delete('/api/admin/ad-promotions/:id', writeLimit, (req, res) => {
    if (!isAdmin(req, res)) return

    const db = deps.readDb()
    const rows = loadAdPromotions(db)
    const existing = rows.find((row) => row.id === String(req.params.id))
    if (!existing) return res.status(404).json({ error: 'Акцію не знайдено' })

    const applied = (Array.isArray(db[SNAPSHOTS]) ? db[SNAPSHOTS] : []).some(
      (row) => String(row.promotionId) === existing.id,
    )
    if (applied) {
      return res.status(409).json({
        error: 'За цією акцією вже були оплати — завершіть її, а не видаляйте',
      })
    }
    if (liveAdStatus(existing, Date.now()) === 'active') {
      return res.status(409).json({ error: 'Спочатку вимкніть акцію, потім видаляйте' })
    }

    db[PROMOTIONS] = rows.filter((row) => row.id !== existing.id)
    appendEvent(db, existing.id, 'updated', { promotion: 'видалено', title: existing.title })
    appendAudit(db, 'advertising_promotion_deleted', existing.id, adPromotionAuditLine(existing))
    deps.writeDb(db)

    res.json(adminPayload(deps.readDb()))
  })
}
