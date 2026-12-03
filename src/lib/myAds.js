// ── «Моя реклама»: every advertising order of ONE account, in one list ──────
//
// THE ORDERS ALREADY EXIST. This module does not create, move or activate
// anything — it READS the rows the site already writes and puts them into one
// shape a cabinet can print:
//
//   bannerOrders          «Тов-баннер» — the strip on a listing page, with its
//                         own number (TBN-100001) and its own paid window;
//   promotions            VIP / ТОП / підняття / виділення that are switched on
//                         (paid from the balance, or confirmed by the owner);
//   paymentRequests       the same purchases still waiting for the money;
//   tariffPurchases       a single service bought from the older price dialog;
//   promotionAllocations  a VIP/ТОП slot that came inside a package;
//   bannerRequests        a «Банери на сайті» campaign that never got an invoice.
//
// WHY A DERIVATION AND NOT A NEW COLLECTION. A second list of advertising orders
// would be a second truth: a payment confirmed in the panel would have to be
// copied into it, a term that ran out would have to be cleared in it, and the
// day the two disagreed nobody could say which one charged the money. So the
// feed is composed from the rows themselves, at the moment it is asked for, and
// every status is read against the CLOCK — a paid window that ended an hour ago
// is «Завершено» without anybody writing that down.
//
// ONE ORDER, ONE ROW. The same purchase is often written twice on purpose (a
// payment request becomes a promotion row when it is confirmed; a package slot
// becomes an allocation AND a promotion row). The rules below keep exactly one
// row per order, and they are the only place that decides it:
//
//   • a payment request whose id is already carried by a promotion row
//     (`paymentRequestId`) is NOT a second order — it is the same one;
//   • an allocation that a promotion row points at (`allocationId`) is NOT a
//     second order either;
//   • a paid `tariffPurchases` row is matched one-to-one to the promotion row it
//     produced (same listing, same amount, same day) and dropped, so the legacy
//     dialog and the new sheet never show the same purchase twice.
//
// WHAT THIS FILE DOES NOT DO: it never decides that a placement is live. «Live»
// is a date range (see src/lib/promotions.js and src/lib/bannerOrder.js), and
// «paid» is a decision of the owner in the panel. A screen may only print what
// is derived here.
//
// The module is PURE: no fetch, no React, no fs. The server composes the feed
// with `deriveMyAds()` (server-my-ads.js), and the cabinet prints the answer.

import { bannerOrderPaymentState, bannerOrderStatus, normalizeBannerOrder } from './bannerOrder.js'
import { formatKyivDateTime } from './productBanner.js'
import { PRICING_SERVICES, priceLabel } from './promotionPricing.js'
import { durationLabel } from './promotions.js'
import { safeHref } from './adBanners.js'

export const MY_ADS_TIMEZONE = 'Europe/Kyiv'

/** Where an unpaid order is actually paid — the cabinet's card-payment screen:
 *  the card, the reference code and «Я переказав(ла)» live there, and opening it
 *  never opens a second invoice. */
export const MY_ADS_PAY_PATH = '/account/payments'

const DAY = 24 * 60 * 60 * 1000

// ---------------------------------------------------------------------------
// The six advertising services
// ---------------------------------------------------------------------------

/**
 * `tv_banner` is the code the price list uses for the тов-баннер; an advertising
 * ORDER calls that same service `product_banner` (see the order shape below).
 * This is the one place the two names are mapped.
 */
const PRICING_CODE = { product_banner: 'tv_banner' }

const SERVICE_TITLES = {
  vip: 'VIP-об’явлення',
  top: 'ТОП-об’явлення',
  bump: 'Підняття об’явлення',
  highlight: 'Виділення об’явлення',
  site_banner: 'Банери на сайті',
  product_banner: 'Тов-баннер',
}

const SERVICE_SHORT = {
  vip: 'VIP',
  top: 'ТОП',
  bump: 'Підняття',
  highlight: 'Виділення',
  site_banner: 'Банери',
  product_banner: 'Тов-баннер',
}

/** The prefix of a display number for an order that was never given one by the
 *  server (a placement, an old campaign). Stable, because it is cut from the id. */
const SERVICE_PREFIX = {
  vip: 'VIP',
  top: 'TOP',
  bump: 'BMP',
  highlight: 'HLT',
  site_banner: 'BNR',
  product_banner: 'TBN',
}

export const MY_AD_SERVICE_KEYS = [
  'vip',
  'top',
  'bump',
  'highlight',
  'site_banner',
  'product_banner',
]

/** The label the price list gives a service, so the cabinet and the panel call
 *  one thing by one name. Falls back to the words above if the price list has
 *  no row (a service switched off is still a service that was bought). */
