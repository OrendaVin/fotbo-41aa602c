// ── The PAGES registry — every address advertising may stand on ─────────────
//
// «Банерна реклама» → «Місця розміщення» starts with one question: which pages
// of this site exist? Two sources answer it, and neither can answer alone:
//
//   the Router   the real public addresses (src/lib/sitePages.js) — a route is
//                CODE, so only the bundle can see it;
//   the catalog  the owner's categories and subcategories, with their real
//                nesting and names (db.json, served by /api/banner-inventory).
//
// This service merges them into ONE list, in the shape the advertising system
// calls a PAGE:
//
//   { key, title, pageType, route, parentKey, level, adReady, availability,
//     note, source, lastSyncedAt }
//
// ONE ADDRESS IS ONE ROW, and the catalog tree WINS for category addresses: the
// tree knows the owner's name, the nesting and whether the tile is on. A category
// that is renamed, hidden or deleted therefore changes this list by itself, on
// the next read — nothing is stored, so nothing can go stale and no duplicate row
// can appear. That is the whole "automatic sync" the brief asks for: a derived
// list, not a table somebody has to maintain.
//
// A category deleted from the catalog does not vanish from the answer: the tree
// keeps it marked «Видалена з каталогу», because banners sold there have a
// history the owner still has to be able to read.
//
// WHEN THE SERVER CANNOT ANSWER, the pages still arrive (from the Router) and
// `status: 'fallback'` says so — the tab keeps working and never pretends an
// empty answer means «на сайті немає сторінок».
//
// NOTHING HERE WRITES. No category, no page, no place, no banner. The catalog is
// read exactly as the storefront reads it.

import { fetchBannerInventory } from './bannerInventoryApi.js'
import { mergeInventory, inventorySummary } from '../lib/bannerInventory.js'
import { getSitePages } from '../lib/sitePages.js'
import { pageTypeLabel, pageTypeHint, availabilityLabel } from '../lib/pageTypes.js'

/**
 * One merged record → the page an advertising place is attached to.
 *
 * The record keeps the inventory's own field names (`name`, `type`, `path`) as
 * aliases, so the filters and counters that already exist keep working on it
 * without a second implementation.
 */
function toAdPage(record = {}, syncedAt) {
  const route = String(record.path || '')
  const pageType = String(record.type || '')
  const adReady = record.adEnabled !== false && record.availability !== 'closed'
  return {
    // The advertising system's own names.
    key: String(record.key || route || ''),
    title: String(record.name || route),
    pageType,
    pageTypeLabel: pageTypeLabel(pageType),
    pageTypeHint: pageTypeHint(pageType),
    route,
    parentKey: String(record.parentId || ''),
    level: Number(record.level) || 0,
    childCount: Number(record.childCount) || 0,
    adReady,
    availability: String(record.availability || (adReady ? 'open' : 'closed')),
    availabilityLabel: availabilityLabel(
      record.availability || (adReady ? 'open' : 'closed')
    ),
    note: String(record.note || ''),
    source: String(record.source || 'routes'),
    lastSyncedAt: syncedAt,
    // The aliases the existing filters read.
    name: String(record.name || route),
    type: pageType,
    path: route,
    adEnabled: adReady,
  }
}

/** A list of merged records → the canonical ad-page list. */
export function toAdPages(records = [], { syncedAt = new Date().toISOString() } = {}) {
  return (Array.isArray(records) ? records : []).map((record) => toAdPage(record, syncedAt))
}

/**
 * Every page advertising may stand on, merged from the Router and the catalog.
 *
 * `pages` may be passed in (a test, or a caller that already read the Router);
 * without it the real route registry is used.
 */
export async function fetchAdPageRegistry({ pages = null } = {}) {
  const syncedAt = new Date().toISOString()
  const routePages = Array.isArray(pages) ? pages : getSitePages()

  let categories = []
  let status = 'ready'
  let error = ''

  try {
    const inventory = await fetchBannerInventory()
    categories = Array.isArray(inventory?.categories) ? inventory.categories : []
  } catch (reason) {
    // The catalog is unreachable. The pages are still real — read them from the
    // Router — and the screen says what is missing instead of «категорій немає».
    status = 'fallback'
    error = String(reason?.message || 'Не вдалося прочитати категорії каталогу.')
  }

  const merged = mergeInventory({ pages: routePages, nodes: categories })
  const list = toAdPages(merged.pages, { syncedAt })

  return {
    pages: list,
    categories,
    summary: {
      ...inventorySummary({ pages: merged.pages, categories }),
      adReady: list.filter((page) => page.adReady).length,
      closed: list.filter((page) => !page.adReady).length,
      byType: list.reduce((acc, page) => {
        acc[page.pageType] = (acc[page.pageType] || 0) + 1
        return acc
      }, {}),
    },
    status,
    error,
    syncedAt,
  }
}

/** The page kinds present in the list, with their real counts — the type filter. */
export function adPageTypeOptions(pages = [], { all = 'Усі типи сторінок' } = {}) {
  const rows = Array.isArray(pages) ? pages : []
  const seen = new Map()
  rows.forEach((page) => {
    const id = page.pageType || 'other'
    const entry = seen.get(id) || {
      id,
      label: pageTypeLabel(id),
      hint: pageTypeHint(id),
      count: 0,
    }
    entry.count += 1
    seen.set(id, entry)
  })
  return [{ id: 'all', label: all, count: rows.length }, ...seen.values()]
}

/** «137 сторінок» / «1 сторінка» / «2 сторінки» — the counter above the list. */
export function adPagesCountLabel(count) {
  const value = Math.abs(Number(count) || 0)
  const mod10 = value % 10
  const mod100 = value % 100
  if (mod10 === 1 && mod100 !== 11) return 'сторінка'
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'сторінки'
  return 'сторінок'
}

export const AD_PAGES_SOURCE = {
  routes: 'Маршрути сайту',
  categories: 'Каталог',
}
