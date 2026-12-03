// ── Рекламні замовлення: the owner's side of every ad purchase ───────────────
//
// One paid advertisement is bought by exactly one order — a guest from the
// public form, or a registered buyer from his cabinet — and that order is a row
// of `bannerOrders` (see src/lib/bannerOrder.js). This module is the vocabulary
// the OWNER's queue speaks about those rows, and it is shared by the server
// (server-product-banner-orders.js) and the panel, so the two can never disagree
// about what a row means:
//
//   what money state it is in          adOrderPaymentState()
//   where the placement itself stands   adOrderPlacementState()
//   which moves are allowed right now   adOrderActionGuard()
//   what a search / filter keeps        filterAdOrders()
//   what a step in its life is called   adOrderEvent() + AD_ORDER_EVENT_LABELS
//
// TWO AXES, NEVER ONE FLAG. «Оплачено» is a fact about the money; «Показується»,
// «Призупинено», «Вимкнено», «Термін минув» are facts about the advertisement.
// An order can be paid and not showing (paused by the owner), and it can be
// unpaid and never have shown anything at all. Keeping the two apart is what
// stops the panel from printing «активне» over an advertisement nobody paid for.
//
// THE CLOCK IS THE TRUTH, NOT A STORED WORD. Placement state is derived from the
// dates the purchase created (startsAt / endsAt) plus the owner's two switches
// (pausedAt / disabledAt). That is the same window the listing page draws the
// strip from, so an advertisement whose term ran out reads «Термін минув» here
// without anybody remembering to change anything — and an unpaid order can never
// be switched on, because there is no window to show.
//
// THE LOG IS APPEND-ONLY. `adOrderEvents` keeps one row per move (who, when,
// from → to, why) and nothing ever rewrites a row: a disabled campaign, its
// reason and its dates stay readable after the order is closed. An order that
// predates the journal keeps its own `history` lines as its timeline, so no
// earlier purchase loses its story.
//
// Pure: no fetch, no db, no React. Every number a screen prints comes from the
// modules below it (bannerOrder, productBanner), never from a local copy.

import { BANNER_ORDER_COLLECTION, bannerOrderSummary } from './bannerOrder.js'
import { formatKyivDateTime } from './productBanner.js'
import { kyivLocalToIso } from './adPromotions.js'

/** Where the orders live; where their journal lives. One order collection, one log. */
export const AD_ORDER_COLLECTION = BANNER_ORDER_COLLECTION
export const AD_ORDER_EVENT_COLLECTION = 'adOrderEvents'

/** The journal is trimmed by count only — the oldest rows fall off first. */
export const AD_ORDER_EVENT_LIMIT = 20000

const DAY = 24 * 60 * 60 * 1000
const str = (value, fallback = '') =>
  value == null ? fallback : String(value).trim() || fallback
const whole = (value, fallback = 0) => {
  const parsed = Math.round(Number(value))
  return Number.isFinite(parsed) ? parsed : fallback
}

// ---------------------------------------------------------------------------
// The services an ad order can belong to
// ---------------------------------------------------------------------------

/**
 * The advertising places that sell through an order form. Today that is the
 * strip on a listing page; VIP/ТОП are bought as placements of a listing and
 * arrive through their own rows, so they are named here the moment they start
 * selling as an order — one entry, no new screen.
 */
export const AD_SERVICE_LABELS = {
  tv_banner: 'Тов-баннер',
}

export const adServiceLabel = (order) =>
  AD_SERVICE_LABELS[str(order?.serviceKey)] || str(order?.serviceLabel, 'Реклама')

// ---------------------------------------------------------------------------
// The money half
// ---------------------------------------------------------------------------

export const AD_PAYMENT_STATES = ['unpaid', 'review', 'paid', 'rejected', 'cancelled']

export const AD_PAYMENT_LABELS = {
  unpaid: 'Не оплачено',
  review: 'Квитанція на перевірці',
  paid: 'Оплачено',
  rejected: 'Оплату відхилено',
  cancelled: 'Скасовано',
}

