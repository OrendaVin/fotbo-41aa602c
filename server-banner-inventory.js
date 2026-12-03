// ── THE CATALOG SIDE OF THE INVENTORY — one admin read, derived from db.json ─
//
// «Банерна реклама» → «Місця розміщення» shows two things at once: the pages
// the site mounts (read in the browser, from the Router itself — see
// src/lib/sitePages.js) and the categories the catalog really has. Categories
// are DATA, so this module is where they are read:
//
//   GET /api/banner-inventory            (admin token)
//
//     {
//       categories: [ { id, slug, name, type, route, level, availability,
//                       childCount, collection, sectionLabel, note,
//                       children: [ …subcategory nodes… ] }, … ],
//       slots:      [ { id, key, name, pageType, pageRoute, position,
//                       deviceDesktop, deviceMobile, status,
//                       width, height, maxWidth, tabletMaxWidth,
//                       mobileMaxWidth, maxHeight, fitMode,
//                       sizeDesktop, sizeTablet, sizeMobile, sizes,
//                       sortOrder, isSystem, … }, … ],
//       summary:    { categories, subcategories, openCategories, hidden, removed, … },
//       slotSummary:{ total, active, disabled, desktopOnly, orphan, sized, customSize },
//       slotSizes:  { total, sized, custom, layoutDefault, widestDesktop },
//       sources:    { rows, chips, catalogRows, taxonomyFallback },
//       generatedAt: '…'
//     }
//
// WHY THE DERIVATION LIVES IN src/lib/bannerInventory.js AND NOT HERE
//
//   The same rules have to hold in the panel even when this route cannot be
//   reached (a bad network, a signed-out tab): the browser then falls back to
//   the built-in taxonomy, and both paths must produce the SAME rows. One
//   implementation, two callers — this file only reads db.json and answers.
//
// THE SLOTS ARE ONE MORE ANSWER, FROM THE SAME READ
//
//   A place a banner can stand in is neither a route nor a category: it is a
//   strip the layout reserves. Its canonical definition lives in
//   src/lib/adSlotRegistry.js — one list, shared with the site and the panel —
//   and db.json `adSlots` holds only what the owner changed (the name, the
//   sentence, the order, the on/off switch, the two device switches). This route
//   answers with the merged list as `slots`, so no screen has to derive it a
//   second way.
//
//   The server cannot read the Router, so each slot arrives WITHOUT the real
//   addresses it covers (`pageRoutes` stays empty); the browser fills those in
//   from src/lib/sitePages.js. Every other field — page kind, position, sizes,
//   devices, status — is identical on both sides, because it is the same code.
//
// WHAT IT DOES NOT DO
//
//   • it writes NOTHING — no category, no slot, no banner, no price is created,
//     reordered or deleted. Connecting a category to advertising cannot change
//     the catalog, so it cannot break a single listing either;
//   • it does not sell anything: the price list, the campaigns, the orders, the
//     receipts and the VIP/ТОП promotion system are not touched or read here;
//   • it stores no second copy of the tree. db.json (`homeCategories`,
//     `categories`) stays the only place a category is written down, so a
//     category added, renamed, hidden or deleted in the panel appears in this
//     answer on the next request — with no duplicate row and no manual sync.
//
// A DELETED CATEGORY DOES NOT VANISH FROM THE ANSWER. It comes back marked
// `availability: 'removed'`, because banners sold to that place have a history
// the owner still has to be able to read. Nothing was kept alive for that: the
// address is rebuilt from the built-in taxonomy the storefront was seeded from.

import {
  buildCategoryNodes,
  categoriesCountLabel,
  inventorySummary,
  subcategoriesCountLabel,
} from './src/lib/bannerInventory.js'
import { buildAdSlotRegistry } from './src/lib/adSlotRegistry.js'
import { summarizeSlotSizes } from './src/lib/bannerSize.js'

const isPlainObject = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value)

