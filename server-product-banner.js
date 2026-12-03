// ── Тов-баннер: the routes behind РЕКЛАМА › Тов-баннер ──────────────────────
//
// ONE PLACE, ONE BANNER, ONE TERM. The listing page has a paid strip between the
// description and «Інші оголошення продавця та схожі товари». This module owns
// the rows behind it and answers the two questions the site actually asks:
//
//   «що показати у цьому місці зараз?»   — GET /api/product-banner (public),
//                                          the ONE live banner or nothing;
//   «які банери я замовив і до коли?»    — GET /api/admin/product-banners.
//
// THE WINDOW IS THE TRUTH. A banner is shown only while `startsAt ≤ now ≤ endsAt`
// AND it is switched on. That is not a flag somebody has to remember to clear:
// `productBannerStatus()` in src/lib/productBanner.js is asked on every read, so
// a term that ran out five minutes ago is already off the site — no cron job, no
// cleanup, and nothing left behind on the page when the advertisement ends.
//
// NOTHING ELSE IS TOUCHED. The prices, the tariffs, the VIP/ТОП rules, the
// payments and the receipts of the marketplace stay exactly as they were; this
// module reads the ТОП-баннер prices from the owner's price list only to SHOW
// them, never to charge anything. Buying the place from a seller is a later
// stage and will write the same rows through the same validation.
//
// WHO READS WHAT:
//   GET    /api/product-banner                 public — the live banner, or null;
//   GET    /api/admin/product-banners          admin  — every banner + its term;
//   POST   /api/admin/product-banners          admin  — create;
//   PATCH  /api/admin/product-banners/:id      admin  — edit (images, link,
//                                                       term, on/off switch);
//   DELETE /api/admin/product-banners/:id      admin  — only one nobody paid for.
//
// The module owns no state of its own: `registerProductBannerRoutes` receives
// the helpers server.js already has, so reading and writing db.json has exactly
// one implementation.

import { randomUUID } from 'crypto'

import { loadPromotionPricing } from './server-promo-pricing.js'
import { tariffsFor, tariffId } from './src/lib/promotionPricing.js'
import {
  PRODUCT_BANNER_COLLECTION,
  PRODUCT_BANNER_SIZES,
  PRODUCT_BANNER_TIMEZONE,
  liveProductBanner,
  normalizeProductBanner,
  productBannerAuditLine,
  productBannerSummary,
  publicProductBanner,
  storedStatusFor,
  validateProductBannerInput,
} from './src/lib/productBanner.js'

const BANNERS = PRODUCT_BANNER_COLLECTION
const AUDIT = 'auditLog'
const AUDIT_LIMIT = 2000

/** The collection name, for the tests and for a caller that needs it. */
export const PRODUCT_BANNER_STORE = { banners: BANNERS }

// ---------------------------------------------------------------------------
// Reading the store
// ---------------------------------------------------------------------------

/** Every stored banner, normalised. A row without an id is dropped. */
export function loadProductBanners(db) {
  return (Array.isArray(db?.[BANNERS]) ? db[BANNERS] : [])
    .map(normalizeProductBanner)
    .filter((banner) => banner.id)
}

/** The one banner the listing page shows at this moment, or null. */
export function liveProductBannerOf(db, now = Date.now()) {
  return liveProductBanner(loadProductBanners(db), now)
}

function appendAudit(db, action, entityId, details, at = new Date().toISOString()) {
  db[AUDIT] = [
    ...(Array.isArray(db[AUDIT]) ? db[AUDIT] : []),
    {
      id: randomUUID(),
      actorId: 'admin',
      actorRole: 'admin',
      action,
      entity: BANNERS,
      entityId: String(entityId || ''),
      details: String(details || '').slice(0, 900),
      createdAt: at,
    },
  ].slice(-AUDIT_LIMIT)
}

// ---------------------------------------------------------------------------
// Payloads
// ---------------------------------------------------------------------------

/** What the listing page receives — the banner, or an honest null. */
export function publicProductBannerPayload(db, now = Date.now()) {
  return {
    now: new Date(now).toISOString(),
    timezone: PRODUCT_BANNER_TIMEZONE,
    sizes: PRODUCT_BANNER_SIZES,
    banner: publicProductBanner(liveProductBannerOf(db, now), now),
  }
}

/**
 * The ТОП-баннер lengths the owner already sells. Read-only here: it lets the
 * panel show «скільки днів і за скільки це продається» next to the term, and it
 * keeps the place in step with РЕКЛАМА › Ціни та тарифи without a second list.
 */
function soldTerms(db) {
  const state = loadPromotionPricing(db).state
  return tariffsFor(state, 'tv_banner')
    .filter((tariff) => tariff.active)
    .sort((a, b) => a.days - b.days)
    .map((tariff) => ({
      days: tariff.days,
      price: tariff.price,
      planId: tariffId('tv_banner', tariff.days),
    }))
}

/** The panel's payload: every banner with its term, plus the live price list. */
export function adminProductBannerPayload(db, now = Date.now()) {
  const banners = loadProductBanners(db)

  const counts = { active: 0, scheduled: 0, disabled: 0, expired: 0 }
  const rows = banners
    .map((banner) => productBannerSummary(banner, now))
    .sort(
      (a, b) =>
        String(b.createdAt).localeCompare(String(a.createdAt)) ||
        String(a.name).localeCompare(String(b.name)),
    )

  rows.forEach((row) => {
    counts[row.status] = (counts[row.status] || 0) + 1
  })

  const current = publicProductBanner(liveProductBannerOf(db, now), now)

  return {
    now: new Date(now).toISOString(),
    timezone: PRODUCT_BANNER_TIMEZONE,
    sizes: PRODUCT_BANNER_SIZES,
    banners: rows,
    counts,
    liveBannerId: current?.id || null,
    terms: soldTerms(db),
    updatedAt:
      rows
        .map((row) => row.updatedAt)
        .filter(Boolean)
        .sort()
        .pop() || null,
  }
}

