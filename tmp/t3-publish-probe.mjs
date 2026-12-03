// Why does «опублікувати» answer 400 for a draft built the way the form does it?
import { readFileSync } from 'node:fs'
import { getSitePages } from '../src/lib/sitePages.js'
import { actOnBanner, bannerFormOptions, createBanner } from '../server-banner-form.js'

const db = JSON.parse(readFileSync('db.json', 'utf8'))
const pages = getSitePages()
const catalogPage = pages.find((page) => page.path === '/catalog?category=boxes')
console.log('catalog page:', JSON.stringify(catalogPage))
const options = bannerFormOptions(db)
const catalogSlot = (options.slots || []).find((slot) => slot.key === 'catalog')
console.log('slot catalog:', JSON.stringify(catalogSlot))

const body = {
  title: 'Проба публікації',
  pageId: catalogPage.key,
  pageType: catalogPage.type,
  pagePath: catalogPage.path,
  pageLabel: catalogPage.label,
  slotKey: 'catalog',
  href: 'https://shop.example/boxes',
  startsAt: new Date(Date.now() - 3600_000).toISOString(),
  endsAt: new Date(Date.now() + 7 * 86400_000).toISOString(),
  imageUrl: '/uploads/1794154690737-e4860fd7.jpg',
  imageWidth: 1200,
  imageHeight: 200,
  price: 900,
  publish: false,
}
const created = createBanner(db, body, { now: Date.now(), by: 'admin' })
console.log("create raw →", JSON.stringify(created).slice(0, 800))
const id = created.row?.id || created.banner?.id
if (id) {
  const published = actOnBanner(db, id, 'publish', { now: Date.now(), by: 'admin' })
  console.log('publish →', JSON.stringify(published.error || { status: published.row?.status, readiness: published.readiness }))
}
console.log('keys:', Object.keys(created))
console.log('banner:', JSON.stringify(created.banner || created.row || null).slice(0,200))
