// The state of a tariff order, as the SCREENS read it.
//
// src/lib/tariffs.js owns the vocabulary the server needs (the five statuses,
// their labels, which order is still open). This module is the presentation
// layer on top of it: the badge colours, the sentence a buyer reads under the
// total, the four-step progress line of the invoice page, and the receipt rules
// the uploader has to respect BEFORE a file leaves the browser.
//
// One rule runs through all of it: the browser never decides the status. It
// prints what the server returned — `order.status` — and offers only the
// actions the server would accept for that status.

import {
  ORDER_STATUSES,
  isOpenOrder,
  orderStatusLabel,
  orderStatusTone,
  publicOrder,
  plural,
} from './tariffs.js'

// --- Badges -----------------------------------------------------------------

const TONE_BADGE = {
  success: 'border-buy/25 bg-buy/10 text-buy',
  warning: 'border-primary/30 bg-primary/10 text-primary',
  danger: 'border-sold/25 bg-sold/10 text-sold',
  muted: 'border-line bg-bg text-text-muted',
}

const TONE_DOT = {
  success: 'bg-buy',
  warning: 'bg-primary',
  danger: 'bg-sold',
  muted: 'bg-text-muted/50',
}

/** Classes of the small status pill: «Очікує оплату», «Оплачено»… */
export const statusBadgeClass = (status) => TONE_BADGE[orderStatusTone(status)] || TONE_BADGE.muted

/** Classes of the dot drawn beside the pill. */
export const statusDotClass = (status) => TONE_DOT[orderStatusTone(status)] || TONE_DOT.muted

/** The pill's own words, straight from the shared list. */
export { orderStatusLabel, orderStatusTone }

/** The same label for an order object — «Замовлення №MKT-100245 · Оплачено». */
export const orderStatusText = (order) => orderStatusLabel(order?.status)

/** «№MKT-100245» — how an order is named everywhere on the site. */
export const orderNumberLabel = (order) => (order?.number ? `№${order.number}` : '—')

// --- What the buyer is told -------------------------------------------------

const STATUS_HINTS = {
  awaiting_payment:
    'Перекажіть суму на реквізити нижче, прикріпіть квитанцію та надішліть її на перевірку — тариф активується після підтвердження адміністратором.',
  on_review:
    'Квитанцію отримано. Адміністратор перевіряє оплату: щойно переказ підтвердиться, тариф активується автоматично.',
  paid: 'Оплату підтверджено, тариф активовано — публікації та VIP/ТОП-розміщення вже на вашому акаунті.',
  rejected:
    'Оплату відхилено. Причина вказана в замовленні — перевірте суму та прикріпіть іншу квитанцію, замовлення можна надіслати повторно.',
  cancelled: 'Замовлення скасовано — нічого не списано. Створіть нове замовлення на сторінці тарифів.',
}

/** One sentence under the total: what happens next, in the buyer's words. */
export const statusHint = (status) => STATUS_HINTS[String(status || '')] || ''

// --- The four steps of the invoice page -------------------------------------
// created → receipt sent → under review → activated. They exist so the buyer
// can see WHERE the money is, not only what state the order is in.

export const ORDER_STEPS = [
  { id: 'created', label: 'Замовлення створено' },
  { id: 'sent', label: 'Квитанція надіслана' },
  { id: 'review', label: 'Перевірка оплати' },
  { id: 'done', label: 'Тариф активовано' },
]

/** Which step the order has reached: 0…4 (4 = everything done). */
export function orderStepIndex(order) {
  const status = String(order?.status || '')
  if (status === 'paid') return 4
  if (status === 'on_review') return 2
  if (status === 'rejected') return 1
  if (status === 'cancelled') return 0
  return order?.receiptId || order?.receiptSentAt ? 1 : 0
}

/**
 * The steps drawn on the invoice page: `done` steps behind, `current` one that
 * is happening right now. A rejected order stops on the receipt step, so the
 * buyer sees exactly where it turned back.
 */
export function orderStepsFor(order) {
  const reached = orderStepIndex(order)
  return ORDER_STEPS.map((step, index) => ({
    ...step,
    done: index < reached,
    current: index === reached,
  }))
}

// --- Which actions the server would accept ----------------------------------
// The pages ask these instead of comparing status strings themselves, so the
// invoice, the cabinet and the panel can never offer a button the server rejects.

/** The buyer may still attach a receipt and send it for review. */
export const canUploadReceipt = (order) =>
  ['awaiting_payment', 'rejected'].includes(String(order?.status || ''))

