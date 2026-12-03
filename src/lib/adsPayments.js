// ── РЕКЛАМА › Оплати та квитанції: one screen for every advertising payment ──
//
// The site already sells six advertising services through TWO payment
// instruments, and this module treats them as what they are — money that has to
// arrive and be checked:
//
//   `paymentRequests`  the card-transfer queue (server.js). VIP, ТОП, підняття
//                      and виділення bought with a card land here as `promotion`;
//                      «Банери на сайті» as `banner`; a single paid placement
//                      bought on «Тарифи та просування» as `tariff` + a
//                      `tariffPurchases` row of kind «service».
//   `bannerOrders`     the Тов-баннер order (server-product-banner-orders.js),
//                      which carries its own payment state, its own number and
//                      its own slip.
//
// WHY A DERIVATION AND NOT A PAYMENT COLLECTION. A second list of payments would
// be a second truth: the moment the owner confirmed a transfer in one place, the
// other would still say «не оплачено». So a payment row is COMPOSED, at the
// moment it is asked for, from the row the purchase already wrote — and the only
// thing this feature stores is the journal of its own decisions
// (`adsPaymentEvents`, append-only, see server-ads-payments.js).
//
// ONE PURCHASE, ONE ROW. The two instruments never describe the same purchase:
// a card transfer exists as a request and produces its promotion/placement only
// WHEN CONFIRMED, and a Тов-баннер purchase exists only as an order. Nothing is
// listed twice, and `paymentIdOf()` gives every row an id that is stable across
// reloads — the journal is filed under it.
//
// THE STATUS IS READ FROM THE CLOCK AND THE DECISION, never guessed: a request
// that is `pending` waits for the money, `claimed` waits for the owner, and a
// Тов-баннер order is `claimed` exactly when its buyer said «я оплатив(ла)».
// Confirming is what turns either of them into `confirmed` — and that happens in
// the engine that owns the purchase, never here.
//
// Pure: no fetch, no db handle, no React. The server composes with
// `deriveAdPayments(db)` and the panel prints the answer.

import {
  BANNER_ORDER_STATUS_LABELS,
  bannerOrderPaymentState,
  bannerOrderSummary,
} from './bannerOrder.js'
import { MY_AD_SERVICES } from './myAds.js'
import { PAYMENT_STATUSES, paymentMethodById, paymentStatus } from './payments.js'
import { formatKyivDateTime } from './productBanner.js'
import { priceLabel } from './promotionPricing.js'

export const ADS_PAYMENTS_TIMEZONE = 'Europe/Kyiv'

const str = (value, fallback = '') =>
  value == null ? fallback : String(value).trim() || fallback
const num = (value) => Math.max(0, Math.round(Number(value) || 0))
const rows = (value) => (Array.isArray(value) ? value : [])
const iso = (value) => str(value)

// ---------------------------------------------------------------------------
// The six services — named exactly as «Моя реклама» names them
// ---------------------------------------------------------------------------

const SERVICE_BY_KEY = Object.fromEntries(MY_AD_SERVICES.map((service) => [service.key, service]))

/** The services a payment can belong to, in the order the panel lists them. */
export const AD_PAYMENT_SERVICES = MY_AD_SERVICES.map((service) => ({
  key: service.key,
  label: service.label,
  short: service.short,
}))

export const adPaymentServiceLabel = (key) =>
  SERVICE_BY_KEY[str(key)]?.label || 'Рекламна послуга'

export const adPaymentServiceShort = (key) =>
  SERVICE_BY_KEY[str(key)]?.short || adPaymentServiceLabel(key)

/**
 * A placement id (old purchases) and a service id (purchases on the tariffs
 * page) → the six keys above. `listing` is an EXTRA PUBLICATION, not an
 * advertisement, so it maps to nothing and never enters this list.
 */
const PLACEMENT_TO_SERVICE = {
  vip: 'vip',
  top: 'top',
  bump: 'bump',
  row: 'bump',
  highlight: 'highlight',
  category: 'highlight',
  site_banner: 'site_banner',
  banner: 'site_banner',
  tv_banner: 'product_banner',
  product_banner: 'product_banner',
}

