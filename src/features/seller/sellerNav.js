// Seller cabinet — navigation, moderation vocabulary and small helpers.
//
// One module so the sidebar, the dashboard cards, the product list and the
// orders table all speak the same language: the same tab labels, the same
// status chips, the same money and date formatting. Nothing here talks to the
// API — it is pure presentation vocabulary.

// The cabinet's own tabs. They live on ONE route (/seller/dashboard) and are
// switched by the `tab` query parameter, so a seller can bookmark or share a
// tab and the browser's back button still works.
export const SELLER_TABS = [
  { key: 'overview', label: 'Огляд', icon: 'grid', to: '/seller/dashboard' },
  { key: 'products', label: 'Мої товари', icon: 'box', to: '/seller/dashboard?tab=products' },
  { key: 'orders', label: 'Замовлення', icon: 'receipt', to: '/seller/dashboard?tab=orders' },
  { key: 'profile', label: 'Профіль магазину', icon: 'store', to: '/seller/dashboard?tab=profile' },
]

// Surfaces that live outside the cabinet but belong to the seller's daily work.
export const SELLER_LINKS = [
  { key: 'messages', label: 'Повідомлення', icon: 'chat', to: '/messages' },
]

// Stroke icons, 24×24. Kept as path data so this file stays plain JS.
export const ICONS = {
  grid: ['M3 3h7v7H3z', 'M14 3h7v7h-7z', 'M14 14h7v7h-7z', 'M3 14h7v7H3z'],
  box: ['M21 8l-9-5-9 5 9 5 9-5z', 'M3 8v8l9 5 9-5V8', 'M12 13v8'],
  receipt: ['M6 2h12v20l-3-2-3 2-3-2-3 2z', 'M9 7h6', 'M9 11h6', 'M9 15h4'],
  store: ['M3 9l1.6-5h14.8L21 9', 'M4 9v11h16V9', 'M9 20v-6h6v6'],
  chat: ['M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z'],
  plus: ['M12 5v14', 'M5 12h14'],
  star: ['M12 3l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.8 6.2 20.9l1.1-6.5L2.6 9.8l6.5-.9z'],
  check: ['M20 6L9 17l-5-5'],
  alert: ['M12 9v4', 'M12 17h.01', 'M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z'],
  trash: ['M3 6h18', 'M8 6V4h8v2', 'M19 6l-1 14H6L5 6', 'M10 11v6', 'M14 11v6'],
  edit: ['M12 20h9', 'M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z'],
  external: ['M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6', 'M15 3h6v6', 'M10 14L21 3'],
  refresh: ['M23 4v6h-6', 'M1 20v-6h6', 'M3.5 9a9 9 0 0 1 14.9-3.4L23 10', 'M1 14l4.6 4.4A9 9 0 0 0 20.5 15'],
  arrow: ['M5 12h14', 'M13 6l6 6-6 6'],
  phone: ['M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z'],
  pin: ['M21 10c0 7-9 12-9 12s-9-5-9-12a9 9 0 0 1 18 0z', 'M12 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6z'],
  image: ['M3 3h18v18H3z', 'M8.5 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z', 'M21 15l-5-5L5 21'],
  video: ['M23 7l-7 5 7 5V7z', 'M14 5H3a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2z'],
  play: ['M6 4l14 8-14 8z'],
  lock: ['M5 11h14v10H5z', 'M8 11V7a4 4 0 0 1 8 0v4'],
}

// Moderation state of one product. A listing without a status is waiting —
// that is how the server treats it too.
export const PRODUCT_STATUS = {
  pending: {
    label: 'На перевірці',
    chip: 'border-secondary/30 bg-secondary/10 text-secondary',
    dot: 'bg-secondary',
  },
  approved: {
    label: 'Опубліковано',
    chip: 'border-buy/30 bg-buy/10 text-buy',
    dot: 'bg-buy',
  },
  rejected: {
    label: 'Відхилено',
    chip: 'border-sold/30 bg-sold/10 text-sold',
    dot: 'bg-sold',
  },
}

// The automatic screening (src/lib/listingValidation.js) adds two statuses of
// its own: `auto_approved` — a clean listing that went live at once — and
// `pending_review` — one it flagged for the owner. To the seller they read as
// the two words they already know, so they are folded here, once.
export const productStatus = (product) => {
  const raw = String(product?.moderationStatus || 'pending')
  if (raw === 'auto_approved') return 'approved'
  if (raw === 'pending_review') return 'pending'
  return raw
}

export const productStatusMeta = (product) =>
  PRODUCT_STATUS[productStatus(product)] || PRODUCT_STATUS.pending

// Order states, worded exactly as the owner sees them in the admin panel.
export const ORDER_STATUS = {
  new: { label: 'Нове', chip: 'border-secondary/30 bg-secondary/10 text-secondary' },
  awaiting_payment: { label: 'Очікує оплати', chip: 'border-primary/30 bg-primary/10 text-primary' },
  confirmed: { label: 'Підтверджене', chip: 'border-buy/30 bg-buy/10 text-buy' },
  shipped: { label: 'Відправлене', chip: 'border-buy/30 bg-buy/10 text-buy' },
  done: { label: 'Виконане', chip: 'border-line bg-bg text-text-muted' },
  cancelled: { label: 'Скасоване', chip: 'border-sold/30 bg-sold/10 text-sold' },
}

export const orderStatusMeta = (order) =>
  ORDER_STATUS[String(order?.status || 'new')] || ORDER_STATUS.new

// --- Formatting -------------------------------------------------------------

export const money = (value) => `${Math.round(Number(value) || 0).toLocaleString('uk-UA')} ₴`

export function dateOnly(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleDateString('uk-UA', { day: 'numeric', month: 'short', year: 'numeric' })
}

export function dateTime(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString('uk-UA', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/** Ukrainian plural: plural(3, ['товар', 'товари', 'товарів']) → «3 товари». */
export function plural(count, forms) {
  const n = Math.abs(Number(count) || 0)
  const mod10 = n % 10
  const mod100 = n % 100
  if (mod10 === 1 && mod100 !== 11) return forms[0]
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return forms[1]
  return forms[2]
}

/** The order number the buyer sees on the payment page: «№A1B2C3». */
export const orderNumber = (order) =>
  `№${String(order?.id || '').slice(-6).toUpperCase() || '—'}`

/** The seller's own share of an order — only the lines that are their products. */
export function sellerLines(order, productIds) {
  return (order?.items || []).filter((line) => productIds.has(String(line.productId)))
}

export const sellerOrderTotal = (order, productIds) =>
  sellerLines(order, productIds).reduce(
    (sum, line) => sum + (Number(line.price) || 0) * (Number(line.qty) || 1),
    0
  )
