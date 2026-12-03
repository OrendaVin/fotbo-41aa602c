// The price list of advertising — the routes behind РЕКЛАМА › Ціни та тарифи.
//
// SIX SERVICES, SIX INDEPENDENT PRICE LISTS. The owner edits the prices of VIP,
// ТОП, a bump, a highlight, the site banners and the «тов-баннер» here, and each
// one is saved on its own: switching a service off or adding a length never
// touches the five others.
//
// THREE COLLECTIONS, and nothing else in db.json is written:
//   promotionPricing      one row per service — on sale or not, in what order;
//   promotionTariffs      one row per service AND length — the price itself;
//   promotionPriceHistory one line per price that actually moved.
//
// NO DUPLICATES, EVER. The pair (service, days) is the identity of a tariff, so
// a second row for «VIP, 7 днів» replaces the first instead of joining it. The
// «тов-баннер» is sold only for 1, 2, 3, 4, 5, 15 and 30 days, so its seven rows
// always exist and no other length can be added to it.
//
// WHO READS WHAT:
//   GET  /api/promotion-pricing          public  — the prices the site charges,
//                                                  read by the buyer's screens;
//   GET  /api/admin/promotion-pricing    admin   — the same plus the journal;
//   PUT  /api/admin/promotion-pricing    admin   — the whole list at once;
//   PATCH /api/admin/promotion-pricing/:code     — ONE service, on its own.
//
// This module owns no data of its own: `registerPromotionPricingRoutes` receives
// the helpers server.js already has (readDb, writeDb, the admin session), so
// there is exactly one implementation of reading and writing the database.

import { randomUUID } from 'crypto'

import {
  PRICING_CURRENCY,
  PRICING_HISTORY_LIMIT,
  normalizePricingState,
  priceChanges,
  pricingAuditLine,
  pricingServiceDef,
  validatePricingInput,
} from './src/lib/promotionPricing.js'

const SERVICES = 'promotionPricing'
const TARIFFS = 'promotionTariffs'
const HISTORY = 'promotionPriceHistory'
const AUDIT = 'auditLog'

/** The collection names, for the tests and for a caller that needs them. */
export const PROMOTION_PRICING_COLLECTIONS = {
  services: SERVICES,
  tariffs: TARIFFS,
  history: HISTORY,
}

/**
 * The stored store, normalised.
 *
 * `seeded` is false only for a database that has never held a price list — that
 * is the one moment the starting prices are filled in (see `ensurePricing`).
 */
export function loadPromotionPricing(db) {
  const services = Array.isArray(db?.[SERVICES]) ? db[SERVICES] : []
  const tariffs = Array.isArray(db?.[TARIFFS]) ? db[TARIFFS] : []
  const seeded = services.length > 0 || tariffs.length > 0
  return {
    seeded,
    state: normalizePricingState({ services, tariffs }, { fillDefaults: !seeded }),
  }
}

/**
 * Make sure the store exists, seeding a fresh database once.
 *
 * Deliberately lazy: the first read (the panel or a checkout) writes the
 * starting prices, so a project whose db.json predates this screen does not
 * need a migration step to sell advertising at all.
 */
function ensurePricing(deps, db) {
  const { seeded, state } = loadPromotionPricing(db)
  if (seeded) return state

  const now = new Date().toISOString()
  db[SERVICES] = state.services.map((service) => ({ ...service, updatedAt: now }))
  db[TARIFFS] = state.tariffs.map((tariff) => ({ ...tariff, updatedAt: now }))
  if (!Array.isArray(db[HISTORY])) db[HISTORY] = []
  deps.writeDb(db)
  return state
}

/** The stamp of the newest change in the store — what the panel prints. */
function updatedAtOf(state, history = []) {
  const stamps = [
    ...state.services.map((service) => service.updatedAt),
    ...state.tariffs.map((tariff) => tariff.updatedAt),
    ...history.map((row) => row.createdAt),
  ].filter(Boolean)
  if (!stamps.length) return null
  return stamps.reduce((newest, stamp) => (new Date(stamp) > new Date(newest) ? stamp : newest))
}

