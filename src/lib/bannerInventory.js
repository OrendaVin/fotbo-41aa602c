// ── THE INVENTORY: every place advertising can stand, derived, never typed ──
//
// «Банерна реклама» → «Місця розміщення» answers two questions on one screen:
//
//   which PAGES does this site have?  (src/lib/sitePages.js — derived in the
//                                      browser from the routes the Router
//                                      really mounts);
//   which CATEGORIES does its catalog  (THIS FILE — derived from db.json:
//   have, and how are they nested?    `homeCategories` rows merged over the
//                                      built-in taxonomy, cross-checked
//                                      against the `categories` table).
//
// WHY THE TWO SOURCES ARE DIFFERENT, AND WHY THAT IS CORRECT
//
//   A route is CODE. It lives in src/app/router.jsx, which is JSX, which only a
//   browser bundle can read — so the panel reads it where it already is, in the
//   browser, without a request.
//   A category is DATA. It lives in db.json, which only the server can read
//   safely — so the server derives the tree (server-banner-inventory.js) and
//   hands it over as JSON.
//   Neither list is written down a second time in the other place. That is the
//   whole point of this module: ONE derivation per source, and this file is the
//   meeting point where both land in the same shape.
//
// WHAT A NODE IS
//
//   { id, slug, name, catalogName, type, route, parentId, parentName, level,
//     availability, visible, sortOrder, childCount, collection, sectionLabel,
//     note, children: [ …subcategory nodes… ] }
//
//   A parent node is a real category of the storefront: the tile the home page
//   links (or, when the owner has no tile for it, the row of `categories`).
//   A child node is a real sub-category: the chip under that tile — the same
//   addresses `/catalog?category=cars&q=седан` the storefront links to.
//
// HOW A PLACE STANDS TODAY — and why none of the states is silent
//
//   open      a real, linked place — advertising can be sold here;
//   hidden    the owner switched the tile off in the panel. The address still
//             opens, the link is gone, and the row says «Прихована в каталозі»
//             instead of quietly disappearing;
//   removed   the category was deleted from the catalog (or the address points
//             at a section that does not exist). The place KEEPS its record —
//             banners sold to it have a history, and a place that vanishes from
//             the panel is a place nobody can account for later;
//   closed    a page that never sells advertising at all (cart, checkout,
//             cabinet) — a fact about the PAGE, so it comes from the route
//             registry, never from the catalog.
//
// NOTHING IS INVENTED. Every route printed here is built by the same helpers the
// storefront uses to link its tiles and chips (categoryHref / subcategoryHref in
// src/data/homeCategories.js), so an address in the panel is an address a
// visitor can open. Nothing here writes to db.json: the inventory is read-only,
// which is why connecting categories cannot break the catalog, the prices, the
// banners already sold, or the VIP/ТОП promotion system.

import {
  CATALOG_PATH,
  HOME_CATEGORIES,
  catalogHref,
  categoryHref,
  subcategoryHref,
} from '../data/homeCategories.js'
import { CATALOG_SECTIONS } from '../features/catalog/catalogSections.js'
import { mergeHomeCategoryTree } from './homeCategoryTree.js'
import { AVAILABILITY_NOTE, TYPE_RANK, isCategoryType } from './pageTypes.js'

const text = (value) => (value == null ? '' : String(value).trim())

/** Every collection the storefront reads as a catalog section. */
const KNOWN_COLLECTIONS = new Set(CATALOG_SECTIONS.map((section) => section.collection))

const sectionOf = (collection) =>
  CATALOG_SECTIONS.find((section) => section.collection === collection) || null

const sectionLabel = (collection) => sectionOf(collection)?.label || ''

// Removed places are pushed to the bottom of the tree, after everything the
// site still links: the owner scans what is for sale first, then the history.
const REMOVED_RANK = 10000

// ── Keys ───────────────────────────────────────────────────────────────────
// Stable handles, derived from the address — not from a db id. A category
// renamed in the panel keeps its handle, so it is not listed twice.