/** The buyer may top up the balance / transfer the money right now. */
export const canPayOrder = (order) =>
  ['awaiting_payment', 'rejected'].includes(String(order?.status || ''))

/** The panel may confirm: a receipt has been sent and nothing is credited yet. */
export const canConfirmOrder = (order) => String(order?.status || '') === 'on_review'

/** The panel may reject: everything except an already paid or cancelled order. */
export const canRejectOrder = (order) =>
  !['paid', 'cancelled'].includes(String(order?.status || ''))

/** The order still occupies the buyer's «Мої замовлення» as unfinished. */
export const isOrderOpen = (order) => isOpenOrder(order)

/** An order the owner has to look at — the panel's badge and its empty state. */
export const needsReview = (order) => String(order?.status || '') === 'on_review'

// --- Totals over a list of orders -------------------------------------------

/** Counts per status plus the money actually received — the panel's summary. */
export function orderTotals(orders = []) {
  const rows = (Array.isArray(orders) ? orders : []).map((row) => publicOrder(row) || row)
  const count = (status) => rows.filter((row) => String(row.status) === status).length
  const paidSum = rows
    .filter((row) => String(row.status) === 'paid')
    .reduce((sum, row) => sum + (Number(row.price) || 0), 0)

  return {
    all: rows.length,
    awaiting: count('awaiting_payment'),
    onReview: count('on_review'),
    paid: count('paid'),
    rejected: count('rejected'),
    cancelled: count('cancelled'),
    paidSum,
  }
}

/** «3 замовлення» — the counter line above a list. */
export const ordersCountLabel = (count) => {
  const n = Math.max(0, Math.round(Number(count) || 0))
  return `${n} ${plural(n, 'замовлення', 'замовлення', 'замовлень')}`
}

// --- Receipts ---------------------------------------------------------------
// The same limits the server enforces (server-tariff-routes.js): JPG, JPEG, PNG
// or PDF, up to 10 MB. Checked here first so a 40 MB photo is refused straight
// away instead of after a wasted upload.

export const RECEIPT_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.pdf']
export const RECEIPT_MAX_BYTES = 10 * 1024 * 1024
export const RECEIPT_MAX_LABEL = '10 МБ'
export const RECEIPT_ACCEPT = '.jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf'

/** «1,4 МБ» — a file size a person can read. */
export function receiptSizeLabel(bytes) {
  const size = Math.max(0, Number(bytes) || 0)
  if (size < 1024) return `${size} Б`
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} КБ`
  const mb = size / (1024 * 1024)
  return `${mb.toFixed(mb >= 10 ? 0 : 1).replace('.', ',').replace(',0', '')} МБ`
}

/** 'PDF' / 'Зображення' / 'Файл' — what is attached, in one word. */
export function receiptKindLabel(mimeType) {
  const mime = String(mimeType || '').toLowerCase()
  if (mime.includes('pdf')) return 'PDF'
  if (mime.startsWith('image/')) return 'Зображення'
  return 'Файл'
}

/** Whether a picture can be previewed inline — a PDF cannot. */
export const receiptIsImage = (mimeType) => String(mimeType || '').toLowerCase().startsWith('image/')

/**
 * `{ ok, error }` for a picked file — the browser-side half of the server's
 * check. The server checks again; this only spares the buyer a pointless upload.
 */
export function receiptFileCheck(file) {
  if (!file) return { ok: false, error: 'Оберіть файл квитанції' }

  const name = String(file.name || '').toLowerCase()
  const dot = name.lastIndexOf('.')
  const extension = dot >= 0 ? name.slice(dot) : ''
  if (!RECEIPT_EXTENSIONS.includes(extension)) {
    return { ok: false, error: 'Формат не підтримується. Прикріпіть JPG, JPEG, PNG або PDF' }
  }
  if (Number(file.size) > RECEIPT_MAX_BYTES) {
    return { ok: false, error: `Файл завеликий. Максимум ${RECEIPT_MAX_LABEL}` }
  }
  return { ok: true, error: '' }
}

/** «Квитанція додана» — what the uploader prints once a file is chosen. */
export const receiptReadyLabel = (receipt) =>
  receipt ? `Квитанція додана · ${receiptSizeLabel(receipt.size)}` : 'Квитанція не додана'

// --- The list of statuses, for filters --------------------------------------

/** Every status with its label — the admin filter chips read this. */
export const STATUS_FILTERS = [
  { id: '', label: 'Усі замовлення' },
  ...ORDER_STATUSES.map((status) => ({ id: status.id, label: status.label })),
]
