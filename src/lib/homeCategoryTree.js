// ── The category tiles of the home page, as a tree the owner can edit ───────
//
// The sixteen tiles under the banner and their chips are stored as ROWS in
// db.json (`homeCategories`): one row per tile (`parentSlug: ''`) and one row per
// chip (that tile's `slug` in `parentSlug`). The owner renames a tile, hides it,
// moves it up, or points it at another slice of the catalogue — from the panel,
// without a programmer.
//
// THE TAXONOMY IN CODE IS STILL THE TRUTH ABOUT *WHERE* A TILE GOES. A row
// carries its own `query` (`category=cars&q=седан`), but sections, matching
// stems and the fallback wording come from `src/data/homeCategories.js`, because
// those describe how the catalogue filter engine actually behaves — and an owner
// typing `category=ves` into a box cannot be allowed to open an empty room.
//
// If the collection is empty (a fresh database, a failed request), every
// function here falls back to the built-in taxonomy: the front page never loses
// its categories because a seed did not run.
//
// Row shape (flat, for the panel):
//
//   { id, slug, parentSlug, name, hint, icon, imageUrl,
//     sortOrder, visible, query, path }
//
// Tile shape returned to the page — the same one `HOME_CATEGORIES` has, plus the
// bookkeeping the renderer needs (`sortOrder`, `visible`, `imageUrl`, `children`):
//
//   { slug, name, hint, icon, imageUrl, sortOrder, visible, path, params,
//     sections, match, note, subcategories: [chip, …], counts: {...} }

import {
  HOME_CATEGORIES,
  CATALOG_PATH,
  catalogHref,
  categoryHref,
  subcategoryHref,
} from '../data/homeCategories.js'

export const HOME_CATEGORIES_COLLECTION = 'homeCategories'

// ── The query string a row stores ───────────────────────────────────────────
// The panel edits ONE text field («Куди веде плитка»), not a JSON object: an
// owner can read `category=cars&q=седан` and correct it, and a typo degrades to
// the plain catalogue instead of throwing.
const SAFE_KEYS = ['category', 'q', 'city', 'deal', 'price', 'sort', 'stock']

export function parseCatalogQuery(value) {
  const raw = String(value || '').trim()
  if (!raw) return null
  // Accept a full address ("/catalog?category=cars") as well as bare params.
  const queryString = raw.includes('?') ? raw.slice(raw.indexOf('?') + 1) : raw.replace(/^\?/, '')
  const params = {}
  new URLSearchParams(queryString).forEach((entry, key) => {
    if (!SAFE_KEYS.includes(key)) return
    const trimmed = String(entry).trim()
    if (trimmed) params[key] = trimmed
  })
  return Object.keys(params).length ? params : null
}