/**
 * The whole inventory, from a fresh read of the database.
 *
 * Exported so a check script (and a future screen) can derive the same answer
 * without an HTTP round trip — the route below is a thin wrapper around it.
 */
export function buildBannerInventory(db = {}) {
  const database = isPlainObject(db) ? db : {}
  const rows = Array.isArray(database.homeCategories) ? database.homeCategories : []
  const catalogRows = Array.isArray(database.categories) ? database.categories : []
  const slotRows = Array.isArray(database.adSlots) ? database.adSlots : []

  const categories = buildCategoryNodes({ rows, categories: catalogRows })
  // The places a banner can stand in — templates from src/lib/adSlotRegistry.js
  // overlaid by the owner's rows. No `pages` here: the Router lives in the
  // browser, so `pageRoutes` stays empty and the panel fills it in.
  const slotRegistry = buildAdSlotRegistry({ rows: slotRows })
  // This route knows the catalog, not the Router — so it reports the catalog's
  // own numbers and says nothing about pages. The panel adds the page counts
  // when it merges the two sources (src/lib/bannerInventory.js → mergeInventory).
  const { pages: _pages, pagesForAds: _pagesForAds, ...categorySummary } = inventorySummary({
    categories,
  })
  const summary = categorySummary

  return {
    categories,
    slots: slotRegistry.slots,
    summary: {
      ...summary,
      categoriesLabel: categoriesCountLabel(summary.categories),
      subcategoriesLabel: subcategoriesCountLabel(summary.subcategories),
    },
    slotSummary: slotRegistry.summary,
    // The size layer, counted from the same slots: how many places already carry
    // a real measured size, how many the owner changed from the layout's own,
    // and the widest column any of them sells. Task 2's screen prints these.
    slotSizes: summarizeSlotSizes(slotRegistry.slots),
    sources: {
      // How many rows the owner really has, and whether the tree had to fall
      // back to the built-in taxonomy. The panel prints this instead of letting
      // the owner guess why a category looks unfamiliar.
      rows: rows.length,
      chips: rows.filter((row) => String(row?.parentSlug || '').trim()).length,
      catalogRows: catalogRows.length,
      taxonomyFallback: rows.filter((row) => !String(row?.parentSlug || '').trim()).length === 0,
      // The slots' own provenance: how many templates the layout mounts, how
      // many of them carry a stored row, and how many rows outlived their page.
      slotTemplates: slotRegistry.sources.templates,
      slotRows: slotRegistry.sources.rows,
      slotStored: slotRegistry.sources.stored,
      slotOrphan: slotRegistry.sources.orphan,
    },
    generatedAt: new Date().toISOString(),
  }
}

export function registerBannerInventoryRoutes(app, dependencies = {}) {
  const deps = dependencies || {}
  const readDb = deps.readDb
  const isAuthed = deps.isAuthed
  const limiter = deps.limiter

  if (typeof readDb !== 'function') {
    throw new Error('registerBannerInventoryRoutes: readDb is required')
  }

  const adminOnly = (req, res) => {
    if (typeof isAuthed === 'function' && isAuthed(req)) return true
    res.status(401).json({ error: 'Потрібен вхід адміністратора.' })
    return false
  }

  const adminLimit =
    typeof limiter === 'function'
      ? limiter({ name: 'banner-inventory', limit: 180, windowMs: 5 * 60 * 1000 })
      : (_req, _res, next) => next()

  // The catalog tree behind «Місця розміщення». Admin-only: it names categories
  // the owner has switched off, and that is nobody else's business.
  app.get('/api/banner-inventory', adminLimit, (req, res) => {
    if (!adminOnly(req, res)) return
    try {
      // A category renamed in the panel must be visible on the next reload —
      // no proxy, no browser cache holds yesterday's catalog.
      res.set('Cache-Control', 'no-store')
      res.json(buildBannerInventory(readDb()))
    } catch (error) {
      console.error('[banner-inventory] не вдалося зібрати дерево категорій', error)
      res.status(500).json({ error: 'Не вдалося прочитати категорії каталогу.' })
    }
  })
}
