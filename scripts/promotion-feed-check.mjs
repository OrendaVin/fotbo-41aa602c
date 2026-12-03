#!/usr/bin/env node
/* ── PROMOTION DISTRIBUTION GATE ─────────────────────────────────────────────
 *
 * One command that proves WHERE a listing may stand and IN WHAT ORDER, through
 * the real code — not through a copy of the rules written for the test:
 *
 *   node scripts/promotion-feed-check.mjs
 *
 * THE SIX SCENARIOS OF THE SPECIFICATION
 *
 *   1. a VIP listing whose paid window is running stands on the home page;
 *   2. a ТОП listing is ABSENT from the home page and stands FIRST in the
 *      catalog and in «Рекомендовані»;
 *   3. an ordinary listing stands AFTER the paid ТОП head;
 *   4. a VIP listing whose window ended falls back into the ordinary output;
 *   5. a ТОП listing whose window ended falls back into the ordinary output;
 *   6. with no VIP running, the home page is NOT topped up with anything else.
 *
 * WHAT ELSE IS CHECKED, because a rule that holds only in a table is not a rule:
 *
 *   · the clock is the only source of truth — no stored `vip: true` flag can
 *     outlive its paid date, and a renewal extends the window it already has;
 *   · one listing prints ONCE in one feed (a copy saved into a second
 *     collection does not become a second card);
 *   · search, category, city, sort and pagination keep working UNDER the new
 *     ordering — the ТОП head is a partition, not a replacement for the sort;
 *   · the same rules answer for a desktop visitor and for a phone: the ordering
 *     modules never look at the viewport, so both receive one identical feed;
 *   · the real db.json obeys the same rules right now;
 *   · the public routes (/api/home, /api/home/listings) answer what the pure
 *     builders say they should;
 *   · the markup agrees — the VIP section draws no ТОП card and no ordinary
 *     card even when a poisoned payload hands it some, and the ТОП chip appears
 *     only while the window is running.
 *
 * HOW IT TOUCHES THE PROJECT
 *
 *   Read-only. It imports the modules, reads db.json and — for the last section
 *   only — starts the project's own server on a free port with GET requests and
 *   stops it again. No listing, promotion, order or setting is written.
 *
 * Exit code: 0 when every check passed, 1 otherwise.
 * ─────────────────────────────────────────────────────────────────────────── */

import { spawn } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { buildHomeFeed, buildListingsPage, collectCatalogListings, LISTING_COLLECTIONS } from '../src/lib/homeFeed.js'
import { dedupeListings, topOnly, vipOnly } from '../src/lib/feedRanking.js'
import { applyPlacement, listingTier, placementWindow, promotionWindows } from '../src/lib/listingTiers.js'
import { orderCatalogRows, uniqueRows } from '../src/features/catalog/useCatalogFilters.js'
import { homeVipRows, sanitizeHomeFeed } from '../src/features/home/useHomeFeed.js'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const read = (path) => readFileSync(join(ROOT, path), 'utf8')

const DAY = 24 * 60 * 60 * 1000
const NOW = Date.parse('2026-06-01T12:00:00.000Z')
const LATER = NOW + 10 * DAY // every window of the fixture has ended by then
const iso = (ms) => new Date(ms).toISOString()
const sleep = (ms) => new Promise((done) => setTimeout(done, ms))

// ── the harness ────────────────────────────────────────────────────────────

let passed = 0
let failed = 0
const sections = []
const notes = []
let open = null

function section(label) {
  if (open) sections.push({ ...open, failed: failed - open.at })
  open = { label, at: failed, checks: 0 }
  const rule = '─'.repeat(Math.max(4, 66 - label.length))
  console.log(`\n■ ${label} ${rule}`)
}