export const categoryKey = (slug) => `category:${text(slug)}`
export const subcategoryKey = (parentSlug, slug) => `subcategory:${text(parentSlug)}/${text(slug)}`

/** Two addresses are the same place when they read the same, case aside. */
const pathKey = (value) => {
  const raw = text(value)
  try {
    return decodeURI(raw).toLowerCase()
  } catch {
    return raw.toLowerCase()
  }
}

/**
 * An address a person can read. Query values on this site are Ukrainian words,
 * and a URLSearchParams encodes them into «%D0%B5%D0%BB…» — true, and useless in
 * a table. The decoded form opens exactly the same page (the browser re-encodes
 * it on navigation), so the panel prints, copies and links one readable string.
 */
const readableRoute = (value) => {
  const raw = text(value)
  if (!raw) return ''
  try {
    return decodeURI(raw)
  } catch {
    return raw
  }
}

// ── The category tree ──────────────────────────────────────────────────────

/**
 * One sub-category (a chip under a tile) → a node.
 *
 * `forced` is how a place that no longer exists is still listed: the record is
 * built from the taxonomy, and its availability is set to `removed` by the
 * caller instead of being computed from a row that is gone.
 */
function subcategoryNode(tile, chip, index, forced = '') {
  const parentSlug = text(tile?.slug)
  const slug = text(chip?.slug)
  const params = chip?.params || null
  const target = text(params?.category)
  const parentSection = text(tile?.params?.category) || text((tile?.sections || [])[0])

  let availability = forced
  if (!availability) {
    if (tile?.visible === false || chip?.visible === false) availability = 'hidden'
    // A chip may point at another section outright («Усе взуття» inside «Одяг
    // і взуття»). If that section is not one of the catalog's own, the address
    // leads nowhere real — the place is listed as gone, not as sellable.
    else if (target && !KNOWN_COLLECTIONS.has(target)) availability = 'removed'
    else availability = 'open'
  }

  return {
    id: subcategoryKey(parentSlug, slug),
    slug,
    name: text(chip?.label) || text(chip?.name) || slug,
    type: 'subcategory',
    route: readableRoute(subcategoryHref(tile, chip)),
    parentId: categoryKey(parentSlug),
    parentName: text(tile?.name),
    level: 1,
    availability,
    visible: availability === 'open',
    sortOrder: Number(chip?.sortOrder) || (index + 1) * 10,
    childCount: 0,
    collection: KNOWN_COLLECTIONS.has(target)
      ? target
      : KNOWN_COLLECTIONS.has(parentSection)
        ? parentSection
        : '',
    note:
      availability === 'hidden'
        ? AVAILABILITY_NOTE.hidden
        : availability === 'removed'
          ? AVAILABILITY_NOTE.removed
          : '',
    children: [],
  }
}

/** A category the storefront has a tile for → a node with its chips. */
function categoryNode(tile, catalogRow) {
  const slug = text(tile?.slug)
  const section = text(tile?.params?.category) || text((tile?.sections || [])[0])
  const children = (tile?.subcategories || []).map((chip, index) =>
    subcategoryNode(tile, chip, index)
  )
  const hidden = tile?.visible === false
  const route = readableRoute(categoryHref(tile))

  return {
    id: categoryKey(slug),
    slug,
    name: text(tile?.name) || slug,
    catalogName: text(catalogRow?.name),
    type: 'category',
    route,
    parentId: '',
    parentName: '',
    level: 0,
    availability: hidden ? 'hidden' : 'open',
    visible: !hidden,
    sortOrder: Number(tile?.sortOrder) || 0,
    childCount: children.length,
    collection: KNOWN_COLLECTIONS.has(section) ? section : '',
    sectionLabel: sectionLabel(section),
    note: hidden ? AVAILABILITY_NOTE.hidden : text(tile?.note),
    children,
  }
}

/**
 * The catalog tree as the panel lists it.
 *
 *   rows        db.json → `homeCategories` (what the owner edited in the panel)
 *   categories  db.json → `categories` (the catalog's own sections)
 *
 * An empty `rows` is not an error: mergeHomeCategoryTree() falls back to the
 * built-in taxonomy, so the panel shows the storefront's real categories even
 * on a half-seeded database — and says so through `source`.
 */
