// ── ПУБЛІЧНІ СТОРІНКИ САЙТУ — the registry the admin panel reads ──────────
//
// «Банерна реклама» → «Місця розміщення» answers one question before anybody
// can sell a banner: WHICH pages does this site actually have? The answer is
// not typed here and not typed in the panel — it is DERIVED, twice, from the
// two places the site already describes itself:
//
//   SITE_PAGES     (src/app/router.jsx)  every public route the Router mounts;
//   CATALOG_SECTIONS + HOME_CATEGORIES   the real category and sub-category
//                                        addresses the storefront links to.
//
// So a new page appears in the panel the moment it appears on the site. Nobody
// maintains a second list, and nothing can be forgotten — that is the whole
// point of this module. Nothing here invents a route: an address printed by
// this file is an address the site really opens (the category and sub-category
// addresses are built by the same helpers the home page uses to link them).
//
// WHAT A PAGE RECORD IS
//   key        stable handle from the address ('catalog-category-boxes')
//   name       what the owner reads ('Каталог — Бокси')
//   type       'home' | 'catalog' | 'category' | 'subcategory' | 'search' |
//              'listing' | 'seller' | 'shop' | 'content' | 'jobs' | 'service'
//   path       the address as the site opens it ('/catalog?category=boxes')
//   params     the variable parts: 'slug', 'q', 'category' …
//   adEnabled  may a banner stand on this page at all
//   note       one honest sentence, only where the page needs one
//
// THE SERVICE PAGES ARE LISTED TOO, AND CLOSED FOR ADVERTISING. A cart, a
// checkout or somebody's personal account is a page with the site's header and
// footer around it, so it would be dishonest to pretend it does not exist —
// instead it stands in the list with «реклами немає» and the reason. That is
// how the owner sees the whole site on one screen and never wonders whether a
// page was forgotten.
//
// THE ROUTES ARE HANDED OVER, NEVER IMPORTED. The admin panel is mounted from
// blocks.jsx, which router.jsx imports, so `router.jsx → this file → router.jsx`
// would be a loop — and a loop across layers the production bundle cannot
// survive: router.jsx lands in the app chunk, this file in the core one, and
// whichever chunk the browser evaluates FIRST reads a binding of the other that
// does not exist yet:
//
//   Uncaught ReferenceError: Cannot access '…' before initialization
//
// — thrown at module evaluation, before React can mount, so the visitor sees a
// white screen. (The admin chunk does read a `const` of this chunk while its
// own module body runs, so the loop is what makes that read fatal.)
// Reading the list lazily inside getSitePages() does not help: the loop is in
// the import graph, not in the call.
//
// So the arrow points ONE way: router.jsx builds its routes and hands the array
// over with registerSiteRoutes(). This module imports nothing from the app
// layer, the admin panel can evaluate before the router exists, and the panel
// still reads the very same list the Router mounts.

import { CATALOG_SECTIONS } from '../features/catalog/catalogSections.js'
import { HOME_CATEGORIES, catalogHref, subcategoryHref } from '../data/homeCategories.js'

// ── The types — ONE list, shared with the server ───────────────────────────
// The vocabulary itself lives in src/lib/pageTypes.js, because the server
// derives the catalog tree (server-banner-inventory.js) and has to type its
// rows with the very same ids. This file re-exports it, so every screen that
// already asked `pageTypeLabel()` here keeps working unchanged.
export {
  AD_AVAILABILITY,
  AVAILABILITY_NOTE,
  CATEGORY_PAGE_TYPES,
  PAGE_TYPES,
  TYPE_BY_ID,
  TYPE_RANK,
  adStatusLabel,
  availabilityLabel,
  availabilityOptions,
  availabilityTone,
  defaultAdStatus,
  isCategoryType,
  pageAvailability,
  pageTypeHint,
  pageTypeLabel,
} from './pageTypes.js'

import { PAGE_TYPES, TYPE_RANK, defaultAdStatus, pageTypeLabel } from './pageTypes.js'

// ── Derivation helpers ─────────────────────────────────────────────────────

