// Seeds the checkout page settings into db.json.
//
// Safe to run more than once: an existing record keeps every value the owner
// has already edited, and only fields that are missing get the default. New
// methods are appended, methods the owner added himself are left alone.
//
//   node scripts/seed-checkout-settings.mjs
import { readFileSync, writeFileSync, renameSync } from 'fs'
import {
  CHECKOUT_SETTINGS_DEFAULTS,
  DELIVERY_METHODS_DEFAULTS,
  PAYMENT_METHODS_DEFAULTS,
} from '../src/data/checkoutDefaults.js'

const DB_PATH = 'db.json'
const db = JSON.parse(readFileSync(DB_PATH, 'utf8'))
const now = new Date().toISOString()

/** Fill in the keys a record is missing — never overwrite an edited value. */
function withDefaults(record, defaults) {
  const next = { ...record }
  for (const [key, value] of Object.entries(defaults)) {
    if (next[key] === undefined || next[key] === null || next[key] === '') {
      if (key === 'id') continue
      next[key] = value
    }
  }
  return next
}

// 1. The single settings record of the checkout page.
const settings = Array.isArray(db.checkoutSettings) ? db.checkoutSettings : []
const settingsIndex = settings.findIndex((row) => String(row.id) === 'checkout')
if (settingsIndex === -1) {
  db.checkoutSettings = [{ ...CHECKOUT_SETTINGS_DEFAULTS, updatedAt: now }]
} else {
  db.checkoutSettings = settings.map((row, index) =>
    index === settingsIndex ? withDefaults(row, CHECKOUT_SETTINGS_DEFAULTS) : row
  )
}

// 2. Delivery and payment methods — merged by id, so an order that stored
//    "np-branch" keeps pointing at the same method after a rename.
function mergeMethods(collection, defaults) {
  const rows = Array.isArray(db[collection]) ? db[collection] : []
  const merged = rows.map((row) => {
    const match = defaults.find((item) => item.id === row.id)
    return match ? withDefaults(row, match) : row
  })
  for (const item of defaults) {
    if (!merged.some((row) => row.id === item.id)) {
      merged.push({ ...item, createdAt: now })
    }
  }
  return merged
}

db.deliveryMethods = mergeMethods('deliveryMethods', DELIVERY_METHODS_DEFAULTS)
db.paymentMethods = mergeMethods('paymentMethods', PAYMENT_METHODS_DEFAULTS)

// Atomic write — a crash mid-write must not truncate db.json.
const tmp = `${DB_PATH}.tmp`
writeFileSync(tmp, JSON.stringify(db, null, 2))
renameSync(tmp, DB_PATH)

console.log(
  `checkoutSettings: ${db.checkoutSettings.length}, deliveryMethods: ${db.deliveryMethods.length}, paymentMethods: ${db.paymentMethods.length}`
)
