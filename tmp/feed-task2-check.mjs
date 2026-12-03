/* Task 2 probe: the CLIENT data layer's ordering and its VIP-only home guard.
   Read-only — imports the real modules, prints the outcome, exits non-zero on a
   broken rule.

   Run with: node tmp/feed-task2-check.mjs */

import { compareFeedOrder, feedRank, promotionWindows } from '../src/lib/listingTiers.js'
import { isPromoted } from '../src/lib/promotions.js'
import { orderCatalogRows, uniqueRows } from '../src/features/catalog/useCatalogFilters.js'
import { homeVipRows, sanitizeHomeFeed } from '../src/features/home/useHomeFeed.js'

const NOW = Date.parse('2026-06-01T12:00:00.000Z')
const DAY = 24 * 60 * 60 * 1000
const iso = (ms) => new Date(ms).toISOString()

let failures = 0
const ok = (label, condition, extra = '') => {
  if (!condition) {
    failures += 1
    console.log(`✗ ${label}${extra ? ` — ${extra}` : ''}`)
  } else {
    console.log(`✓ ${label}${extra ? ` — ${extra}` : ''}`)
  }
}

const row = (id, name, price, createdDaysAgo, extra = {}) => ({
  id,
  name,
  price,
  city: 'Київ',
  kind: 'electronics',
  collection: 'electronics',
  createdAt: iso(NOW - createdDaysAgo * DAY),
  inStock: true,
  ...extra,
})

const vipLive = { promotionTier: 'vip', promotionExpiresAt: iso(NOW + 5 * DAY), promotedUntil: iso(NOW + 5 * DAY) }
const topLive = { promotionTier: 'top', promotionExpiresAt: iso(NOW + 5 * DAY), promotedUntil: iso(NOW + 5 * DAY) }
const vipDead = { promotionTier: 'vip', promotionExpiresAt: iso(NOW - 2 * DAY), promotedUntil: iso(NOW - 2 * DAY) }
const topDead = { promotionTier: 'top', promotionExpiresAt: iso(NOW - 3 * DAY), promotedUntil: iso(NOW - 3 * DAY) }

const rows = [
  row('a', 'A VIP живий', 900, 30, vipLive),
  row('b', 'B ТОП живий', 800, 20, topLive),
  row('c', 'C звичайне', 100, 1),
  row('d', 'D VIP минув', 50, 10, vipDead),
  row('e', 'E ТОП минув', 40, 15, topDead),
  row('f', 'F ТОП живий другий', 60, 2, topLive),
]

// ── 1. The rank itself ──────────────────────────────────────────────────────
console.log('\n1. feedRank — ТОП first, VIP never lifted')
ok('live ТОП ranks 0', feedRank(rows[1], NOW) === 0)
ok('live VIP ranks 1 (no catalog boost)', feedRank(rows[0], NOW) === 1)
ok('ordinary ranks 1', feedRank(rows[2], NOW) === 1)
ok('expired ТОП falls back to the ordinary group', feedRank(rows[4], NOW) === 1)
ok('expired VIP is ordinary too', feedRank(rows[3], NOW) === 1)
ok('isPromoted sees a live VIP', isPromoted(rows[0], NOW) === true)
ok('isPromoted sees a live ТОП', isPromoted(rows[1], NOW) === true)
ok('isPromoted ignores an expired placement', isPromoted(rows[4], NOW) === false)
ok(
  'a seller who kept both windows is still VIP + ТОП',
  (() => {
    const both = { vipUntil: iso(NOW + DAY), topUntil: iso(NOW + 2 * DAY) }
    const windows = promotionWindows(both, NOW)
    return windows.vip === true && windows.top === true && feedRank(both, NOW) === 0
  })()
)

// ── 2. The catalogue grid order ─────────────────────────────────────────────
console.log('\n2. orderCatalogRows — ТОП, then the rest, sort kept inside each group')
const asc = orderCatalogRows(rows, 'price-asc', NOW)
ok(
  'cheapest-first keeps both ТОП above the rest',
  asc.slice(0, 2).every((r) => r.id === 'f' || r.id === 'b') &&
    asc.slice(0, 2).map((r) => r.price).join(',') === '60,800' &&
    asc.slice(2).map((r) => r.price).join(',') === '40,50,100,900',
  asc.map((r) => `${r.id}:${r.price}`).join(' ')
)
ok('every live ТОП precedes every ordinary row', (() => {
  const firstOrdinary = asc.findIndex((r) => compareFeedOrder(r, rows[0], NOW) === 1)
  return asc.slice(firstOrdinary).every((r) => feedRank(r, NOW) === 1)
})())

