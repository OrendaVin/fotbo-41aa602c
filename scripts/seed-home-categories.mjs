// Seed: the home-page category tree (tiles and their chips).
//
//   node scripts/seed-home-categories.mjs
//
// Writes one row per tile (`parentSlug: ''`) and one row per chip (the tile's
// slug in `parentSlug`) into db.json `homeCategories`, built from the taxonomy in
// src/data/homeCategories.js. From then on the owner renames, reorders, hides and
// re-points the tiles in the panel without anyone touching the code.
//
// SAFE TO RE-RUN, AND IT NEVER UNDOES THE OWNER'S WORK. Stored values win; the
// taxonomy only fills in what is missing and refreshes the fields that describe
// how the catalogue behaves (`query` stays as the owner typed it, so a retyped
// address is not silently reverted). A tile the owner added by hand, with a slug
// the code never heard of, is kept — it renders with its own query.
import { readFileSync, writeFileSync, renameSync } from 'fs'

import { categoryRowsFromTaxonomy } from '../src/lib/homeCategoryTree.js'

const DB_PATH = 'db.json'
const db = JSON.parse(readFileSync(DB_PATH, 'utf8'))

const existing = Array.isArray(db.homeCategories) ? db.homeCategories : []
const rowKey = (row) => `${row?.parentSlug || ''}/${row?.slug || ''}`
const byKey = new Map(existing.map((row) => [rowKey(row), row]))

let created = 0
let kept = 0

const seeded = categoryRowsFromTaxonomy().map((row) => {
  const previous = byKey.get(rowKey(row))

  if (!previous) {
    created += 1
    return { ...row }
  }

  kept += 1
  return {
    ...row,
    ...previous,
    id: previous.id || row.id,
    slug: row.slug,
    parentSlug: row.parentSlug,
    name: previous.name || row.name,
    icon: previous.icon || row.icon,
    query: previous.query != null && previous.query !== '' ? previous.query : row.query,
    sortOrder: Number.isFinite(Number(previous.sortOrder)) ? Number(previous.sortOrder) : row.sortOrder,
    visible: previous.visible !== false,
  }
})

const known = new Set(categoryRowsFromTaxonomy().map(rowKey))
const extra = existing.filter((row) => row?.slug && !known.has(rowKey(row)))

db.homeCategories = [...seeded, ...extra].sort((a, b) => {
  // Tiles first, then their chips under them — the order the panel prints.
  const parentOf = (row) => String(row?.parentSlug || '')
  if (parentOf(a) !== parentOf(b)) return parentOf(a).localeCompare(parentOf(b))
  return (Number(a.sortOrder) || 0) - (Number(b.sortOrder) || 0)
})

const tmp = `${DB_PATH}.tmp`
writeFileSync(tmp, JSON.stringify(db, null, 2))
renameSync(tmp, DB_PATH)

const tiles = db.homeCategories.filter((row) => !row.parentSlug)
const chips = db.homeCategories.filter((row) => row.parentSlug)

console.log(
  `homeCategories: ${tiles.length} плиток і ${chips.length} підкатегорій ` +
    `(${created} нових, ${kept} збережено, ${extra.length} власних).`
)
console.log(`Видимих плиток: ${tiles.filter((row) => row.visible !== false).length}`)