/** The pills, in the one vocabulary of src/components/ui/StatusChip.jsx. */
export const AD_PAYMENT_TONES = {
  unpaid: 'gold',
  review: 'gold',
  paid: 'buy',
  rejected: 'danger',
  cancelled: 'neutral',
}

/**
 * Where the money stands, at any moment.
 *
 * `review` is the state that asks the owner for a decision: the buyer said he
 * paid and attached a slip, and nobody has looked at it yet. It is not a status
 * of the order (the order is still `pending_payment`) — which is exactly why the
 * queue filters on this axis and not on the stored word.
 */
export function adOrderPaymentState(order) {
  const record = order || {}
  if (record.status === 'cancelled') return 'cancelled'
  if (record.paidAt) return 'paid'
  if (record.status === 'rejected') return 'rejected'
  if (record.claim?.at) return 'review'
  return 'unpaid'
}

// ---------------------------------------------------------------------------
// The placement half
// ---------------------------------------------------------------------------

export const AD_PLACEMENT_STATES = [
  'none',
  'scheduled',
  'active',
  'paused',
  'disabled',
  'expired',
  'cancelled',
]

export const AD_PLACEMENT_LABELS = {
  none: 'Ще не розміщено',
  scheduled: 'Заплановано',
  active: 'Показується',
  paused: 'Призупинено',
  disabled: 'Вимкнено',
  expired: 'Термін минув',
  cancelled: 'Скасовано',
}

export const AD_PLACEMENT_TONES = {
  none: 'neutral',
  scheduled: 'warn',
  active: 'buy',
  paused: 'warn',
  disabled: 'neutral',
  expired: 'neutral',
  cancelled: 'neutral',
}

/** An instant out of a stored date; a date-only value means «до кінця дня». */
function momentOf(value) {
  const raw = str(value)
  if (!raw) return NaN
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(raw)
  const time = new Date(dateOnly ? `${raw}T00:00:00Z` : raw).getTime()
  if (!Number.isFinite(time)) return NaN
  return dateOnly ? time + DAY - 1 : time
}

/**
 * Where the advertisement itself stands:
 *
 *   none       no confirmed money — nothing was ever published;
 *   scheduled  paid, the window has not opened yet;
 *   active     paid, inside its window, nothing switched off;
 *   paused     inside the window, the owner stopped the display;
 *   disabled   the owner switched the placement off for good;
 *   expired    the bought window is over (the site already hides the strip);
 *   cancelled  the order was cancelled or the payment refused.
 *
 * The dates are checked BEFORE the switches, so a paused campaign whose term
 * ended reads «Термін минув» rather than «Призупинено» — the purchase is over,
 * whatever the owner did in the middle of it.
 */
export function adOrderPlacementState(order, now = Date.now()) {
  const record = order || {}
  if (record.status === 'cancelled' || record.status === 'rejected') return 'cancelled'
  if (!record.paidAt) return 'none'

  const at = typeof now === 'number' ? now : new Date(now).getTime()
  const end = momentOf(record.endsAt)
  if (Number.isFinite(end) && at > end) return 'expired'

  if (record.disabledAt) return 'disabled'
  if (record.pausedAt) return 'paused'

  const start = momentOf(record.startsAt)
  if (Number.isFinite(start) && at < start) return 'scheduled'
  return 'active'
}

// ---------------------------------------------------------------------------
// The moves the owner can make
// ---------------------------------------------------------------------------

/**
 * The five actions of the queue, in the order a panel should offer them.
 * `needsNote` says the screen must ask for a sentence before it can go on —
 * a refusal is worthless to the buyer without a reason.
 */
