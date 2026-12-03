/* Task 1 probe: the six distribution scenarios against a fixture database.
   Read-only — it prints the outcome and exits non-zero on a broken rule. */

import { buildHomeFeed, buildListingsPage } from '../src/lib/homeFeed.js'
import { placementWindow, applyPlacement, listingTier } from '../src/lib/listingTiers.js'

const NOW = Date.parse('2026-06-01T12:00:00.000Z')
const DAY = 24 * 60 * 60 * 1000
const iso = (ms) => new Date(ms).toISOString()

const row = (id, name, createdAt, price, extra = {}) => ({
  id,
  name,
  slug: `slug-${id}`,
  price,
  city: 'Київ',
  createdAt: iso(createdAt),
  moderationStatus: 'approved',
  images: [`/uploads/${id}.jpg`],
  imageWidth: 800,
  imageHeight: 600,
  ...extra,
})

const base = {
  moderationStatus: 'approved',
  inStock: true,
  categoryId: '3',
}

const rows = {
  // A — VIP running, but the OLDEST listing of the fixture.
  a: row('a', 'A VIP стара', NOW - 30 * DAY, 100, {
    ...base,
    promotionTier: 'vip',
    promotionExpiresAt: iso(NOW + 5 * DAY),
    promotedUntil: iso(NOW + 5 * DAY),
  }),
  // B — ТОП running.
  b: row('b', 'B ТОП', NOW - 20 * DAY, 300, {
    ...base,
    promotionTier: 'top',
    promotionExpiresAt: iso(NOW + 5 * DAY),
    promotedUntil: iso(NOW + 5 * DAY),
  }),
  // C — ordinary, the freshest of all.
  c: row('c', 'C звичайне', NOW - 1 * DAY, 200, { ...base }),
  // D — VIP that ENDED.
  d: row('d', 'D VIP минув', NOW - 10 * DAY, 400, {
    ...base,
    promotionTier: 'vip',
    promotionExpiresAt: iso(NOW - 2 * DAY),
    promotedUntil: iso(NOW - 2 * DAY),
  }),
  // E — ТОП that ENDED.
  e: row('e', 'E ТОП минув', NOW - 15 * DAY, 500, {
    ...base,
    promotionTier: 'top',
    promotionExpiresAt: iso(NOW - 3 * DAY),
    promotedUntil: iso(NOW - 3 * DAY),
  }),
  // F — second running VIP.
  f: row('f', 'F VIP', NOW - 2 * DAY, 600, {
    ...base,
    promotionTier: 'vip',
    promotionExpiresAt: iso(NOW + 2 * DAY),
    promotedUntil: iso(NOW + 2 * DAY),
  }),
}