/** What the buyer's screens receive: the live prices, nothing about the panel. */
function publicPayload(state) {
  return {
    currency: PRICING_CURRENCY,
    updatedAt: updatedAtOf(state),
    services: state.services,
    tariffs: state.tariffs,
  }
}

/**
 * Write a validated store: the rows, the journal of what moved, one audit line.
 *
 * Only rows whose content changed get a new `updatedAt`, so «when was this
 * tariff last touched» stays an honest answer.
 */
function saveState(deps, db, next, { scope }) {
  const now = new Date().toISOString()
  const previous = loadPromotionPricing(db).state

  const previousService = new Map(previous.services.map((service) => [service.code, service]))
  const previousTariff = new Map(previous.tariffs.map((tariff) => [tariff.id, tariff]))

  const services = next.services.map((service) => {
    const old = previousService.get(service.code)
    const changed = !old || old.enabled !== service.enabled
    return { ...service, updatedAt: changed ? now : old?.updatedAt || null }
  })

  const tariffs = next.tariffs.map((tariff) => {
    const old = previousTariff.get(tariff.id)
    const changed = !old || old.price !== tariff.price || old.active !== tariff.active
    return { ...tariff, updatedAt: changed ? now : old?.updatedAt || null }
  })

  const changes = priceChanges(previous, next)

  const rows = changes.map((change) => ({
    id: randomUUID(),
    serviceCode: change.serviceCode,
    days: change.days,
    oldPrice: change.oldPrice,
    newPrice: change.newPrice,
    changedBy: 'admin',
    action: 'price_changed',
    createdAt: now,
  }))

  db[SERVICES] = services
  db[TARIFFS] = tariffs
  db[HISTORY] = [...rows, ...(Array.isArray(db[HISTORY]) ? db[HISTORY] : [])].slice(
    0,
    PRICING_HISTORY_LIMIT,
  )

  const details = pricingAuditLine(previous, { services, tariffs }, changes)
  db[AUDIT] = [
    ...(Array.isArray(db[AUDIT]) ? db[AUDIT] : []),
    {
      id: randomUUID(),
      actorId: 'admin',
      actorRole: 'admin',
      action: 'advertising_prices_saved',
      entity: SERVICES,
      entityId: scope,
      details: details.slice(0, 900),
      createdAt: now,
    },
  ].slice(-2000)

  deps.writeDb(db)

  return { services, tariffs, history: db[HISTORY], changes }
}

/**
 * Mount the price list. Registered ABOVE the generic `/api/:collection` guard in
 * server.js, so these addresses are never read as a collection.
 */