const words = (value) =>
  String(value || '')
    .replace(/^\//, '')
    .split('?')[0]

/**
 * A stable handle from an address: '/catalog?category=boxes' →
 * 'catalog-category-boxes', '/box/:slug' → 'box-slug', '/' → 'home'.
 */
export function pageKey(path) {
  const raw = String(path || '').trim() || '/'
  const [base, query = ''] = raw.split('?')
  const clean = (value) =>
    value
      .replace(/^\/+/, '')
      .replace(/[:?=&]+/g, '-')
      .replace(/\/+/g, '-')
      .replace(/[^\p{L}\p{N}]+/gu, '-')
      .replace(/^-+|-+$/g, '')
      .toLowerCase()
  return [clean(base) || 'home', clean(query)].filter(Boolean).join('-')
}

/**
 * What the same address looks like to a reader. Query values on this site are
 * Ukrainian words and become '%D0%B5%D0…' once a URLSearchParams encodes them —
 * true, and unreadable in a table. The address is decoded for display; it still
 * opens the same page.
 */
function readableAddress(value) {
  const raw = String(value || '').trim()
  if (!raw) return ''
  try {
    return decodeURI(raw)
  } catch {
    return raw
  }
}

/** The variable parts of an address: ':slug' segments and query keys. */
export function pageParams(path) {
  const raw = String(path || '')
  const [base, query = ''] = raw.split('?')
  const routeParams = [...base.matchAll(/:([A-Za-z0-9_]+)/g)].map((match) => match[1])
  const queryParams = query ? [...new URLSearchParams(query).keys()] : []
  return [...routeParams, ...queryParams]
}

/**
 * The type of a route the manifest did not describe. A new page must still
 * land in the list, so the address is read instead of the page being dropped.
 */
function guessType(path) {
  const clean = words(path)
  if (!clean) return 'home'
  if (clean === '/catalog') return 'catalog'
  if (clean.startsWith('/catalog')) return 'catalog'
  if (clean.startsWith('/seller/')) return 'shop'
  if (clean.startsWith('/sellers')) return 'seller'
  if (clean.startsWith('/jobs')) return 'jobs'
  if (
    clean.startsWith('/account') ||
    clean.startsWith('/payment') ||
    clean.startsWith('/cart') ||
    clean.startsWith('/checkout') ||
    clean.startsWith('/login') ||
    clean.startsWith('/register') ||
    clean.startsWith('/messages') ||
    clean.startsWith('/favorites')
  ) {
    return 'service'
  }
  if (clean.includes('/:')) return 'listing'
  return 'content'
}

/**
 * A readable name for a route the manifest did not name: the last fixed word of
 * the address, capitalised. '/box/:slug' → 'Box' — plain, but the row still
 * reads as a page and the address beside it is the truth.
 */
function guessName(path) {
  const segments = words(path)
    .split('/')
    .filter(Boolean)
    .filter((segment) => !segment.startsWith(':'))
  const last = segments[segments.length - 1] || ''
  if (!last) return 'Головна сторінка'
  const spaced = last.replace(/[-_]+/g, ' ')
  return spaced.charAt(0).toUpperCase() + spaced.slice(1)
}

// ── The registry ───────────────────────────────────────────────────────────

let memo = null

// The routes the Router mounts, handed over by src/app/router.jsx at module
// evaluation (see the note at the top of this file). Empty until then — and
// «empty» is only ever true for the instant before the app has its routes.
let siteRoutes = []

/**
 * router.jsx calls this once with the SITE_PAGES array it just built. Kept as a
 * hand-over rather than an import so the dependency arrow points one way only:
 * app → core, never core → app.
 */
export function registerSiteRoutes(routes) {
  siteRoutes = Array.isArray(routes) ? routes : []
  memo = null
  // The address → page answers were computed over the old routes: a page that
  // appeared (or was removed) must not keep the answer of its predecessor.
  if (typeof targetCache?.clear === 'function') targetCache.clear()
}

/**
 * Every real public page of the site, as records. Computed once per session and
 * cached: the site's routes cannot change while the panel is open.
 */
export function getSitePages() {
  if (memo) return memo

  const pages = []
  const seenAddress = new Set()

  const add = (record) => {
    const path = readableAddress(record.path)
    if (!path || seenAddress.has(path)) return
    seenAddress.add(path)
    const type = record.type || guessType(path)
    const adEnabled =
      record.adEnabled != null ? Boolean(record.adEnabled) : defaultAdStatus(type)
    pages.push({
      key: record.key || pageKey(path),
      name: String(record.name || '').trim() || guessName(path),
      type,
      path,
      params: Array.isArray(record.params) ? record.params : pageParams(path),
      adEnabled,
      // The same word the inventory uses (src/lib/pageTypes.js): a page is
      // either open for advertising or closed with a reason. Kept next to
      // `adEnabled` so a screen can read either without a second rule.
      availability: adEnabled ? 'open' : 'closed',
      source: 'routes',
      // A closed page says WHY in one sentence: «не для реклами» alone reads
      // like an unfinished setting, not like a decision.
      note:
        String(record.note || '') ||
        (adEnabled
          ? ''
          : 'Службова сторінка — реклама тут не показується: банер заважав би покупцю.'),
    })
  }

  // 1. Every public route the Router mounts, with whatever the route declared.
  //    The list is the one router.jsx handed over — not an import, so no cycle.
  const routes = siteRoutes
  routes.forEach((route) => {
    const declared = route?.page || {}
    const path = String(route?.path || '')
    if (!path) return

    const type = declared.type || guessType(path)
    add({
      path,
      type,
      name: declared.name || guessName(path),
      params: declared.params,
      adEnabled: declared.adEnabled != null ? declared.adEnabled : defaultAdStatus(type),
      note:
        declared.note ||
        (route.page
          ? ''
          : 'Сторінку підхоплено з маршрутів сайту автоматично — назву й тип виведено з адреси.'),
    })

    // The catalog IS the site's search-result view (its filters live in the
    // address: /catalog?q=…), so the panel lists the search as its own page
    // instead of pretending there is a second screen for it.
    if (declared.search) {
      add({
        path: `${path}?q=…`,
        type: 'search',
        name: 'Результати пошуку',
        params: ['q'],
        adEnabled: true,
        note: 'Окремого пошуку на сайті немає: форма в шапці відкриває каталог із підібраними результатами за адресою /catalog?q=…',
      })
    }
  })

  // 2. The catalog's sections — the real category pages. The address comes from
  //    catalogHref, the same helper the home page links through.
  CATALOG_SECTIONS.forEach((section) => {
    add({
      key: `category-${section.collection}`,
      path: catalogHref({ category: section.collection }),
      type: 'category',
      name: `Каталог — ${section.label}`,
      params: ['category'],
      adEnabled: true,
    })
  })

  // 3. The chips under the home page tiles — the real sub-category pages. A chip
  //    that points at another section ('Усе взуття' inside 'Одяг і взуття') has
  //    the address already listed above, and `add` drops the duplicate instead
  //    of printing one page twice.
  HOME_CATEGORIES.forEach((tile) => {
    ;(tile.subcategories || []).forEach((sub) => {
      add({
        key: `subcategory-${tile.slug}-${sub.slug}`,
        path: subcategoryHref(tile, sub),
        type: 'subcategory',
        name: `${tile.name} — ${sub.label}`,
        adEnabled: true,
      })
    })
  })

  // Sorted by type in the panel's own order, then in the order the site lists
  // them: the front page first, the service pages last.
  const sorted = pages
    .map((page, index) => ({ page, index }))
    .sort(
      (a, b) =>
        (TYPE_RANK[a.page.type] ?? 99) - (TYPE_RANK[b.page.type] ?? 99) || a.index - b.index
    )
    .map((entry) => entry.page)

  memo = sorted
  return memo
}

// ── Which page is open in the shop right now ───────────────────────────────

/** A literal path segment, safe to put inside a RegExp. */
const escapeSegment = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** '/catalog/' and '/catalog' are the same address; '/' is the front page. */
const tidyPath = (value) => {
  const path = String(value || '').replace(/\/+$/, '')
  return path || '/'
}

/** One page pattern → the regular expression the same address matches. */
function pathPattern(pagePath) {
  const segments = tidyPath(pagePath).split('/').filter(Boolean)
  if (!segments.length) return /^\/$/
  const body = segments
    .map((segment) => (segment.startsWith(':') ? '[^/]+' : escapeSegment(segment)))
    .join('/')
  return new RegExp(`^/${body}$`)
}

const targetCache = new Map()

/**
 * The registry page an address belongs to — or `null` when the address is not
 * a page this site declares.
 *
 * WHY IT EXISTS. A banner is sold for A PAGE ("Каталог — Бокси"), and the
 * storefront must know which page it is looking at before it draws that banner.
 * The panel already knows it from the list it picked from; a visitor's browser
 * only has the address in the bar. This function answers the same question from
 * that address, using the very same registry — so the one rule
 * `bannerMatchesPage()` (src/lib/bannerSchedule.js) can be applied on both
 * sides instead of two rules that will eventually disagree.
 *
 * HOW IT MATCHES
 *   • a route pattern is compared segment by segment — `:id` accepts anything,
 *     so `/product/:id` recognises `/product/1791` and `/product/1791` is THAT
 *     page, not «an unknown address»;
 *   • the query decides between the pages that share a route: on this site
 *     `/catalog`, `/catalog?q=…` (the search) and `/catalog?category=…` (a
 *     section) are three different pages, so the page whose declared query keys
 *     are ALL present wins, and the bare route is the fallback;
 *   • `null` — and never a guess — when nothing fits: a page whose address the
 *     registry does not know must not silently lose its advertising.
 *
 * The answer is memoised, because a page mounts several strips and every one of
 * them asks. It carries exactly the three fields `bannerMatchesPage()` reads.
 */
export function pageTargetOf(location = '/') {
  const raw = String(location || '/').trim() || '/'
  if (targetCache.has(raw)) return targetCache.get(raw)

  const [rawPath, rawQuery = ''] = raw.split('?')
  const pathname = tidyPath(rawPath)
  const current = new URLSearchParams(rawQuery)

  let best = null
  let bestScore = -1

  getSitePages().forEach((page) => {
    if (!pathPattern(String(page.path || '').split('?')[0]).test(pathname)) return
    const [, pageQuery = ''] = String(page.path || '').split('?')
    const declared = [...new URLSearchParams(pageQuery)]
    // EVERY declared pair must match — the KEY *and* its VALUE. Comparing keys
    // alone was a real bug: «/catalog?category=boxes» and «/catalog?category=shoes»
    // both declare `category`, so the first section of the catalogue answered for
    // every section, and a banner sold for boxes stood on the shoes page (the
    // server then believed the visitor's own page id). A declared value that is a
    // placeholder — `:slug`, or the registry's own «…» for the search page —
    // accepts anything; a literal must be the literal.
    const matches = declared.every(([key, value]) => {
      if (!current.has(key)) return false
      const wanted = String(value || '')
      if (!wanted || wanted.startsWith(':') || wanted === '…' || wanted === '*') return true
      return current.get(key) === wanted
    })
    if (!matches) return
    // More declared pairs matched = the more specific page.
    if (declared.length > bestScore) {
      bestScore = declared.length
      best = page
    }
  })

  const answer = best ? { pageId: best.key, pageType: best.type, path: raw } : null
  if (targetCache.size > 64) targetCache.clear()
  targetCache.set(raw, answer)
  return answer
}

/** Everything the search field looks at, in one lowercase string. */
function haystack(page) {
  return [page?.name, page?.path, pageTypeLabel(page?.type), ...(page?.params || [])]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
}

/**
 * The rows the panel shows. `type` is a page type or 'all'; `adOnly` keeps the
 * pages that may carry a banner. Both are applied at once — and nothing else is
 * hidden, so the list can always account for every page of the site.
 */
export function filterSitePages(pages, { query = '', type = 'all', adOnly = false } = {}) {
  const needle = String(query || '').trim().toLowerCase()
  const wantedType = String(type || 'all')
  const rows = Array.isArray(pages) ? pages : getSitePages()

  return rows.filter((page) => {
    if (wantedType !== 'all' && String(page?.type || '') !== wantedType) return false
    if (adOnly && !page?.adEnabled) return false
    if (!needle) return true
    return haystack(page).includes(needle)
  })
}

/** The type filter's options, with the real rows counted — empty types are skipped. */
export function pageTypeOptions(pages) {
  const rows = Array.isArray(pages) ? pages : getSitePages()
  return [
    { id: 'all', label: 'Усі типи', hint: 'Кожна сторінка сайту', count: rows.length },
    ...PAGE_TYPES.map((type) => ({
      ...type,
      count: rows.filter((page) => page.type === type.id).length,
    })).filter((type) => type.count > 0),
  ]
}

/** «сторінка / сторінки / сторінок» — the counter above the table. */
export function pagesCountLabel(count) {
  const value = Math.abs(Number(count) || 0)
  const mod10 = value % 10
  const mod100 = value % 100
  if (mod10 === 1 && mod100 !== 11) return 'сторінка'
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'сторінки'
  return 'сторінок'
}

/** Two numbers the tab's head prints without being asked. */
export function sitePagesSummary(pages) {
  const rows = Array.isArray(pages) ? pages : getSitePages()
  return {
    total: rows.length,
    forAds: rows.filter((page) => page.adEnabled).length,
  }
}