function serviceTitle(type) {
  const code = PRICING_CODE[type] || type
  const row = PRICING_SERVICES.find((service) => service.code === code)
  return SERVICE_TITLES[type] || row?.label || 'Рекламна послуга'
}

export const MY_AD_SERVICES = MY_AD_SERVICE_KEYS.map((key) => ({
  key,
  label: serviceTitle(key),
  short: SERVICE_SHORT[key] || serviceTitle(key),
}))

// ---------------------------------------------------------------------------
// Payment and placement: two answers, never one flag
// ---------------------------------------------------------------------------

export const MY_AD_PAYMENT_STATUSES = ['unpaid', 'review', 'paid', 'rejected', 'cancelled']

export const MY_AD_PAYMENT_LABELS = {
  unpaid: 'Очікує оплати',
  review: 'На перевірці',
  paid: 'Оплачено',
  rejected: 'Відхилено',
  cancelled: 'Скасовано',
}

export const MY_AD_PLACEMENT_STATUSES = [
  'none',
  'scheduled',
  'active',
  // The owner stopped the display (призупинено) or took the placement off the
  // site for good (вимкнено). Both are still bought and still inside their
  // window — the money did arrive, only the showing stopped.
  'paused',
  'disabled',
  'expired',
  'cancelled',
]

export const MY_AD_PLACEMENT_LABELS = {
  none: 'Ще не розміщено',
  scheduled: 'Заплановано',
  active: 'Показується',
  paused: 'Призупинено',
  disabled: 'Вимкнено',
  expired: 'Завершено',
  cancelled: 'Скасовано',
}

/** The pill each word gets, in the one vocabulary of src/components/ui/StatusChip.jsx. */
export const MY_AD_PAYMENT_TONES = {
  unpaid: 'gold',
  review: 'gold',
  paid: 'buy',
  rejected: 'danger',
  cancelled: 'neutral',
}

export const MY_AD_PLACEMENT_TONES = {
  none: 'neutral',
  scheduled: 'warn',
  active: 'buy',
  paused: 'warn',
  disabled: 'neutral',
  expired: 'neutral',
  cancelled: 'neutral',
}

/** The four buckets a buyer thinks in, plus «усі». */
export const MY_AD_FILTERS = [
  { id: 'all', label: 'Усі' },
  { id: 'active', label: 'Активні' },
  { id: 'pending', label: 'Очікують оплати' },
  { id: 'completed', label: 'Завершені' },
  { id: 'cancelled', label: 'Скасовані' },
]

/**
 * Which bucket an order falls into — derived from the money AND the dates:
 *
 *   cancelled  the owner refused the money, the buyer closed the order, or the
 *              placement itself was called off;
 *   pending    the money has not been confirmed yet (nothing is switched on);
 *   active     paid and inside its window (including «почнеться завтра»);
 *   completed  the paid window is over — the advertisement is gone.
 *
 * An order whose money arrived but whose placement never started (a banner paid
 * for and waiting to be published) counts as ACTIVE work: it is bought, it is
 * ours, and it is not finished.
 */
export function myAdLifecycle(order) {
  const row = order || {}
  if (row.paymentStatus === 'cancelled' || row.paymentStatus === 'rejected') return 'cancelled'
  if (row.placementStatus === 'cancelled') return 'cancelled'
  if (row.paymentStatus === 'unpaid' || row.paymentStatus === 'review') return 'pending'
  if (
    row.placementStatus === 'active' ||
    row.placementStatus === 'scheduled' ||
    // A placement the owner stopped is still his work, not a finished order: it
    // goes back on the site the moment he resumes it.
    row.placementStatus === 'paused' ||
    row.placementStatus === 'disabled'
  ) {
    return 'active'
  }
  if (row.placementStatus === 'none') return 'active'
  return 'completed'
}

/** Only the orders of one bucket; `all` returns the list untouched. */
export const filterMyAds = (orders, filter = 'all') => {
  const rows = Array.isArray(orders) ? orders : []
  if (!filter || filter === 'all') return rows
  return rows.filter((order) => order.lifecycle === filter)
}

/** How many orders sit in each bucket — the numbers on the tabs. */
export function countMyAds(orders) {
  const rows = Array.isArray(orders) ? orders : []
  const counts = { all: rows.length, active: 0, pending: 0, completed: 0, cancelled: 0 }
  for (const order of rows) {
    if (counts[order.lifecycle] !== undefined) counts[order.lifecycle] += 1
  }
  return counts
}