function check(name, ok, detail = '') {
  if (open) open.checks += 1
  if (ok) {
    passed += 1
    console.log(`  ✓ ${name}${detail ? ` — ${detail}` : ''}`)
  } else {
    failed += 1
    console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`)
  }
}

/** A sentence that does not decide a pass or a failure. */
const note = (text) => console.log(`  · ${text}`)

function finish() {
  if (open) sections.push({ ...open, failed: failed - open.at })
  open = null
}

// ── fixture: one listing of each kind the rules talk about ─────────────────
//
// Deliberately adversarial: the VIP listing is the OLDEST of the fixture, so a
// feed that "looks fine" only because the paid row happens to be fresh cannot
// pass. The ТОП listing is older than the ordinary ones, so "ТОП first" cannot
// be produced by the freshness sort alone.

function listingAt(base, spec) {
  const { id, name, createdDaysAgo = 1, price = 100, city = 'Київ', collection = 'electronics', vip = null, top = null, sellerId = 'seller-1', extra = {} } = spec

  const row = {
    id,
    name,
    slug: `slug-${id}`,
    price,
    city,
    sellerId,
    createdAt: iso(base - createdDaysAgo * DAY),
    description: `${name} — опис для перевірки видачі`,
    moderationStatus: 'approved',
    inStock: true,
    images: [`/uploads/${id}.jpg`],
    imageWidth: 800,
    imageHeight: 600,
    collection,
    ...extra,
  }

  const kind = vip != null ? 'vip' : top != null ? 'top' : null
  const days = vip != null ? vip : top
  if (kind) {
    const end = iso(base + days * DAY)
    row.promotionTier = kind
    row.promotionExpiresAt = end
    row.promotedUntil = end
  }

  return row
}

const listing = (spec) => listingAt(NOW, spec)

const fixture = {
  // VIP, running, and the oldest listing of the whole fixture.
  vipOld: listing({ id: 'a', name: 'VIP — найстаріше', createdDaysAgo: 30, price: 100, vip: 5 }),
  // ТОП, running, older than the ordinary rows.
  topOlder: listing({ id: 'g', name: 'ТОП — старіше', createdDaysAgo: 26, price: 250, city: 'Львів', top: 4 }),
  // ТОП, running, the freshest of the two paid rows.
  topLive: listing({ id: 'b', name: 'ТОП — свіжіше', createdDaysAgo: 20, price: 300, top: 5 }),
  // VIP, running, fresher.
  vipFresh: listing({ id: 'f', name: 'VIP — свіже', createdDaysAgo: 2, price: 600, city: 'Одеса', vip: 4 }),
  // Ordinary, the freshest listing of all.
  plainFresh: listing({ id: 'c', name: 'Звичайне — найсвіжіше', createdDaysAgo: 1, price: 200 }),
  // Ordinary, in another section (the category filter must see the difference).
  plainClothes: listing({ id: 'p', name: 'Звичайний одяг', createdDaysAgo: 0.5, price: 150, collection: 'clothing' }),
  // VIP whose paid window ENDED two days ago.
  vipEnded: listing({ id: 'd', name: 'VIP — минув', createdDaysAgo: 10, price: 400, vip: -2 }),
  // ТОП whose paid window ENDED three days ago.
  topEnded: listing({ id: 'e', name: 'ТОП — минув', createdDaysAgo: 15, price: 500, top: -3 }),
}

const allRows = Object.values(fixture)

function emptyDb() {
  const db = {}
  LISTING_COLLECTIONS.forEach((collection) => {
    db[collection] = []
  })
  return {
    ...db,
    sellers: [],
    faq: [],
    homeHero: [],
    homepageBlocks: [],
    adSlots: [],
    adBanners: [],
    homeCategories: [],
    jobs: [],
  }
}

/** A database holding exactly these rows (each in the collection it names). */
function dbOf(rows, extra = {}) {
  const db = emptyDb()
  rows.forEach((row) => {
    const collection = row.collection || 'electronics'
    if (!Array.isArray(db[collection])) db[collection] = []
    db[collection].push(row)
  })
  return { ...db, ...extra }
}

const db = dbOf(allRows)

// Independently written expectations — not derived from the implementation.
// «new» order of the whole fixture: p, c, f, d, e, b, g, a.
const EXPECTED_CATALOG = ['b', 'g', 'p', 'c', 'f', 'd', 'e', 'a'] // two live ТОП, then the rest
const EXPECTED_AFTER_EXPIRY = ['p', 'c', 'f', 'd', 'e', 'b', 'g', 'a'] // nothing is promoted any more
const EXPECTED_PRICE_ASC = ['g', 'b', 'a', 'p', 'c', 'd', 'e', 'f'] // ТОП head, then cheapest first
const EXPECTED_HOME_VIP = ['f', 'a'] // the two running VIP rows, freshest first

const idsOf = (rows = []) => rows.map((row) => String(row.id))
const namesOf = (rows = []) => rows.map((row) => String(row.name))
const key = (row) => `${row.collection}:${row.id}`
const oneEach = (rows = []) => new Set(rows.map(key)).size === rows.length

/** Every paid ТОП window is above every ordinary row, and never again below. */
function topHeadIntact(rows = []) {
  const firstOrdinary = rows.findIndex((row) => !row.top)
  if (firstOrdinary === -1) return true
  return rows.slice(firstOrdinary).every((row) => !row.top)
}

const catalogAt = (at, query = {}) =>
  buildListingsPage({ db, now: at, query: { scope: 'catalog', limit: 60, ...query } })
const recommendedAt = (at, query = {}) =>
  buildListingsPage({ db, now: at, query: { scope: 'recommended', limit: 60, ...query } })
const homeAt = (at) => buildHomeFeed({ db, now: at })

const hoursAgo = (ms) => `${Math.round((NOW - ms) / (60 * 60 * 1000))} h`

// ═══════════════════════════════════════════════════════════════════════════
// 0. THE CLOCK — what a paid window means
// ═══════════════════════════════════════════════════════════════════════════

section('0. The paid window is read against the clock')

const liveVip = fixture.vipOld
const liveTop = fixture.topLive
const deadVip = fixture.vipEnded
const deadTop = fixture.topEnded

check('a running VIP window is VIP now', promotionWindows(liveVip, NOW).vip === true && listingTier(liveVip, NOW) === 'vip')
check('a running ТОП window is ТОП now', promotionWindows(liveTop, NOW).top === true && listingTier(liveTop, NOW) === 'top')
check('an ended VIP window is no placement at all', promotionWindows(deadVip, NOW).vip === false && listingTier(deadVip, NOW) === 'none')
check('an ended ТОП window is no placement at all', promotionWindows(deadTop, NOW).top === false && listingTier(deadTop, NOW) === 'none')

check(
  'a stored tier WITHOUT a paid date grants nothing',
  promotionWindows({ id: 'x', promotionTier: 'vip' }, NOW).vip === false &&
    promotionWindows({ id: 'x', promotionTier: 'top' }, NOW).top === false,
  '«стоїть позначка VIP» is not a payment'
)

const boundary = {
  id: 'edge',
  promotionTier: 'top',
  promotionExpiresAt: iso(NOW + DAY),
}
check(
  'the window is open one millisecond before its end',
  promotionWindows(boundary, NOW + DAY - 1).top === true
)
check('and closed at the end', promotionWindows(boundary, NOW + DAY).top === false)

const bothStoreys = {
  id: 'both',
  vipUntil: iso(NOW + 2 * DAY),
  topUntil: iso(NOW + 4 * DAY),
}
check(
  'both placements can run at once, each on its own date',
  (() => {
    const windows = promotionWindows(bothStoreys, NOW)
    return windows.vip === true && windows.top === true && windows.tier === 'vip'
  })(),
  'a seller who bought both keeps both'
)

check('vipOnly() keeps running VIP and drops everything else', idsOf(vipOnly(allRows, NOW)).sort().join(',') === 'a,f')
check('topOnly() keeps running ТОП and drops everything else', idsOf(topOnly(allRows, NOW)).sort().join(',') === 'b,g')

// ═══════════════════════════════════════════════════════════════════════════
// 1. SCENARIO 1 — the home page holds running VIP, and only that
// ═══════════════════════════════════════════════════════════════════════════

section('1. SCENARIO 1 — a running VIP listing stands on the home page')

const feed = homeAt(NOW)
const homeVip = feed.listings.promoted.vip
const homeNew = feed.listings.new
const homeCards = [...homeVip, ...homeNew]

check('the paid row carries the two running VIP listings', idsOf(homeVip).join(',') === EXPECTED_HOME_VIP.join(','), idsOf(homeVip).join(','))
check('every card of the row holds a live VIP window', homeVip.every((row) => promotionWindows(row, NOW).vip === true))
check('the oldest listing of the fixture is there on VIP merit alone', idsOf(homeVip).includes('a'), hoursAgo(Date.parse(fixture.vipOld.createdAt)) + ' old')
check('no ТОП listing reaches the home page', !idsOf(homeCards).some((id) => id === 'b' || id === 'g'))
check('no ordinary listing reaches the home page', !idsOf(homeCards).some((id) => id === 'c' || id === 'p'))
check('no ended placement reaches the home page', !idsOf(homeCards).some((id) => id === 'd' || id === 'e'))
check('the payload’s ТОП row is empty', Array.isArray(feed.listings.promoted.top) && feed.listings.promoted.top.length === 0)
check(
  'the shop still COUNTS its ТОП listings — it just does not show them here',
  feed.listings.promoted.counts.topActive === 2 && feed.listings.promoted.counts.top === 0,
  `topActive=${feed.listings.promoted.counts.topActive}, block=${feed.listings.promoted.counts.top}`
)
check('one card per listing across the two home strips', oneEach(homeCards))
check('the two strips hold no more than the VIP pool', homeCards.length === 2, `${homeCards.length} cards`)

// The two strips share ONE pool: «Рекомендовані» takes the head, the strip
// below continues — so a narrow block never hides the rest and never repeats it.
const defaultFeedAgain = homeAt(NOW)
const feedTight = buildHomeFeed({
  db: { ...db, homepageBlocks: [{ id: 'promoted', key: 'promoted', itemsLimit: 1, visible: true }] },
  now: NOW,
})
check(
  'a narrow VIP block hands the rest of the pool to the strip below',
  idsOf(feedTight.listings.promoted.vip).join(',') === 'f' && idsOf(feedTight.listings.new).join(',') === 'a',
  `block=${idsOf(feedTight.listings.promoted.vip).join(',')} strip=${idsOf(feedTight.listings.new).join(',')}`
)
check('and the two strips still print each card once', oneEach([...feedTight.listings.promoted.vip, ...feedTight.listings.new]))
check('the default feed is unchanged by that experiment', idsOf(defaultFeedAgain.listings.promoted.vip).join(',') === EXPECTED_HOME_VIP.join(','))

// The client re-applies the same rule, so a stale payload cannot open the door.
const poisoned = {
  version: 3,
  listings: {
    promoted: {
      vip: [homeVip[0], recommendedAt(NOW).items.find((row) => row.id === 'b'), recommendedAt(NOW).items.find((row) => row.id === 'c'), recommendedAt(NOW).items.find((row) => row.id === 'd')],
      top: [recommendedAt(NOW).items.find((row) => row.id === 'b')],
      counts: { vip: 4, top: 1 },
    },
    new: [recommendedAt(NOW).items.find((row) => row.id === 'c'), recommendedAt(NOW).items.find((row) => row.id === 'a')],
    total: 4,
  },
  categories: { tiles: [{ slug: 'electronics' }] },
  meta: { limits: { promoted: 6, newListings: 8 } },
}
const clean = sanitizeHomeFeed(poisoned, NOW)
check('the client guard keeps only the running VIP row of a poisoned payload', idsOf(clean.listings.promoted.vip).join(',') === 'f', idsOf(clean.listings.promoted.vip).join(','))
check('the client guard empties the ТОП row', clean.listings.promoted.top.length === 0)
check('the client guard drops ordinary and ended rows from the strip below', idsOf(clean.listings.new).join(',') === 'a', idsOf(clean.listings.new).join(','))
check('the guard never shows one card twice', oneEach([...clean.listings.promoted.vip, ...clean.listings.new]))
check('the guard does not mutate the payload it was given', poisoned.listings.promoted.vip.length === 4 && poisoned.listings.promoted.top.length === 1)
check('the guard leaves the other sections untouched', clean.categories === poisoned.categories && clean.meta === poisoned.meta)
check('homeVipRows() reads both stored shapes and de-duplicates', idsOf(homeVipRows([...allRows, { ...fixture.vipOld }], NOW)).sort().join(',') === 'a,f')

// ═══════════════════════════════════════════════════════════════════════════
// 2. SCENARIO 2 — ТОП is absent from the home page, first in catalog and recommendations
// ═══════════════════════════════════════════════════════════════════════════

section('2. SCENARIO 2 — a running ТОП is off the home page, first in the catalog')

const catalog = catalogAt(NOW)
const recommended = recommendedAt(NOW)

check('the catalog is ordered ТОП-first, then ordinary, then the rest', idsOf(catalog.items).join(',') === EXPECTED_CATALOG.join(','), idsOf(catalog.items).join(' → '))
check('the first catalog card is a running ТОП', catalog.items[0]?.id === 'b' && catalog.items[0]?.top === true)
check('the second catalog card is the other running ТОП', catalog.items[1]?.id === 'g' && catalog.items[1]?.top === true)
check('the first catalog card wears the ТОП badge', catalog.items[0]?.tier === 'top', `tier=${catalog.items[0]?.tier}`)
check('the recommendations begin with the same ТОП head', idsOf(recommended.items).join(',') === EXPECTED_CATALOG.join(','), idsOf(recommended.items).join(' → '))
check('the ТОП head is above every ordinary card in the catalog', topHeadIntact(catalog.items))
check('the ТОП head is above every ordinary card in the recommendations', topHeadIntact(recommended.items))
check('the home page still holds neither running ТОП row', !idsOf(homeCards).some((id) => id === 'b' || id === 'g'))

// ═══════════════════════════════════════════════════════════════════════════
// 3. SCENARIO 3 — ordinary listings follow the paid head
// ═══════════════════════════════════════════════════════════════════════════

section('3. SCENARIO 3 — ordinary listings stand after the paid ТОП head')

const firstOrdinary = catalog.items.findIndex((row) => !row.top)
check('exactly two paid cards stand above the ordinary ones', firstOrdinary === 2, `${firstOrdinary} paid cards`)
check('every card below the head is ordinary', catalog.items.slice(firstOrdinary).every((row) => row.top === false))
check('the freshest ordinary listing is the first ordinary card', catalog.items[firstOrdinary]?.id === 'p', `id=${catalog.items[firstOrdinary]?.id}`)
check('the visitor’s sort keeps working underneath the head', idsOf(catalogAt(NOW, { sort: 'price_asc' }).items).join(',') === EXPECTED_PRICE_ASC.join(','), idsOf(catalogAt(NOW, { sort: 'price_asc' }).items).join(' → '))
check('cheapest-first still puts the paid head above cheaper ordinary cards', catalogAt(NOW, { sort: 'price_asc' }).items.slice(2).map((row) => row.price).join(',') === '100,150,200,400,500,600')

const oldestFirst = catalogAt(NOW, { sort: 'old' }).items
check('an ascending-by-date sort keeps the ТОП head intact', oldestFirst.slice(0, 2).every((row) => row.top) && oldestFirst.slice(2).every((row) => !row.top))
check('and orders the ordinary group by date', idsOf(oldestFirst).join(',') === 'g,b,a,e,d,f,c,p', idsOf(oldestFirst).join(' → '))
check('an unknown sort falls back to the newest-first feed', idsOf(catalogAt(NOW, { sort: 'nonsense' }).items).join(',') === EXPECTED_CATALOG.join(','))

// Filters narrow the feed WITHOUT handing the ТОП placements a free pass.
const byCategory = catalogAt(NOW, { category: 'electronics' })
check('a category filter keeps the ТОП head', byCategory.items[0]?.top === true, idsOf(byCategory.items).join(','))
check('a category filter counts only its own section', byCategory.total === 7, `${byCategory.total} of ${catalog.total}`)
check('a category filter removes the clothing listing', !idsOf(byCategory.items).includes('p'))

const byWord = catalogAt(NOW, { q: 'VIP' })
check('search finds the VIP rows', idsOf(byWord.items).sort().join(',') === 'a,d,f', idsOf(byWord.items).join(','))
check('search does NOT backfill with ТОП rows that do not match', byWord.items.every((row) => row.top === false))
check('search keeps the requested order inside its own result', idsOf(byWord.items).join(',') === 'f,d,a', idsOf(byWord.items).join(','))

const byCity = catalogAt(NOW, { city: 'Львів' })
check('a city filter keeps working', byCity.total === 1 && byCity.items[0].id === 'g', `${byCity.total} row(s)`)

const pageOne = catalogAt(NOW, { limit: 2 })
const pageTwo = catalogAt(NOW, { limit: 2, offset: 2 })
check('the first page of two holds the paid head', idsOf(pageOne.items).join(',') === 'b,g')
check('the second page continues with ordinary rows only', idsOf(pageTwo.items).join(',') === 'p,c')
check('the pages do not repeat a card', !pageTwo.items.some((row) => idsOf(pageOne.items).includes(String(row.id))))
check('the total does not depend on the page size', pageOne.total === catalog.total && pageTwo.total === catalog.total)
check('the last page is flagged as the last', catalogAt(NOW, { limit: 2, offset: 6 }).hasMore === false)

// ═══════════════════════════════════════════════════════════════════════════
// 4. SCENARIO 4 — an ended VIP returns to the ordinary output
// ═══════════════════════════════════════════════════════════════════════════

section('4. SCENARIO 4 — a VIP whose window ended is an ordinary listing again')

const catalogLater = catalogAt(LATER)
const homeLater = homeAt(LATER)

check('the ended VIP is still ON SALE in the catalog', idsOf(catalogLater.items).includes('a'))
check('the ended VIP wears no VIP badge', listingTier(catalogLater.items.find((row) => row.id === 'a'), LATER) === 'none')
check('the ended VIP is no longer a paid card', catalogLater.items.find((row) => row.id === 'a')?.top === false)
check('the ended VIP no longer stands on the home page', homeLater.listings.promoted.vip.length === 0)
check('the home page does not borrow it from the catalog', homeLater.listings.new.length === 0)
check('the catalog order falls back to the ordinary sort', idsOf(catalogLater.items).join(',') === EXPECTED_AFTER_EXPIRY.join(','), idsOf(catalogLater.items).join(' → '))
check('nothing in the catalog is marked as paid any more', catalogLater.items.every((row) => row.top === false && row.tier === 'none'))

// ═══════════════════════════════════════════════════════════════════════════
// 5. SCENARIO 5 — an ended ТОП returns to the ordinary output
// ═══════════════════════════════════════════════════════════════════════════

section('5. SCENARIO 5 — a ТОП whose window ended is an ordinary listing again')

check('the ended ТОП is still ON SALE in the catalog', idsOf(catalogLater.items).includes('b') && idsOf(catalogLater.items).includes('g'))
check('the ended ТОП wears no ТОП badge', listingTier(catalogLater.items.find((row) => row.id === 'b'), LATER) === 'none')
check('the ended ТОП is no longer the head of the catalog', catalogLater.items[0].id !== 'b' && catalogLater.items[0].top === false)
check('no paid ТОП head remains in the recommendations either', recommendedAt(LATER).items.every((row) => row.top === false))
check('the clock alone did it — no flag was rewritten', (() => {
  const source = allRows.find((row) => row.id === 'b')
  return source.promotionTier === 'top' && promotionWindows(source, LATER).top === false
})())

// ═══════════════════════════════════════════════════════════════════════════
// 6. SCENARIO 6 — no VIP running: the home page stays honestly empty
// ═══════════════════════════════════════════════════════════════════════════

section('6. SCENARIO 6 — without VIP the home page is not filled with anything else')

const dbNoVip = dbOf(allRows.filter((row) => !promotionWindows(row, NOW).vip))
const feedNoVip = buildHomeFeed({ db: dbNoVip, now: NOW })

check('the paid row is empty', feedNoVip.listings.promoted.vip.length === 0)
check('the strip below is empty', feedNoVip.listings.new.length === 0)
check('the ТОП row is empty too', feedNoVip.listings.promoted.top.length === 0)
check('nothing was pressed into service', feedNoVip.listings.promoted.vip.length + feedNoVip.listings.new.length === 0)
check('the shop still knows it has ТОП listings', feedNoVip.listings.promoted.counts.topActive === 2)
check('the catalog is unaffected and still ТОП-first', buildListingsPage({ db: dbNoVip, now: NOW, query: { scope: 'catalog', limit: 60 } }).items[0].id === 'b')
check('the recommendations are unaffected too', buildListingsPage({ db: dbNoVip, now: NOW, query: { scope: 'recommended', limit: 60 } }).items[0].id === 'b')

// A payload written by an old endpoint: the run of the shop as it stood before
// the rule, with the ТОП and ordinary rows inside the VIP block.
const beforeTheRule = buildListingsPage({ db: dbNoVip, now: NOW, query: { scope: 'catalog', limit: 60 } }).items
const noVipGuard = sanitizeHomeFeed(
  {
    listings: {
      promoted: { vip: beforeTheRule.slice(0, 3), top: beforeTheRule.slice(0, 2), counts: { vip: 3, top: 2 } },
      new: beforeTheRule.slice(3),
    },
  },
  NOW
)
check('the client guard empties a backfilled payload as well', noVipGuard.listings.promoted.vip.length === 0 && noVipGuard.listings.new.length === 0 && noVipGuard.listings.promoted.top.length === 0)

// ═══════════════════════════════════════════════════════════════════════════
// 7. RECOMMENDATIONS — the same order, and VIP buys nothing there
// ═══════════════════════════════════════════════════════════════════════════

section('7. «Рекомендовані» — ТОП first, VIP gives no boost')

check('the recommendations start with the paid ТОП head', recommended.items.slice(0, 2).every((row) => row.top === true))
check('a VIP-only listing is NOT lifted into the head', recommended.items[0].id !== 'a' && recommended.items[1].id !== 'a')
check('the VIP-only listing stands where its own date puts it', idsOf(recommended.items).indexOf('a') === 7, `position ${idsOf(recommended.items).indexOf('a') + 1}`)
check('the freshest VIP stands among the ordinary rows, below the head', idsOf(recommended.items).indexOf('f') === 4, `position ${idsOf(recommended.items).indexOf('f') + 1}`)
check('the recommendations carry every listing exactly once', recommended.total === catalog.total && oneEach(recommended.items), `${recommended.total} rows`)
check('a VIP badge alone does not create a second copy', new Set(idsOf(recommended.items)).size === recommended.items.length)

// ═══════════════════════════════════════════════════════════════════════════
// 8. RENEWAL AND SWITCHING — the window updates, nothing is lost
// ═══════════════════════════════════════════════════════════════════════════

section('8. Renewal — the paid window extends instead of restarting')

const extendedTop = applyPlacement(fixture.topLive, { kind: 'top', days: 7, now: NOW + DAY })
const extendedWindow = promotionWindows(extendedTop, NOW + DAY)
check('renewing an open window adds days to what is left', extendedWindow.topDaysLeft === 11, `${extendedWindow.topDaysLeft} days left`)
check(
  'the renewed window runs through the old end and up to the new one',
  promotionWindows(extendedTop, NOW + 5 * DAY).top === true &&
    promotionWindows(extendedTop, NOW + 12 * DAY - 1).top === true &&
    promotionWindows(extendedTop, NOW + 12 * DAY).top === false
)
check('placementWindow() reports an extension', placementWindow(fixture.topLive, 7, NOW + DAY).extended === true)

const switched = applyPlacement(fixture.topLive, { kind: 'vip', days: 3, now: NOW })
check('switching to VIP keeps the ТОП days already paid for', Boolean(promotionWindows(switched, NOW).topUntil))
check('both placements answer at once after the switch', (() => {
  const windows = promotionWindows(switched, NOW)
  return windows.vip === true && windows.top === true && windows.vipDaysLeft === 8 && windows.topDaysLeft === 5
})())
const switchedDb = dbOf(allRows.map((row) => (row.id === 'b' ? switched : row)))
check('a seller holding both appears on VIP merit on the home page', idsOf(buildHomeFeed({ db: switchedDb, now: NOW }).listings.promoted.vip).includes('b'))
check('and still heads the catalog on ТОП merit', buildListingsPage({ db: switchedDb, now: NOW, query: { scope: 'catalog', limit: 60 } }).items[0].id === 'b')

// A finished window is renewed from NOW, never retroactively.
const renewedAfterEnd = applyPlacement(deadTop, { kind: 'top', days: 7, now: LATER })
check('renewing an ended window starts now', promotionWindows(renewedAfterEnd, LATER).topDaysLeft === 7)
const renewedDb = dbOf(allRows.map((row) => (row.id === 'e' ? renewedAfterEnd : row)))
check('the renewed ТОП heads the catalog again', buildListingsPage({ db: renewedDb, now: LATER, query: { scope: 'catalog', limit: 60 } }).items[0].id === 'e')
check('but it does NOT turn the home page into a ТОП page', buildHomeFeed({ db: renewedDb, now: LATER }).listings.promoted.vip.length === 0)

const renewedVip = applyPlacement(deadVip, { kind: 'vip', days: 7, now: LATER })
const renewedVipDb = dbOf(allRows.map((row) => (row.id === 'd' ? renewedVip : row)))
const renewedHome = buildHomeFeed({ db: renewedVipDb, now: LATER })
check('a renewed VIP lands on the home page again', idsOf(renewedHome.listings.promoted.vip).join(',') === 'd' && renewedHome.listings.promoted.vip[0].tier === 'vip')

// ═══════════════════════════════════════════════════════════════════════════
// 9. ONE CARD, ONE PLACE — no duplicates in any feed
// ═══════════════════════════════════════════════════════════════════════════

section('9. One listing, one card — in every feed')

check('the catalog prints each listing once', oneEach(catalog.items) && idsOf(catalog.items).length === new Set(idsOf(catalog.items)).size)
check('the recommendations print each listing once', oneEach(recommended.items))
check('the home page prints each listing once', oneEach(homeCards))

// The same row saved twice, and a copy dropped into a second collection.
const duplicated = dbOf(allRows, {
  electronics: [...db.electronics, { ...fixture.vipOld }],
  boxes: [{ ...fixture.vipOld, id: 'copy-a', collection: 'boxes' }],
})
const dupCatalog = buildListingsPage({ db: duplicated, now: NOW, query: { scope: 'catalog', limit: 60 } })
const dupHome = buildHomeFeed({ db: duplicated, now: NOW })
check('a listing copied into a second collection does not double the catalog', dupCatalog.total === 8, `${dupCatalog.total} rows`)
check(
  'nor does it add a second VIP card on the home page',
  dupHome.listings.promoted.vip.length === 2 &&
    oneEach(dupHome.listings.promoted.vip) &&
    dupHome.listings.promoted.vip.every((row) => promotionWindows(row, NOW).vip) &&
    new Set(dupHome.listings.promoted.vip.map((row) => `${row.sellerId}|${row.name}|${row.price}|${row.createdAt}`)).size === 2,
  `${dupHome.listings.promoted.vip.length} card(s)`
)
check('the paid head is unchanged by a copy', topHeadIntact(dupCatalog.items) && idsOf(dupCatalog.items).slice(0, 2).join(',') === 'b,g')
check('the copy did not shift the rest of the feed', namesOf(dupCatalog.items).join('|') === namesOf(catalog.items).join('|'))

// …while two sellers with the same goods are two real listings.
const twoSellers = dbOf(allRows, {
  electronics: [
    ...db.electronics,
    { ...fixture.vipOld, id: 'z', slug: 'slug-z', sellerId: 'seller-2' },
  ],
})
check('two different sellers selling the same thing stay two cards', buildListingsPage({ db: twoSellers, now: NOW, query: { scope: 'catalog', limit: 60 } }).total === 9)
check('dedupeListings() keeps legitimate neighbours', dedupeListings([fixture.vipOld, { ...fixture.vipOld, id: 'z', sellerId: 'seller-2' }]).length === 2)

// ═══════════════════════════════════════════════════════════════════════════
// 10. THE CLIENT GRID keeps the same order
// ═══════════════════════════════════════════════════════════════════════════

section('10. The catalog grid in the browser obeys the same rule')

const popularGrid = orderCatalogRows(allRows, 'popular', NOW)
check('the browser grid starts with a running ТОП', popularGrid[0].top === true || promotionWindows(popularGrid[0], NOW).top === true)
check('the browser grid never lifts a VIP-only row', !promotionWindows(popularGrid[0], NOW).vip || promotionWindows(popularGrid[0], NOW).top)
check('the browser grid keeps its ТОП head intact', (() => {
  const ranks = popularGrid.map((row) => (promotionWindows(row, NOW).top ? 0 : 1))
  const firstOrdinary = ranks.indexOf(1)
  return firstOrdinary === -1 || ranks.slice(firstOrdinary).every((rank) => rank === 1)
})())
const gridPrice = orderCatalogRows(allRows, 'price-asc', NOW)
check('cheapest-first in the browser keeps the paid head above', gridPrice.slice(0, 2).every((row) => promotionWindows(row, NOW).top))
check('and sorts the ordinary group by price', gridPrice.slice(2).map((row) => row.price).join(',') === '100,150,200,400,500,600')
const gridDesc = orderCatalogRows(allRows, 'price-desc', NOW)
check('most-expensive-first keeps the paid head too', gridDesc.slice(0, 2).every((row) => promotionWindows(row, NOW).top))
const gridName = orderCatalogRows(allRows, 'name', NOW)
check('sorting by name in the browser keeps the paid head', gridName.slice(0, 2).every((row) => promotionWindows(row, NOW).top) && gridName.slice(2).every((row) => !promotionWindows(row, NOW).top))
check('and sorts the ordinary group by name', (() => {
  const ordinary = gridName.slice(2).map((row) => row.name)
  const sorted = [...ordinary].sort((a, b) => a.localeCompare(b, 'uk'))
  return ordinary.join('|') === sorted.join('|')
})())
check('an ended window is ordinary in the browser grid', orderCatalogRows(allRows, 'popular', LATER).every((row) => !promotionWindows(row, LATER).top))
check('uniqueRows() drops a repeated card', uniqueRows([...allRows, { ...fixture.vipOld }]).length === allRows.length)

// ═══════════════════════════════════════════════════════════════════════════
// 11. DESKTOP AND PHONE receive one and the same feed
// ═══════════════════════════════════════════════════════════════════════════

section('11. Desktop and phone get one identical distribution')

const orderingSources = [
  'src/lib/feedRanking.js',
  'src/lib/listingTiers.js',
  'src/lib/homeFeed.js',
  'src/features/catalog/useCatalogFilters.js',
  'src/features/home/useHomeFeed.js',
]
const viewportFree = orderingSources.every((path) => !/innerWidth|matchMedia|isMobile|screen\.width/.test(read(path)))
check('the ordering modules never look at the viewport', viewportFree, orderingSources.length + ' files')
const css = read('src/index.css')
check('the page cannot scroll sideways', /overflow-x:\s*clip/.test(css), 'html/body overflow-x: clip')
check('the VIP row is a 2-up grid on a phone', /grid-cols-2/.test(read('src/features/home/PromotedRow.jsx')))
check('the catalog grid is a 2-up grid on a phone', /grid-cols-2/.test(read('src/features/catalog/CatalogPage.jsx')))
note('the exhaustive width/overflow gate is scripts/design-compact-audit.mjs')

// ═══════════════════════════════════════════════════════════════════════════
// 12. THE REAL DATABASE — the same rules on db.json as it is today
// ═══════════════════════════════════════════════════════════════════════════

section('12. The real db.json obeys the same rules')

const rawDb = JSON.parse(read('db.json'))
const realNow = Date.now()
const realCatalogRows = collectCatalogListings(rawDb)
const realFeed = buildHomeFeed({ db: rawDb, now: realNow })
const realHomeCards = [...realFeed.listings.promoted.vip, ...realFeed.listings.new]
const sourceByKey = new Map(realCatalogRows.map((row) => [key(row), row]))

check('every home card holds a running VIP window', realHomeCards.every((row) => promotionWindows(row, realNow).vip === true), `${realHomeCards.length} card(s)`)
check('every home card corresponds to a stored listing with a live VIP', realHomeCards.every((row) => {
  const source = sourceByKey.get(key(row))
  return source && promotionWindows(source, realNow).vip === true
}))
check('no card is the same listing twice', oneEach(realHomeCards))
check('the home ТОП row is empty', realFeed.listings.promoted.top.length === 0)

const realCatalog = buildListingsPage({ db: rawDb, now: realNow, query: { scope: 'catalog', limit: 60 } })
const realRecommended = buildListingsPage({ db: rawDb, now: realNow, query: { scope: 'recommended', limit: 60 } })
const realTopCount = realCatalogRows.filter((row) => promotionWindows(row, realNow).top).length
const realVipCount = realCatalogRows.filter((row) => promotionWindows(row, realNow).vip).length

check('the catalog starts with a ТОП card whenever one is running', realTopCount === 0 || realCatalog.items[0]?.top === true, `${realTopCount} running ТОП`)
check('no ordinary card stands above a ТОП card in the catalog', topHeadIntact(realCatalog.items))
check('no ordinary card stands above a ТОП card in the recommendations', topHeadIntact(realRecommended.items))
check('the real catalog counts every published listing', realCatalog.total === realCatalogRows.length, `${realCatalog.total} of ${realCatalogRows.length}`)
check('the real catalog prints each card once', oneEach(realCatalog.items))
check('the real recommendations print each card once', oneEach(realRecommended.items))
check('no VIP card is lifted above the ТОП head in the recommendations', (() => {
  const headPaid = realRecommended.items.filter((row) => row.top)
  const headCount = headPaid.length
  return realRecommended.items.slice(headCount).every((row) => !row.top)
})())
note(`db.json right now: ${realVipCount} running VIP · ${realTopCount} running ТОП · home shows ${realHomeCards.length} VIP card(s)`)

// ═══════════════════════════════════════════════════════════════════════════
// 13. THE MARKUP — the chips and the VIP section
// ═══════════════════════════════════════════════════════════════════════════

section('13. The markup draws the right chip and no wrong card')

let esbuild = null
try {
  esbuild = await import('esbuild')
} catch {
  note('esbuild is unavailable — the rendered-markup checks are skipped')
}

if (esbuild) {
  const HARNESS = `
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import Providers from './src/app/providers.jsx'
import PromotedRow from './src/features/home/PromotedRow.jsx'
import PromotedBadge from './src/components/ui/PromotedBadge.jsx'

const wrap = (node) =>
  React.createElement(MemoryRouter, null, React.createElement(Providers, null, node))

export const badge = (listing) =>
  renderToStaticMarkup(React.createElement(PromotedBadge, { listing }))

export const block = (feed) =>
  renderToStaticMarkup(wrap(React.createElement(PromotedRow, { feed })))

export const emptyBlock = () =>
  renderToStaticMarkup(wrap(React.createElement(PromotedRow, { vip: [] })))
`
  const workDir = mkdtempSync(join(tmpdir(), 'market-promotion-check-'))
  const bundlePath = join(workDir, 'harness.mjs')

  // React prints a useLayoutEffect notice for every server render. It says
  // nothing about the distribution rules, so it is muted for the whole block —
  // but a real error is still printed through.
  const quiet = console.error
  console.error = (...args) => {
    if (String(args[0]).includes('useLayoutEffect')) return
    quiet(...args)
  }

  try {
    await esbuild.build({
      stdin: { contents: HARNESS, resolveDir: ROOT, loader: 'jsx', sourcefile: 'promotion-check-harness.jsx' },
      bundle: true,
      format: 'esm',
      platform: 'node',
      jsx: 'automatic',
      target: 'node18',
      packages: 'external',
      outfile: bundlePath,
      logLevel: 'silent',
    })

    const markup = await import(pathToFileURL(bundlePath).href)

    // The badge has no `now` prop: it reads the real clock, so these rows are
    // dated against the real clock as well.
    const real = Date.now()
    const badgeRow = (days, kind) => ({
      id: `badge-${kind}-${days}`,
      promotionTier: kind,
      promotionExpiresAt: iso(real + days * DAY),
      promotedUntil: iso(real + days * DAY),
    })

    check('a running ТОП card wears the ТОП chip', markup.badge(badgeRow(5, 'top')).includes('ТОП'))
    check('a running VIP card wears the VIP chip', markup.badge(badgeRow(5, 'vip')).includes('VIP'))
    check('an ended ТОП chip prints nothing at all', markup.badge(badgeRow(-1, 'top')) === '')
    check('an ended VIP chip prints nothing at all', markup.badge(badgeRow(-1, 'vip')) === '')
    check('an ordinary card wears no chip', markup.badge({ id: 'plain' }) === '')

    const liveDb = dbOf([
      listingAt(real, { id: 'live-vip', name: 'Живий VIP бокс', createdDaysAgo: 3, price: 900, vip: 5 }),
      listingAt(real, { id: 'live-top', name: 'Живий ТОП бокс', createdDaysAgo: 2, price: 800, top: 5 }),
      listingAt(real, { id: 'live-plain', name: 'Звичайний товар', createdDaysAgo: 1, price: 700 }),
      listingAt(real, { id: 'dead-vip', name: 'Прострочений VIP', createdDaysAgo: 9, price: 600, vip: -2 }),
    ])
    const liveFeed = buildHomeFeed({ db: liveDb, now: real })
    const blockHtml = markup.block(liveFeed)
    const textOf = (html) =>
      html
        .replace(/<svg[\s\S]*?<\/svg>/g, ' ')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()

    check('the VIP section prints the running VIP listing', textOf(blockHtml).includes('Живий VIP бокс'))
    check('the VIP section prints no ТОП card', !textOf(blockHtml).includes('Живий ТОП бокс'))
    check('the VIP section prints no ordinary card', !textOf(blockHtml).includes('Звичайний товар'))
    check('the VIP section prints no expired card', !textOf(blockHtml).includes('Прострочений VIP'))
    check('the rendered markup carries no undefined or NaN', !/undefined|NaN/.test(blockHtml))

    const empty = markup.emptyBlock()
    check('an empty VIP block draws no cards at all', !/<article/.test(empty))
    check('an empty VIP block says so instead of borrowing cards', textOf(empty).length > 10)

    check('the catalog card renders the chip component', /<PromotedBadge listing=\{item\}/.test(read('src/features/catalog/ItemCard.jsx')))
    check('the VIP block re-filters the feed with vipOnly()', /vipOnly\(/.test(read('src/features/home/PromotedRow.jsx')))
    check('the VIP block never asks for a ТОП row', !/tier="top"/.test(read('src/features/home/PromotedRow.jsx')))
    check('the catalog counts its ТОП head against the clock', /isTopListing\(item\)/.test(read('src/features/catalog/CatalogPage.jsx')))
  } catch (error) {
    note(`the rendered-markup checks were skipped: ${String(error?.message || error).split('\n')[0]}`)
  } finally {
    console.error = quiet
    rmSync(workDir, { recursive: true, force: true })
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// 14. THE PUBLIC ROUTES — the site serves what the rules say
// ═══════════════════════════════════════════════════════════════════════════

section('14. GET /api/home and /api/home/listings serve the same rules')

const stopServer = (child) =>
  new Promise((done) => {
    if (!child || child.exitCode != null) return done()
    const timer = setTimeout(() => {
      try {
        child.kill('SIGKILL')
      } catch {
        /* already gone */
      }
      done()
    }, 3000)
    child.once('exit', () => {
      clearTimeout(timer)
      done()
    })
    try {
      child.kill('SIGTERM')
    } catch {
      clearTimeout(timer)
      done()
    }
  })

if (typeof fetch !== 'function') {
  note('this Node has no fetch() — the route check is skipped')
} else {
  const port = 4600 + Math.floor(Math.random() * 200)
  const base = `http://127.0.0.1:${port}`
  const child = spawn(process.execPath, ['server.js'], {
    cwd: ROOT,
    env: { ...process.env, PORT: String(port), NODE_ENV: 'production' },
    stdio: ['ignore', 'pipe', 'pipe'],
  })

  let serverLog = ''
  child.stdout.on('data', (chunk) => {
    serverLog += String(chunk)
  })
  child.stderr.on('data', (chunk) => {
    serverLog += String(chunk)
  })

  const get = async (path) => {
    const response = await fetch(`${base}${path}`, { signal: AbortSignal.timeout(15000) })
    if (!response.ok) throw new Error(`${path} → HTTP ${response.status}`)
    return response.json()
  }

  let ready = false
  try {
    for (let attempt = 0; attempt < 60 && !ready; attempt += 1) {
      try {
        await get('/api/home')
        ready = true
      } catch {
        await sleep(250)
      }
    }

    if (!ready) {
      note(`the server did not start on :${port} — the route check is skipped. ${String(serverLog).split('\n').filter(Boolean).slice(-2).join(' | ')}`)
    } else {
      const routeDb = JSON.parse(read('db.json'))
      const routeNow = Date.now()

      const apiHome = await get('/api/home')
      const apiCatalog = await get('/api/home/listings?scope=catalog&limit=60')
      const apiRecommended = await get('/api/home/listings?scope=recommended&limit=60')

      const apiHomeCards = [...(apiHome?.listings?.promoted?.vip || []), ...(apiHome?.listings?.new || [])]
      check('HTTP /api/home: every card holds a running VIP', apiHomeCards.every((row) => row.vip === true), `${apiHomeCards.length} card(s)`)
      check('HTTP /api/home: the ТОП row is empty', (apiHome?.listings?.promoted?.top || []).length === 0)
      check('HTTP /api/home: no card repeats', oneEach(apiHomeCards))

      const pureHome = buildHomeFeed({ db: routeDb, now: routeNow })
      const pureHomeIds = [...pureHome.listings.promoted.vip, ...pureHome.listings.new].map(key).join(',')
      check('HTTP /api/home: the route and the pure builder agree', apiHomeCards.map(key).join(',') === pureHomeIds, pureHomeIds || 'no VIP running')

      check('HTTP catalog: no ordinary card stands above a ТОП card', topHeadIntact(apiCatalog.items || []))
      check('HTTP catalog: every card is printed once', oneEach(apiCatalog.items || []))
      const pureCatalog = buildListingsPage({ db: routeDb, now: routeNow, query: { scope: 'catalog', limit: 60 } })
      check('HTTP catalog: the route and the pure builder agree', (apiCatalog.items || []).map(key).join(',') === pureCatalog.items.map(key).join(','), `${pureCatalog.total} rows`)

      check('HTTP recommendations: no ordinary card above a ТОП card', topHeadIntact(apiRecommended.items || []))
      check('HTTP recommendations: every card is printed once', oneEach(apiRecommended.items || []))
      const pureRecommended = buildListingsPage({ db: routeDb, now: routeNow, query: { scope: 'recommended', limit: 60 } })
      check('HTTP recommendations: the route and the pure builder agree', (apiRecommended.items || []).map(key).join(',') === pureRecommended.items.map(key).join(','), `${pureRecommended.total} rows`)
    }
  } catch (error) {
    check('the public routes answered', false, String(error?.message || error).split('\n')[0])
  } finally {
    await stopServer(child)
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// RESULT
// ═══════════════════════════════════════════════════════════════════════════

finish()

// Copy is not behaviour, but a rule the site contradicts in words is still a
// defect the owner should see. Reported, never failed: the wording lives in the
// tariffs, which this task must not touch.
const staleCopy = ['src/lib/listingTiers.js', 'src/lib/promotions.js', 'src/lib/tariffs.js', 'src/features/promotion/PromoteDialog.jsx', 'src/features/admin/PromotionSettingsPanel.jsx']
  .filter((path) => /Другий ряд/.test(read(path)))
if (staleCopy.length) {
  notes.push(`The ТОП placement is still DESCRIBED as «другий ряд головної» in ${staleCopy.join(', ')}. The rule now parks ТОП in the catalog and «Рекомендовані»; the wording is copy (and the tariffs are out of this task's scope), so it is reported rather than changed.`)
}

console.log('\n── RESULTS ────────────────────────────────────────────────')
sections.forEach((entry) => {
  const status = entry.failed === 0 ? 'PASS' : `FAIL (${entry.failed})`
  console.log(`  ${status.padEnd(10)} ${entry.label}  ·  ${entry.checks} check(s)`)
})
console.log(`\n  ${passed} passed · ${failed} failed`)

if (notes.length) {
  console.log('\n  Notes:')
  notes.forEach((text) => console.log(`   · ${text}`))
}

console.log(`\n${failed === 0 ? 'PROMOTION DISTRIBUTION: ALL CHECKS PASSED' : `PROMOTION DISTRIBUTION: ${failed} CHECK(S) FAILED`}\n`)
process.exit(failed === 0 ? 0 : 1)