export const AD_ORDER_ACTIONS = [
  {
    id: 'confirm_payment',
    label: 'Підтвердити оплату',
    tone: 'buy',
    needsNote: false,
    hint: 'Показ почнеться з цієї хвилини на куплений строк.',
  },
  {
    id: 'reject',
    label: 'Відхилити оплату',
    tone: 'danger',
    needsNote: true,
    noteLabel: 'Причина відхилення',
    hint: 'Нічого не активується: покупець побачить причину і зможе надіслати квитанцію ще раз.',
  },
  {
    id: 'pause',
    label: 'Призупинити показ',
    tone: 'warn',
    needsNote: false,
    hint: 'Банер зникає зі сторінок оголошень, куплений строк при цьому не змінюється.',
  },
  {
    id: 'resume',
    label: 'Відновити показ',
    tone: 'buy',
    needsNote: false,
    hint: 'Банер повертається на сторінки оголошень у межах купленого строку.',
  },
  {
    id: 'disable',
    label: 'Вимкнути розміщення',
    tone: 'neutral',
    needsNote: false,
    noteLabel: 'Причина вимкнення',
    hint: 'Розміщення знімається з сайту до кінця строку; історія замовлення лишається.',
  },
]

export const adOrderActionById = (id) =>
  AD_ORDER_ACTIONS.find((action) => action.id === str(id)) || null

/**
 * May this move be made on this order right now? Returns `{ ok, error, from, to }`
 * — the same answer the server enforces and the panel uses to decide which
 * buttons exist, so a greyed-out button is never a different rule from the
 * server's refusal.
 */
export function adOrderActionGuard(actionId, order, now = Date.now()) {
  const record = order || {}
  if (!record.id && !record.orderNumber) return { ok: false, error: 'Замовлення не знайдено' }

  const action = str(actionId)
  const payment = adOrderPaymentState(record)
  const placement = adOrderPlacementState(record, now)

  switch (action) {
    case 'confirm_payment':
      if (record.paidAt) return { ok: false, error: 'Оплату за цим замовленням уже підтверджено' }
      if (record.status === 'cancelled') {
        return { ok: false, error: 'Замовлення скасовано — активувати нічого' }
      }
      return { ok: true, from: payment, to: 'paid' }

    case 'reject':
      if (record.paidAt) return { ok: false, error: 'Оплату вже підтверджено — відхилити не можна' }
      if (record.status === 'cancelled') return { ok: false, error: 'Замовлення вже скасовано' }
      return { ok: true, from: payment, to: 'rejected' }

    case 'pause':
      if (placement === 'none') {
        return { ok: false, error: 'Оплату ще не підтверджено — призупиняти нічого' }
      }
      if (placement === 'expired') return { ok: false, error: 'Термін показу вже минув' }
      if (placement === 'cancelled') return { ok: false, error: 'Замовлення скасовано' }
      if (placement === 'paused') return { ok: false, error: 'Показ уже призупинено' }
      if (placement === 'disabled') {
        return { ok: false, error: 'Розміщення вимкнено — спершу відновіть показ' }
      }
      return { ok: true, from: placement, to: 'paused' }

    case 'resume':
      if (placement === 'expired') return { ok: false, error: 'Термін показу вже минув' }
      if (placement === 'none') {
        return { ok: false, error: 'Оплату ще не підтверджено — відновлювати нічого' }
      }
      if (placement !== 'paused' && placement !== 'disabled') {
        return { ok: false, error: 'Показ не призупинено — відновлювати нічого' }
      }
      return { ok: true, from: placement, to: 'active' }

    case 'disable':
      if (placement === 'none') {
        return { ok: false, error: 'Оплату ще не підтверджено — вимикати нічого' }
      }
      if (placement === 'expired') return { ok: false, error: 'Термін показу вже минув' }
      if (placement === 'cancelled') return { ok: false, error: 'Замовлення скасовано' }
      if (placement === 'disabled') return { ok: false, error: 'Розміщення вже вимкнено' }
      return { ok: true, from: placement, to: 'disabled' }

    default:
      return { ok: false, error: 'Невідома дія' }
  }
}

/** The buttons a given order deserves — nothing more, nothing greyed out for show. */
export function availableAdOrderActions(order, now = Date.now()) {
  return AD_ORDER_ACTIONS.filter((action) => adOrderActionGuard(action.id, order, now).ok).map(
    (action) => ({
      id: action.id,
      label: action.label,
      tone: action.tone,
      needsNote: Boolean(action.needsNote),
      noteLabel: action.noteLabel || '',
      hint: action.hint || '',
    }),
  )
}

