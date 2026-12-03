import { readFileSync } from 'node:fs'
const L = await import('../src/lib/bannerLifecycle.js')
const db = JSON.parse(readFileSync('db.json', 'utf8'))
const IMAGE = '/uploads/1796085657389-3f0a8aff.png'
const row = {
  id: 'x',
  title: 't',
  pageId: 'catalog',
  pageType: 'catalog',
  pagePath: '/catalog',
  slotKey: 'catalog',
  imageUrl: IMAGE,
  imageWidth: 1200,
  imageHeight: 200,
  href: '/catalog',
  price: 400,
  priceFinal: 400,
  paymentStatus: 'paid',
  paidAt: '2026-10-18T09:00:00.000Z',
  status: 'published',
  enabled: true,
  createdAt: '2026-10-18T09:00:00.000Z',
  startsAt: '2026-10-25',
  endsAt: '2026-10-25',
}
const memory = { adBanners: [row], adSlots: db.adSlots || [], bannerOrders: [], bannerFormSettings: { historyLimit: 50 } }
const plan = L.planBannerTransitions(memory, { now: Date.parse('2026-10-26T08:00:00.000Z'), imageExists: () => true })
console.log('kinds', plan.transitions.map((t) => t.kind))
const applied = L.applyBannerTransitions(memory, plan)
console.log('history rows:')
for (const line of memory.bannerHistory) {
  console.log(' ', JSON.stringify({ action: line.action, label: line.label, at: line.at, by: line.by, type: line.type }))
}