// Only the characters that would break the string are escaped: a stored query is
// read by a human in the panel, so `q=седан` stays legible instead of turning
// into `q=%D1%81%D0%B5%D0%B4%D0%B0%D0%BD`. `catalogHref()` re-encodes the same
// values properly when it builds the real address.
const escapeValue = (value) => String(value).replace(/[&#+=?]/g, (char) => encodeURIComponent(char))

/** `{ category: 'cars', q: 'седан' }` → `category=cars&q=седан`. */
export function buildCatalogQuery(params = {}) {
  return Object.entries(params || {})
    .filter(([key, value]) => SAFE_KEYS.includes(key) && value != null && value !== '' && value !== 'all')
    .map(([key, value]) => `${key}=${escapeValue(value)}`)
    .join('&')
}

// ── Rows ────────────────────────────────────────────────────────────────────
const bool = (value, fallback) => {
  if (value === true || value === 'true' || value === 1 || value === '1') return true
  if (value === false || value === 'false' || value === 0 || value === '0') return false
  return fallback
}

const str = (value, fallback = '') =>
  value == null ? fallback : String(value).trim() || fallback

const text = (value) => (value == null ? '' : String(value).trim())

/** One stored row → the normalised row. Returns null for a row with no handle. */
export function normalizeCategoryRow(raw = {}) {
  const record = raw || {}
  const slug = str(record.slug, str(record.id))
  if (!slug) return null

  const order = Number(record.sortOrder)

  return {
    id: record.id != null && record.id !== '' ? String(record.id) : slug,
    slug,
    parentSlug: text(record.parentSlug),
    name: str(record.name, str(record.label, slug)),
    hint: text(record.hint),
    icon: str(record.icon, 'grid'),
    imageUrl: text(record.imageUrl),
    sortOrder: Number.isFinite(order) ? order : 0,
    visible: bool(record.visible, true),
    query: text(record.query),
    path: str(record.path, ''),
    note: text(record.note),
  }
}

const chipQueryOf = (parent, sub) =>
  sub?.params
    ? buildCatalogQuery(sub.params)
    : buildCatalogQuery({
        category: parent?.params?.category || parent?.sections?.[0],
        q: sub?.q,
        deal: sub?.deal,
      })

/** The chip label of a taxonomy subcategory (`label`, unlike a tile's `name`). */
const chipName = (sub) => str(sub?.label, str(sub?.name, sub?.slug))

/**
 * The whole tree as storable rows: one per tile, one per chip.
 * `scripts/seed-home-categories.mjs` writes exactly this list.
 */
export function categoryRowsFromTaxonomy() {
  const rows = []

  HOME_CATEGORIES.forEach((category, index) => {
    rows.push({
      id: category.slug,
      slug: category.slug,
      parentSlug: '',
      name: category.name,
      hint: category.hint || '',
      icon: category.icon || 'grid',
      imageUrl: category.imageUrl || '',
      sortOrder: (index + 1) * 10,
      visible: true,
      query: buildCatalogQuery(category.params),
      path: category.path || CATALOG_PATH,
      note: category.note || '',
    })

    ;(category.subcategories || []).forEach((sub, subIndex) => {
      rows.push({
        id: `${category.slug}/${sub.slug}`,
        slug: sub.slug,
        parentSlug: category.slug,
        name: chipName(sub),
        hint: '',
        icon: '',
        imageUrl: '',
        sortOrder: (subIndex + 1) * 10,
        visible: true,
        query: chipQueryOf(category, sub),
        path: '',
        note: '',
      })
    })
  })

  return rows
}

const taxonomyTile = (category) => ({
  ...category,
  parentSlug: '',
  imageUrl: category.imageUrl || '',
  visible: true,
  subcategories: (category.subcategories || []).map((sub, index) => ({
    ...sub,
    sortOrder: (index + 1) * 10,
    visible: true,
  })),
})

/** A tile built from scratch (the owner added a category the code never heard of). */
const customTile = (row) => {
  const params = parseCatalogQuery(row.query) || {}
  return {
    slug: row.slug,
    name: row.name,
    hint: row.hint,
    icon: row.icon,
    imageUrl: row.imageUrl,
    parentSlug: '',
    note: row.note,
    path: row.path || CATALOG_PATH,
    params,
    sections: params.category ? [params.category] : ['other'],
    match: [],
    sortOrder: row.sortOrder,
    visible: row.visible,
    subcategories: [],
  }
}

/** A tile: the stored row laid over the taxonomy row of the same handle. */
const mergedTile = (row) => {
  const base = HOME_CATEGORIES.find((category) => category.slug === row.slug)
  if (!base) return customTile(row)

  const params = parseCatalogQuery(row.query)
  return {
    ...base,
    name: row.name || base.name,
    hint: row.hint || base.hint || '',
    icon: row.icon || base.icon || 'grid',
    imageUrl: row.imageUrl || base.imageUrl || '',
    note: row.note || base.note || '',
    path: row.path || base.path || CATALOG_PATH,
    // A stored query wins; an empty one keeps the taxonomy's own address.
    params: params || base.params,
    sortOrder: row.sortOrder,
    visible: row.visible,
    subcategories: base.subcategories || [],
  }
}

const mergedChip = (parentTile, row) => {
  const base = (parentTile.subcategories || []).find((sub) => sub.slug === row.slug)
  const params = parseCatalogQuery(row.query)

  return {
    slug: row.slug,
    label: row.name || (base ? chipName(base) : row.slug),
    // `params` is what `subcategoryHref()` reads first, so a stored query always
    // wins; without one the taxonomy's `q` / `deal` stays in charge.
    params: params || base?.params,
    q: base?.q,
    deal: base?.deal,
    sortOrder: row.sortOrder,
    visible: row.visible,
  }
}

const byOrder = (a, b) =>
  (Number(a.sortOrder) || 0) - (Number(b.sortOrder) || 0) || String(a.slug).localeCompare(String(b.slug))

/**
 * The category tree the home page renders: tiles in the owner's order, each with
 * its chips. `rows` comes from `homeCategories`; an empty list means "defaults".
 */
export function mergeHomeCategoryTree(rows = []) {
  const list = (Array.isArray(rows) ? rows : []).map(normalizeCategoryRow).filter(Boolean)
  const parents = list.filter((row) => !row.parentSlug)

  if (!parents.length) return HOME_CATEGORIES.map(taxonomyTile)

  const childrenByParent = new Map()
  list
    .filter((row) => row.parentSlug)
    .forEach((row) => {
      if (!childrenByParent.has(row.parentSlug)) childrenByParent.set(row.parentSlug, [])
      childrenByParent.get(row.parentSlug).push(row)
    })

  return parents
    .map((row) => {
      const tile = mergedTile(row)
      const childRows = childrenByParent.get(row.slug)

      // No chip rows stored for this tile → the taxonomy's own chips stand, so a
      // half-seeded database still shows «Седани» under «Автомобілі».
      const chips = (childRows && childRows.length
        ? childRows.map((child) => mergedChip(tile, child))
        : (tile.subcategories || [])
      ).sort(byOrder)

      return { ...tile, subcategories: chips, children: chips, sortOrder: row.sortOrder, visible: row.visible }
    })
    .sort(byOrder)
}

/** Only the tiles the owner left switched on — what the grid draws. */
export function visibleCategoryTiles(rows = []) {
  return mergeHomeCategoryTree(rows).filter((tile) => tile.visible)
}

/** Only the chips the owner left switched on. */
export function visibleChips(tile) {
  return (tile?.subcategories || []).filter((chip) => chip.visible !== false)
}

/**
 * A tile that has no listings behind it and no chips is a dead door: the grid
 * can keep it (the owner may be about to publish) but the composer hides tiles
 * with `visible: false`, and the card itself prints «скоро» instead of «0».
 */
export const tileCount = (counts, slug) => Number(counts?.[slug]?.total) || 0

/** Where a tile opens; `categoryHref` understands both a params object and a path. */
export const tileHref = (tile) => (tile ? categoryHref(tile) : CATALOG_PATH)

/** Where a chip opens. */
export const chipHref = (tile, chip) => (tile ? subcategoryHref(tile, chip) : catalogHref({}))

/** The chips paired with their real addresses — handy for chip rows in the DOM. */
export function chipsWithHrefs(tile) {
  return visibleChips(tile).map((chip) => ({ ...chip, href: chipHref(tile, chip) }))
}

export default mergeHomeCategoryTree