// ---------------------------------------------------------------------------
// The journal
// ---------------------------------------------------------------------------

export const AD_ORDER_EVENT_LABELS = {
  created: 'Замовлення створено',
  repeated: 'Повторна спроба оформлення',
  claimed: 'Покупець позначив оплату',
  receipt_attached: 'Покупець прикріпив квитанцію',
  payment_confirmed: 'Оплату підтверджено, показ активовано',
  rejected: 'Оплату відхилено',
  cancelled: 'Замовлення скасовано',
  paused: 'Показ призупинено',
  resumed: 'Показ відновлено',
  disabled: 'Розміщення вимкнено',
  expired: 'Термін показу минув',
}

export const AD_ORDER_ACTOR_LABELS = {
  admin: 'ви',
  buyer: 'покупець',
  user: 'покупець',
  guest: 'покупець',
  system: 'система',
}

/** One row of the log, exactly as it is stored (the server adds the id). */
export function adOrderEvent(fields = {}) {
  return {
    id: str(fields.id),
    orderId: str(fields.orderId),
    orderNumber: str(fields.orderNumber).toUpperCase(),
    at: str(fields.at, new Date().toISOString()),
    actor: str(fields.actor, 'admin'),
    action: str(fields.action),
    fromStatus: str(fields.fromStatus),
    toStatus: str(fields.toStatus),
    note: str(fields.note).slice(0, 500),
  }
}

/** The same row, ready to be printed: every word a screen shows, in one place. */
export function adOrderEventView(event) {
  const row = adOrderEvent(event)
  const word = (value) =>
    AD_PLACEMENT_LABELS[value] || AD_PAYMENT_LABELS[value] || str(value)

  return {
    ...row,
    atLabel: formatKyivDateTime(row.at),
    actionLabel: AD_ORDER_EVENT_LABELS[row.action] || row.action || 'Зміна',
    actorLabel: AD_ORDER_ACTOR_LABELS[row.actor] || row.actor,
    fromLabel: row.fromStatus ? word(row.fromStatus) : '',
    toLabel: row.toStatus ? word(row.toStatus) : '',
  }
}

export const adOrderEventViews = (rows) =>
  (Array.isArray(rows) ? rows : [])
    .map(adOrderEventView)
    .sort((a, b) => String(b.at).localeCompare(String(a.at)))

/** The newest line of one order's journal — what a table cell prints. */
export function latestAdOrderEvent(rows, order) {
  const wantedId = str(order?.id)
  const wantedNumber = str(order?.orderNumber).toUpperCase()
  const mine = (Array.isArray(rows) ? rows : []).filter(
    (row) =>
      (wantedId && str(row.orderId) === wantedId) ||
      (wantedNumber && str(row.orderNumber).toUpperCase() === wantedNumber),
  )
  mine.sort((a, b) => String(b.at).localeCompare(String(a.at)))
  return mine[0] ? adOrderEventView(mine[0]) : null
}

// ---------------------------------------------------------------------------
// The row a table prints
// ---------------------------------------------------------------------------

/**
 * One order as the queue shows it: the buyer's stored order plus both states,
 * both sets of labels, the bought term and money, and the pictures that will
 * appear on the site. Everything is composed HERE, so the table, the detail
 * sheet and the counters can never print the same order differently.
 */