/** What the advertising cost this account, in money that really arrived. */
export function myAdsSpent(orders) {
  return (Array.isArray(orders) ? orders : []).reduce(
    (sum, order) => (order.paymentStatus === 'paid' ? sum + (Number(order.totalAmount) || 0) : sum),
    0,
  )
}

/** One order by the id the feed gave it. */
export const findMyAd = (orders, id) =>
  (Array.isArray(orders) ? orders : []).find((order) => String(order.id) === String(id)) || null

// ---------------------------------------------------------------------------
// Small readers
// ---------------------------------------------------------------------------

const rows = (value) => (Array.isArray(value) ? value : [])
const str = (value) => (value === null || value === undefined ? '' : String(value).trim())
const whole = (value, fallback = 0) => {
  const parsed = Math.round(Number(value))
  return Number.isFinite(parsed) ? parsed : fallback
}
const stamp = (value) => {
  if (!value) return 0
  const time = new Date(value).getTime()
  return Number.isFinite(time) ? time : 0
}
const isoOf = (value) => {
  const time = stamp(value)
  return time ? new Date(time).toISOString() : ''
}

/** A display number for an order that has none: cut from its own id, so it never
 *  changes between two page loads and is never invented twice. */
function derivedNumber(type, id) {
  const tail = str(id).replace(/[^a-zA-Z0-9]/g, '').slice(-6).toUpperCase()
  if (!tail) return ''
  return `${SERVICE_PREFIX[type] || 'AD'}-${tail}`
}

/** Only the two shapes a slip can live at: a file on the site, or the guarded
 *  route that hands it to the buyer. Anything else is not a link. */
function receiptPath(value) {
  const raw = str(value)
  if (!raw) return ''
  return /^(\/uploads\/|\/api\/)[\w./%-]+$/.test(raw) ? raw : ''
}

/** The state of the money, from the one queue that holds it. */
export function paymentStatusFromRequest(status) {
  const word = str(status)
  if (word === 'confirmed') return 'paid'
  if (word === 'claimed') return 'review'
  if (word === 'rejected') return 'rejected'
  if (word === 'cancelled') return 'cancelled'
  return 'unpaid'
}

/** A date range read against the clock: scheduled · active · expired. */
function windowStatus({ startsAt, endsAt, cancelled = false } = {}, now) {
  if (cancelled) return 'cancelled'
  const start = stamp(startsAt)
  const end = stamp(endsAt)
  if (start && now < start) return 'scheduled'
  if (end && now > end) return 'expired'
  if (start || end) return 'active'
  return 'none'
}

/** Days of a window, rounded up to the whole days the buyer paid for. */
function daysBetween(startsAt, endsAt, fallback = 0) {
  const start = stamp(startsAt)
  const end = stamp(endsAt)
  if (!start || !end || end <= start) return Math.max(0, whole(fallback))
  return Math.max(1, Math.round((end - start) / DAY))
}

function daysLeftOf(endsAt, now) {
  const end = stamp(endsAt)
  if (!end || end <= now) return 0
  return Math.ceil((end - now) / DAY)
}

/** An id → listing index, so a placement can print the name and the picture of
 *  the thing it promotes without a second request. */
function listingIndex(db, collections) {
  const index = new Map()
  for (const collection of rows(collections)) {
    for (const row of rows(db?.[collection])) {
      const id = str(row?.id)
      if (!id) continue
      const images = Array.isArray(row.images) ? row.images : []
      index.set(id, {
        id,
        name: str(row.name || row.title),
        image: str(images.find(Boolean)) || str(row.imageUrl),
        collection,
      })
    }
  }
  return index
}

/** Which of the six services a stored promotion row is. The two paid tiers say
 *  so themselves; an older plan row names a placement instead, and those words
 *  mean what they meant when the row was written. */
export function promotionServiceType(row = {}) {
  const tier = str(row.tier).toLowerCase()
  if (tier === 'vip') return 'vip'
  if (tier === 'top') return 'top'

  const placement = str(row.placement || row.promotionPlacement).toLowerCase()
  if (placement === 'vip') return 'vip' // a row that names the place «vip» is VIP
  if (placement === 'category') return 'highlight' // «Виділення в розділі»
  if (placement === 'home') return 'vip' // the home row belongs to VIP
  if (placement === 'top' || placement === 'row') return 'top'
  if (placement === 'bump') return 'bump'
  if (placement === 'highlight') return 'highlight'
  return 'top'
}

// ---------------------------------------------------------------------------
// One row of the feed
// ---------------------------------------------------------------------------

/**
 * The single shape every screen prints. Built once per order, with the labels
 * already spelled, so no component has to know how a price, a date or a state is
 * written — and two screens can never disagree about the same order.
 */
