// Seed: the home page's block list.
//
//   node scripts/seed-homepage-blocks.mjs
//
// Writes one row per home-page block into db.json `homepageBlocks`, so the owner
// finds a filled list in the panel instead of an empty screen: which blocks
// exist, in what order, how many listings each holds, and whether it shows.
//
// SAFE TO RE-RUN, AND IT NEVER UNDOES THE OWNER'S WORK. For every block the
// script keeps what is already stored (visibility, order, counts, heading) and
// only fills in what is missing, so a second run cannot switch a block the owner
// hid back on. Rows with a `key` this build does not know are kept at the end —
// deleting a record the script does not understand is not its business.
import { readFileSync, writeFileSync, renameSync } from 'fs'

import { HOME_BLOCK_DEFAULTS } from '../src/lib/homeBlocks.js'

const DB_PATH = 'db.json'
const db = JSON.parse(readFileSync(DB_PATH, 'utf8'))

const existing = Array.isArray(db.homepageBlocks) ? db.homepageBlocks : []
const byKey = new Map(existing.map((row) => [String(row?.key || ''), row]))

let created = 0
let kept = 0

const seeded = HOME_BLOCK_DEFAULTS.map((block) => {
  const previous = byKey.get(block.key)

  if (!previous) {
    created += 1
    return { ...block }
  }

  kept += 1
  // The owner's answer wins. Defaults only fill the holes, so refreshing this
  // script can add a new block without touching a switch already set.
  return {
    ...block,
    ...previous,
    id: previous.id || block.id,
    key: block.key,
    label: previous.label || block.label,
    hint: previous.hint || block.hint,
    visible: previous.visible !== false,
    sortOrder: Number.isFinite(Number(previous.sortOrder)) ? Number(previous.sortOrder) : block.sortOrder,
    itemsLimit: Number.isFinite(Number(previous.itemsLimit)) ? Number(previous.itemsLimit) : block.itemsLimit,
  }
})

const known = new Set(HOME_BLOCK_DEFAULTS.map((block) => block.key))
const extra = existing.filter((row) => row?.key && !known.has(String(row.key)))

db.homepageBlocks = [...seeded, ...extra].sort(
  (a, b) => (Number(a.sortOrder) || 0) - (Number(b.sortOrder) || 0)
)

const tmp = `${DB_PATH}.tmp`
writeFileSync(tmp, JSON.stringify(db, null, 2))
renameSync(tmp, DB_PATH)

console.log(
  `homepageBlocks: ${created} нових, ${kept} збережено, ${extra.length} власних. ` +
    `Усього ${db.homepageBlocks.length} блоків.`
)
console.log(`Видимих: ${db.homepageBlocks.filter((row) => row.visible !== false).length}`)
