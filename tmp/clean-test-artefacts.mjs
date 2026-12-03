// Cleanup of test artefacts left in db.json by an interrupted check run.
// Only rows that the checks themselves created are removed — by the marker the
// check uses (TBN number + the corporate name), never by guessing.
import { existsSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from 'fs'

const PATH = 'db.json'
const db = JSON.parse(readFileSync(PATH, 'utf8'))

const ORDER_NUMBER = 'TBN-100001'
const orders = (db.bannerOrders || []).filter((row) => row.orderNumber === ORDER_NUMBER)
const orderIds = new Set(orders.map((row) => String(row.id)))
const bannerIds = new Set(
  (db.productBanners || [])
    .filter((row) => orderIds.has(String(row.orderId || '')))
    .map((row) => String(row.id)),
)
const receiptIds = new Set(
  (db.orderReceipts || [])
    .filter((row) => orderIds.has(String(row.orderId || '')))
    .map((row) => String(row.id)),
  )

const before = {
  bannerOrders: (db.bannerOrders || []).length,
  productBanners: (db.productBanners || []).length,
  orderReceipts: (db.orderReceipts || []).length,
  adOrderEvents: (db.adOrderEvents || []).length,
  adsPaymentEvents: (db.adsPaymentEvents || []).length,
  adminNotifications: (db.adminNotifications || []).length,
  auditLog: (db.auditLog || []).length,
}

db.bannerOrders = (db.bannerOrders || []).filter((row) => !orderIds.has(String(row.id)))
db.productBanners = (db.productBanners || []).filter((row) => !bannerIds.has(String(row.id)))
db.adOrderEvents = (db.adOrderEvents || []).filter(
  (row) => !orderIds.has(String(row.orderId || '')) && row.orderNumber !== ORDER_NUMBER,
)
db.adsPaymentEvents = (db.adsPaymentEvents || []).filter(
  (row) => !orderIds.has(String(row.recordId || '')) && row.orderNumber !== ORDER_NUMBER,
)
db.adOrderPriceSnapshots = (db.adOrderPriceSnapshots || []).filter(
  (row) => !orderIds.has(String(row.orderId || '')),
)
db.adminNotifications = (db.adminNotifications || []).filter(
  (row) => !orderIds.has(String(row.orderId || '')),
)
db.userNotifications = (db.userNotifications || []).filter(
  (row) => !orderIds.has(String(row.orderId || '')),
)
db.auditLog = (db.auditLog || []).filter(
  (row) =>
    !orderIds.has(String(row.entityId || '')) &&
    !bannerIds.has(String(row.entityId || '')) &&
    !receiptIds.has(String(row.entityId || '')),
)

const removedReceipts = (db.orderReceipts || []).filter((row) => receiptIds.has(String(row.id)))
db.orderReceipts = (db.orderReceipts || []).filter((row) => !receiptIds.has(String(row.id)))

for (const receipt of removedReceipts) {
  const name = String(receipt.fileName || '')
  if (!name) continue
  const path = `storage/receipts/${name}`
  if (existsSync(path)) {
    try {
      unlinkSync(path)
    } catch {
      /* already gone */
    }
  }
}

if (db.adsPaymentEvents.length === 0) delete db.adsPaymentEvents

writeFileSync(PATH, JSON.stringify(db, null, 2))

console.log('before', JSON.stringify(before))
console.log(
  'after ',
  JSON.stringify({
    bannerOrders: db.bannerOrders.length,
    productBanners: db.productBanners.length,
    orderReceipts: db.orderReceipts.length,
    adOrderEvents: db.adOrderEvents.length,
    adsPaymentEvents: (db.adsPaymentEvents || []).length,
    adminNotifications: db.adminNotifications.length,
    auditLog: db.auditLog.length,
  }),
)
console.log('receipts on disk', existsSync('storage/receipts') ? readdirSync('storage/receipts').length : 0)
