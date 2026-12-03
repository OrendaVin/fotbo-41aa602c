// ── THE PAGE PICKER'S INDEX — pages and catalog branches, one searchable list ─
//
// The banner form opens with one question: WHICH page does this banner stand on?
// The answer is chosen from the list the site already publishes about itself
// (src/lib/sitePages.js), and this file turns that list into the shape a
// searchable picker needs. Nothing here renders, fetches or writes — it is pure
// arithmetic over records that were handed in, so the rules below can be checked
// without a browser.
//
// WHY AN INDEX AND NOT `pages.filter()` INSIDE THE COMPONENT
//
//   · SEARCH MUST SEE THE WHOLE ADDRESS, not just the words on screen. An owner
//     looks for «кросівки», «одяг», «catalog?category…» or «категорії» — the
//     name, the branch, the route and the type are all searched, and the rows
//     that MATCH BEST come first (an exact name before a branch mention).
//   · A CATEGORY MUST NAME ITS OWN BRANCH, and the branch is read off the SITE,
//     not guessed from a name. A sub-category page is
//     «/catalog?category=clothing&q=кросівки», so the section it narrows is the
//     category page «/catalog?category=clothing» — «Каталог — Одяг». That is why
//     the trail prints «Каталог · Одяг · Кросівки»: every word of it is an
//     address the catalogue really opens. When no such category page exists the
//     name in the registry is used instead, and nothing is invented.
//   · ONE ROW PER ADDRESS. The picker never prints a page twice: the key is the
//     registry's own `key`, and a record without one falls back to its address.
//
// WHAT A CHOSEN PAGE GIVES THE FORM: `raw` — the registry record itself, which
// is what `pageFieldsOf()` (bannerFormDraft.js) turns into the three fields a
// banner stores (pageId, pageType, pagePath). The picker therefore hands over
// data the panel already trusts instead of a copy of it.

import { pageTypeHint, pageTypeLabel } from '../../../lib/pageTypes.js'
import { typeFilterOptions } from '../bannerSlots/pageTypeLabels.js'

const text = (value) => (value == null ? '' : String(value).trim())

/** Case-folded search text. Ukrainian «і»/«и» are compared as typed, not merged. */
const fold = (value) => text(value).toLocaleLowerCase('uk')

/**
 * «Каталог — Бокси» → ['Каталог', 'Бокси'].
 *
 * The em dash is how the registry (and the storefront's own titles) join a
 * branch to its own name, so the last part is the name on the row and the parts
 * before it are the trail.
 */
export function nameParts(name) {
  return text(name)
    .split(/\s+—\s+/)
    .map(text)
    .filter(Boolean)
}

/**
 * The catalog section an address is filtered by:
 * '/catalog?category=cars&q=седан' → 'cars'. Empty for every other page.
 */
export function sectionOfPath(path) {
  const raw = text(path)
  const query = raw.split('?')[1] || ''
  if (!query) return ''
  try {
    return text(new URLSearchParams(query).get('category'))
  } catch {
    return ''
  }
}

/** The route without its query — '/catalog?q=…' → '/catalog'. */
const basePath = (path) => text(path).split('?')[0].replace(/\/+$/, '') || '/'

/** Two labels name the same thing when they read the same, case and spaces aside. */
const sameLabel = (a, b) => fold(a).replace(/\s+/g, ' ') === fold(b).replace(/\s+/g, ' ')

// ── One page → one option ──────────────────────────────────────────────────

function baseOption(page, order) {
  const name = text(page?.name) || text(page?.path) || '—'
  const parts = nameParts(name)
  return {
    // The record itself — what the form saves from (pageFieldsOf).
    raw: page,
    // The registry's handle. A record without one is keyed by its address, so
    // the picker still cannot print the same page twice.
    id: text(page?.key) || text(page?.path),
    name,
    // What the row prints: the last part of the title.
    own: parts.length ? parts[parts.length - 1] : name,
    // The parts of the title before it — used as the trail only when the site
    // itself cannot tell us the branch (see resolveBranches).
    lead: parts.slice(0, -1),
    section: sectionOfPath(page?.path),
    type: text(page?.type),
    typeLabel: pageTypeLabel(page?.type),
    typeHint: pageTypeHint(page?.type),
    path: text(page?.path),
    adEnabled: Boolean(page?.adEnabled),
    availability: text(page?.availability) || (page?.adEnabled ? 'open' : 'closed'),
    note: text(page?.note),
    order,
    // Filled in by resolveBranches(): the labels above the row, and the id of
    // the page that opens the nearest of them.
    branch: [],
    parentId: '',
    crumb: '',
    searchText: '',
  }
}

/**
 * The branch of every option.
 *
 *   a sub-category   the category page of the SAME section is its parent, and
 *                    the parent's own trail is inherited — «Каталог · Одяг ·
 *                    Кросівки». When the catalog has no such category page, the
 *                    title's own lead («Одяг і взуття») stands in;
 *   a category       the catalog page ('/catalog') when the title leads with its
 *                    name — «Каталог · Бокси»;
 *   anything else    whatever the title leads with (usually nothing).
 */
