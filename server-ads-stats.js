// ── РЕКЛАМА › Статистика реклами: one read-only door for the numbers ───────
//
// The panel's twelfth sub-section prints money, orders and placements. All of it
// is already in db.json — the Тов-баннер orders, the placements, the card
// transfers, the package slots, the banner campaigns — so there is nothing to
// count twice and nothing to store:
//
//   GET /api/admin/ads-stats?period=7d            — the whole screen
//   GET /api/admin/ads-stats?period=custom&from=…&to=…
//
// WHY A ROUTE AND NOT BROWSER ARITHMETIC. A sum typed into a component is a
// second truth: it would have to load every advertising row of the site (orders,
// requests, promotions, allocations, receipts) into the owner's browser and add
// them up there, and the day the two disagreed nobody could say which was right.
// `adStatsPayload()` (src/lib/adStats.js) composes the answer ONCE, on the
// server, from the same derivation «Моя реклама» prints.
//
// NOTHING IS WRITTEN. No collection is created, no counter is kept, no row is
// touched: this module only reads. That is also why confirming a payment,
// pausing a banner or letting a term run out changes these numbers by itself —
// they are derived from the rows those actions already write.
//
// THE OWNER'S DOOR ONLY. Advertising money is not public information: without
// the admin token the route answers 401, exactly like «Оплати та квитанції».
//
// Mounted ABOVE the generic `/api/:collection` guard in server.js: otherwise
// `/api/admin/ads-stats` would be read as a row of a collection named «admin».

import { adStatsPayload } from './src/lib/adStats.js'

export function registerAdsStatsRoutes(app, deps = {}) {
  const readDb = () => (typeof deps.readDb === 'function' ? deps.readDb() : {})

  const limit = (name, count, windowMs) =>
    typeof deps.limiter === 'function'
      ? deps.limiter({ name, limit: count, windowMs })
      : (_req, _res, next) => next()

  // A dashboard is opened, filtered and looked at again — but it is not a feed.
  const readLimit = limit('ads-stats-read', 240, 5 * 60 * 1000)

  /** The owner's door. A visitor's session is not one — it is the admin token. */
  const isOwner = (req, res) => {
    if (typeof deps.isAuthed === 'function' && deps.isAuthed(req)) return true
    res.status(401).json({ error: 'Unauthorized' })
    return false
  }

  app.get('/api/admin/ads-stats', readLimit, (req, res) => {
    if (!isOwner(req, res)) return

    // The period, exactly as the screen asks for it: a preset, or a hand-typed
    // range in Kyiv days. Anything unusable falls back inside the lib, so the
    // answer is always a full set of numbers rather than an error under a chart.
    const query = {
      period: req.query?.period || req.query?.preset || '',
      from: req.query?.from || '',
      to: req.query?.to || '',
    }

    res.set('Cache-Control', 'no-store')
    res.json(adStatsPayload(readDb(), query))
  })
}

export default registerAdsStatsRoutes
