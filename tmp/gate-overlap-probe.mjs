// Probe: two live banners in one place — does the resolution draw one and queue
// the other? And does a broken row leave the neighbours alive?
import { readFileSync } from 'node:fs'
import { resolvePublicBanners, browserPublicBannerVerdict } from '../src/lib/bannerVisibility.js'

const db = JSON.parse(readFileSync('db.json', 'utf8'))
const now = Date.now()
const DAY = 86400000
const iso = (ms) => new Date(ms).toISOString()

const TARGET = { pageId: 'catalog-category-boxes', pageType: 'category', path: '/catalog?category=boxes' }
const base = {
  title: 'Проба',
  pageId: TARGET.pageId,
  pageType: TARGET.pageType,
  pagePath: TARGET.path,
  slotKey: 'catalog',
  imageUrl: '/uploads/1796085657389-3f0a8aff.png',
  imageWidth: 1200,
  imageHeight: 150,
  href: '/catalog?category=boxes',
  price: 900,
  priceFinal: 900,
  startsAt: iso(now - DAY),
  endsAt: iso(now + 5 * DAY),
  status: 'published',
  enabled: true,
}

const two = resolvePublicBanners(
  { ...db, adBanners: [{ ...base, id: 'a', sortOrder: 5 }, { ...base, id: 'b', sortOrder: 1 }] },
  TARGET,
  { now, imageExists: () => true }
)
console.log('two live in one place →', two.banners.catalog?.id, '| refused:', two.refused.map((r) => `${r.bannerId}:${r.reason}`))
console.log('counts', two.counts)

const mixed = resolvePublicBanners(
  { ...db, adBanners: [{ ...base, id: 'paid', sortOrder: 9 }, { ...base, id: 'unpaid', sortOrder: 1, paymentStatus: 'review' }] },
  TARGET,
  { now, imageExists: () => true }
)
console.log('unpaid first by order →', mixed.banners.catalog?.id, '| refused:', mixed.refused.map((r) => `${r.bannerId}:${r.reason}`))

const browser = browserPublicBannerVerdict({ ...base, id: 'x' })
console.log('browser verdict, no slot handed in →', browser.visible, browser.reason)
const browserOrder = browserPublicBannerVerdict({ ...base, id: 'y', orderId: 'o-1' })
console.log('browser verdict, names an order →', browserOrder.visible, browserOrder.reason)
const browserReview = browserPublicBannerVerdict({ ...base, id: 'z', paymentStatus: 'review' })
console.log('browser verdict, receipt on review →', browserReview.visible, browserReview.reason)
