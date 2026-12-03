// Remove the leftovers of a killed banner-lifecycle e2e run from db.json.
// Only rows the run itself created (its own titles and identifiers) are touched.
import { readFileSync, writeFileSync } from 'node:fs'

const file = 'db.json'
const db = JSON.parse(readFileSync(file, 'utf8'))
const banners = Array.isArray(db.adBanners) ? db.adBanners : []
const doomed = banners.filter(
  (row) =>
    String(row.id).startsWith('e2e-life-') ||
    (String(row.title || '') === 'Перевірка строків 7.4' && !String(row.orderId || '').trim())
)
const ids = new Set(doomed.map((row) => String(row.id)))
console.log('removing banners:', [...ids])
db.adBanners = banners.filter((row) => !ids.has(String(row.id)))
db.bannerHistory = (Array.isArray(db.bannerHistory) ? db.bannerHistory : []).filter(
  (entry) => !ids.has(String(entry.bannerId))
)
console.log('adBanners now:', db.adBanners.length, '· bannerHistory now:', db.bannerHistory.length)
writeFileSync(file, JSON.stringify(db, null, 2))