// ---------------------------------------------------------------------------
// Routes
// ---------------------------------------------------------------------------

/**
 * Mount the place. Registered ABOVE the generic `/api/:collection` guard in
 * server.js, so `/api/product-banner` is never read as a collection named
 * «product-banner».
 */
export function registerProductBannerRoutes(app, deps) {
  const isAdmin = (req, res) => {
    if (deps.isAuthed(req)) return true
    res.status(401).json({ error: 'Unauthorized' })
    return false
  }

  const publicLimit =
    typeof deps.limiter === 'function'
      ? deps.limiter({ name: 'product-banner-read', limit: 600, windowMs: 5 * 60 * 1000 })
      : (req, res, next) => next()

  const writeLimit =
    typeof deps.limiter === 'function'
      ? deps.limiter({ name: 'product-banner-write', limit: 60, windowMs: 15 * 60 * 1000 })
      : (req, res, next) => next()

  // -------------------------------------------------------------------------
  // PUBLIC — what the listing page puts in the place. Never cached: a term that
  // just ended must stop being shown on the very next page view.
  // -------------------------------------------------------------------------
  app.get('/api/product-banner', publicLimit, (req, res) => {
    res.set('Cache-Control', 'no-store')
    res.json(publicProductBannerPayload(deps.readDb()))
  })

  // -------------------------------------------------------------------------
  // ADMIN — the panel's list and its writes
  // -------------------------------------------------------------------------
  app.get('/api/admin/product-banners', (req, res) => {
    if (!isAdmin(req, res)) return
    res.set('Cache-Control', 'no-store')
    res.json(adminProductBannerPayload(deps.readDb()))
  })

  app.post('/api/admin/product-banners', writeLimit, (req, res) => {
    if (!isAdmin(req, res)) return

    const db = deps.readDb()
    const now = new Date()
    const checked = validateProductBannerInput(req.body || {}, { now: now.getTime() })
    if (!checked.ok) return res.status(400).json({ error: checked.error })

    const banner = normalizeProductBanner({
      id: randomUUID(),
      ...checked.banner,
      status: storedStatusFor(checked.banner, now.getTime()),
      orderId: '',
      createdBy: 'admin',
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    })
    if (!banner.id) return res.status(400).json({ error: 'Не вдалося зберегти баннер — перевірте дані.' })

    db[BANNERS] = [banner, ...(Array.isArray(db[BANNERS]) ? db[BANNERS] : [])]
    appendAudit(db, 'product_banner_created', banner.id, productBannerAuditLine(banner), now.toISOString())
    deps.writeDb(db)

    res.status(201).json(adminProductBannerPayload(deps.readDb()))
  })

  /**
   * Edit one banner: pictures, link, term, on/off switch. The switch is part of
   * the same call because turning a banner off IS an edit of it — the row keeps
   * its paid term, it simply stops being shown.
   */
  app.patch('/api/admin/product-banners/:id', writeLimit, (req, res) => {
    if (!isAdmin(req, res)) return

    const db = deps.readDb()
    const rows = loadProductBanners(db)
    const existing = rows.find((row) => row.id === String(req.params.id))
    if (!existing) return res.status(404).json({ error: 'Банер не знайдено.' })

    const body = req.body || {}
    const now = new Date()

    // A pure switch flip (the list's toggle) must not need the whole form: only
    // the fields actually sent are validated together with what is stored.
    const merged = { ...existing, ...body }
    const checked = validateProductBannerInput(merged, {
      now: now.getTime(),
      existing,
    })
    if (!checked.ok) return res.status(400).json({ error: checked.error })

    const next = normalizeProductBanner({
      ...existing,
      ...checked.banner,
      status: storedStatusFor(checked.banner, now.getTime()),
      updatedAt: now.toISOString(),
    })

    db[BANNERS] = rows.map((row) => (row.id === next.id ? next : row))
    appendAudit(
      db,
      next.enabled !== existing.enabled
        ? next.enabled
          ? 'product_banner_enabled'
          : 'product_banner_disabled'
        : 'product_banner_updated',
      next.id,
      productBannerAuditLine(next),
      now.toISOString(),
    )
    deps.writeDb(db)

    res.json(adminProductBannerPayload(deps.readDb()))
  })

  /**
   * Remove a banner nobody has paid for yet. A banner that came from a real
   * order is history — deleting it would leave a receipt pointing at nothing —
   * so the answer is «вимкніть його».
   */
  app.delete('/api/admin/product-banners/:id', writeLimit, (req, res) => {
    if (!isAdmin(req, res)) return

    const db = deps.readDb()
    const rows = loadProductBanners(db)
    const existing = rows.find((row) => row.id === String(req.params.id))
    if (!existing) return res.status(404).json({ error: 'Банер не знайдено.' })

    if (existing.orderId) {
      return res.status(409).json({
        error: 'Цей банер оплачено — вимкніть його, а не видаляйте.',
      })
    }

    db[BANNERS] = rows.filter((row) => row.id !== existing.id)
    appendAudit(db, 'product_banner_deleted', existing.id, productBannerAuditLine(existing))
    deps.writeDb(db)

    res.json(adminProductBannerPayload(deps.readDb()))
  })
}

export default registerProductBannerRoutes
