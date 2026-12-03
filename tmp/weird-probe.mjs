import { readFileSync } from 'node:fs'
const L = await import('../src/lib/bannerLifecycle.js')
const db = JSON.parse(readFileSync('db.json', 'utf8'))
const slots = db.adSlots || []
const IMAGE = '/uploads/1796085657389-3f0a8aff.png'

const weird = [
  null,
  42,
  'string-row',
  { id: 'w1' },
  { id: 'w2', startsAt: { nested: true }, endsAt: [], status: 'published', enabled: true },
  { id: 'w3', startsAt: '2026-13-45T99:99', endsAt: 'nonsense', status: 'published', enabled: true },
  { id: 'w4', lifecycle: 'broken', startsAt: '2026-10-20', endsAt: '2026-10-30', status: 'published', enabled: true, slotKey: 'catalog', pagePath: '/catalog', imageUrl: IMAGE, href: '/catalog', price: 10 },
  { id: 'w5', lifecycle: { activatedFor: 42 }, startsAt: 'not-a-date', endsAt: null, status: 'published', enabled: true },
]

const memory = {
  adBanners: [
    ...weird,
    {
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
    },
  ],
  adSlots: slots,
  bannerOrders: [],
  bannerFormSettings: { historyLimit: 50 },
}

try {
  const plan = L.planBannerTransitions(memory, { now: Date.parse('2026-10-22T10:00:00.000Z'), imageExists: () => true })
  console.log('OK, transitions:', plan.transitions.map((t) => `${t.bannerId}:${t.kind}`))
} catch (error) {
  console.log('THROWS:', error.message)
  console.log(error.stack.split('\n').slice(0, 6).join('\n'))
}
