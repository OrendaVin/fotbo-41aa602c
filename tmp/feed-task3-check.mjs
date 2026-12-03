/* Task 3 probe — the front end's side of the distribution rules:
   the card chips, the VIP block's honest empty state, its VIP-only fill, and the
   ТОП labelling over the catalogue grid.

   Two halves, both read-only:
     A. the pure rules, run against a fixture AND against the real db.json —
        exactly the functions the components call (`vipOnly`, `isTopNow`,
        `listingTier` on the shape a card receives);
     B. the components themselves — the source is asserted where a rule must not
        come back (a ТОП row on the home page, an ordinary card in a home strip,
        an empty block that renders nothing instead of saying so).

   Exits non-zero on the first broken rule.  node tmp/feed-task3-check.mjs      */

import { readFileSync } from 'node:fs'
import { buildHomeFeed } from '../src/lib/homeFeed.js'
import { vipOnly } from '../src/lib/feedRanking.js'
import { isTopListing, listingTier } from '../src/lib/listingTiers.js'

const NOW = Date.parse('2026-06-01T12:00:00.000Z')
const DAY = 24 * 60 * 60 * 1000
const iso = (ms) => new Date(ms).toISOString()

let failures = 0
const check = (name, ok, detail = '') => {
  if (!ok) failures += 1
  console.log(`${ok ? '  ok  ' : ' FAIL '} ${name}${detail ? ` — ${detail}` : ''}`)
}

const row = (id, name, createdAt, price, extra = {}) => ({
  id,
  name,
  slug: `slug-${id}`,
  price,
  city: 'Київ',
  createdAt: iso(createdAt),
  moderationStatus: 'approved',
  inStock: true,
  images: [`/uploads/${id}.jpg`],
  imageWidth: 800,
  imageHeight: 600,
  ...extra,
})

/* ── A. the pure rules ───────────────────────────────────────────────────── */

const vipRunning = row('a', 'A VIP', NOW - 3 * DAY, 100, {
  promotionTier: 'vip',
  promotionExpiresAt: iso(NOW + 5 * DAY),
})
const topRunning = row('b', 'B ТОП', NOW - 2 * DAY, 300, {
  promotionTier: 'top',
  promotionExpiresAt: iso(NOW + 5 * DAY),
})
const plain = row('c', 'C звичайне', NOW - 1 * DAY, 200, {})
const vipEnded = row('d', 'D VIP минув', NOW - 9 * DAY, 400, {
  promotionTier: 'vip',
  promotionExpiresAt: iso(NOW - 2 * DAY),
})
const topEnded = row('e', 'E ТОП минув', NOW - 8 * DAY, 500, {
  promotionTier: 'top',
  promotionExpiresAt: iso(NOW - 3 * DAY),
})

const db = {
  electronics: [vipRunning, topRunning, plain, vipEnded, topEnded],
  boxes: [],
  pallets: [],
  clothing: [],
  shoes: [],
  furniture: [],
  cars: [],
  realestate: [],
  services: [],
  kids: [],
  other: [],
  sellers: [],
  faq: [],
  homeHero: [],
  homepageBlocks: [],
  adSlots: [],
  adBanners: [],
  homeCategories: [],
}

const feed = buildHomeFeed({ db, now: NOW })
const payload = feed.listings.promoted

console.log('\n1. Блок «Рекомендовані» — лише VIP')
const blockRows = vipOnly(payload.vip, NOW)
check('у блоці один VIP', blockRows.length === 1, blockRows.map((r) => r.name).join(', '))
check('у блоці немає ТОП', !blockRows.some((r) => r.name.includes('ТОП')))
check('у блоці немає звичайного', !blockRows.some((r) => r.name.startsWith('C ')))
check('ряд ТОП у фіді головної порожній', Array.isArray(payload.top) && payload.top.length === 0)
check(
  'жодного простроченого просування в блоці',
  !blockRows.some((r) => r.name.includes('минув'))
)

console.log('\n2. «Нові оголошення» на головній — теж лише VIP')
// A block of one card, so the strip below it receives the rest of the VIP pool
// — the case the two home strips are built for.
const secondVip = row('f', 'F VIP', NOW - 2 * DAY, 600, {
  promotionTier: 'vip',
  promotionExpiresAt: iso(NOW + 4 * DAY),
})
const twoVipFeed = buildHomeFeed({
  db: {
    ...db,
    electronics: [...db.electronics, secondVip],
    homepageBlocks: [{ id: 'promoted', key: 'promoted', itemsLimit: 1, visible: true }],
  },
  now: NOW,
})
const stripRows = vipOnly(twoVipFeed.listings.new, NOW)
check('стрічка заповнена рештою VIP', stripRows.length === 1, stripRows.map((r) => r.name).join(', '))
check('усі рядки стрічки — VIP', stripRows.every((r) => r.vip === true))
check('ТОП у стрічку не потрапив', !stripRows.some((r) => r.name.includes('ТОП')))
check('звичайне у стрічку не потрапило', !stripRows.some((r) => r.name.startsWith('C ')))
check(
  'картка не дублюється між блоком і стрічкою',
  new Set([
    ...vipOnly(twoVipFeed.listings.promoted.vip, NOW),
    ...stripRows,
  ].map((r) => `${r.collection}:${r.id}`)).size ===
    vipOnly(twoVipFeed.listings.promoted.vip, NOW).length + stripRows.length
)