// ---------------------------------------------------------------------------
// The two axes of a payment, in the words the panel already uses
// ---------------------------------------------------------------------------

/** The five states of a transfer, exactly as src/lib/payments.js names them. */
export const AD_PAYMENT_STATUSES = ['pending', 'claimed', 'confirmed', 'rejected', 'cancelled']

export const AD_PAYMENT_STATUS_LABELS = Object.fromEntries(
  AD_PAYMENT_STATUSES.map((status) => [status, PAYMENT_STATUSES[status]?.label || status]),
)

export const adPaymentStatusLabel = (status) => paymentStatus(status).label
export const adPaymentStatusTone = (status) => paymentStatus(status).tone
export const adPaymentStatusHint = (status) => paymentStatus(status).hint

/** Is this a payment the owner still has to decide about? */
export const adPaymentIsOpen = (payment) =>
  ['pending', 'claimed'].includes(str(payment?.status))

/** The short list the filters offer — «Усі» is added by the screen. */
export const AD_PAYMENT_STATUS_FILTERS = ['pending', 'claimed', 'confirmed', 'rejected', 'cancelled']

// ---------------------------------------------------------------------------
// Identifiers
// ---------------------------------------------------------------------------

export const AD_PAYMENT_SOURCE = {
  bannerOrder: 'banner_order',
  paymentRequest: 'payment_request',
}

const BANNER_PREFIX = 'pb'
const REQUEST_PREFIX = 'pr'

/** `pb:<order id>` or `pr:<request id>` — stable, unique, journal-friendly. */
export const paymentIdOf = (source, recordId) =>
  `${source === AD_PAYMENT_SOURCE.bannerOrder ? BANNER_PREFIX : REQUEST_PREFIX}:${str(recordId)}`

export function parsePaymentId(value) {
  const [prefix, ...rest] = str(value).split(':')
  const recordId = rest.join(':')
  if (!recordId) return null
  if (prefix === BANNER_PREFIX) return { source: AD_PAYMENT_SOURCE.bannerOrder, recordId }
  if (prefix === REQUEST_PREFIX) return { source: AD_PAYMENT_SOURCE.paymentRequest, recordId }
  return null
}

// ---------------------------------------------------------------------------
// Kyiv days — the owner filters «з 1 по 7 листопада», not by UTC instants
// ---------------------------------------------------------------------------