function buildOrder(input, now) {
  const basePrice = Math.max(0, whole(input.basePrice))
  const totalAmount = Math.max(0, whole(input.totalAmount ?? basePrice))
  const discountAmount = Math.max(
    0,
    whole(input.discountAmount || Math.max(0, basePrice - totalAmount)),
  )
  const termDays = Math.max(0, whole(input.termDays))
  const paymentStatus = MY_AD_PAYMENT_STATUSES.includes(input.paymentStatus)
    ? input.paymentStatus
    : 'unpaid'
  const placementStatus = MY_AD_PLACEMENT_STATUSES.includes(input.placementStatus)
    ? input.placementStatus
    : 'none'
  const serviceType = MY_AD_SERVICE_KEYS.includes(input.serviceType)
    ? input.serviceType
    : 'top'

  const startsAt = isoOf(input.startsAt)
  const endsAt = isoOf(input.endsAt)
  const createdAt = isoOf(input.createdAt)
  // WHEN THE MONEY ARRIVED — a different moment from when it was ordered, and
  // the one «Статистика реклами» files a paid purchase under. Empty for an
  // order nobody has paid for yet.
  const paidAt = isoOf(input.paidAt)

  const order = {
    id: str(input.id),
    source: str(input.source),
    orderNumber: str(input.orderNumber),

    serviceType,
    serviceTitle: serviceTitle(serviceType),
    serviceShort: SERVICE_SHORT[serviceType] || serviceTitle(serviceType),

    listingId: str(input.listingId),
    listingName: str(input.listingName),
    listingImage: str(input.listingImage),

    desktopImageUrl: str(input.desktopImageUrl),
    mobileImageUrl: str(input.mobileImageUrl),
    targetUrl: safeHref(input.targetUrl || ''),

    termDays,
    termLabel: termDays ? durationLabel(termDays) : '',

    basePrice,
    discountAmount,
    totalAmount,
    currency: 'UAH',
    basePriceLabel: priceLabel(basePrice),
    discountLabel: discountAmount ? `−${priceLabel(discountAmount)}` : '',
    totalAmountLabel: priceLabel(totalAmount),
    hasDiscount: discountAmount > 0,
    discountKind: str(input.discountKind),
    promotionTitle: str(input.promotionTitle),

    paymentStatus,
    paymentLabel: MY_AD_PAYMENT_LABELS[paymentStatus],
    paymentTone: MY_AD_PAYMENT_TONES[paymentStatus],

    placementStatus,
    placementLabel: MY_AD_PLACEMENT_LABELS[placementStatus],
    placementTone: MY_AD_PLACEMENT_TONES[placementStatus],

    startsAt,
    endsAt,
    startsAtLabel: formatKyivDateTime(startsAt),
    endsAtLabel: formatKyivDateTime(endsAt),
    daysLeft: daysLeftOf(endsAt || startsAt, now),

    createdAt,
    createdAtLabel: formatKyivDateTime(createdAt),
    paidAt,
    paidAtLabel: formatKyivDateTime(paidAt),

    // A slot that came inside a package has no price of its own: it is paid for
    // already, and printing «0 ₴» without this word would look like a discount.
    includedInPlan: Boolean(input.includedInPlan),
    planLabel: str(input.planLabel),

    // Where «оплатити» leads. Empty for anything already paid — a button that
    // opens a second invoice is a way to pay twice.
    payPath:
      paymentStatus === 'unpaid' || paymentStatus === 'review' ? str(input.payPath) : '',

    // The proof of transfer, when there is one: the buyer can look at the slip
    // they attached without hunting for the order page again.
    receiptUrl: receiptPath(input.receiptUrl),
    hasReceipt: Boolean(receiptPath(input.receiptUrl)),

    note: str(input.note),
    history: rows(input.history).slice(0, 40),
  }

  order.lifecycle = myAdLifecycle(order)
  return order
}

// ---------------------------------------------------------------------------
// The sources
// ---------------------------------------------------------------------------

/** «Тов-баннер» — an order with its own number, its own two pictures and its own
 *  paid window. Everything is already on the row; this only spells it. */
