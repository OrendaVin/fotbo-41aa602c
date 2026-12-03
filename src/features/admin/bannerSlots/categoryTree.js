// ── «Категорії» sub-view — pure helpers, no React ──────────────────────────
//
// The second list inside «Банерна реклама» → «Місця розміщення»: the catalog's
// own tree. A category is a PLACE a banner can stand in, and a sub-category is
// a narrower one, so the panel shows them exactly as the storefront nests them —
// a parent you click to open, its chips underneath, and for each of them the
// address a visitor would open and whether advertising may be sold there.
//
// WHERE THE TREE COMES FROM (and why nothing here is stored twice)
//
//   src/lib/bannerInventory.js derives the nodes from db.json (`homeCategories`
//   rows merged over the built-in taxonomy, cross-checked against `categories`).
//   The server hands that answer over via GET /api/banner-inventory, and
//   useBannerInventory() is the one read the tab does. THIS FILE NEVER WRITES
//   AND NEVER INVENTS: it only arranges what it was given — nesting, filtering,
//   counting, and one honest sentence about where the rows came from.
//
//   A new category therefore appears on its own (the tree is derived on every
//   request), a renamed one keeps its handle (`category:<slug>`), and a deleted
//   one comes back flagged `removed` so the banners already sold to it keep a
//   readable history. None of that needed a second list to maintain.
//
// WHAT IS PURE HERE, AND WHY IT MATTERS
//
//   The compressing rules of the screen (what a search expands, how «3 із 5»
//   is counted, what the fallback tree is) are testable without a browser, so
//   the panel can never disagree with the data layer about what it is showing.

import { buildCategoryNodes, categoriesCountLabel, inventorySummary, subcategoriesCountLabel } from '../../../lib/bannerInventory.js'
import { availabilityOptions } from '../../../lib/pageTypes.js'

const text = (value) => (value == null ? '' : String(value).trim())

/** «розділ / розділи / розділів» — the catalog's own sections in a sentence. */
function pluralWord(count, one, few, many) {
  const value = Math.abs(Number(count) || 0)
  const mod10 = value % 10
  const mod100 = value % 100
  if (mod10 === 1 && mod100 !== 11) return one
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few
  return many
}

// ── The shape of a node ────────────────────────────────────────────────────

/** A node as this screen reads it: children always an array, ids always text. */
function normalizeNode(raw) {
  const children = Array.isArray(raw?.children) ? raw.children.map(normalizeNode) : []
  return {
    ...raw,
    id: text(raw?.id) || text(raw?.slug),
    name: text(raw?.name) || text(raw?.catalogName) || text(raw?.slug) || '—',
    route: text(raw?.route),
    availability: text(raw?.availability) || 'open',
    children,
  }
}

/**
 * The tree, whatever shape it arrived in.
 *
 * The data layer ships nested nodes; a flat answer (rows carrying `parentId`)
 * is grouped here instead, so the screen cannot print a sub-category as if it
 * were a top-level category. Both paths produce the SAME structure — a parent
 * with `children` — and nothing is duplicated on the way.
 */
export function ensureTreeRows(rows = []) {
  const list = (Array.isArray(rows) ? rows : []).filter(Boolean)
  if (!list.length) return []

  const nested = list.some((row) => Array.isArray(row.children) && row.children.length)
  const flat = list.some((row) => text(row.parentId))
  if (nested || !flat) return list.map(normalizeNode)

  const byParent = new Map()
  const roots = []
  list.forEach((row) => {
    const parentId = text(row.parentId)
    if (!parentId) {
      roots.push(row)
      return
    }
    const bucket = byParent.get(parentId) || []
    bucket.push(row)
    byParent.set(parentId, bucket)
  })

  return roots.map((root) =>
    normalizeNode({ ...root, children: byParent.get(text(root.id)) || [] })
  )
}

/** Every node of the tree in one list: parents first, then their chips. */
export function flattenCategoryPlaces(rows = []) {
  const places = []
  ;(Array.isArray(rows) ? rows : []).forEach((row) => {
    places.push(row)
    ;(row.children || []).forEach((child) => places.push(child))
  })
  return places
}