export function registerPromotionPricingRoutes(app, deps) {
  const isAdmin = (req, res) => {
    if (deps.isAuthed(req)) return true
    res.status(401).json({ error: 'Unauthorized' })
    return false
  }

  const writeLimit =
    typeof deps.limiter === 'function'
      ? deps.limiter({ name: 'promotion-pricing', limit: 60, windowMs: 15 * 60 * 1000 })
      : (req, res, next) => next()

  // -------------------------------------------------------------------------
  // PUBLIC — the prices the site charges.
  //
  // Prices are public information: a seller has to see what a placement costs
  // before signing in. Nothing about the panel, the journal or the owner goes
  // out with them.
  // -------------------------------------------------------------------------
  app.get('/api/promotion-pricing', (req, res) => {
    const db = deps.readDb()
    const state = ensurePricing(deps, db)
    res.set('Cache-Control', 'no-store')
    res.json(publicPayload(state))
  })

  // -------------------------------------------------------------------------
  // ADMIN — the same store, plus the journal of price changes.
  // -------------------------------------------------------------------------
  app.get('/api/admin/promotion-pricing', (req, res) => {
    if (!isAdmin(req, res)) return
    const db = deps.readDb()
    const state = ensurePricing(deps, db)
    const history = (Array.isArray(db[HISTORY]) ? db[HISTORY] : []).slice(0, 40)
    res.set('Cache-Control', 'no-store')
    res.json({
      ...publicPayload(state),
      updatedAt: updatedAtOf(state, history),
      history,
    })
  })

  app.get('/api/admin/promotion-pricing/history', (req, res) => {
    if (!isAdmin(req, res)) return
    const db = deps.readDb()
    res.set('Cache-Control', 'no-store')
    res.json({ history: (Array.isArray(db[HISTORY]) ? db[HISTORY] : []).slice(0, 200) })
  })

  // -------------------------------------------------------------------------
  // ADMIN — save the whole list.
  //
  // The panel sends every service and every tariff it shows; the server decides
  // what is valid, drops a duplicate, keeps one row per (service, days) and
  // writes the journal. A rejected payload changes nothing at all.
  // -------------------------------------------------------------------------
  app.put('/api/admin/promotion-pricing', writeLimit, (req, res) => {
    if (!isAdmin(req, res)) return

    const payload = req.body || {}
    if (!Array.isArray(payload.services) || !Array.isArray(payload.tariffs)) {
      return res.status(400).json({ error: 'Надішліть повний перелік послуг і тарифів' })
    }

    const checked = validatePricingInput(payload)
    if (!checked.ok) return res.status(400).json({ error: checked.error })

    // A length that is not in the payload is simply not for sale any more —
    // except on the «тов-баннер», whose seven lengths always stay.
    const next = normalizePricingState(payload, { fillDefaults: false })

    const db = deps.readDb()
    ensurePricing(deps, db)
    const saved = saveState(deps, db, next, { scope: 'all' })

    res.json({
      ...publicPayload({ services: saved.services, tariffs: saved.tariffs }),
      updatedAt: updatedAtOf(saved, saved.history),
      history: saved.history.slice(0, 40),
    })
  })

  // -------------------------------------------------------------------------
  // ADMIN — save ONE service.
  //
  // This is the route the panel uses while the owner edits a single tab: it
  // sends that service's switch and its lengths, and the other five services
  // are never read-modify-written, so two edits cannot overwrite each other.
  // -------------------------------------------------------------------------
  app.patch('/api/admin/promotion-pricing/:code', writeLimit, (req, res) => {
    if (!isAdmin(req, res)) return

    const def = pricingServiceDef(req.params.code)
    if (!def) return res.status(404).json({ error: 'Невідома рекламна послуга' })

    const payload = req.body || {}
    const db = deps.readDb()
    const current = ensurePricing(deps, db)

    const service = current.services.find((row) => row.code === def.code)
    if (!service) return res.status(404).json({ error: 'Невідома рекламна послуга' })

    const ownTariffs = Array.isArray(payload.tariffs)
      ? payload.tariffs.map((row) => ({ ...row, serviceCode: def.code }))
      : current.tariffs.filter((row) => row.serviceCode === def.code)

    const merged = {
      services: current.services.map((row) =>
        row.code === def.code
          ? { ...row, enabled: payload.enabled === undefined ? row.enabled : payload.enabled !== false }
          : row,
      ),
      tariffs: [
        ...current.tariffs.filter((row) => row.serviceCode !== def.code),
        ...ownTariffs,
      ],
    }

    const checked = validatePricingInput(merged)
    if (!checked.ok) return res.status(400).json({ error: checked.error })

    const next = normalizePricingState(merged, { fillDefaults: false })
    const saved = saveState(deps, db, next, { scope: def.code })

    res.json({
      ...publicPayload({ services: saved.services, tariffs: saved.tariffs }),
      updatedAt: updatedAtOf(saved, saved.history),
      history: saved.history.slice(0, 40),
      service: saved.services.find((row) => row.code === def.code) || null,
    })
  })
}