export function buildCategoryNodes({ rows = [], categories = [] } = {}) {
  const stored = Array.isArray(rows) ? rows : []
  const catalogRows = Array.isArray(categories) ? categories : []

  const rowBySlug = new Map()
  catalogRows.forEach((row) => {
    const slug = text(row?.slug) || text(row?.id)
    if (slug) rowBySlug.set(slug, row)
  })

  const tree = mergeHomeCategoryTree(stored)
  const listed = new Set(tree.map((tile) => text(tile.slug)).filter(Boolean))
  const coveredCollections = new Set()

  const nodes = tree.map((tile) => {
    const section = text(tile?.params?.category) || text((tile?.sections || [])[0])
    const node = categoryNode(
      tile,
      rowBySlug.get(section) || rowBySlug.get(text(tile?.slug)) || null
    )
    if (node.collection) coveredCollections.add(node.collection)
    return node
  })

  // 1. A category that exists in the catalog but has no tile on the front page.
  //    The storefront still opens it by address, so it is a real place — it just
  //    is not linked yet. Listed, marked «немає плитки», never invented.
  catalogRows.forEach((row, index) => {
    const slug = text(row?.slug) || text(row?.id)
    if (!slug || coveredCollections.has(slug) || listed.has(slug)) return
    if (nodes.some((node) => node.slug === slug)) return
    coveredCollections.add(slug)
    nodes.push({
      id: categoryKey(slug),
      slug,
      name: text(row?.name) || slug,
      catalogName: text(row?.name),
      type: 'category',
      route: readableRoute(catalogHref({ category: slug })),
      parentId: '',
      parentName: '',
      level: 0,
      availability: 'open',
      visible: true,
      sortOrder: REMOVED_RANK - 1000 + index,
      childCount: 0,
      collection: KNOWN_COLLECTIONS.has(slug) ? slug : '',
      sectionLabel: sectionLabel(slug),
      note: 'Категорія є в каталозі, але плитки на головній у неї немає — сторінка відкривається за адресою.',
      children: [],
    })
  })

  // 2. A category the owner deleted in the panel. It is gone from the
  //    storefront, but a banner sold to it has a history — so the place keeps
  //    its record, marked `removed`. Only the built-in taxonomy can tell us it
  //    once existed; a category that was never known needs no memorial.
  const listedSlugs = new Set(nodes.map((node) => node.slug))
  HOME_CATEGORIES.forEach((taxonomy, index) => {
    const slug = text(taxonomy?.slug)
    if (!slug || listedSlugs.has(slug)) return
    listedSlugs.add(slug)
    const children = (taxonomy.subcategories || []).map((chip, chipIndex) =>
      subcategoryNode(taxonomy, chip, chipIndex, 'removed')
    )
    nodes.push({
      id: categoryKey(slug),
      slug,
      name: text(taxonomy.name) || slug,
      catalogName: text(rowBySlug.get(slug)?.name),
      type: 'category',
      route: readableRoute(categoryHref(taxonomy)),
      parentId: '',
      parentName: '',
      level: 0,
      availability: 'removed',
      visible: false,
      sortOrder: REMOVED_RANK + index,
      childCount: children.length,
      collection: KNOWN_COLLECTIONS.has(text(taxonomy?.params?.category))
        ? text(taxonomy.params.category)
        : '',
      sectionLabel: sectionLabel(text(taxonomy?.params?.category)),
      note: AVAILABILITY_NOTE.removed,
      children,
    })
  })

  return nodes.sort(
    (a, b) =>
      (Number(a.sortOrder) || 0) - (Number(b.sortOrder) || 0) ||
      String(a.name).localeCompare(String(b.name), 'uk')
  )
}

