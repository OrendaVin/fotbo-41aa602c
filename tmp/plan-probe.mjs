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
  startsAt: '2026-12-01T09:00',
  endsAt: '2026-12-08T09:00',
}
const db = { adBanners: [base], adSlots: [], bannerOrders: [], bannerFormSettings: { historyLimit: 50 } }
const plan = L.planBannerTransitions(db, { now })
console.dir(plan.transitions, { depth: 3 })
console.log('--- keys', Object.keys(plan))