const KYIV_DAY = new Intl.DateTimeFormat('en-CA', {
  timeZone: ADS_PAYMENTS_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

/** «2026-11-26» — the Kyiv calendar day of an instant, '' when there is none. */
export function kyivDay(value) {
  const raw = str(value)
  if (!raw) return ''
  const time = new Date(raw).getTime()
  if (!Number.isFinite(time)) return ''
  return KYIV_DAY.format(new Date(time))
}

/** A date-only filter value («2026-11-26») as the Kyiv day it means. */
const filterDay = (value) => {
  const raw = str(value)
  if (!raw) return ''
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(raw)
  return dateOnly ? raw : kyivDay(raw)
}

// ---------------------------------------------------------------------------
// One row from each instrument
// ---------------------------------------------------------------------------

/** How a payment request's own state reads as a payment state. */
const REQUEST_STATUS = {
  pending: 'pending',
  claimed: 'claimed',
  confirmed: 'confirmed',
  rejected: 'rejected',
  cancelled: 'cancelled',
}

/** How a Тов-баннер order's payment half reads as a payment state. */
const BANNER_PAYMENT_STATUS = {
  unpaid: 'pending',
  review: 'claimed',
  paid: 'confirmed',
  rejected: 'rejected',
}

/** The slip of an order: the file facts the panel needs, or nothing. */
function receiptOfRow(row) {
  if (!row) return null
  const mimeType = str(row.mimeType)
  return {
    id: str(row.id),
    name: str(row.originalName, 'Квитанція'),
    // Where the file really sits. Never printed on a screen — the panel opens it
    // through the guarded `/api/admin/ads-payments/:id/receipt` door.
    fileName: str(row.fileName),
    mimeType,
    size: num(row.size),
    uploadedAt: iso(row.uploadedAt),
    uploadedAtLabel: formatKyivDateTime(row.uploadedAt),
    kind: mimeType.includes('pdf') ? 'pdf' : 'image',
    status: str(row.status),
  }
}

/** The slip of a card payment: an uploaded file the buyer attached to it. */
const RECEIPT_MIME_BY_EXT = {
  pdf: 'application/pdf',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
}

function receiptOfUrl(url) {
  const raw = str(url)
  if (!raw) return null
  const name = raw.split('/').filter(Boolean).pop() || 'Квитанція'
  // The file's OWN format, read from the name the uploader kept. A slip that is
  // a PNG must be served as `image/png` and not as a JPEG: the owner's desk
  // opens it through a guarded door that answers with exactly this type, and a
  // wrong one turns a readable slip into a download (or into nothing).
  const ext = (name.split('.').pop() || '').toLowerCase()
  const mimeType = RECEIPT_MIME_BY_EXT[ext] || 'image/jpeg'
  const isPdf = mimeType === 'application/pdf'
  return {
    id: '',
    name,
    mimeType,
    size: 0,
    uploadedAt: '',
    uploadedAtLabel: '',
    kind: isPdf ? 'pdf' : 'image',
    status: '',
    url: raw,
  }
}

/**
 * One Тов-баннер order → one payment row.
 *
 * Every value comes from `bannerOrderSummary()`, the one function the buyer's
 * page, the order queue and the cabinet already print with, so this screen can
 * never state a different amount or a different window than the order itself.
 */
function bannerOrderPayment(raw, { now, receiptsById }) {
  const order = bannerOrderSummary(raw, now)
  if (!order.id) return null

  const stored = str(raw?.status)
  const status =
    stored === 'cancelled'
      ? 'cancelled'
      : BANNER_PAYMENT_STATUS[order.paymentState] || 'pending'

  return {
    id: paymentIdOf(AD_PAYMENT_SOURCE.bannerOrder, order.id),
    source: AD_PAYMENT_SOURCE.bannerOrder,
    recordId: order.id,

    orderNumber: order.orderNumber,
    reference: '',
    serviceKey: 'product_banner',
    serviceLabel: adPaymentServiceLabel('product_banner'),
    serviceShort: adPaymentServiceShort('product_banner'),

    customerName: order.customerName,
    companyName: '',
    phone: order.phone,
    email: order.email,
    userId: order.userId,
    isGuest: !order.userId,

    itemTitle: order.customerName ? `Тов-баннер · ${order.customerName}` : 'Тов-баннер',
    targetUrl: order.targetUrl,

    createdAt: order.createdAt,
    createdAtLabel: order.createdAtLabel,

    termDays: order.termDays,
    termLabel: order.termLabel,
    basePrice: order.basePrice,
    basePriceLabel: order.basePriceLabel,
    discountAmount: order.discountAmount,
    discountLabel: order.discountLabel,
    hasDiscount: order.hasDiscount,
    amount: order.totalPrice,
    amountLabel: order.totalPriceLabel,
    paidAmount: status === 'confirmed' ? order.totalPrice : 0,
    paidAmountLabel: priceLabel(status === 'confirmed' ? order.totalPrice : 0),

    method: order.paidAt ? str(raw?.paymentMethod, 'card') : str(raw?.paymentMethod, 'card'),
    methodLabel: paymentMethodById(raw?.paymentMethod || 'card').label,

    status,
    statusLabel: adPaymentStatusLabel(status),
    statusTone: adPaymentStatusTone(status),
    statusHint: adPaymentStatusHint(status),

    submittedAt: order.claim?.at || '',
    submittedAtLabel: order.claim?.at ? formatKyivDateTime(order.claim.at) : '',
    paidAt: order.paidAt,
    paidAtLabel: order.paidAtLabel,

    receipt: receiptsById.get(str(order.receiptId)) || null,

    // Both halves of the order's own story: the money, and the placement.
    placementStatus: order.status,
    placementLabel: BANNER_ORDER_STATUS_LABELS[order.status] || '',
    startsAt: order.startsAt,
    startsAtLabel: order.startsAtLabel,
    endsAt: order.endsAt,
    endsAtLabel: order.endsAtLabel,

    note: order.rejectReason || order.adminNote || '',
  }
}

/**
 * One card payment → one payment row.
 *
 * A `tariff` request that carries a PACKAGE of publications is not an
 * advertisement and is left out: it belongs to «Тарифи», where it is already
 * visible. A `tariff` request that carries ONE paid placement (a `service`
 * purchase of VIP, ТОП or виділення) IS an advertisement and is listed here.
 */
function requestPayment(raw, { promotionsByRequest, purchasesById }) {
  const record = raw || {}
  const id = str(record.id)
  if (!id) return null

  const kind = str(record.kind)
  const purchase =
    kind === 'tariff'
      ? purchasesById.get(str(record.purchaseId || record.refId)) || null
      : null

  if (kind === 'tariff' && (!purchase || str(purchase.kind) !== 'service')) return null

  const serviceKey =
    kind === 'banner'
      ? 'site_banner'
      : kind === 'tariff'
        ? PLACEMENT_TO_SERVICE[str(purchase?.serviceId) || str(record.serviceId)] || ''
        : PLACEMENT_TO_SERVICE[str(record.tier) || str(record.placement) || str(record.meta?.placement)] ||
          PLACEMENT_TO_SERVICE[str(record.meta?.tier)] ||
          ''

  if (!serviceKey) return null

  const promotion = promotionsByRequest.get(id) || null
  const status = REQUEST_STATUS[str(record.status)] || 'pending'

  const snapshot = record.priceSnapshot || record.meta?.priceSnapshot || null
  const discountAmount = num(
    record.discountAmount ?? snapshot?.discountAmount ?? 0,
  )
  const amount = num(record.amount)
  const basePrice = num(record.basePrice ?? snapshot?.basePrice ?? amount + discountAmount)

  const method = str(record.paymentMethod, 'card')
  const decidedAt = iso(record.decidedAt)

  return {
    id: paymentIdOf(AD_PAYMENT_SOURCE.paymentRequest, id),
    source: AD_PAYMENT_SOURCE.paymentRequest,
    recordId: id,

    orderNumber: str(record.orderNumber || record.number || record.reference),
    reference: str(record.reference),
    serviceKey,
    serviceLabel: adPaymentServiceLabel(serviceKey),
    serviceShort: adPaymentServiceShort(serviceKey),

    customerName: str(record.userName || record.customerName),
    companyName: '',
    phone: str(record.phone),
    email: str(record.userEmail || record.email),
    userId: str(record.userId),
    isGuest: false,

    itemTitle: str(record.title || record.meta?.productTitle || purchase?.itemLabel, adPaymentServiceLabel(serviceKey)),
    targetUrl: str(record.meta?.linkUrl),

    createdAt: iso(record.createdAt),
    createdAtLabel: formatKyivDateTime(record.createdAt),

    termDays: num(record.durationDays ?? record.meta?.days ?? record.days),
    termLabel: promotion?.days ? `${promotion.days} днів` : '',
    basePrice,
    basePriceLabel: priceLabel(basePrice),
    discountAmount,
    discountLabel: priceLabel(discountAmount),
    hasDiscount: discountAmount > 0,
    amount,
    amountLabel: priceLabel(amount),
    paidAmount: status === 'confirmed' ? amount : 0,
    paidAmountLabel: priceLabel(status === 'confirmed' ? amount : 0),

    method,
    methodLabel: paymentMethodById(method).label,

    status,
    statusLabel: adPaymentStatusLabel(status),
    statusTone: adPaymentStatusTone(status),
    statusHint: adPaymentStatusHint(status),

    submittedAt: iso(record.claimedAt),
    submittedAtLabel: record.claimedAt ? formatKyivDateTime(record.claimedAt) : '',
    paidAt: status === 'confirmed' ? decidedAt : '',
    paidAtLabel: status === 'confirmed' ? formatKyivDateTime(decidedAt) : '',

    receipt: receiptOfUrl(record.receiptUrl || record.meta?.receiptUrl),

    placementStatus: str(record.status),
    placementLabel: '',
    startsAt: iso(promotion?.startAt),
    startsAtLabel: promotion?.startAt ? formatKyivDateTime(promotion.startAt) : '',
    endsAt: iso(promotion?.endAt),
    endsAtLabel: promotion?.endAt ? formatKyivDateTime(promotion.endAt) : '',

    note: str(record.note || record.rejectReason),
  }
}

// ---------------------------------------------------------------------------
// The list
// ---------------------------------------------------------------------------

/** Newest first: the payment date when there is one, otherwise the order date. */
const sortKeyOf = (payment) => str(payment.paidAt) || str(payment.createdAt)

/**
 * Every advertising payment of the site, one row per purchase.
 *
 * `source` is the whole db (the same object the routes read). Passing a slice
 * (`{ paymentRequests, bannerOrders, orderReceipts, promotions, tariffPurchases }`)
 * is enough — a missing collection is simply empty.
 */
export function deriveAdPayments(source = {}, { now = Date.now() } = {}) {
  const db = source || {}
  const receiptsById = new Map(
    rows(db.orderReceipts)
      .map((row) => [str(row.id), receiptOfRow(row)])
      .filter(([id]) => id),
  )
  const purchasesById = new Map(
    rows(db.tariffPurchases).map((row) => [str(row.id), row]),
  )
  const promotionsByRequest = new Map()
  for (const promotion of rows(db.promotions)) {
    const requestId = str(promotion.paymentRequestId)
    if (requestId && !promotionsByRequest.has(requestId)) {
      promotionsByRequest.set(requestId, promotion)
    }
  }

  const payments = []

  for (const row of rows(db.bannerOrders)) {
    const payment = bannerOrderPayment(row, { now, receiptsById })
    if (payment) payments.push(payment)
  }
  for (const row of rows(db.paymentRequests)) {
    const payment = requestPayment(row, { promotionsByRequest, purchasesById })
    if (payment) payments.push(payment)
  }

  // One id, one row: if a hand-edited database ever holds the same purchase
  // twice, the newest read wins instead of printing it two times.
  const unique = new Map()
  for (const payment of payments) unique.set(payment.id, payment)

  return [...unique.values()].sort((a, b) => sortKeyOf(b).localeCompare(sortKeyOf(a)))
}

/** The numbers the strip above the table prints. */
export function summarizeAdPayments(payments = []) {
  const list = Array.isArray(payments) ? payments : []
  const byStatus = Object.fromEntries(AD_PAYMENT_STATUSES.map((status) => [status, 0]))
  let confirmedAmount = 0
  let openAmount = 0

  for (const payment of list) {
    const status = AD_PAYMENT_STATUSES.includes(str(payment?.status)) ? payment.status : 'pending'
    byStatus[status] += 1
    if (status === 'confirmed') confirmedAmount += num(payment.paidAmount)
    if (status === 'pending' || status === 'claimed') openAmount += num(payment.amount)
  }

  return {
    total: list.length,
    byStatus,
    open: byStatus.pending + byStatus.claimed,
    needsDecision: byStatus.claimed,
    confirmed: byStatus.confirmed,
    rejected: byStatus.rejected,
    cancelled: byStatus.cancelled,
    confirmedAmount,
    confirmedAmountLabel: priceLabel(confirmedAmount),
    openAmount,
    openAmountLabel: priceLabel(openAmount),
  }
}

/** Which services and states the list actually contains — the filter's own data. */
export function adPaymentFacets(payments = []) {
  const list = Array.isArray(payments) ? payments : []
  const services = new Map()
  const statuses = new Map()

  for (const payment of list) {
    const service = str(payment?.serviceKey)
    if (service) services.set(service, (services.get(service) || 0) + 1)
    const status = str(payment?.status)
    if (status) statuses.set(status, (statuses.get(status) || 0) + 1)
  }

  return {
    services: AD_PAYMENT_SERVICES.filter((service) => services.has(service.key)).map((service) => ({
      ...service,
      count: services.get(service.key) || 0,
    })),
    statuses: AD_PAYMENT_STATUS_FILTERS.map((status) => ({
      key: status,
      label: adPaymentStatusLabel(status),
      count: statuses.get(status) || 0,
    })),
  }
}

// ---------------------------------------------------------------------------
// Search and filters — one implementation for the table and the counters
// ---------------------------------------------------------------------------

const digits = (value) => str(value).replace(/\D/g, '')

/** Phone numbers are compared as digits, so «050» finds «+380 50 …». */
const phoneMatches = (stored, wanted) => {
  const have = digits(stored)
  if (!have || !wanted) return false
  return have.endsWith(wanted) || wanted.endsWith(have) || have.includes(wanted)
}

const numberMatches = (payment, wanted) => {
  const haystack = [payment.orderNumber, payment.reference, payment.id].map((value) =>
    str(value).toLowerCase(),
  )
  const plain = wanted.replace(/[\s№]/g, '')
  return haystack.some((value) => value && value.replace(/[\s№]/g, '').includes(plain))
}

/**
 * What the owner typed, applied to one payment. Order number, reference,
 * customer, company, phone and e-mail — the things he can read off a bank
 * statement or hear on the phone.
 */
export function adPaymentMatches(payment, query = '') {
  const wanted = str(query).toLowerCase()
  if (!wanted) return true

  if (numberMatches(payment, wanted)) return true

  const text = [payment.customerName, payment.companyName, payment.email, payment.itemTitle]
    .map((value) => str(value).toLowerCase())
    .filter(Boolean)
  if (text.some((value) => value.includes(wanted))) return true

  const wantedDigits = digits(wanted)
  if (wantedDigits.length >= 3 && phoneMatches(payment.phone, wantedDigits)) return true

  return false
}

/**
 * The list a screen shows. A payment is dated by the day the money arrived when
 * there is one, otherwise by the day it was ordered — so «з 1 по 7 листопада»
 * means the same thing to the owner and to the table he is reading.
 */
export function filterAdPayments(payments = [], query = {}) {
  const list = Array.isArray(payments) ? payments : []
  const q = str(query.q ?? query.search ?? '')
  const service = str(query.service)
  const status = str(query.status)
  const from = filterDay(query.from)
  const to = filterDay(query.to)

  return list.filter((payment) => {
    if (service && service !== 'all' && str(payment.serviceKey) !== service) return false
    if (status && status !== 'all') {
      if (status === 'open') {
        if (!adPaymentIsOpen(payment)) return false
      } else if (str(payment.status) !== status) return false
    }
    if (from || to) {
      const day = kyivDay(sortKeyOf(payment))
      if (!day) return false
      if (from && day < from) return false
      if (to && day > to) return false
    }
    return adPaymentMatches(payment, q)
  })
}

/** The same row, found by its payment id — or null. */
export const findAdPayment = (payments, id) =>
  (Array.isArray(payments) ? payments : []).find((payment) => payment.id === str(id)) || null

// ---------------------------------------------------------------------------
// The history of one payment — three sources, one timeline
// ---------------------------------------------------------------------------

/** The journal this feature writes lives here; the routes append to it. */
export const ADS_PAYMENT_EVENT_COLLECTION = 'adsPaymentEvents'

/** The owner's own word for a step of a payment. */
export const AD_PAYMENT_EVENT_LABELS = {
  confirmed: 'Оплату підтверджено',
  rejected: 'Оплату відхилено',
  cancelled: 'Платіж скасовано',
  created: 'Платіж створено',
  claimed: 'Покупець позначив оплату',
  receipt: 'Покупець прикріпив квитанцію',
  paid: 'Оплату підтверджено, розміщення активовано',
  paused: 'Показ призупинено',
  resumed: 'Показ відновлено',
  disabled: 'Розміщення вимкнено',
  expired: 'Термін показу минув',
}

const ACTOR_LABELS = {
  admin: 'ви',
  buyer: 'покупець',
  user: 'покупець',
  guest: 'покупець',
  system: 'система',
}

const line = ({ id = '', at, label, actor = 'system', note = '', status = '' }) => ({
  id: str(id) || `${str(at)}-${str(label)}`,
  at: iso(at),
  atLabel: formatKyivDateTime(at),
  label: str(label, 'Зміна'),
  actorLabel: ACTOR_LABELS[str(actor)] || str(actor),
  actor: str(actor, 'system'),
  note: str(note),
  status: str(status),
})

/**
 * Everything that ever happened to one payment, newest first: the journal this
 * section wrote, plus the story the purchase itself kept — a Тов-баннер order's
 * own `history` lines and its `adOrderEvents` rows, a card payment's creation,
 * the buyer's «я переплатив(ла)» and the owner's decision.
 *
 * Nothing is rewritten: an append-only log plus stored fields, read again.
 */
export function adPaymentHistory(db, payment, { now = Date.now() } = {}) {
  const record = payment || {}
  const events = []

  if (record.source === AD_PAYMENT_SOURCE.bannerOrder) {
    const raw = rows(db?.bannerOrders).find((row) => str(row.id) === str(record.recordId))
    const order = raw ? bannerOrderSummary(raw, now) : null

    for (const row of rows(db?.adOrderEvents)) {
      if (str(row.orderId) !== str(record.recordId)) continue
      events.push(
        line({
          id: row.id,
          at: row.at,
          label: AD_PAYMENT_EVENT_LABELS[str(row.action)] || 'Зміна замовлення',
          actor: row.actor,
          note: row.note,
          status: row.toStatus,
        }),
      )
    }
    for (const [index, row] of rows(order?.history).entries()) {
      events.push(
        line({
          id: `history-${index}-${row.at}`,
          at: row.at,
          label: row.label || AD_PAYMENT_EVENT_LABELS[str(row.type)] || 'Зміна',
          actor: row.by,
          note: row.note,
          status: row.type,
        }),
      )
    }
  } else {
    const raw = rows(db?.paymentRequests).find((row) => str(row.id) === str(record.recordId))
    if (raw) {
      if (raw.createdAt) {
        events.push(
          line({
            id: `${raw.id}-created`,
            at: raw.createdAt,
            label: AD_PAYMENT_EVENT_LABELS.created,
            actor: raw.userId ? 'user' : 'system',
            status: 'pending',
          }),
        )
      }
      if (raw.claimedAt) {
        events.push(
          line({
            id: `${raw.id}-claimed`,
            at: raw.claimedAt,
            label: AD_PAYMENT_EVENT_LABELS.claimed,
            actor: 'buyer',
            status: 'claimed',
          }),
        )
      }
      if (raw.decidedAt) {
        events.push(
          line({
            id: `${raw.id}-decided`,
            at: raw.decidedAt,
            label:
              AD_PAYMENT_EVENT_LABELS[str(raw.status)] ||
              adPaymentStatusLabel(raw.status),
            actor: raw.decidedBy,
            note: raw.note,
            status: str(raw.status),
          }),
        )
      }
    }
  }

  for (const row of rows(db?.[ADS_PAYMENT_EVENT_COLLECTION])) {
    if (str(row.paymentId) !== str(record.id)) continue
    events.push(
      line({
        id: row.id,
        at: row.at,
        label:
          AD_PAYMENT_EVENT_LABELS[str(row.action)] ||
          adPaymentStatusLabel(row.toStatus),
        actor: row.actor,
        note: row.reason || row.note,
        status: row.toStatus,
      }),
    )
  }

  // The same moment reported by both the purchase and this journal is one line.
  const seen = new Set()
  return events
    .filter((event) => {
      const key = `${event.at}|${event.label}|${event.note}`
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
    .sort((a, b) => String(b.at).localeCompare(String(a.at)))
}

// ---------------------------------------------------------------------------
// The answer the panel reads
// ---------------------------------------------------------------------------

/**
 * The whole screen from one read: the filtered rows, the numbers above them and
 * the facets the filters offer. Composed here so a panel never adds up money in
 * the browser, and a test can assert exactly what the owner will see.
 */
export function adsPaymentsPayload(db, query = {}) {
  const all = deriveAdPayments(db)
  const payments = filterAdPayments(all, query)
  return {
    now: new Date().toISOString(),
    timezone: ADS_PAYMENTS_TIMEZONE,
    payments,
    summary: summarizeAdPayments(payments),
    totals: summarizeAdPayments(all),
    facets: adPaymentFacets(all),
  }
}
