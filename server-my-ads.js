// ── «Моя реклама»: the feed of ONE account's advertising orders ─────────────
//
// The cabinet's new subsection asks four questions and this module answers them
// from rows the site already has:
//
//   «що я купив?»              GET /api/me/ads        — every order, newest first
//   «що з ним зараз?»          the same answer — money state and placement state,
//                              both derived against the clock;
//   «скільки я витратив?»      `spent` — only money that really arrived;
//   «відкрити один»            GET /api/me/ads/:id   — one order in full.
//
// NOTHING IS WRITTEN. There is no order collection behind this screen, so there
// is nothing to create, migrate or keep in sync: `deriveMyAds()` reads
// `bannerOrders`, `promotions`, `paymentRequests`, `tariffPurchases`,
// `promotionAllocations` and `bannerRequests` (see src/lib/myAds.js) and reduces
// them to one row per order. A payment confirmed in the panel, a term that ran
// out, a placement called off — all of it is visible here the moment it is true,
// without a single line being copied anywhere.
//
// ONLY THE OWNER OF THE ACCOUNT SEES THEIR ORDERS. Both routes answer for the
// signed-in visitor and filter by `userId`; a guest gets 401, another account's
// order id gets 404 — the same answer for «не існує» and «не твоє», so the feed
// cannot be used to discover what other people bought.
//
// READ-ONLY, SO NO SWEEPING. The banner-order module moves an order whose paid
// term ran out into «термін минув» (a write, announced once). That belongs to the
// panel and to the buyer's own order page; this feed derives the same state from
// the dates and therefore never touches db.json while somebody is reading.
//
// Mounted ABOVE the generic `/api/:collection` guard in server.js: without that
// order `/api/me/ads` would be read as a row of a collection called «me».

import { deriveMyAds, findMyAd } from './src/lib/myAds.js'

export function registerMyAdsRoutes(app, deps = {}) {
  const readDb = () => (typeof deps.readDb === 'function' ? deps.readDb() : {})
  const currentUser = (req) =>
    typeof deps.currentUser === 'function' ? deps.currentUser(req) : null
  const listingCollections = Array.isArray(deps.listingCollections) ? deps.listingCollections : []

  const limit = (name, count, windowMs) =>
    typeof deps.limiter === 'function'
      ? deps.limiter({ name, limit: count, windowMs })
      : (_req, _res, next) => next()

  const readLimit = limit('my-ads-read', 300, 5 * 60 * 1000)

  /** The feed, always composed from a fresh read. */
  const feedOf = (user) =>
    deriveMyAds(readDb(), user.id, { now: Date.now(), collections: listingCollections })

  app.get('/api/me/ads', readLimit, (req, res) => {
    const user = currentUser(req)
    if (!user) return res.status(401).json({ error: 'Потрібно увійти в акаунт' })

    res.set('Cache-Control', 'no-store')
    res.json(feedOf(user))
  })

  app.get('/api/me/ads/:id', readLimit, (req, res) => {
    const user = currentUser(req)
    if (!user) return res.status(401).json({ error: 'Потрібно увійти в акаунт' })

    const feed = feedOf(user)
    const order = findMyAd(feed.orders, req.params.id)
    if (!order) return res.status(404).json({ error: 'Замовлення не знайдено' })

    res.set('Cache-Control', 'no-store')
    res.json({
      now: feed.now,
      timezone: feed.timezone,
      order,
      // The row's neighbours are not sent: a card prints its own order and the
      // list it came from is already on the screen behind it.
    })
  })
}
