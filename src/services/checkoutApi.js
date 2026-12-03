// The checkout page's editable content, read from the API.
//
// The owner edits the page in the admin panel («Оформлення замовлення»): the
// texts live in the `checkoutSettings` record, the delivery and payment methods
// in their own collections. This module is the only place that reads them, so
// the page never talks to the API itself and always gets a complete, sane
// object — a missing record or a failed request falls back to the defaults in
// src/data/checkoutDefaults.js instead of an empty page.
import { list } from './api.js'
import {
  CHECKOUT_SETTINGS_DEFAULTS,
  DELIVERY_METHODS_DEFAULTS,
  PAYMENT_METHODS_DEFAULTS,
} from '../data/checkoutDefaults.js'

const text = (value, fallback) => {
  if (value == null) return fallback
  const clean = String(value).trim()
  return clean === '' ? fallback : clean
}

const num = (value, fallback = 0) => {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

const byOrder = (a, b) => num(a.order) - num(b.order)

/** The settings record merged over the defaults — every key is always a string. */
export function normalizeSettings(record) {
  const source = record && typeof record === 'object' ? record : {}
  const next = {}
  for (const [key, fallback] of Object.entries(CHECKOUT_SETTINGS_DEFAULTS)) {
    if (key === 'id') continue
    next[key] = text(source[key], fallback)
  }
  return next
}

/** Delivery methods the buyer can pick: enabled only, in the owner's order. */
export function normalizeDeliveryMethods(rows) {
  const source = Array.isArray(rows) && rows.length ? rows : DELIVERY_METHODS_DEFAULTS
  return source
    .filter((row) => row && row.enabled !== false)
    .map((row) => ({
      id: String(row.id),
      name: text(row.name, 'Доставка'),
      description: text(row.description, ''),
      price: Math.max(0, num(row.price)),
      freeFrom: Math.max(0, num(row.freeFrom)),
      needsCity: Boolean(row.needsCity),
      needsBranch: Boolean(row.needsBranch),
      branchLabel: text(row.branchLabel, 'Адреса'),
      branchPlaceholder: text(row.branchPlaceholder, ''),
      order: num(row.order),
    }))
    .sort(byOrder)
}

/** Payment methods the buyer can pick: enabled only, in the owner's order. */
export function normalizePaymentMethods(rows) {
  const source = Array.isArray(rows) && rows.length ? rows : PAYMENT_METHODS_DEFAULTS
  return source
    .filter((row) => row && row.enabled !== false)
    .map((row) => ({
      id: String(row.id),
      name: text(row.name, 'Оплата'),
      description: text(row.description, ''),
      requiresInvoice: Boolean(row.requiresInvoice),
      order: num(row.order),
    }))
    .sort(byOrder)
}

/** Everything the checkout page needs, in one call. Never throws: a failed
 *  request returns the defaults so a buyer can always place an order. */
export async function loadCheckoutSettings() {
  try {
    const [settingsRows, deliveryRows, paymentRows] = await Promise.all([
      list('checkoutSettings'),
      list('deliveryMethods'),
      list('paymentMethods'),
    ])
    const record = (Array.isArray(settingsRows) ? settingsRows : []).find(
      (row) => String(row?.id) === 'checkout'
    ) || (Array.isArray(settingsRows) ? settingsRows[0] : null)

    return {
      settings: normalizeSettings(record),
      deliveryMethods: normalizeDeliveryMethods(deliveryRows),
      paymentMethods: normalizePaymentMethods(paymentRows),
    }
  } catch (err) {
    console.error('Failed to load checkout settings:', err)
    return {
      settings: normalizeSettings(null),
      deliveryMethods: normalizeDeliveryMethods(null),
      paymentMethods: normalizePaymentMethods(null),
    }
  }
}