/** The ids of the categories that actually have something to unfold. */
export function expandableIds(rows = []) {
  return (Array.isArray(rows) ? rows : [])
    .filter((row) => Array.isArray(row.children) && row.children.length > 0)
    .map((row) => text(row.id))
    .filter(Boolean)
}

/** How many sub-categories the whole tree holds. */
export function categoryTreeCounts(rows = []) {
  const places = flattenCategoryPlaces(rows)
  return {
    categories: (Array.isArray(rows) ? rows : []).length,
    subcategories: places.length - (Array.isArray(rows) ? rows : []).length,
    places: places.length,
  }
}

// ── Filters ────────────────────────────────────────────────────────────────

/** Everything a search may look at — the name, the catalog's name, the address. */
function haystack(node) {
  return [
    node?.name,
    node?.catalogName,
    node?.slug,
    node?.route,
    node?.parentName,
    node?.sectionLabel,
    node?.note,
    node?.id,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
}

/** «Усі · Категорії · Підкатегорії», counted from the real tree. */
export function typeFilterOptions(rows = []) {
  const counts = categoryTreeCounts(rows)
  return [
    {
      id: 'all',
      label: 'Усі',
      hint: 'Категорії та підкатегорії разом',
      count: counts.places,
    },
    {
      id: 'category',
      label: 'Категорії',
      hint: 'Верхній рівень каталогу',
      count: counts.categories,
    },
    {
      id: 'subcategory',
      label: 'Підкатегорії',
      hint: 'Вкладені розділи всередині категорії',
      count: counts.subcategories,
    },
  ]
}

/** «Усі статуси · Доступна · Прихована · Видалена» — only the states that exist. */
export function statusFilterOptions(rows = []) {
  return availabilityOptions(flattenCategoryPlaces(rows), { all: 'Усі статуси' })
}

// ── The visible tree ───────────────────────────────────────────────────────

/**
 * What the table prints: parent rows, each with the children it may unfold.
 *
 * `expanded` is the owner's own state (a Set or an array of ids). While a
 * search or a filter is on, the matches are unfolded on their own — otherwise
 * searching «седани» would answer with a folded «Автомобілі» and look empty.
 *
 * A parent stays in the list when one of its sub-categories matches, so a hit
 * deep in the tree is never lost; `childCount` keeps the REAL number of
 * children and `shownChildren` is what survived the filter, which is what lets
 * the screen say «2 із 5» instead of silently hiding three rows.
 */
export function visibleCategoryRows(
  rows = [],
  { expanded = [], query = '', type = 'all', status = 'all' } = {}
) {
  const open =
    expanded instanceof Set ? expanded : new Set((Array.isArray(expanded) ? expanded : []).map(String))
  const needle = text(query).toLowerCase()
  const kind = type === 'category' || type === 'subcategory' ? type : 'all'
  const state = text(status) || 'all'
  const filtering = Boolean(needle) || kind !== 'all' || state !== 'all'

  const hits = (node) => (!needle ? true : haystack(node).includes(needle))
  const stateOk = (node) => state === 'all' || text(node?.availability) === state

  const groups = []
  ;(Array.isArray(rows) ? rows : []).forEach((row) => {
    const children = Array.isArray(row.children) ? row.children : []
    const childCount = children.length

    const shownChildren =
      kind === 'category'
        ? []
        : children.filter((child) => stateOk(child) && (hits(child) || hits(row)))

    const parentNameHit = hits(row)
    // A parent is a HEADER as much as a row: when a status filter catches one
    // of its sub-categories, the group must stay (otherwise filtering by
    // «Видалена» would answer «нічого не знайдено» while a removed chip sits
    // inside a hidden category). The parent's own status is only required when
    // the parent itself is what matched.
    const parentShown =
      shownChildren.length > 0 || (stateOk(row) && parentNameHit)

    if (!parentShown) return

    const isOpen = shownChildren.length > 0 && (filtering || open.has(text(row.id)))

    groups.push({
      id: text(row.id),
      node: row,
      kind: 'category',
      depth: 0,
      hasChildren: childCount > 0,
      childCount,
      shownChildren: shownChildren.length,
      filtered: filtering && childCount > 0 && shownChildren.length !== childCount,
      expanded: isOpen,
      children: isOpen
        ? shownChildren.map((child) => ({
            id: text(child.id),
            node: child,
            kind: 'subcategory',
            depth: 1,
            parentId: text(row.id),
            parentName: text(row.name),
          }))
        : [],
    })
  })

  return groups
}

/** Counters for the toolbar: what the current selection really shows. */
export function categoryRowCounts(groups = []) {
  const list = Array.isArray(groups) ? groups : []
  const children = list.reduce((sum, group) => sum + (group.children?.length || 0), 0)
  return {
    categories: list.length,
    subcategories: children,
    places: list.length + children,
    folded: list.filter((group) => group.hasChildren && !group.expanded).length,
  }
}

// ── States of the read ─────────────────────────────────────────────────────

/**
 * The tree the site itself was seeded from, used when the server cannot be
 * asked. It is NOT a demo: these are the storefront's own built-in categories
 * (`HOME_CATEGORIES`), the same ones the front page links when the database has
 * no tiles yet. The screen says plainly that it is showing them.
 */
export function fallbackCategoryNodes() {
  try {
    return ensureTreeRows(buildCategoryNodes({ rows: [], categories: [] }))
  } catch {
    return []
  }
}

/**
 * Whatever the caller passed — the hook's result, a `categories` array, a
 * `nodes` array — as the one object this screen reads.
 *
 * `status` is never invented: no status and nodes present means the tree is
 * there ('ready'); no status and no nodes means the screen shows its empty
 * state instead of pretending the catalog is empty.
 */
export function normalizeCategorySource(input = {}) {
  const source = input && typeof input === 'object' ? input : {}
  const rows = source.categories ?? source.nodes ?? []
  const nodes = ensureTreeRows(rows)
  // No status means the caller handed over a plain tree (a test, a preview) —
  // that is a ready answer, not a pending one.
  const status = text(source.status) || 'ready'

  return {
    nodes,
    status,
    error: text(source.error),
    summary:
      source.summary && typeof source.summary === 'object'
        ? source.summary
        : inventorySummary({ categories: nodes }),
    sources: source.sources && typeof source.sources === 'object' ? source.sources : {},
    generatedAt: text(source.generatedAt),
    reload:
      typeof source.reload === 'function'
        ? source.reload
        : typeof source.onReload === 'function'
          ? source.onReload
          : null,
  }
}

/**
 * One honest line about the answer: how many rows the owner's database really
 * holds, and whether part of the names came from the built-in taxonomy. An
 * owner who renamed a category and does not see the name here can then tell
 * whether the panel read the database or the seed.
 */
export function sourcesSentence(sources = {}) {
  const rows = Number(sources.rows) || 0
  const chips = Number(sources.chips) || 0
  const catalogRows = Number(sources.catalogRows) || 0

  if (!rows && !catalogRows) {
    return 'Каталог у базі порожній — показано вбудований перелік категорій, з якого стартував сайт.'
  }

  // `rows` counts EVERY stored row, chips included — so the number of real
  // categories is the difference, never the total. Saying «103 категорії» when
  // 84 of them are chips would be a lie in a ledger the owner trusts.
  const parents = Math.max(0, rows - chips)

  const parts = []
  if (parents) parts.push(`${parents} ${categoriesCountLabel(parents)} у базі`)
  if (chips) parts.push(`${chips} ${subcategoriesCountLabel(chips)}`)
  if (catalogRows) {
    parts.push(`${catalogRows} ${pluralWord(catalogRows, 'розділ', 'розділи', 'розділів')} каталогу`)
  }

  const tail = sources.taxonomyFallback
    ? ' Частину назв узято з вбудованого переліку — у базі немає збережених плиток головної.'
    : ''

  return `Зчитано з каталогу: ${parts.join(' · ')}.${tail}`
}

/** «оновлено 14:23» — when the answer was derived, in the owner's own clock. */
export function updatedLabel(generatedAt) {
  const raw = text(generatedAt)
  if (!raw) return ''
  const date = new Date(raw)
  if (Number.isNaN(date.getTime())) return ''
  return `оновлено ${date.toLocaleTimeString('uk-UA', {
    hour: '2-digit',
    minute: '2-digit',
  })}`
}