function fromBannerOrder(raw, now) {
  const order = normalizeBannerOrder(raw)
  if (!order.id && !order.orderNumber) return null

  const status = bannerOrderStatus(order, now)
  const PLACEMENT = {
    pending_payment: 'none',
    rejected: 'none',
    cancelled: 'none',
    paid: 'scheduled',
    active: 'active',
    paused: 'paused',
    disabled: 'disabled',
    expired: 'expired',
  }

  return buildOrder(
    {
      id: `banner-order:${order.id || order.orderNumber}`,
      source: 'banner_order',
      orderNumber: order.orderNumber || derivedNumber('product_banner', order.id),
      serviceType: 'product_banner',
      listingName: order.customerName || 'Рекламний банер',
      desktopImageUrl: order.desktopImageUrl,
      mobileImageUrl: order.mobileImageUrl,
      targetUrl: order.targetUrl,
      termDays: order.termDays,
      basePrice: order.basePrice,
      discountAmount: order.discountAmount,
      totalAmount: order.totalPrice,
      discountKind: order.discountType,
      promotionTitle: order.promotionTitle,
      paymentStatus: bannerOrderPaymentState(order),
      placementStatus: PLACEMENT[status] || 'none',
      startsAt: order.startsAt,
      endsAt: order.endsAt,
      createdAt: order.createdAt,
      paidAt: order.paidAt,
      // The order's own page prints the requisites, the slip and the state — and
      // it is the same page the buyer reached from the form, so paying there
      // cannot open a second order.
      payPath: order.orderNumber
        ? `/advertising/product-banner/${encodeURIComponent(order.orderNumber)}/pay`
        : MY_ADS_PAY_PATH,
      // The slip is served by the order's own guarded route: a bank receipt is
      // not a picture on the site.
      receiptUrl:
        order.hasReceipt && order.orderNumber
          ? `/api/product-banner/orders/${encodeURIComponent(order.orderNumber)}/receipt`
          : '',
      history: order.history,
    },
    now,
  )
}

/** A placement that is already switched on (or was, until its window closed). */
function fromPromotion(row, { now, request, listing }) {
  const type = promotionServiceType(row)
  const cancelled = str(row.status) === 'cancelled'
  const startsAt = row.startAt || row.startsAt || row.createdAt
  const endsAt = row.endAt || row.endsAt
  // The money first: the request that confirmed it knows the truth. A row with
  // no request was paid from the balance (or came from a package), and a row
  // that says «cancelled» is cancelled whatever else it carries.
  const stored = str(row.paymentStatus)
  const paymentStatus = request
    ? paymentStatusFromRequest(request.status)
    : MY_AD_PAYMENT_STATUSES.includes(stored)
      ? stored
      : cancelled
        ? 'cancelled'
        : 'paid'

  const listingId = str(row.listingId)
  const known = listing ? listing.get(listingId) : null

  return buildOrder(
    {
      id: `promotion:${row.id}`,
      source: 'promotion',
      orderNumber: str(request?.reference) || derivedNumber(type, row.id),
      serviceType: type,
      listingId,
      listingName: str(row.listingName) || known?.name || '',
      listingImage: known?.image || '',
      termDays: whole(row.days) || daysBetween(startsAt, endsAt),
      basePrice: whole(row.basePrice) || whole(row.price),
      discountAmount: whole(row.discountAmount),
      totalAmount: whole(row.price),
      promotionTitle: str(row.campaignId),
      paymentStatus,
      placementStatus: windowStatus({ startsAt, endsAt, cancelled }, now),
      startsAt,
      endsAt,
      createdAt: row.createdAt,
      // A placement bought through a card request was paid when the owner
      // confirmed it; one paid from the balance was paid when it started.
      paidAt: row.paidAt || row.confirmedAt || (paymentStatus === 'paid' ? startsAt : ''),
      payPath: MY_ADS_PAY_PATH,
      note: listingId && listing && !known ? 'Оголошення вже не існує' : '',
    },
    now,
  )
}

/** A purchase that is still waiting for its money (or was refused). */
function fromRequest(request, { now, listing }) {
  const kind = str(request.kind)
  const serviceType =
    kind === 'banner'
      ? 'site_banner'
      : str(request.tier) === 'vip'
        ? 'vip'
        : str(request.tier) === 'top'
          ? 'top'
          : promotionServiceType(request)

  const snapshot =
    request.priceSnapshot && typeof request.priceSnapshot === 'object'
      ? request.priceSnapshot
      : null
  const amount = Math.max(0, whole(request.amount))
  const listingId = str(request.refId)
  const known = listing ? listing.get(listingId) : null
  const paymentStatus = paymentStatusFromRequest(request.status)
  const paid = paymentStatus === 'paid'

  return buildOrder(
    {
      id: `payment-request:${request.id}`,
      source: 'payment_request',
      orderNumber: str(request.reference) || derivedNumber(serviceType, request.id),
      serviceType,
      listingId: kind === 'banner' ? '' : listingId,
      listingName:
        str(request.productTitle || request.title) ||
        known?.name ||
        (kind === 'banner' ? str(request.campaignTitle) : ''),
      listingImage: known?.image || '',
      desktopImageUrl: kind === 'banner' ? str(request.imageUrl) : '',
      targetUrl: kind === 'banner' ? str(request.linkUrl) : '',
      termDays: whole(request.days || request.durationDays),
      basePrice: Math.max(0, whole(snapshot?.basePrice) || amount),
      discountAmount: Math.max(0, whole(snapshot?.discountAmount)),
      totalAmount: amount,
      discountKind: str(snapshot?.discountType),
      promotionTitle: str(snapshot?.promotionTitle),
      paymentStatus,
      // Nothing is shown until the owner confirms the money — a paid campaign is
      // «заплановано» until the panel says it is up.
      placementStatus: paid ? 'scheduled' : 'none',
      createdAt: request.createdAt,
      // The stamp of the owner's confirmation — when the money really arrived.
      paidAt: paid ? request.paidAt || request.decidedAt || request.confirmedAt : '',
      payPath: MY_ADS_PAY_PATH,
      receiptUrl: str(request.receiptUrl),
      note: paid ? 'Показ почнеться після підтвердження в панелі' : '',
    },
    now,
  )
}