function resolveBranches(options) {
  const categoryBySection = new Map()
  options.forEach((option) => {
    if (option.type !== 'category' || !option.section) return
    if (!categoryBySection.has(option.section)) categoryBySection.set(option.section, option)
  })
  const catalogPage = options.find(
    (option) => option.type === 'catalog' && basePath(option.path) === '/catalog'
  )

  options.forEach((option) => {
    if (option.type === 'subcategory') {
      const parent = categoryBySection.get(option.section)
      if (parent && parent !== option) {
        option.parentId = parent.id
        option.branch = [...parent.branch, parent.own].filter(Boolean)
      } else {
        option.branch = option.lead
      }
      // The title's lead may name the same branch in the storefront's own words
      // («Одяг і взуття») while the address names the section («Одяг»). The
      // ADDRESS is printed, because it is what the visitor opens — and the
      // title stays searchable through `option.name`, so «одяг і взуття» still
      // finds the chip.
      return
    }

    option.branch = option.lead
    if (option.type === 'category' && catalogPage && option.lead.length) {
      if (sameLabel(option.lead[0], catalogPage.own) || sameLabel(catalogPage.name, option.lead[0])) {
        option.parentId = catalogPage.id
      }
    }
  })
}

/** Everything a search looks at, folded once per build. */
function indexSearchText(option) {
  option.crumb = option.branch.join(' · ')
  option.searchText = fold(
    [option.name, option.own, ...option.branch, option.path, option.typeLabel, option.note, option.section]
      .filter(Boolean)
      .join(' ')
  )
}

// ── The public shape ───────────────────────────────────────────────────────

/**
 * The pages handed in → the picker's index.
 *
 * Returns `{ options, byId, types, total, forAds }`:
 *   options  every page, in the order the registry gave them (front page first,
 *            service pages last — the panel's own order);
 *   byId     the same rows by handle, so a chosen page is found in one step;
 *   types    the type filter's options WITH the real number of rows behind each;
 *   total / forAds  the two counters the head prints without being asked.
 */
export function buildPagePickerIndex(pages = []) {
  const rows = Array.isArray(pages) ? pages : []
  const options = rows.map((page, order) => baseOption(page, order))
  resolveBranches(options)
  options.forEach(indexSearchText)

  return {
    options,
    byId: new Map(options.map((option) => [option.id, option])),
    types: typeFilterOptions(options, { all: 'Усі типи' }),
    total: options.length,
    forAds: options.filter((option) => option.adEnabled).length,
  }
}

/** How many search words a row contains — all of them must be there. */
function matchScore(option, tokens) {
  const own = fold(option.own)
  const first = tokens[0] || ''
  let score = 0
  if (tokens.every((token) => option.searchText.includes(token))) {
    // Ordering only: an exact name first, then names that start with the word,
    // then a mention in the branch, then anything else.
    score = 2
    if (own === first) score = 6
    else if (own.startsWith(first)) score = 5
    else if (fold(option.crumb).includes(first)) score = 4
    else if (fold(option.name).includes(first)) score = 3
  }
  return score
}

/**
 * The rows the list shows for a search and a type, best matches first.
 *
 * `type` is a page type or 'all'; `adOnly` keeps the pages that may carry a
 * banner. Closed pages (a cart, a cabinet) are NOT filtered out — hiding them
 * would make the site look smaller than it is: they are listed, marked «реклами
 * немає» and cannot be chosen.
 */
export function filterPickerOptions(options = [], { query = '', type = 'all', adOnly = false } = {}) {
  const list = Array.isArray(options) ? options : []
  const wanted = text(type) || 'all'
  const tokens = fold(query).split(/\s+/).filter(Boolean)

  const kept = list.filter((option) => {
    if (wanted !== 'all' && option.type !== wanted) return false
    if (adOnly && !option.adEnabled) return false
    if (!tokens.length) return true
    return tokens.every((token) => option.searchText.includes(token))
  })

  if (!tokens.length) return kept

  return kept
    .map((option) => ({ option, score: matchScore(option, tokens) }))
    .sort((a, b) => b.score - a.score || a.option.order - b.option.order)
    .map((entry) => entry.option)
}

/**
 * The option of the page the form holds.
 *
 * Accepts the registry record the panel keeps (`{ key, path, … }`), a bare key
 * or address, or the draft's own `pageId`. A page that is no longer in the list
 * answers `null` — the screen then says so instead of showing a stale row.
 */
export function optionOfPage(input, page) {
  const options = Array.isArray(input) ? input : input?.options || []
  if (page == null || page === '') return null
  if (typeof page === 'string') {
    const wanted = text(page)
    return options.find((option) => option.id === wanted || option.path === wanted) || null
  }
  const id = text(page.key) || text(page.id) || text(page.pageId)
  const path = text(page.path) || text(page.pagePath)
  return (
    options.find(
      (option) => (id && option.id === id) || (path && option.path === path)
    ) || null
  )
}

/** Two numbers for the head and the footer, read from the index. */
export function pickerSummary(index, rows = null) {
  const options = index?.options || []
  const shown = Array.isArray(rows) ? rows.length : options.length
  return {
    total: options.length,
    forAds: options.filter((option) => option.adEnabled).length,
    shown,
    closed: Array.isArray(rows)
      ? rows.filter((option) => !option.adEnabled).length
      : options.filter((option) => !option.adEnabled).length,
  }
}