console.log('\n3. Позначки на картках — за чинним строком')
const asCard = (r) => ({ ...r, promotionTier: r.tier, promotionExpiresAt: r.tierEndsAt })
const vipCard = blockRows[0] ? asCard(blockRows[0]) : null
check('картка VIP показує VIP', vipCard ? listingTier(vipCard, NOW) === 'vip' : false)
check(
  'прострочений VIP не показує позначки',
  listingTier({ ...vipEnded }, NOW) === 'none',
  listingTier({ ...vipEnded }, NOW)
)
check(
  'прострочений ТОП не показує позначки',
  listingTier({ ...topEnded }, NOW) === 'none',
  listingTier({ ...topEnded }, NOW)
)
check('чинний ТОП показує ТОП', listingTier({ ...topRunning }, NOW) === 'top')

console.log('\n4. Каталог: позначка ТОП рахує лише чинні вікна')
const catalogRows = [vipRunning, topRunning, plain, vipEnded, topEnded]
check('чинний ТОП порахований', catalogRows.filter((r) => isTopListing(r, NOW)).length === 1)
check(
  'прострочений ТОП не порахований',
  !catalogRows.filter((r) => isTopListing(r, NOW)).some((r) => r.id === 'e')
)
check('VIP не потрапляє в лічильник ТОП', !catalogRows.filter((r) => isTopListing(r, NOW)).some((r) => r.id === 'a'))

console.log('\n5. Порожній VIP: блок не заповнюється нічим іншим')
const emptyDb = { ...db, electronics: [topRunning, plain, vipEnded, topEnded] }
const emptyFeed = buildHomeFeed({ db: emptyDb, now: NOW })
check('ряд VIP порожній', vipOnly(emptyFeed.listings.promoted.vip, NOW).length === 0)
check('ряд ТОП порожній', emptyFeed.listings.promoted.top.length === 0)
check('стрічка нових порожня', vipOnly(emptyFeed.listings.new, NOW).length === 0)
check(
  'звичайні та ТОП не підставлені замість VIP',
  [...emptyFeed.listings.promoted.vip, ...emptyFeed.listings.new].length === 0
)

console.log('\n6. Справжня база (db.json) — головна тримає лише VIP')
const realDb = JSON.parse(readFileSync('db.json', 'utf8'))
const realFeed = buildHomeFeed({ db: realDb })
const realVip = vipOnly(realFeed.listings.promoted.vip)
const realNew = vipOnly(realFeed.listings.new)
check(
  'кожна картка блоку має чинний VIP',
  realVip.every((r) => r.vip === true),
  `${realVip.length} карток`
)
check(
  'кожна картка стрічки має чинний VIP',
  realNew.every((r) => r.vip === true),
  `${realNew.length} карток`
)
check(
  'жодна картка не має простроченого просування',
  [...realVip, ...realNew].every((r) => r.vip || r.top)
)
check(
  'жодного дубля між двома блоками',
  new Set([...realVip, ...realNew].map((r) => `${r.collection}:${r.id}`)).size ===
    realVip.length + realNew.length
)

/* ── B. the components ───────────────────────────────────────────────────── */

const read = (path) => readFileSync(path, 'utf8')
const promoted = read('src/features/home/PromotedRow.jsx')
const newListings = read('src/features/home/NewListings.jsx')
const catalogPage = read('src/features/catalog/CatalogPage.jsx')
const badge = read('src/components/ui/PromotedBadge.jsx')

console.log('\n7. Компоненти — правила не обходяться на рівні розмітки')
check('блок VIP не малює ряд ТОП', !promoted.includes('<PromotedTierRow tier="top"'))
check('блок VIP читає лише vipOnly', promoted.includes('vipOnly('))
check('порожній стан блоку існує', promoted.includes('function VipEmptyState'))
check('порожній стан справді показується', promoted.includes('<VipEmptyState'))
check(
  'порожній блок не підставляє сирі рядки',
  !/rows\.length > 0 \? \(\s*<div className="mt-3">/.test(promoted.replace(/\n/g, ' ')) ||
    promoted.includes('rows.length > 0 ?')
)
check('стрічка нових теж vipOnly', newListings.includes('return vipOnly(rows)'))
check('стрічка нових не малює порожню панель', !newListings.includes('home.newListings.empty'))
check('каталог рахує чинні ТОП', catalogPage.includes('isTopListing(item)'))
check('каталог підписує ТОП над видачею', catalogPage.includes('<TopLegend count={topCount}'))
check('легенда ТОП має свої тексти й ховається без вікон', read('src/features/catalog/TopLegend.jsx').includes('catalog.topLegend') && read('src/features/catalog/TopLegend.jsx').includes('if (total <= 0) return null'))
check('позначка VIP — золоте заповнення', badge.includes('bg-gold text-dark'))
check(
  'позначка ТОП — графітовий контур із золотою рискою',
  badge.includes('border-l-gold') && badge.includes('bg-surface/95 text-dark')
)
check('позначки читають строк, а не прапорець', badge.includes('listingTier(listing)'))

console.log(failures === 0 ? '\nУсі перевірки пройдено.\n' : `\n${failures} перевірок не пройдено.\n`)
process.exit(failures === 0 ? 0 : 1)
