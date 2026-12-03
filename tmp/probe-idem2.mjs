import { readFileSync } from 'node:fs'
import { planBannerTransitions, bannerLifecycle, activationReadiness, kyivMomentMs, bannerWindow } from '../src/lib/bannerLifecycle.js'
import { buildAdSlotRegistry } from '../src/lib/adSlotRegistry.js'
const dbx = JSON.parse(readFileSync('db.json','utf8'))
const slots = buildAdSlotRegistry({ rows: dbx.adSlots }).slots
const slot = slots[0]
const base = { id:'c', title:'Тест', status:'published', enabled:true, pageId:'home', pageType:'home', pagePath:'/',
  slotKey: slot.key, imageUrl:'/uploads/1794154690737-e4860fd7.jpg', imageWidth:1200, imageHeight:600,
  href:'https://example.com', price:500, termDays:7 }
const NOW = Date.parse('2026-12-03T00:00:00.000Z')

const row = { ...base, startsAt:'2026-11-20T07:00:00.000Z', endsAt:'2026-12-08T07:00:00.000Z',
  lifecycle:{ activatedFor:'2026-12-01T07:00:00.000Z', activatedAt:'2026-12-01T07:00:00.000Z' } }
const plan = planBannerTransitions({ adBanners:[row], adSlots: dbx.adSlots }, { now: NOW })
console.log('C-plan skipped:', JSON.stringify(plan.skipped, null, 2).slice(0,900))
const r = activationReadiness(row, { slots, siblings:[row], selfId:'c', now: NOW })
console.log('readiness:', r.ok, r.blockers.map(b=>b.key+': '+b.message))

console.log('\nDST:')
for (const v of ['2026-03-29T03:30','2026-03-29T02:30','2026-10-25T02:30','2026-10-25T03:30','2026-12-01T09:00']) {
  const ms = kyivMomentMs(v)
  console.log(' ', v, '→', new Date(ms).toISOString(), '| Kyiv:', new Intl.DateTimeFormat('uk-UA',{timeZone:'Europe/Kyiv',hour:'2-digit',minute:'2-digit',day:'2-digit',month:'2-digit'}).format(new Date(ms)))
}
const w = bannerWindow({ startsAt:'2026-12-01', endsAt:'2026-12-08' })
console.log('\ndate-only window:', new Date(w.startMs).toISOString(), '→', new Date(w.endMs).toISOString(), w.endKey)
