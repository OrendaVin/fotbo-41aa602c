// ── HAS THIS BANNER BEEN PAID FOR? — one verdict, every reader ─────────────
//
// The money question is asked by three very different places:
//
//   the storefront      may this strip be drawn at all?  (bannerVisibility)
//   the clock           may this banner be STARTED?       (bannerLifecycle —
//                       an unpaid advert is never activated on the advertiser's
//                       behalf, and never on the owner's either)
//   the panel           is anything standing in the way of the campaign?
//
// One answer, so the three can never disagree: the page cannot show what the
// clock refuses to start, and the card cannot claim «активний» about a banner the
// page has quietly dropped.
//
// WHY IT IS A MODULE OF ITS OWN (and not a function inside bannerVisibility.js,
// where it was born). The lifecycle engine needs this verdict, and the visibility
// module needs the lifecycle engine — one import pointed back at the other, and
// the two modules would initialise each other. Keeping the payment half in the
// middle is what lets both read it without a circle. `bannerVisibility.js`
// re-exports everything here, so no existing importer had to change.
//
// NO RULE OF ITS OWN. A banner that NAMES an order is judged by that order alone
// (`bannerOrderPaymentState`, the pipeline's own verdict); a banner that carries
// its own payment word is judged by it; a banner that names an order nobody can
// find is NOT shown — a missing receipt is not a receipt. A row with no payment
// fact at all is the panel-made case and is reported as «не зафіксовано», never
// as «оплачено».

import { BANNER_ORDER_COLLECTION, bannerOrderPaymentState } from './bannerOrder.js'

const text = (value) => (value == null ? '' : String(value).trim())

/** The other advertising pipeline's orders, read only to confirm a payment. */
export const AD_ORDERS_COLLECTION = 'adOrders'

/** Where the banner pipeline's own orders live. */
export const BANNER_ORDERS_COLLECTION = BANNER_ORDER_COLLECTION

/**
 * How the money stands for one banner.
 *
 * `blocked` is the only field a caller has to read; the rest is for the owner's
 * screens and for the checks, so a refusal can be explained in one sentence.
 */
export const BANNER_PAYMENT_STATE = {
  PAID: 'paid',
  REVIEW: 'review',
  UNPAID: 'unpaid',
  REJECTED: 'rejected',
  UNKNOWN: 'unknown',
  NO_RECORD: 'no-record',
}

const PAYMENT_LABELS = {
  [BANNER_PAYMENT_STATE.PAID]: 'Оплату підтверджено',
  [BANNER_PAYMENT_STATE.REVIEW]: 'Квитанція ще на перевірці',
  [BANNER_PAYMENT_STATE.UNPAID]: 'Оплату не підтверджено',
  [BANNER_PAYMENT_STATE.REJECTED]: 'Оплату відхилено',
  [BANNER_PAYMENT_STATE.UNKNOWN]: 'Замовлення оплати не знайдено',
  [BANNER_PAYMENT_STATE.NO_RECORD]: 'Оплату не зафіксовано в записі банера',
}

const PAYMENT_REASONS = {
  [BANNER_PAYMENT_STATE.REVIEW]: 'Квитанція ще на перевірці — банер вийде на сайт після підтвердження оплати.',
  [BANNER_PAYMENT_STATE.UNPAID]: 'Оплату не підтверджено — банер не показується, поки не надійдуть гроші.',
  [BANNER_PAYMENT_STATE.REJECTED]: 'Оплату відхилено — банер не показується.',
  [BANNER_PAYMENT_STATE.UNKNOWN]:
    'У банері вказано замовлення оплати, якого немає в базі — показати його не можна, поки оплата не підтверджена.',
}

const PAID_STORED = new Set(['paid', 'confirmed', 'success', 'succeeded', 'completed'])
const REVIEW_STORED = new Set(['review', 'pending', 'checking', 'claimed', 'on_review'])
const REJECTED_STORED = new Set(['rejected', 'cancelled', 'canceled', 'failed', 'refunded', 'declined'])
const UNPAID_STORED = new Set(['unpaid', 'new', 'created', 'awaiting_payment', 'pending_payment'])

/** A stored payment word → this module's vocabulary (or '' when unknown). */
export function paymentStateOfWord(value) {
  const word = text(value).toLowerCase()
  if (!word) return ''
  if (PAID_STORED.has(word)) return BANNER_PAYMENT_STATE.PAID
  if (REVIEW_STORED.has(word)) return BANNER_PAYMENT_STATE.REVIEW
  if (REJECTED_STORED.has(word)) return BANNER_PAYMENT_STATE.REJECTED
  if (UNPAID_STORED.has(word)) return BANNER_PAYMENT_STATE.UNPAID
  return ''
}

/** The order a banner points at — by the banner's pointer, or the order's own. */
export function orderOfBanner(row = {}, { orders = [], adOrders = [] } = {}) {
  const ref = text(row.orderId || row.bannerOrderId || row.paymentId)
  const bannerId = text(row.id)
  const pools = [
    { list: Array.isArray(orders) ? orders : [], kind: 'banner' },
    { list: Array.isArray(adOrders) ? adOrders : [], kind: 'ad' },
  ]
  for (const pool of pools) {
    const found = pool.list.find((order) => {
      if (!order || typeof order !== 'object') return false
      if (ref) {
        const keys = [order.id, order.orderNumber, order.number]
        if (keys.some((key) => text(key) && text(key) === ref)) return true
      }
      return Boolean(bannerId) && text(order.bannerId) === bannerId
    })
    if (found) return { order: found, kind: pool.kind }
  }
  return null
}

/**
 * The payment verdict for one banner.
 *
 * Returns `{ state, blocked, label, reason, orderId, order }` — `order` is the
 * row that decided it, so a screen can open it without a second lookup.
 */
export function bannerPaymentVerdict(row = {}, { orders = [], adOrders = [] } = {}) {
  const banner = row && typeof row === 'object' ? row : {}
  const linked = orderOfBanner(banner, { orders, adOrders })
  const orderRef = text(banner.orderId || banner.bannerOrderId || banner.paymentId)

  let state = ''
  let order = null

  if (linked) {
    order = linked.order
    state =
      linked.kind === 'banner'
        ? bannerOrderPaymentState(linked.order)
        : paymentStateOfWord(linked.order?.paymentStatus) ||
          (text(linked.order?.paidAt) ? BANNER_PAYMENT_STATE.PAID : BANNER_PAYMENT_STATE.UNPAID)
    // An order that was cancelled or rejected says so with its own word.
    if (linked.kind === 'banner' && text(linked.order?.status) === 'cancelled') {
      state = BANNER_PAYMENT_STATE.REJECTED
    }
  } else {
    const stored = paymentStateOfWord(banner.paymentStatus)
    if (stored) state = stored
    else if (banner.paid === true || text(banner.paidAt)) state = BANNER_PAYMENT_STATE.PAID
    else if (banner.paid === false) state = BANNER_PAYMENT_STATE.UNPAID
    else if (orderRef) state = BANNER_PAYMENT_STATE.UNKNOWN
    else state = BANNER_PAYMENT_STATE.NO_RECORD
  }

  // `no-record` is «this row knows nothing about money» — it is not a claim that
  // the banner was paid, and it does not block a banner the gate published.
  const blocked = state !== BANNER_PAYMENT_STATE.PAID && state !== BANNER_PAYMENT_STATE.NO_RECORD

  return {
    state,
    blocked,
    label: PAYMENT_LABELS[state] || '',
    reason: PAYMENT_REASONS[state] || '',
    orderId: text(order?.id) || orderRef,
    order: order || null,
  }
}

export default bannerPaymentVerdict