/** A VIP/ТОП slot that came inside a package — bought, but not on its own invoice. */
function fromAllocation(allocation, { now, planOrder, listing }) {
  const type = str(allocation.kind) === 'vip' ? 'vip' : 'top'
  const cancelled = str(allocation.status) === 'cancelled'
  const startsAt = allocation.startsAt || allocation.startedAt || allocation.spentAt
  const endsAt = allocation.expiresAt || allocation.endsAt
  const listingId = str(allocation.listingId)
  const known = listing ? listing.get(listingId) : null
  const planName = str(planOrder?.planName)

  return buildOrder(
    {
      id: `plan-allocation:${allocation.id}`,
      source: 'plan_allocation',
      orderNumber:
        str(planOrder?.number) || derivedNumber(type, allocation.id),
      serviceType: type,
      listingId,
      listingName: str(allocation.listingName) || known?.name || '',
      listingImage: known?.image || '',
      termDays: daysBetween(startsAt, endsAt),
      basePrice: 0,
      discountAmount: 0,
      totalAmount: 0,
      // The money was the package's, so nothing here is charged twice — the row
      // says where it came from instead of pretending to have a price.
      includedInPlan: Boolean(planOrder),
      planLabel: planName ? `Пакет ${planName}` : 'У складі пакета',
      paymentStatus: cancelled ? 'cancelled' : 'paid',
      placementStatus: windowStatus({ startsAt, endsAt, cancelled }, now),
      startsAt,
      endsAt,
      createdAt: allocation.createdAt,
      paidAt: cancelled ? '' : allocation.spentAt || startsAt || allocation.createdAt,
      note: 'Включено в пакет — окремої оплати немає',
    },
    now,
  )
}

/** A single service bought from the older price dialog, not yet switched on. */
function fromServicePurchase(purchase, { now, request, listing }) {
  // `placement` is the word the purchase writes for the place it bought; an
  // older row names only the service («vip», «category»), which is the same
  // thing — the service table maps one to the other. Without this fallback such
  // a paid purchase would vanish from the cabinet and from the owner's money.
  const placement = str(purchase.placement) || str(purchase.serviceId)
  const type =
    placement === 'vip' ? 'vip' : placement === 'category' ? 'highlight' : placement === 'home' ? 'vip' : 'top'
  const paymentStatus = request
    ? paymentStatusFromRequest(request.status)
    : str(purchase.status) === 'paid'
      ? 'paid'
      : str(purchase.status) === 'cancelled'
        ? 'cancelled'
        : 'unpaid'

  const listingId = str(purchase.listingId)
  const known = listing ? listing.get(listingId) : null
  const startsAt = purchase.paidAt || purchase.createdAt
  const endsAt = stamp(startsAt) ? new Date(stamp(startsAt) + whole(purchase.days) * DAY).toISOString() : ''

  return buildOrder(
    {
      id: `service-purchase:${purchase.id}`,
      source: 'service_purchase',
      orderNumber: str(purchase.reference) || derivedNumber(type, purchase.id),
      serviceType: type,
      listingId,
      listingName: str(purchase.listingName) || known?.name || '',
      listingImage: known?.image || '',
      termDays: whole(purchase.days),
      basePrice: whole(purchase.basePrice) || whole(purchase.amount),
      discountAmount: whole(purchase.discountAmount),
      totalAmount: whole(purchase.amount),
      paymentStatus,
      placementStatus:
        paymentStatus === 'paid' ? windowStatus({ startsAt, endsAt }, now) : 'none',
      startsAt: paymentStatus === 'paid' ? startsAt : '',
      endsAt: paymentStatus === 'paid' ? endsAt : '',
      createdAt: purchase.createdAt,
      paidAt: paymentStatus === 'paid' ? purchase.paidAt || purchase.createdAt : '',
      payPath: MY_ADS_PAY_PATH,
      note: listingId && listing && !known ? 'Оголошення вже не існує' : '',
    },
    now,
  )
}