/** The tree as storable/readable rows with the subcategories flattened out. */
export function flattenCategoryNodes(nodes = []) {
  const rows = []
  const withoutChildren = (node) => {
    const { children, ...rest } = node || {}
    return rest
  }
  ;(Array.isArray(nodes) ? nodes : []).forEach((node) => {
    rows.push(withoutChildren(node))
    ;(node.children || []).forEach((child) => {
      rows.push({ ...withoutChildren(child), parentName: child.parentName || node.name })
    })
  })
  return rows
}

// ── The tree as PAGES ──────────────────────────────────────────────────────
// A place is sold to a PAGE, so every node also has to exist as a page record
// of the same shape the route registry produces. That is what lets the tab show
// one searchable list instead of two lists that disagree.

const paramsOfRoute = (route) => {
  const raw = text(route)
  const [base, query = ''] = raw.split('?')
  const routeParams = [...base.matchAll(/:([A-Za-z0-9_]+)/g)].map((match) => match[1])
  const queryParams = query ? [...new URLSearchParams(query).keys()] : []
  return [...new Set([...routeParams, ...queryParams])]
}

/**
 * «Каталог — Бокси» / «Автомобілі — Седани»: the name the page list prints.
 *
 * A CATEGORY PAGE IS AN ADDRESS, NOT A TILE. Three tiles of the front page —
 * «Електроніка», «Телефони», «Комп’ютери» — open the same address
 * `/catalog?category=electronics`, and the page behind it is the whole section,
 * so it is named after the section (`sectionLabel`), not after whichever tile
 * happened to be listed first. The tile's own name stays where it belongs: in
 * the category tree, as `node.name`.
 */
function pageNameOf(node, parent) {
  if (node.type === 'subcategory' && parent) return `${parent.name} — ${node.name}`
  const label = node.sectionLabel || node.name
  return String(node.route).startsWith(`${CATALOG_PATH}?`) ||
    String(node.route) === CATALOG_PATH
    ? `Каталог — ${label}`
    : label
}

function pageRecordOf(node, parent) {
  return {
    key: String(node.id).replace(/[:/]+/g, '-'),
    name: pageNameOf(node, parent),
    type: node.type,
    path: readableRoute(node.route),
    params: paramsOfRoute(node.route),
    adEnabled: node.availability === 'open',
    availability: node.availability,
    note: node.note || '',
    parentId: node.parentId || '',
    level: node.level || 0,
    childCount: node.childCount || 0,
    source: 'categories',
  }
}

/** Every category and subcategory of the tree, as page records. */
export function categoryPagesOf(nodes = []) {
  const pages = []
  ;(Array.isArray(nodes) ? nodes : []).forEach((node) => {
    pages.push(pageRecordOf(node, null))
    ;(node.children || []).forEach((child) => pages.push(pageRecordOf(child, node)))
  })
  return pages
}

// ── Merging the two sources ────────────────────────────────────────────────

/**
 * The route registry and the catalog tree, as ONE list of places.
 *
 * ONE ADDRESS IS ONE ROW. The route registry also lists category and
 * sub-category addresses (it derives them from the same taxonomy), so when the
 * catalog tree is available it WINS for those types: the tree knows the owner's
 * names, the nesting and the availability, and an address it no longer contains
 * is a place the storefront no longer links. Without the tree (the server did
 * not answer) the route registry's own rows stand, so the tab is never empty.
 *
 * Order: the panel's type order first (front page, catalog, categories …), then
 * the order the site itself lists them.
 */