export function adOrderRow(order, { now = Date.now(), banner = null, lastEvent = null } = {}) {
  const summary = bannerOrderSummary(order, now)
  const paymentStatus = adOrderPaymentState(summary)
  const placementStatus = adOrderPlacementState(summary, now)

  return {
    id: summary.id,
    orderNumber: summary.orderNumber,
    serviceKey: summary.serviceKey,
    serviceLabel: adServiceLabel(summary),

    customerName: summary.customerName,
    phone: summary.phone,
    email: summary.email,
    userId: summary.userId,
    isGuest: !summary.userId,

    createdAt: summary.createdAt,
    createdAtLabel: summary.createdAtLabel,

    termDays: summary.termDays,
    termLabel: summary.termLabel,
    basePrice: summary.basePrice,
    basePriceLabel: summary.basePriceLabel,
    discountAmount: summary.discountAmount,
    discountLabel: summary.discountLabel,
    hasDiscount: summary.hasDiscount,
    totalPrice: summary.totalPrice,
    totalPriceLabel: summary.totalPriceLabel,
    promotionId: summary.promotionId,
    promotionTitle: summary.promotionTitle,

    paymentStatus,
    paymentLabel: AD_PAYMENT_LABELS[paymentStatus] || '',
    paymentTone: AD_PAYMENT_TONES[paymentStatus] || 'neutral',
    placementStatus,
    placementLabel: AD_PLACEMENT_LABELS[placementStatus] || '',
    placementTone: AD_PLACEMENT_TONES[placementStatus] || 'neutral',

    // The order's own word («Очікує оплати», «Показується», «Термін минув») —
    // kept beside the two axes because buyer screens already speak it.
    orderStatus: summary.status,
    orderStatusLabel: summary.statusLabel,

    startsAt: summary.startsAt,
    startsAtLabel: summary.startsAtLabel,
    endsAt: summary.endsAt,
    endsAtLabel: summary.endsAtLabel,
    daysLeft: summary.daysLeft,

    desktopImageUrl: summary.desktopImageUrl,
    mobileImageUrl: summary.mobileImageUrl,
    targetUrl: summary.targetUrl,

    hasReceipt: summary.hasReceipt,
    receiptFileName: summary.receiptFileName,
    receiptUploadedAtLabel: summary.receiptUploadedAtLabel,
    claimAt: summary.claim?.at || '',
    claimAtLabel: summary.claim?.at ? formatKyivDateTime(summary.claim.at) : '',

    rejectReason: summary.rejectReason,
    adminNote: summary.adminNote,
    pausedAt: summary.pausedAt,
    pausedAtLabel: summary.pausedAt ? formatKyivDateTime(summary.pausedAt) : '',
    disabledAt: summary.disabledAt,
    disabledAtLabel: summary.disabledAt ? formatKyivDateTime(summary.disabledAt) : '',

    bannerId: summary.bannerId,
    // The place's own row, when the payment was confirmed and a banner exists.
    bannerStatus: str(banner?.status),
    bannerEnabled: banner ? banner.enabled !== false : null,

    lastEvent,
  }
}

// ---------------------------------------------------------------------------
// Search, filters, sorting
// ---------------------------------------------------------------------------

const digits = (value) => str(value).replace(/\D/g, '')

/**
 * One search field for the whole queue: the order number as it is printed
 * («TBN-100001», «№100001», «tbn100001»), the customer's name or company, the
 * phone in any spelling («050 111 22 33», «+380501112233»), the e-mail, and the
 * internal id when somebody pastes an address.
 */
export function matchAdOrder(order, query) {
  const needle = str(query).toLowerCase()
  if (!needle) return true

  const number = str(order?.orderNumber).toLowerCase()
  if (number && number.includes(needle)) return true
  const bareNumber = number.replace(/[^a-z0-9]/g, '')
  const bareNeedle = needle.replace(/[^a-z0-9]/g, '')
  if (bareNumber && bareNeedle && bareNumber.includes(bareNeedle)) return true

  if (str(order?.customerName).toLowerCase().includes(needle)) return true
  if (str(order?.email).toLowerCase().includes(needle)) return true
  if (str(order?.id).toLowerCase() === needle) return true

  const phoneNeedle = digits(needle)
  if (phoneNeedle.length >= 3 && digits(order?.phone).includes(phoneNeedle)) return true
  // «380…» typed in full against a stored «+380…» and the other way round.
  if (phoneNeedle.length >= 9 && digits(order?.phone).slice(-9) === phoneNeedle.slice(-9)) return true

  return false
}

/**
 * A Kyiv calendar day → the instants that bound it. The owner filters «за 26
 * листопада», and a purchase made at 23:40 that day must stay inside that day.
 */
