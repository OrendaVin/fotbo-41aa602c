import { readFileSync } from 'node:fs'
const L = await import('../src/lib/bannerLifecycle.js')
const db = JSON.parse(readFileSync('db.json', 'utf8'))
const IMAGE = '/uploads/1796085657389-3f0a8aff.png'
const good = {
  id: 'good',
  title: 'ok',
  pagePath: '/catalog',
  pageType: 'catalog',
  slotKey: 'catalog',
  imageUrl: IMAGE,
  imageWidth: 1200,
  imageHeight: 200,
  href: '/catalog',
  price: 400,
  priceFinal: 400,
  paymentStatus: 'paid',
  status: 'published',
  enabled: true,
  startsAt: '2026-10-20T10:00',
  endsAt: '2026-10-30T10:00',
}
const memory = { adBanners: [good], adSlots: db.adSlots || [], bannerOrders: [], bannerFormSettings: { historyLimit: 50 } }
const now = Date.parse('2026-10-22T10:00:00.000Z')
const info = L.bannerLifecycle(good, { now, orders: [], adOrders: [] })
console.log('intent', info.intent, 'archived', info.archived, 'activated', info.activated)
console.log('window', info.window)
const ready = L.activationReadiness(good, { now, slots: db.adSlots ? undefined : undefined, imageExists: () => true })
console.log('ready', ready.ok, ready.blockers)
const plan = L.planBannerTransitions(memory, { now, imageExists: () => true })
console.log('transitions', plan.transitions.length, 'skipped', plan.skipped)