const desc = orderCatalogRows(rows, 'price-desc', NOW)
ok(
  'most-expensive-first still starts with the paid head',
  desc.slice(0, 2).map((r) => r.price).join(',') === '800,60',
  desc.map((r) => `${r.id}:${r.price}`).join(' ')
)

const byName = orderCatalogRows(rows, 'name', NOW)
ok('name sort keeps the tier split', byName.slice(0, 2).map((r) => r.id).join(',') === 'b,f',
  byName.map((r) => r.id).join(' '))

const popular = orderCatalogRows(rows, 'popular', NOW)
ok(
  'default sort: both ТОП first, the rest by price',
  popular.slice(0, 2).map((r) => r.id).sort().join(',') === 'b,f',
  popular.map((r) => r.id).join(' ')
)

// ── 3. One card, one place ──────────────────────────────────────────────────
console.log('\n3. uniqueRows — no duplicate card in one grid')
const doubled = [...rows, { ...rows[2] }, { ...rows[2], kind: 'boxes' }]
ok('a repeated row is printed once', uniqueRows(doubled).length === rows.length + 1,
  `${uniqueRows(doubled).length} of ${doubled.length}`)
ok('the same id in another section is another listing', uniqueRows(doubled).at(-1).kind === 'boxes')

// ── 4. The home page: VIP only ──────────────────────────────────────────────
console.log('\n4. sanitizeHomeFeed — the front page holds VIP and nothing else')
const feed = {
  version: 3,
  listings: {
    promoted: { vip: rows, top: rows, counts: { vip: 6, top: 6 } },
    new: [rows[0], rows[2], rows[4], { ...row('g', 'G VIP новий', 70, 3, vipLive) }],
    total: 6,
    vipTotal: 6,
  },
  categories: { tiles: [{ slug: 'electronics' }] },
  meta: { limits: { promoted: 6, newListings: 8 } },
}
const clean = sanitizeHomeFeed(feed, NOW)
ok('only the two live VIP windows survive', clean.listings.promoted.vip.map((r) => r.id).join(',') === 'a',
  clean.listings.promoted.vip.map((r) => r.id).join(','))
ok('ТОП is emptied on the home page', clean.listings.promoted.top.length === 0)
ok('the ТОП counts drop to zero', clean.listings.promoted.counts.top === 0)
ok('ordinary and expired rows never reach «Нові оголошення»',
  clean.listings.new.every((r) => promotionWindows(r, NOW).vip),
  clean.listings.new.map((r) => r.id).join(','))
ok('the card shown in «Рекомендовані» is not repeated below',
  !clean.listings.new.some((r) => r.id === 'a'),
  clean.listings.new.map((r) => r.id).join(','))
ok('the rest of the payload is untouched',
  clean.categories === feed.categories && clean.meta === feed.meta && clean.version === feed.version)
ok('the source payload is not mutated', feed.listings.promoted.top.length === 6 && feed.listings.promoted.vip.length === 6)
ok('a failed read stays a failed read', sanitizeHomeFeed(null) === null)

// No VIP running at all → an empty front page, NOT a backfilled one.
const noVip = sanitizeHomeFeed(
  { listings: { promoted: { vip: [], top: rows, counts: { vip: 0, top: 5 } }, new: rows.slice(2) } },
  NOW
)
ok('no VIP → no listings at all, no backfilling',
  noVip.listings.promoted.vip.length === 0 &&
    noVip.listings.new.length === 0 &&
    noVip.listings.promoted.top.length === 0)

// ── 5. Rows the server already shaped (the fallback read) ───────────────────
console.log('\n5. homeVipRows — the /api/home/listings shape')
const shaped = [
  { id: 's1', collection: 'electronics', vip: true, top: false, vipUntil: iso(NOW + 2 * DAY) },
  { id: 's2', collection: 'electronics', vip: false, top: true, topUntil: iso(NOW + 2 * DAY) },
  { id: 's3', collection: 'electronics', vip: false, top: false },
  { id: 's4', collection: 'electronics', vip: true, top: false, vipUntil: iso(NOW - DAY) },
  { id: 's1', collection: 'electronics', vip: true, top: false, vipUntil: iso(NOW + 2 * DAY) },
]
ok('only the running VIP rows, once each',
  homeVipRows(shaped, NOW).map((r) => r.id).join(',') === 's1',
  homeVipRows(shaped, NOW).map((r) => r.id).join(','))

console.log(`\n${failures === 0 ? 'ALL CHECKS PASSED' : `${failures} CHECK(S) FAILED`}`)
process.exit(failures === 0 ? 0 : 1)