export function adOrderDayRange({ from = '', to = '' } = {}) {
  const start = str(from).slice(0, 10)
  const end = str(to).slice(0, 10)
  return {
    startIso: /^\d{4}-\d{2}-\d{2}$/.test(start) ? kyivLocalToIso(`${start}T00:00:00`) : '',
    endIso: /^\d{4}-\d{2}-\d{2}$/.test(end) ? kyivLocalToIso(`${end}T23:59:59`) : '',
  }
}

/**
 * The rows the filters keep. `rows` are adOrderRow objects (or anything carrying
 * the same fields), so the panel and the server filter the very same shapes.
 *
 * `status` is accepted as a synonym of `placement` — older screens asked for
 * «статус», and a placement word is what they meant.
 */
export function filterAdOrders(rows, filters = {}, now = Date.now()) {
  const list = Array.isArray(rows) ? rows : []
  const query = str(filters.q)
  const service = str(filters.service)
  const payment = str(filters.payment)
  const placement = str(filters.placement || filters.status)
  const { startIso, endIso } = adOrderDayRange(filters)

  return list.filter((row) => {
    if (query && !matchAdOrder(row, query)) return false
    if (service && service !== 'all' && str(row.serviceKey) !== service) return false
    if (payment && payment !== 'all' && str(row.paymentStatus) !== payment) return false
    if (placement && placement !== 'all' && str(row.placementStatus) !== placement) return false
    if (startIso || endIso) {
      const created = momentOf(row.createdAt)
      if (!Number.isFinite(created)) return false
      if (startIso && created < new Date(startIso).getTime()) return false
      if (endIso && created > new Date(endIso).getTime()) return false
    }
    return true
  })
}

/** How the queue is ordered. Newest first is the default of every panel table. */
export const AD_ORDER_SORTS = [
  { id: 'newest', label: 'Спершу нові' },
  { id: 'oldest', label: 'Спершу давні' },
  { id: 'amount', label: 'За сумою' },
]

export function sortAdOrders(rows, sort = 'newest') {
  const list = [...(Array.isArray(rows) ? rows : [])]
  const byNewest = (a, b) =>
    String(b.createdAt).localeCompare(String(a.createdAt)) ||
    String(b.orderNumber).localeCompare(String(a.orderNumber))

  if (sort === 'oldest') {
    return list.sort(
      (a, b) =>
        String(a.createdAt).localeCompare(String(b.createdAt)) ||
        String(a.orderNumber).localeCompare(String(b.orderNumber)),
    )
  }
  if (sort === 'amount') {
    return list.sort(
      (a, b) => (Number(b.totalPrice) || 0) - (Number(a.totalPrice) || 0) || byNewest(a, b),
    )
  }
  return list.sort(byNewest)
}

/**
 * The numbers on the queue's head: how many orders each axis holds, which
 * service they belong to, what was really earned, and how many slips nobody has
 * looked at yet — the one counter that should not be zero for long.
 */
export function adOrderFacets(rows) {
  const list = Array.isArray(rows) ? rows : []
  const payment = {}
  const placement = {}
  AD_PAYMENT_STATES.forEach((state) => {
    payment[state] = 0
  })
  AD_PLACEMENT_STATES.forEach((state) => {
    placement[state] = 0
  })

  const services = new Map()
  let revenue = 0
  let needsDecision = 0

  for (const row of list) {
    if (payment[row.paymentStatus] !== undefined) payment[row.paymentStatus] += 1
    if (placement[row.placementStatus] !== undefined) placement[row.placementStatus] += 1
    if (row.paymentStatus === 'review') needsDecision += 1

    const paidAmount = row.paymentStatus === 'paid' ? whole(row.totalPrice) : 0
    revenue += paidAmount

    const key = str(row.serviceKey, 'other')
    const entry = services.get(key) || {
      key,
      label: str(row.serviceLabel) || AD_SERVICE_LABELS[key] || 'Реклама',
      count: 0,
      revenue: 0,
    }
    entry.count += 1
    entry.revenue += paidAmount
    services.set(key, entry)
  }

  return {
    total: list.length,
    payment,
    placement,
    revenue,
    needsDecision,
    services: [...services.values()].sort((a, b) => b.count - a.count),
  }
}

export default adOrderRow
