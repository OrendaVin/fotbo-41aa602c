// Seed: the footer rows (three reference columns of the site map).
//
//   node scripts/seed-footer-links.mjs
//
// Writes one row per default footer link into db.json `footerLinks`, so the
// owner can reorder the columns, turn a row off or add their own row in the
// panel instead of asking a developer. The ORDER, the ENABLED flag and the row
// list are data; the LABELS stay in «Тексти сайту» (`footer.*` keys), which is
// why no label is written here — a seeded label would silently win over the one
// the owner typed in the panel and freeze the text.
//
// SAFE TO RE-RUN: stored rows win (order, enabled, a renamed label, a changed
// address), defaults only fill what is missing. A row the owner deleted from the
// collection is restored — the footer always has a complete site map.
import { readFileSync, writeFileSync, renameSync } from 'fs'

import { FOOTER_GROUPS, POST_LISTING_HREF } from '../src/data/footerLinks.js'

const DB_PATH = 'db.json'
const db = JSON.parse(readFileSync(DB_PATH, 'utf8'))

const existing = Array.isArray(db.footerLinks) ? db.footerLinks : []
const byId = new Map(existing.map((row) => [String(row?.id || ''), row]))

const defaults = FOOTER_GROUPS.flatMap((group) =>
  (group.links || []).map((link) => ({
    id: `fl-${group.key}-${link.key}`,
    group: group.key,
    key: link.key,
    order: Number(link.order) || 100,
    enabled: true,
    // Адреса зберігається лише тоді, коли вона не рахується на сторінці:
    // «Як розмістити оголошення» веде в різні двері для гостя й для продавця.
    ...(link.href === POST_LISTING_HREF ? {} : { href: link.href }),
  }))
)

let created = 0
let kept = 0

const seeded = defaults.map((row) => {
  const previous = byId.get(row.id)
  if (!previous) {
    created += 1
    return { ...row }
  }
  kept += 1
  return {
    ...row,
    ...previous,
    id: row.id,
    group: row.group,
    key: row.key,
    order: Number.isFinite(Number(previous.order)) ? Number(previous.order) : row.order,
    enabled: previous.enabled !== false,
  }
})

const known = new Set(defaults.map((row) => row.id))
const extra = existing.filter((row) => row?.id && !known.has(String(row.id)))

db.footerLinks = [...seeded, ...extra]

const tmp = `${DB_PATH}.tmp`
writeFileSync(tmp, JSON.stringify(db, null, 2))
renameSync(tmp, DB_PATH)

console.log(
  `footerLinks: ${created} нових рядків, ${kept} збережено. Усього ${db.footerLinks.length}.`
)
console.log(
  `Увімкнено: ${db.footerLinks.filter((row) => row.enabled !== false).length} · колонки: ${FOOTER_GROUPS.map(
    (group) => group.key
  ).join(' / ')}`
)