const db = {
  electronics: [rows.a, rows.b, rows.c, rows.d, rows.e, rows.f],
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

let failures = 0
const check = (name, ok, detail = '') => {
  if (!ok) failures += 1
  console.log(`${ok ? '  ok  ' : ' FAIL '} ${name}${detail ? ` — ${detail}` : ''}`)
}

const feed = buildHomeFeed({ db, now: NOW })
const homeVip = feed.listings.promoted.vip
const homeNew = feed.listings.new
const homeNames = [...homeVip, ...homeNew].map((r) => r.name)

console.log('\n1. Головна — лише VIP')
check('VIP на головній', homeNames.includes('A VIP стара'), homeNames.join(', '))
check('другий VIP теж на головній', homeNames.includes('F VIP'))
check('ТОП на головній відсутній', !homeNames.includes('B ТОП'))
check('звичайне на головній відсутнє', !homeNames.includes('C звичайне'))
check('прострочений VIP на головній відсутній', !homeNames.includes('D VIP минув'))
check('прострочений ТОП на головній відсутній', !homeNames.includes('E ТОП минув'))
check('ряд ТОП у фіді порожній', feed.listings.promoted.top.length === 0)
check('жодна картка не дублюється між блоками', new Set([...homeVip, ...homeNew].map((r) => r.id)).size === homeVip.length + homeNew.length)

console.log('\n2–3. Каталог: ТОП першим, далі звичайні (VIP без підвищення)')
const catalog = buildListingsPage({ db, now: NOW, query: { scope: 'catalog', limit: 50 } })
const order = catalog.items.map((r) => r.name)
check('ТОП перший у каталозі', order[0] === 'B ТОП', order.join(' → '))
check('звичайне свіже вище за старий VIP', order.indexOf('C звичайне') < order.indexOf('A VIP стара'))
check('усі шість оголошень у каталозі', catalog.total === 6, String(catalog.total))
const recommended = buildListingsPage({ db, now: NOW, query: { scope: 'recommended', limit: 50 } })
check('рекомендації теж починаються з ТОП', recommended.items[0]?.name === 'B ТОП', recommended.items.map((r) => r.name).join(' → '))

console.log('\n4–5. Прострочені просування повертаються у звичайну видачу')
check('прострочений VIP у каталозі без позначки', listingTier(rows.d, NOW) === 'none')
check('прострочений ТОП у каталозі без позначки', listingTier(rows.e, NOW) === 'none')
check('вони стоять нижче ТОП', order.indexOf('D VIP минув') > 0 && order.indexOf('E ТОП минув') > 0)
const sortPrice = buildListingsPage({ db, now: NOW, query: { sort: 'price_asc', limit: 50 } })
check('сортування всередині груп збережене', sortPrice.items[0].name === 'B ТОП' && sortPrice.items[1].name === 'A VIP стара', sortPrice.items.map((r) => `${r.name}:${r.price}`).join(' → '))

console.log('\n6. Без VIP головна не заповнюється іншими')
const noVip = { ...db, electronics: [rows.b, rows.c, rows.d, rows.e] }
const emptyFeed = buildHomeFeed({ db: noVip, now: NOW })
check('ряд VIP порожній', emptyFeed.listings.promoted.vip.length === 0)
check('«Нові» порожні', emptyFeed.listings.new.length === 0)
check('ТОП не підставлено', emptyFeed.listings.promoted.top.length === 0)
const noVipCatalog = buildListingsPage({ db: noVip, now: NOW, query: { limit: 50 } })
check('каталог при цьому працює', noVipCatalog.total === 4, String(noVipCatalog.total))

console.log('\nДублікати')
const dupDb = {
  ...db,
  electronics: [...db.electronics, { ...rows.a }],
  boxes: [{ ...rows.a, id: 'a-copy' }],
}
const dupCatalog = buildListingsPage({ db: dupDb, now: NOW, query: { limit: 50 } })
check('те саме оголошення не показується двічі', dupCatalog.total === 6, String(dupCatalog.total))
const dupFeed = buildHomeFeed({ db: dupDb, now: NOW })
check('у VIP-ряді один і той самий id один раз', new Set(dupFeed.listings.promoted.vip.map((r) => r.id)).size === dupFeed.listings.promoted.vip.length)

console.log('\nПродовження та зміна поверху')
const extended = applyPlacement(rows.a, { kind: 'vip', days: 7, now: NOW })
const leftVip = (new Date(extended.promotionExpiresAt).getTime() - NOW) / DAY
check('продовження додає дні до залишку', Math.round(leftVip) === 12, `${leftVip.toFixed(1)} дн.`)
const switched = applyPlacement(rows.a, { kind: 'top', days: 3, now: NOW })
check('перехід на ТОП не скасовує оплачений VIP', Boolean(switched.vipUntil), JSON.stringify({ vipUntil: switched.vipUntil, topUntil: switched.topUntil }))
check('вікно нового ТОПу починається після VIP', Math.round((new Date(switched.promotionExpiresAt).getTime() - NOW) / DAY) === 8)
check('обидва поверхи живі одночасно', (() => {
  const w = listingTier(switched, NOW)
  return w === 'vip'
})())
const window = placementWindow(rows.d, 7, NOW)
check('прострочений VIP не продовжується назад у часі', new Date(window.startsAt).getTime() === NOW)

console.log(`\n${failures === 0 ? 'УСІ ПЕРЕВІРКИ ПРОЙДЕНО' : `${failures} ПЕРЕВІРОК ПРОВАЛЕНО`}`)
process.exit(failures === 0 ? 0 : 1)
