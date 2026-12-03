import { readFileSync } from 'node:fs'
import { planBannerTransitions, applyBannerTransitions } from '../src/lib/bannerLifecycle.js'
const dbx = JSON.parse(readFileSync('db.json','utf8'))
const NOW = Date.parse('2026-12-03T00:00:00.000Z')
const base = { id:'c', title:'Тест', status:'published', enabled:true, pageId:'home', pageType:'home', pagePath:'/',
  slotKey:'home_top', imageUrl:'/uploads/1794154690737-e4860fd7.jpg', imageWidth:1200, imageHeight:600,
  href:'https://example.com', price:500, termDays:7 }
const row = { ...base, startsAt:'2026-11-20T07:00:00.000Z', endsAt:'2026-12-08T07:00:00.000Z',
  lifecycle:{ activatedFor:'2026-12-01T07:00:00.000Z', activatedAt:'2026-12-01T07:00:00.000Z' } }
const db = { adBanners:[row], adSlots: dbx.adSlots }
const plan = planBannerTransitions(db, { now: NOW })
console.log('C moved start backwards → transitions:', plan.transitions.map(t=>t.kind), 'skipped:', plan.skipped.map(s=>s.reason))
applyBannerTransitions(db, plan)
console.log('history:', (db.bannerHistory||[]).map(h=>h.action))

// D: two ticks same moment, same db
const db2 = { adBanners:[{...base, startsAt:'2026-12-01T07:00:00.000Z', endsAt:'2026-12-08T07:00:00.000Z'}], adSlots: dbx.adSlots }
for (let i=0;i<3;i++) {
  const p = planBannerTransitions(db2, { now: NOW }); applyBannerTransitions(db2, p)
  console.log(`D tick ${i+1}:`, p.transitions.map(t=>t.kind))
}
console.log('D history lines:', (db2.bannerHistory||[]).length, (db2.bannerHistory||[]).map(h=>h.action))