/** A «Банери на сайті» campaign that never got an invoice. */
function fromBannerRequest(campaign, { now, request }) {
  const days =
    whole(campaign.durationDays) ||
    whole(str(campaign.duration).replace(/[^0-9]/g, '')) ||
    7
  const paymentStatus = request
    ? paymentStatusFromRequest(request.status)
    : str(campaign.paymentStatus) === 'claimed'
      ? 'review'
      : 'unpaid'
  const amount = Math.max(0, whole(campaign.price))

  return buildOrder(
    {
      id: `banner-request:${campaign.id}`,
      source: 'banner_request',
      orderNumber: str(request?.reference) || derivedNumber('site_banner', campaign.id),
      serviceType: 'site_banner',
      listingName: str(campaign.campaignTitle) || str(campaign.bannerType),
      desktopImageUrl: str(campaign.imageUrl),
      targetUrl: str(campaign.linkUrl),
      termDays: days,
      basePrice: amount,
      discountAmount: 0,
      totalAmount: amount,
      paymentStatus,
      placementStatus: 'none',
      createdAt: campaign.createdAt,
      paidAt: paymentStatus === 'paid' ? campaign.paidAt || campaign.confirmedAt || campaign.createdAt : '',
      payPath: MY_ADS_PAY_PATH,
    },
    now,
  )
}

/**
 * A paid `tariffPurchases` row and the promotion row it produced are ONE order.
 * They carry no id in common, so they are matched on what both know: the same
 * listing, the same amount, and a creation moment within a day. A purchase
 * without a listing (an extra publication, a demo row) is never matched — it is
 * its own order and stays visible.
 */
function takePurchaseMatch(purchase, promotions, used) {
  const listingId = str(purchase.listingId)
  if (!listingId) return null
  const price = whole(purchase.amount)
  const at = stamp(purchase.paidAt || purchase.createdAt)

  let best = null
  for (const row of promotions) {
    if (used.has(str(row.id))) continue
    if (str(row.listingId) !== listingId) continue
    if (whole(row.price) !== price) continue
    const delta = Math.abs(stamp(row.createdAt) - at)
    if (delta > DAY) continue
    if (!best || delta < best.delta) best = { row, delta }
  }
  if (best) used.add(str(best.row.id))
  return best ? best.row : null
}

// ---------------------------------------------------------------------------
// The feed
// ---------------------------------------------------------------------------

/**
 * The ONE derivation behind both feeds: one account's orders (a user id) or the
 * whole site's (`everyAccount: true` — «every advertiser», a guest without an
 * account included). The rules below are written once, so the cabinet and the
 * owner's statistics can never disagree about what an order is or which purchase
 * it is.
 *
 * An EMPTY user id is still refused: a feed of one account must never widen to
 * the whole shop because an id went missing. «Everyone» is an explicit flag, set
 * only by `deriveAllAds()` below.
 *
 * `collections` is the list of db.json collections that hold listings (the
 * caller passes the site's own list) — it is used only to print the name and the
 * picture of the thing a placement promotes. If it is empty the feed still works;
 * the rows simply carry the names they were written with.
 */