export function mergeInventory({ pages = [], nodes = [] } = {}) {
  const routePages = (Array.isArray(pages) ? pages : []).map((page) => ({
    ...page,
    availability: page.availability || (page.adEnabled ? 'open' : 'closed'),
    source: page.source || 'routes',
  }))
  const categoryNodes = Array.isArray(nodes) ? nodes : []
  const fromTree = categoryPagesOf(categoryNodes)
  const treeByPath = new Map(fromTree.map((page) => [pathKey(page.path), page]))

  const merged = []
  const used = new Set()

  routePages.forEach((page) => {
    const key = pathKey(page.path)
    if (isCategoryType(page.type) && fromTree.length) {
      const match = treeByPath.get(key)
      if (match) {
        // The catalog tree knows this address better than the route registry:
        // the owner's name, the nesting, the availability.
        if (!used.has(key)) {
          used.add(key)
          merged.push(match)
        }
        return
      }
      // A sub-category address the tree no longer links (the owner renamed the
      // chip, so its query changed) is not printed from the registry — the tree
      // is the truth about which addresses the storefront links.
      if (page.type === 'subcategory') return
      // A catalog SECTION with no tile on the front page is still a page the
      // catalog serves (`/catalog?category=shoes`), so it is kept below.
    }
    if (used.has(key)) return
    used.add(key)
    merged.push(page)
  })

  fromTree.forEach((page) => {
    const key = pathKey(page.path)
    if (used.has(key)) return
    used.add(key)
    merged.push(page)
  })

  const sorted = merged
    .map((page, index) => ({ page, index }))
    .sort(
      (a, b) =>
        (TYPE_RANK[a.page.type] ?? 99) - (TYPE_RANK[b.page.type] ?? 99) || a.index - b.index
    )
    .map((entry) => entry.page)

  return {
    pages: sorted,
    categories: categoryNodes,
    summary: inventorySummary({ pages: sorted, categories: categoryNodes }),
  }
}

// ── Counters and filters ───────────────────────────────────────────────────

/** The numbers the tab's head prints without being asked. */
export function inventorySummary({ pages = [], categories = [] } = {}) {
  const pageRows = Array.isArray(pages) ? pages : []
  const nodes = Array.isArray(categories) ? categories : []
  const children = nodes.flatMap((node) => node.children || [])
  const places = [...nodes, ...children]
  const count = (list, id) => list.filter((row) => row.availability === id).length

  return {
    pages: pageRows.length,
    pagesForAds: pageRows.filter((page) => page.availability === 'open').length,
    categories: nodes.length,
    subcategories: children.length,
    openCategories: count(nodes, 'open'),
    openSubcategories: count(children, 'open'),
    hidden: count(places, 'hidden'),
    removed: count(places, 'removed'),
    places: places.length,
    placesForAds: count(places, 'open'),
  }
}

/** Everything a search should look at, in one lowercase string. */
function nodeHaystack(node) {
  return [
    node?.name,
    node?.catalogName,
    node?.slug,
    node?.route,
    node?.parentName,
    node?.sectionLabel,
    node?.note,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
}

/**
 * The category rows the panel shows, searched by name/address and filtered by
 * availability. A parent stays in the list when one of its subcategories
 * matches — otherwise the owner would search «седани» and get nothing, because
 * a subcategory only ever appears under its category.
 *
 * `childCount` keeps the REAL number of subcategories; `shownChildren` is what
 * survives the filter. A screen can then say «3 з 5».
 */
export function filterCategoryNodes(nodes = [], { query = '', availability = 'all' } = {}) {
  const needle = text(query).toLowerCase()
  const wanted = text(availability) || 'all'
  const openFor = (node) => wanted === 'all' || node.availability === wanted
  const hits = (node) => (!needle ? true : nodeHaystack(node).includes(needle))

  return (Array.isArray(nodes) ? nodes : [])
    .map((node) => {
      const self = openFor(node) && hits(node)
      const children = (node.children || []).filter(
        (child) => openFor(child) && (self || hits(child))
      )
      if (!self && !children.length) return null
      return { ...node, children, shownChildren: children.length }
    })
    .filter(Boolean)
}

/** «категорія / категорії / категорій» — the counter above the tree. */
export function categoriesCountLabel(count) {
  const value = Math.abs(Number(count) || 0)
  const mod10 = value % 10
  const mod100 = value % 100
  if (mod10 === 1 && mod100 !== 11) return 'категорія'
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'категорії'
  return 'категорій'
}

/** «підкатегорія / підкатегорії / підкатегорій». */
export function subcategoriesCountLabel(count) {
  const value = Math.abs(Number(count) || 0)
  const mod10 = value % 10
  const mod100 = value % 100
  if (mod10 === 1 && mod100 !== 11) return 'підкатегорія'
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'підкатегорії'
  return 'підкатегорій'
}
