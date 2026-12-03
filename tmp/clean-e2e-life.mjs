// One-off: remove the 7.4 check rows that a killed run left in the owner's db.
import { copyFileSync, readFileSync, renameSync, writeFileSync } from 'node:fs'

const DB = 'db.json'
const before = readFileSync(DB, 'utf8')
copyFileSync(DB, 'tmp/.db-before-clean-e2e-life.json')
const db = JSON.parse(before)

const TEST_ID = '939f6a4a-d21a-4eaa-b2c1-71f33f05cf32'
const isTest = (row) =>
  String(row?.id || '').startsWith('e2e-life-') ||
  (String(row?.id || '') === TEST_ID && String(row?.title || '').startsWith('Перевірка строків 7.4'))

const banners = Array.isArray(db.adBanners) ? db.adBanners : []
const doomed = banners.filter(isTest)
const ids = new Set(doomed.map((row) => String(row.id)))
const history = Array.isArray(db.bannerHistory) ? db.bannerHistory : []

console.log('banners before', banners.length, '| test rows', doomed.length)
doomed.forEach((row) => console.log('  −', row.id, '|', row.title, '|', row.status, '|', row.paymentStatus))
console.log('history before', history.length, '| test lines', history.filter((h) => ids.has(String(h.bannerId))).length)

db.adBanners = banners.filter((row) => !isTest(row))
db.bannerHistory = history.filter((entry) => !ids.has(String(entry.bannerId)))

const tmp = `${DB}.tmp`
writeFileSync(tmp, JSON.stringify(db, null, 2))
renameSync(tmp, DB)
console.log('banners after', db.adBanners.length, '| history after', db.bannerHistory.length)