export function deriveAdsFeed(
  db,
  userId,
  { now = Date.now(), collections = [], everyAccount = false } = {},
) {
  const at = typeof now === 'number' ? now : stamp(now) || Date.now()
  const uid = str(userId)
  const allAccounts = everyAccount === true
  const mine = (row) => allAccounts || str(row?.userId) === uid
  const source = db && typeof db === 'object' ? db : {}
  const empty = {
    now: new Date(at).toISOString(),
    timezone: MY_ADS_TIMEZONE,
    orders: [],
    counts: { all: 0, active: 0, pending: 0, completed: 0, cancelled: 0 },
    spent: 0,
    services: MY_AD_SERVICES,
  }
  if (!db || typeof db !== 'object') return empty
  // No account and not «everyone»: nothing to show, and nothing leaked.
  if (!uid && !allAccounts) return empty

  const listing = listingIndex(source, collections)
  const requests = rows(source.paymentRequests).filter(mine)
  const requestById = new Map(rows(source.paymentRequests).map((row) => [str(row.id), row]))
  const requestsByRef = new Map()
  for (const request of requests) {
    const ref = str(request.refId)
    if (!ref) continue
    const bucket = requestsByRef.get(ref) || []
    bucket.push(request)
    requestsByRef.set(ref, bucket)
  }

  const promotions = rows(source.promotions).filter(mine)
  const orders = []
  const coveredRequests = new Set()
  const usedPromotions = new Set()

  // 1. «Тов-баннер» — its own order, its own number.
  for (const raw of rows(source.bannerOrders)) {
    if (!mine(raw)) continue
    const order = fromBannerOrder(raw, at)
    if (order) orders.push(order)
  }

  // 2. Switched-on placements. A promotion row remembers the payment request
  //    that confirmed it — that request is this same order, not another one.
  for (const row of promotions) {
    const requestId = str(row.paymentRequestId)
    const request = requestId ? requestById.get(requestId) || null : null
    if (requestId) coveredRequests.add(requestId)
    orders.push(fromPromotion(row, { now: at, request, listing }))
  }

  // 3. The money that has not arrived yet: every open (or refused) request for a
  //    placement. Banner invoices are handled with their campaigns, below.
  for (const request of requests) {
    if (coveredRequests.has(str(request.id))) continue
    if (str(request.kind) !== 'promotion') continue
    orders.push(fromRequest(request, { now: at, listing }))
  }

  // 4. Package slots that a promotion row does not already speak for.
  const allocationIds = new Set(
    promotions.map((row) => str(row.allocationId)).filter(Boolean),
  )
  const planOrders = new Map(rows(source.tariffOrders).map((row) => [str(row.id), row]))
  for (const allocation of rows(source.promotionAllocations)) {
    if (!mine(allocation)) continue
    if (allocationIds.has(str(allocation.id))) continue
    const status = str(allocation.status)
    // An untouched slot is a credit, not an order — «Мої просування» owns those.
    if (status && status !== 'spent' && status !== 'cancelled') continue
    orders.push(
      fromAllocation(allocation, {
        now: at,
        planOrder: planOrders.get(str(allocation.orderId)) || null,
        listing,
      }),
    )
  }

  // 5. «Банери на сайті»: one order per campaign, with its invoice pinned on.
  for (const request of requests) {
    if (str(request.kind) !== 'banner') continue
    coveredRequests.add(str(request.id))
  }
  for (const campaign of rows(source.bannerRequests)) {
    if (!mine(campaign)) continue
    const invoices = requestsByRef.get(str(campaign.id)) || []
    const request = invoices.find((row) => str(row.kind) === 'banner') || invoices[0] || null
    if (request) coveredRequests.add(str(request.id))
    orders.push(fromBannerRequest(campaign, { now: at, request }))
  }
  // An invoice whose campaign is gone is still an order the buyer paid for.
  for (const request of requests) {
    if (str(request.kind) !== 'banner') continue
    if (coveredRequests.has(str(request.id))) continue
    coveredRequests.add(str(request.id))
    orders.push(fromRequest(request, { now: at, listing }))
  }

  // 6. Single services bought from the older dialog. A paid purchase that a
  //    promotion row already speaks for is dropped — the placement is the order.
  for (const purchase of rows(source.tariffPurchases)) {
    if (!mine(purchase)) continue
    if (str(purchase.kind) !== 'service') continue
    const placement = str(purchase.placement) || str(purchase.serviceId)
    if (!['vip', 'top', 'category', 'home'].includes(placement)) continue // «listing» is a publication, not an advert

    const requestId = str(purchase.paymentRequestId)
    const request = requestId ? requestById.get(requestId) || null : null
    if (requestId) coveredRequests.add(requestId)

    const matched = takePurchaseMatch(purchase, promotions, usedPromotions)
    if (matched) continue

    orders.push(fromServicePurchase(purchase, { now: at, request, listing }))
  }

  orders.sort(
    (a, b) =>
      stamp(b.createdAt || b.startsAt) - stamp(a.createdAt || a.startsAt) ||
      String(a.id).localeCompare(String(b.id)),
  )

  return {
    now: new Date(at).toISOString(),
    timezone: MY_ADS_TIMEZONE,
    orders,
    counts: countMyAds(orders),
    spent: myAdsSpent(orders),
    services: MY_AD_SERVICES,
  }
}

/** Every advertising order of ONE account — the cabinet's «Моя реклама». */
export function deriveMyAds(db, userId, options = {}) {
  return deriveAdsFeed(db, userId, options)
}

/**
 * Every advertising order of the WHOLE site — guests included — for the owner's
 * «Статистика реклами». Same rows, same dedup rules, same labels as the cabinet:
 * only the account filter differs, so a number in the panel and a number in a
 * buyer's cabinet are two views of one truth.
 */
export function deriveAllAds(db, options = {}) {
  return deriveAdsFeed(db, '', { ...options, everyAccount: true })
}
