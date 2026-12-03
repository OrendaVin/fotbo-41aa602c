// Cart — a tiny external store shared by the header badge, the product cards,
// the product page and the cart page.
//
// It is deliberately NOT a React context: a module-level store with
// useSyncExternalStore means every surface reads the same cart without a
// provider, so no shared bootstrap file has to change.
//
// The cart itself is kept in localStorage so a guest does not lose it on
// reload. The ORDER (what the owner sees in the admin panel) is never local:
// placing an order POSTs the whole cart to the `carts` collection through
// services/api.js, and only then is the local cart emptied.

import { useSyncExternalStore } from 'react'
import { create } from '../services/api.js'

const STORAGE_KEY = 'boxamazon.cart.v1'

/** A cart line is identified by kind + product id, so a box and a pallet that
 *  happen to share an id never merge into one line. */
const lineKey = (kind, productId) => `${kind || 'item'}:${productId}`

function readStorage() {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((line) => line && line.key && Number(line.price) >= 0)
      .map((line) => ({
        key: String(line.key),
        productId: String(line.productId ?? ''),
        title: String(line.title ?? ''),
        price: Number(line.price) || 0,
        qty: Math.max(1, Math.min(99, Number(line.qty) || 1)),
        image: line.image || '',
        kind: line.kind || 'item',
        slug: line.slug || '',
      }))
  } catch {
    return []
  }
}

let items = readStorage()
const listeners = new Set()

function persist() {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
  } catch {
    // A full or blocked storage must not break the cart in memory.
  }
}

function emit() {
  persist()
  listeners.forEach((listener) => listener())
}

function subscribe(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

const getSnapshot = () => items

// Another tab changed the cart — keep this one in step.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key !== STORAGE_KEY) return
    items = readStorage()
    listeners.forEach((listener) => listener())
  })
}

/** Add a product (or bump its quantity when it is already in the cart). */
export function addItem(product, qty = 1) {
  const amount = Math.max(1, Math.min(99, Number(qty) || 1))
  const key = lineKey(product.kind, product.productId)
  const existing = items.find((line) => line.key === key)

  if (existing) {
    items = items.map((line) =>
      line.key === key ? { ...line, qty: Math.min(99, line.qty + amount) } : line
    )
  } else {
    items = [
      ...items,
      {
        key,
        productId: String(product.productId ?? ''),
        title: String(product.title ?? ''),
        price: Number(product.price) || 0,
        qty: amount,
        image: product.image || '',
        kind: product.kind || 'item',
        slug: product.slug || '',
      },
    ]
  }
  emit()
}

/** Set an exact quantity. 0 (or less) removes the line. */
export function setQty(key, qty) {
  const amount = Number(qty) || 0
  if (amount <= 0) {
    removeItem(key)
    return
  }
  items = items.map((line) =>
    line.key === key ? { ...line, qty: Math.min(99, Math.round(amount)) } : line
  )
  emit()
}

export function removeItem(key) {
  items = items.filter((line) => line.key !== key)
  emit()
}

export function clearCart() {
  items = []
  emit()
}

export const cartTotal = (lines = items) =>
  lines.reduce((sum, line) => sum + line.price * line.qty, 0)

export const cartCount = (lines = items) =>
  lines.reduce((sum, line) => sum + line.qty, 0)

/** Place the order: the whole cart goes to the server so the owner sees it in
 *  the admin panel ("Замовлення"). Resolves with the stored record.
 *
 *  The payload is the invoice the buyer filled in on /checkout: contacts,
 *  delivery, payment and the comment. `userName` / `userEmail` / `phone` /
 *  `comment` keep their original names because the admin panel reads them. */
export async function submitOrder({
  user,
  name,
  phone,
  email,
  deliveryMethod = '',
  deliveryLabel = '',
  city = '',
  branch = '',
  paymentMethod = '',
  paymentLabel = '',
  companyName = '',
  taxId = '',
  comment,
  deliveryPrice = 0,
  wholesale = false,
  wholesaleQty = 0,
  pallets = 0,
}) {
  if (!items.length) throw new Error('Кошик порожній')

  const lines = items.map((line) => ({
    productId: line.productId,
    title: line.title,
    price: line.price,
    qty: line.qty,
    image: line.image,
    kind: line.kind,
    slug: line.slug,
  }))

  const summary = lines
    .map((line) => `${line.title} — ${line.qty} × ${line.price.toLocaleString('uk-UA')} ₴`)
    .join('\n')

  const subtotal = cartTotal(items)
  const shipping = Math.max(0, Number(deliveryPrice) || 0)

  const record = {
    userId: user?.id || '',
    userName: String(name || user?.name || '').trim(),
    userLogin: user?.login || user?.email || '',
    userEmail: String(email || user?.email || '').trim(),
    phone: String(phone || '').trim(),
    comment: String(comment || '').trim(),
    deliveryMethod,
    deliveryLabel,
    city: String(city || '').trim(),
    branch: String(branch || '').trim(),
    paymentMethod,
    paymentLabel,
    companyName: String(companyName || '').trim(),
    taxId: String(taxId || '').trim(),
    items: lines,
    itemsSummary: summary,
    subtotal,
    deliveryPrice: shipping,
    total: subtotal + shipping,
    // Two standing conditions of the shop, stored with the order so the owner
    // sees in the admin panel why the delivery was free and which orders are
    // wholesale purchases to be repriced by hand.
    pallets: Number(pallets) || 0,
    wholesale: Boolean(wholesale),
    wholesaleQty: Number(wholesaleQty) || 0,
    status: 'new',
    updatedAt: new Date().toISOString(),
  }

  const saved = await create('carts', record)
  clearCart()
  return saved
}

/** React binding: the current cart lines, re-rendering on every change. */
export function useCart() {
  const lines = useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
  return {
    items: lines,
    count: cartCount(lines),
    total: cartTotal(lines),
    addItem,
    setQty,
    removeItem,
    clearCart,
    submitOrder,
  }
}
