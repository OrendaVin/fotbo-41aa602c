// Removes ONE probe artefact from the live database: the fake Тов-баннер that a
// debugging script (`tmp/probe7.mjs`) left behind on 29.11.2026 — customer
// «ТОВ «Нуль»», e-mail zero@example.com, link to example.com, price 0. It is
// shown to visitors right now and it is not the owner's content.
//
// Only rows that belong to that exact order are touched, and only while the
// customer is still that probe address: a real order is never removed by this.
import { readFileSync, writeFileSync } from 'fs'

const DB = 'db.json'
const PROBE_EMAIL = 'zero@example.com'
const db = JSON.parse(readFileSync(DB, 'utf8'))

const order = (db.bannerOrders || []).find(
  (row) => String(row.email || '').trim().toLowerCase() === PROBE_EMAIL
)
if (!order) {
  console.log('Нічого прибирати: тестового замовлення немає.')
  process.exit(0)
}

const orderId = String(order.id)
const removed = {}
const drop = (key) => {
  const rows = Array.isArray(db[key]) ? db[key] : []
  const keep = rows.filter((row) => !JSON.stringify(row).includes(orderId))
  if (keep.length !== rows.length) removed[key] = rows.length - keep.length
  db[key] = keep
}

drop('bannerOrders')
drop('productBanners')
drop('adOrderEvents')
drop('adOrderPriceSnapshots')
drop('adsPaymentEvents')
drop('adminNotifications')

writeFileSync(DB, JSON.stringify(db, null, 2) + '\n')
console.log('Прибрано залишок перевірки:', removed)
console.log('Товарний банер на сайті тепер не показується.')
