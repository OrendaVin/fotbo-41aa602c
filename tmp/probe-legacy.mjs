import { readFileSync } from 'node:fs'
import { planBannerTransitions, applyBannerTransitions, bannerLifecycle } from '../src/lib/bannerLifecycle.js'
const dbx = JSON.parse(readFileSync('db.json','utf8'))
const base = { id:'g', title:'Старий рядок', status:'published', enabled:true, pageId:'catalog', pageType:'catalog', pagePath:'/catalog',
  slotKey:'catalog', imageUrl:'/uploads/1794154690737-e4860fd7.jpg', imageWidth:1200, imageHeight:600,
  href:'https://example.com', price:500, priceFinal:500, termDays:7, paymentStatus:'paid', paidAt:'2026-11-01T00:00:00.000Z',
  startsAt:'2026-11-01T07:00:00.000Z', endsAt:'2026-12-20T07:00:00.000Z', expiredRecorded:true }
const db = { adBanners:[JSON.parse(JSON.stringify(base))], adSlots: dbx.adSlots, bannerHistory: [] }
const img = () => true
console.log('info completed:', bannerLifecycle(db.adBanners[0], { now: Date.parse('2026-12-03T00:00:00Z') }).completed)
for (const nowIso of ['2026-12-03T00:00:00Z','2026-12-21T00:00:00Z','2026-12-21T00:00:30Z','2026-12-21T00:01:00Z']) {
  const now = Date.parse(nowIso)
  const p = planBannerTransitions(db, { now, imageExists: img })
  applyBannerTransitions(db, p)
  console.log(nowIso, '→', p.transitions.map(t=>t.kind), '| flags:', db.adBanners[0].expiredRecorded, db.adBanners[0].lifecycle?.completedFor||'-', '| history:', (db.bannerHistory||[]).map(h=>h.action))
}
