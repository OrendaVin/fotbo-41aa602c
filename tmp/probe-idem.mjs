import { createBannerLifecycleRunner } from '../server-banner-lifecycle.js'
import { planBannerTransitions, bannerLifecycle } from '../src/lib/bannerLifecycle.js'
import { readFileSync } from 'node:fs'

const registry = JSON.parse(readFileSync('db.json','utf8'))
const slot = (registry.adSlots||[])[0]
console.log('slot', slot?.key, slot?.pageTypes, slot?.width, slot?.height, slot?.status)

function banner(id, extra={}) {
  return {
    id, title:'Тест '+id, status:'published', enabled:true,
    pageId:'catalog', pageType:'catalog', pagePath:'/catalog',
    slotKey: slot?.key || 'catalog',
    imageUrl:'/uploads/1794154690737-e4860fd7.jpg', imageWidth:1200, imageHeight:600,
    href:'https://example.com', price:500, termDays:7,
    startsAt:'2026-12-01T07:00:00.000Z', endsAt:'2026-12-08T07:00:00.000Z',
    ...extra,
  }
}
const NOW = Date.parse('2026-12-03T00:00:00.000Z')

// A. whole window passed while the server was down, banner UNPAID
{
  const db = { adBanners:[banner('a',{ startsAt:'2026-11-01T07:00:00.000Z', endsAt:'2026-11-08T07:00:00.000Z', paymentStatus:'pending' })], adSlots: registry.adSlots }
  const plan = planBannerTransitions(db, { now: NOW })
  console.log('\nA. минуле вікно, НЕОПЛАЧЕНИЙ → план:', plan.transitions.map(t=>t.kind), 'skipped:', plan.skipped.map(s=>s.reason))
  const applied = (await import('../src/lib/bannerLifecycle.js')).applyBannerTransitions(db, plan)
  console.log('   історія:', db.bannerHistory?.map(h=>h.action+': '+h.note))
}

// B. legacy expiredRecorded with extended end date
{
  const db = { adBanners:[banner('b',{ endsAt:'2026-12-20T07:00:00.000Z', expiredRecorded:true })], adSlots: registry.adSlots }
  const info = bannerLifecycle(db.adBanners[0], { now: NOW })
  console.log('\nB. legacy expiredRecorded=true, кінець перенесено в майбутнє → completed:', info.completed, 'status:', info.status)
  const later = Date.parse('2026-12-25T00:00:00.000Z')
  const plan = planBannerTransitions(db, { now: later })
  console.log('   після нового кінця → transitions:', plan.transitions.map(t=>t.kind))
}

// C. reactivation when start edited backwards while running
{
  const db = { adBanners:[banner('c',{ lifecycle:{ activatedFor:'2026-12-01T07:00:00.000Z', activatedAt:'2026-12-01T07:00:00.000Z' } })], adSlots: registry.adSlots }
  db.adBanners[0].startsAt = '2026-11-20T07:00:00.000Z'
  const plan = planBannerTransitions(db, { now: NOW })
  console.log('\nC. дату початку перенесено назад, банер уже активний → transitions:', plan.transitions.map(t=>t.kind))
}
