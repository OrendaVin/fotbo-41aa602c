import { readFileSync } from 'node:fs'
import { resolvePublicBanners } from '../src/lib/bannerVisibility.js'
const db = JSON.parse(readFileSync('db.json', 'utf8'))
const now = Date.now(); const DAY = 86400000; const iso = (ms) => new Date(ms).toISOString()
const TARGET = { pageId: 'catalog-category-boxes', pageType: 'category', path: '/catalog?category=boxes' }
const base = { title:'Перевірка вердикту', pageId:TARGET.pageId, pageType:TARGET.pageType, pagePath:TARGET.path, slotKey:'catalog',
  imageUrl:'/uploads/1796085657389-3f0a8aff.png', imageWidth:1200, imageHeight:150, href:'/catalog?category=boxes',
  price:900, priceFinal:900, startsAt:iso(now-DAY), endsAt:iso(now+5*DAY), status:'published', enabled:true }
const bomb = { ...base, id:'bomb', slotKey:{ toString(){ throw new Error('бум') } } }
const answer = resolvePublicBanners({ ...db, adBanners:[bomb, {...base,id:'neighbour',slotKey:'catalog_bottom'}] }, TARGET, { now, imageExists: () => true })
console.log('banners', Object.keys(answer.banners), answer.banners.catalog_bottom?.id)
console.log('refused', answer.refused)
