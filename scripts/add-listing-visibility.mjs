// One-off patch: teach every listing who it belongs to, and whether it is on
// the storefront.
//
// The owner's new switch in the panel («приховати всі об’явлення користувачів»)
// needs two flags on each row of every catalog section:
//   createdByAdmin — the listing belongs to the owner's own catalogue;
//   adminHidden    — the sweep has taken it off the storefront.
// Without them the switch could not tell the shop's own boxes and pallets from
// something a visitor published, so this script stamps both onto the existing
// rows. It never changes what shoppers see: nothing is hidden by running it.
//
// Who owns what is decided once, here, from the data itself:
//   • a row with a sellerId (or a userId) was published by a visitor;
//   • a box or a pallet without one is the shop's own stock — the owner's
//     catalogue, the site's core business;
//   • any other section without a seller is a visitor's ad — a car, a flat, a
//     service, a dress — so it is a visitor listing too.
//
// Run once: node scripts/add-listing-visibility.mjs
import { readFileSync, writeFileSync } from 'fs'

const DB_PATH = new URL('../db.json', import.meta.url)

// The sections that hold listings a buyer can open (mirrors PRODUCT_COLLECTIONS
// in server.js and CATALOG_SECTIONS in src/features/catalog/catalogSections.js).
const PRODUCT_COLLECTIONS = [
  'boxes',
  'pallets',
  'electronics',
  'clothing',
  'shoes',
  'furniture',
  'cars',
  'realestate',
  'services',
  'kids',
  'other',
]

// The shop sells its own Amazon boxes and pallets; everything else on this
// marketplace is published by visitors.
const OWN_CATALOG_SECTIONS = ['boxes', 'pallets']

const db = JSON.parse(readFileSync(DB_PATH, 'utf8'))
const counts = { own: 0, visitor: 0, already: 0 }

for (const collection of PRODUCT_COLLECTIONS) {
  const rows = db[collection]
  if (!Array.isArray(rows)) continue

  db[collection] = rows.map((row) => {
    const next = { ...row }
    const publishedByVisitor = Boolean(row.sellerId || row.userId)

    if (typeof next.createdByAdmin !== 'boolean') {
      next.createdByAdmin = publishedByVisitor ? false : OWN_CATALOG_SECTIONS.includes(collection)
      if (next.createdByAdmin) counts.own += 1
      else counts.visitor += 1
    } else {
      counts.already += 1
    }

    // Nothing is hidden by the migration: the switch starts off.
    if (typeof next.adminHidden !== 'boolean') next.adminHidden = false
    if (next.adminHiddenAt === undefined) next.adminHiddenAt = null

    return next
  })
}

writeFileSync(DB_PATH, JSON.stringify(db, null, 2) + '\n')

console.log(
  `db.json: ${counts.own} об’явлень власника, ${counts.visitor} об’явлень користувачів` +
    (counts.already ? `, ${counts.already} уже були позначені` : '') +
    '. Нічого не приховано — перемикач у панелі вимкнений.'
)
