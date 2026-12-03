import * as L from '../src/lib/bannerLifecycle.js'

const now = Date.parse('2026-12-10T09:00:00.000Z')
const base = {
  id: 'b1',
  name: 'Тест',
  pagePath: '/catalog',
  slotKey: 'catalog',
  imageUrl: '/uploads/1794154690737-e4860fd7.jpg',
  imageWidth: 1200,
  imageHeight: 200,
  href: '/catalog',
  price: 400,
  priceFinal: 400,
  paymentStatus: 'paid',
  status: 'published',
  enabled: true,
  // window: 1–8 Dec, already over
  startsAt: '2026-12-01T09:00',
  endsAt: '2026-12-08T09:00',
}

const db = {
  adBanners: [base],
  adSlots: [],
  bannerOrders: [],
  bannerFormSettings: { historyLimit: 50 },
}

const plan = L.planBannerTransitions(db, { now })
console.log('transitions:', plan.transitions.map((t) => ({ kind: t.kind, id: t.bannerId })))
console.log('history:', plan.transitions.map((t) => t.history?.type))
console.log('skipped:', plan.skipped)

// Now the paused-then-resumed-after-expiry case
const paused = { ...base, status: 'paused', enabled: false }
const db2 = { ...db, adBanners: [paused] }
const plan2 = L.planBannerTransitions(db2, { now })
console.log('\npaused plan:', plan2.transitions.length, plan2.skipped)

const resumed = { ...base, status: 'published', enabled: true }
const db3 = { ...db, adBanners: [resumed] }
const plan3 = L.planBannerTransitions(db3, { now })
console.log('\nresumed-after-expiry plan:')
for (const t of plan3.transitions) {
  console.log(' ', t.kind, t.history?.type, t.history?.text || t.history?.note || '')
}
