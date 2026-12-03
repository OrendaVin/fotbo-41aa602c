// ── «Тов-баннер»: the purchase behind the paid strip ────────────────────────
//
// A buyer — a guest without any account just as well as a registered seller —
// orders the strip that sits on every listing page. The order is one row of
// `db.json` → `bannerOrders`, and everything a screen needs is on it:
//
//   { id, orderNumber, service, serviceKey, status,
//     customerName, phone, email, userId,
//     termDays, basePrice, discountAmount, totalPrice, currency,
//     promotionId, promotionTitle, discountType, discountValue, priceSnapshot,
//     desktopImageUrl, mobileImageUrl, targetUrl,
//     receiptId, claim, history,
//     createdAt, updatedAt, paidAt, startsAt, endsAt, bannerId, adminNote }
//
// THE ORDER IS NOT THE ADVERTISEMENT. An order says what was bought and whether
// it was paid; the banner that actually appears on the site is a row of
// `productBanners` (see src/lib/productBanner.js), created AT THE MOMENT THE
// OWNER CONFIRMS THE PAYMENT. An unpaid order therefore cannot show anything on
// the site — there is nothing to show yet.
//
// PAYMENT IS THE OWNER'S DECISION, THE CLOCK IS THE TRUTH. The order stands at
// `pending_payment` until the owner confirms the money; the purchased length
// then runs from that moment. When it ends, `bannerOrderStatus()` answers
// `expired` from the dates alone, so no cleanup job has to remember anything —
// and the strip itself stops appearing because the place derives its own status
// from the very same window.
//
// THE PRICE IS FROZEN INTO THE ORDER. `basePrice`, `discountAmount`,
// `totalPrice` and `priceSnapshot` are copies, not references: the owner may
// change the price list or end a campaign tomorrow, and the order must still say
// what the buyer was quoted and what he paid.
//
// This module is pure: no fetch, no db, no React. The server
// (server-product-banner-orders.js), the panel and the buyer's screens read
// their rules from here, so «what is a valid order» and «is this paid order
// still running» have exactly one definition.

import { safeHref } from './adBanners.js'
import { uaPhoneDigits } from './format.js'
import { validateBuyerContacts } from './contactForm.js'
import { durationLabel } from './promotions.js'
import { normalizeDays, priceLabel } from './promotionPricing.js'
import { PRODUCT_BANNER_TIMEZONE, formatKyivDateTime, timeOf } from './productBanner.js'

/** The collection this feature owns. Nothing else in db.json is written. */
export const BANNER_ORDER_COLLECTION = 'bannerOrders'

/** What the order buys: the one advertising place called «Тов-баннер». */
export const BANNER_ORDER_SERVICE = 'productBanner'
export const BANNER_ORDER_SERVICE_KEY = 'tv_banner'
export const BANNER_ORDER_SERVICE_LABEL = 'Тов-баннер'

/** «TBN-100001» — a number a buyer can read off the phone and quote. */
export const BANNER_ORDER_NUMBER_PREFIX = 'TBN'

/** Everything about a banner order is read in Ukrainian time. */
export const BANNER_ORDER_TIMEZONE = PRODUCT_BANNER_TIMEZONE

/** How long a purchase may be (the price list sells 1…30; the ceiling is safety). */
const DAY = 24 * 60 * 60 * 1000
const MAX_TERM_DAYS = 365

/** The two pictures a buyer uploads: what may be attached and how big. */
export const BANNER_ORDER_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
export const BANNER_ORDER_IMAGE_MAX_BYTES = 8 * 1024 * 1024

/** The states of an order, as every screen prints them. */
export const BANNER_ORDER_STATUS_LABELS = {
  pending_payment: 'Очікує оплати',
  paid: 'Оплачено, показ заплановано',
  active: 'Показується',
  // The owner's two switches: a paid campaign he stopped, and one he took off
  // for good. Both keep the bought window — only the display changes.
  paused: 'Призупинено',
  disabled: 'Вимкнено',
  expired: 'Термін минув',
  rejected: 'Відхилено',
  cancelled: 'Скасовано',
}

export const BANNER_ORDER_STATUSES = Object.keys(BANNER_ORDER_STATUS_LABELS)

/** The payment half: what the buyer and the owner need to know about the money. */
export const BANNER_ORDER_PAYMENT_LABELS = {
  unpaid: 'Не оплачено',
  review: 'Квитанція на перевірці',
  paid: 'Оплату підтверджено',
  rejected: 'Оплату відхилено',
}

export const BANNER_ORDER_PAYMENT_METHODS = {
  card: 'Переказ на картку',
}

/** The one sentence a guest sees when the order is not his to open. */
export const BANNER_ORDER_ACCESS_MESSAGE =
  'Вкажіть номер замовлення та телефон або електронну пошту, вказані при оформленні.'

// ---------------------------------------------------------------------------
// Small, forgiving readers
// ---------------------------------------------------------------------------

const str = (value, fallback = '') =>
  value == null ? fallback : String(value).trim() || fallback

const money = (value) => {
  const parsed = Math.round(Number(value))
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0
}

const whole = (value, fallback = 0) => {
  const parsed = Math.round(Number(value))
  return Number.isFinite(parsed) ? parsed : fallback
}

/** An uploaded file on this site, or an https picture. Anything else is dropped. */
export function bannerImageUrl(value) {
  const raw = str(value)
  if (!raw) return ''
  if (/^\/uploads\/[\w.-]+$/i.test(raw)) return raw
  if (/^https:\/\/[^\s]+$/i.test(raw)) return raw
  return ''
}

/**
 * What the buyer typed as a contact, in one comparable form: a phone as its nine
 * digits, an e-mail lowercased. `''` when it is neither.
 */export function normalizeContact(value) {
  const raw = str(value)
  if (!raw) return ''
  // An e-mail is compared lowercased — a guest who types «Ivan@Example.com»
  // must find the order he placed as «ivan@example.com».
  if (raw.includes('@')) return raw.toLowerCase()
  const digits = uaPhoneDigits(raw)
  return digits.length === 9 ? `tel:${digits}` : ''
}

/** Both contacts of an order, normalised — what a guest lookup compares against. */
export function bannerOrderContacts(order) {
  const record = order || {}
  return [normalizeContact(record.phone), normalizeContact(record.email)].filter(Boolean)
}

/** Does the contact the guest typed belong to this order (phone OR e-mail)? */
export function contactMatchesOrder(order, contact) {
  const wanted = normalizeContact(contact)
  if (!wanted) return false
  return bannerOrderContacts(order).includes(wanted)
}

/** «7 днів» — the term as a buyer reads it. */
export const bannerTermLabel = (days) => durationLabel(normalizeDays(days))

/** «150 ₴» — the money as every screen prints it. */
export const bannerMoneyLabel = (value) => priceLabel(money(value))

// ---------------------------------------------------------------------------
// One stored row → the record every screen can trust
// ---------------------------------------------------------------------------

/**
 * Forgiving on purpose: a hand-edited db.json or a half-filled form must never
 * leave a screen with `undefined` where a number, a date or a picture belongs.
 */
export function normalizeBannerOrder(raw = {}) {
  const record = raw || {}
  const status = str(record.status)
  // A stored row carries the slip as an object (`receipt`); what the SERVER
  // sends a buyer carries it as three flat fields instead. Both shapes are
  // turned into the same object here, so a screen can print the file, its
  // format and its date from whichever one it received.
  const receipt = record.receipt && typeof record.receipt === 'object'
    ? { ...record.receipt }
    : str(record.receiptFileName) || str(record.receiptId)
      ? {
          fileName: '',
          originalName: str(record.receiptFileName),
          mimeType: str(record.receiptMimeType),
          size: Math.max(0, whole(record.receiptSize, 0)),
          uploadedAt: str(record.receiptUploadedAt),
        }
      : null
  const claim = record.claim && typeof record.claim === 'object' ? { ...record.claim } : null

  return {
    id: str(record.id),
    orderNumber: str(record.orderNumber ?? record.number).toUpperCase(),
    service: str(record.service, BANNER_ORDER_SERVICE),
    serviceKey: str(record.serviceKey, BANNER_ORDER_SERVICE_KEY),
    serviceLabel: str(record.serviceLabel, BANNER_ORDER_SERVICE_LABEL),
    status: BANNER_ORDER_STATUSES.includes(status) ? status : 'pending_payment',

    customerName: str(record.customerName ?? record.name),
    phone: str(record.phone),
    email: str(record.email).toLowerCase(),
    userId: str(record.userId),

    termDays: Math.max(0, whole(record.termDays ?? record.days, 0)),
    basePrice: money(record.basePrice),
    discountAmount: money(record.discountAmount),
    totalPrice: money(record.totalPrice ?? record.amount),
    currency: str(record.currency, 'UAH'),
    promotionId: str(record.promotionId),
    promotionTitle: str(record.promotionTitle),
    discountType: str(record.discountType),
    discountValue: Math.max(0, Number(record.discountValue) || 0),
    priceSnapshot:
      record.priceSnapshot && typeof record.priceSnapshot === 'object'
        ? { ...record.priceSnapshot }
        : null,

    // The requisites the buyer was SHOWN when he placed this order, frozen at
    // that moment (bannerPaymentSnapshot in src/lib/bannerPaymentSettings.js).
    // The owner may change the card tomorrow — yesterday's order has to keep
    // saying where ITS money was sent, or the transfer on the statement can no
    // longer be matched to the order that asked for it.
    paymentSnapshot:
      record.paymentSnapshot && typeof record.paymentSnapshot === 'object'
        ? { ...record.paymentSnapshot }
        : null,

    desktopImageUrl: bannerImageUrl(record.desktopImageUrl ?? record.imageDesktopUrl),
    mobileImageUrl: bannerImageUrl(record.mobileImageUrl ?? record.imageMobileUrl),
    targetUrl: safeHref(record.targetUrl ?? record.linkUrl),

    receiptId: str(record.receiptId),
    receipt,
    claim,
    history: (Array.isArray(record.history) ? record.history : [])
      .filter((row) => row && typeof row === 'object')
      .map((row) => ({
        at: str(row.at),
        type: str(row.type),
        label: str(row.label),
        by: str(row.by, 'system'),
        note: str(row.note),
      }))
      .slice(0, 60),

    paymentMethod: str(record.paymentMethod),
    requestId: str(record.requestId),
    createdAt: str(record.createdAt),
    updatedAt: str(record.updatedAt),
    paidAt: str(record.paidAt),
    startsAt: str(record.startsAt),
    endsAt: str(record.endsAt),
    bannerId: str(record.bannerId),
    adminNote: str(record.adminNote),
    rejectReason: str(record.rejectReason),
    expiresNotifiedAt: str(record.expiresNotifiedAt),

    // The owner's two switches, stamped with the moment and by whom. They never
    // move the bought window: a pause stops the display, not the clock.
    pausedAt: str(record.pausedAt),
    pausedBy: str(record.pausedBy),
    disabledAt: str(record.disabledAt),
    disabledBy: str(record.disabledBy),

    // NEVER sent to a screen: the hashes of the guest's access keys. A list, so
    // a second device (or a re-issued key after a lookup) does not close the
    // order page that is already open on the first one.
    accessHashes: [
      ...new Set(
        [
          ...(Array.isArray(record.accessHashes) ? record.accessHashes : []),
          record.accessHash,
        ]
          .map((value) => str(value))
          .filter(Boolean),
      ),
    ].slice(-8),
  }
}

// ---------------------------------------------------------------------------
// Where an order stands
// ---------------------------------------------------------------------------

/**
 * `pending_payment` · `paid` · `active` · `expired` · `rejected` · `cancelled`,
 * at a given moment.
 *
 * `rejected` and `cancelled` are the owner's (or the buyer's) decisions and win
 * over the clock. Everything else follows the money and the dates: no payment,
 * no show; a window that already closed, `expired` — without anybody having to
 * clear a flag by hand.
 */
export function bannerOrderStatus(order, now = Date.now()) {
  const record = order || {}
  const at = typeof now === 'number' ? now : new Date(now).getTime()

  if (record.status === 'cancelled') return 'cancelled'
  if (!record.paidAt) return record.status === 'rejected' ? 'rejected' : 'pending_payment'

  const end = timeOf(record.endsAt)
  if (Number.isFinite(end) && at > end) return 'expired'

  // The owner's switches come after the clock: a paused campaign whose term
  // ended is over, not paused. They come before «заплановано», because a
  // campaign stopped before it started must not read «почнеться».
  if (record.disabledAt) return 'disabled'
  if (record.pausedAt) return 'paused'

  const start = timeOf(record.startsAt)
  if (Number.isFinite(start) && at < start) return 'paid'

  return 'active'
}

/** The payment half of the story, in one word. */
export function bannerOrderPaymentState(order) {
  const record = order || {}
  if (record.paidAt) return 'paid'
  if (record.status === 'rejected') return 'rejected'
  if (record.claim?.at) return 'review'
  return 'unpaid'
}

/** Whole days left in the paid term (0 when the term already ran out). */
export function bannerOrderDaysLeft(order, now = Date.now()) {
  const end = timeOf(order?.endsAt)
  if (!Number.isFinite(end)) return 0
  return Math.max(0, Math.ceil((end - now) / DAY))
}

/** Is this order still open for a payment to be claimed? */
export function bannerOrderAcceptsPayment(order) {
  const record = order || {}
  if (record.paidAt) return false
  return record.status !== 'cancelled'
}

// ---------------------------------------------------------------------------
// What a screen prints
// ---------------------------------------------------------------------------

/**
 * The order as the panel and the buyer's own screens print it: the stored row
 * plus every label, so no component has to know how a price or a date is
 * spelled.
 */
export function bannerOrderSummary(order, now = Date.now()) {
  const record = normalizeBannerOrder(order)
  const status = bannerOrderStatus(record, now)
  const paymentState = bannerOrderPaymentState(record)

  return {
    ...record,
    status,
    statusLabel: BANNER_ORDER_STATUS_LABELS[status] || '',
    paymentState,
    paymentLabel: BANNER_ORDER_PAYMENT_LABELS[paymentState] || '',
    termLabel: bannerTermLabel(record.termDays),
    basePriceLabel: bannerMoneyLabel(record.basePrice),
    discountLabel: bannerMoneyLabel(record.discountAmount),
    totalPriceLabel: bannerMoneyLabel(record.totalPrice),
    hasDiscount: record.discountAmount > 0,
    daysLeft: bannerOrderDaysLeft(record, now),
    createdAtLabel: formatKyivDateTime(record.createdAt),
    paidAtLabel: formatKyivDateTime(record.paidAt),
    startsAtLabel: formatKyivDateTime(record.startsAt),
    endsAtLabel: formatKyivDateTime(record.endsAt),
    hasReceipt: Boolean(
      record.receiptId || record.receipt?.fileName || record.receipt?.originalName,
    ),
    // The slip's own file facts, so a buyer's screen can draw a preview and
    // name the format («Фото JPG») without guessing from the file name.
    receiptFileName: record.receipt?.originalName || '',
    receiptMimeType: record.receipt?.mimeType || '',
    receiptUploadedAt: record.receipt?.uploadedAt || '',
    receiptUploadedAtLabel: formatKyivDateTime(record.receipt?.uploadedAt || ''),
    hasDesktopImage: Boolean(record.desktopImageUrl),
    hasMobileImage: Boolean(record.mobileImageUrl),
  }
}

/**
 * What a BUYER may see — his own order, or a guest's after proving the number
 * and the contact. No access hash, no request id, no history of who did what.
 */
export function publicBannerOrder(order, now = Date.now()) {
  if (!order) return null
  const summary = bannerOrderSummary(order, now)
  const {
    accessHashes,
    requestId,
    history,
    receipt,
    priceSnapshot,
    // The frozen requisites travel to the buyer as the `payment` answer of his
    // page (composed by the server for HIM), not as an internal field of the
    // order — so the order itself stays exactly as small as before.
    paymentSnapshot,
    expiresNotifiedAt,
    ...rest
  } = summary

  return {
    ...rest,
    receiptFileName: receipt?.originalName || '',
    receiptUploadedAt: receipt?.uploadedAt || '',
  }
}

/**
 * What the PANEL may see: the buyer's order plus the audit trail and the price
 * snapshot the order was quoted at. Still without the access hash — nothing the
 * owner's browser receives can open somebody else's order.
 */
export function adminBannerOrder(order, now = Date.now()) {
  const { accessHashes, ...summary } = bannerOrderSummary(order, now)
  return { ...summary, receiptFileName: summary.receipt?.originalName || '' }
}

/** One line for the audit journal — «which order, what money, till when». */
export function bannerOrderAuditLine(order, now = Date.now()) {
  const summary = bannerOrderSummary(order, now)
  const term = summary.endsAtLabel ? `, до ${summary.endsAtLabel}` : ''
  return `${summary.orderNumber || summary.id} · ${summary.customerName} · ${
    summary.termLabel
  } · ${summary.totalPriceLabel} · ${summary.statusLabel}${term}`.slice(0, 900)
}

// ---------------------------------------------------------------------------
// The order's number, its window, its history line
// ---------------------------------------------------------------------------

/** «TBN-100001» — the next number nobody has used yet. */
export function nextBannerOrderNumber(rows, prefix = BANNER_ORDER_NUMBER_PREFIX) {
  const list = Array.isArray(rows) ? rows : []
  const taken = new Set(list.map((row) => str(row?.orderNumber ?? row?.number).toUpperCase()))

  let counter = 100000
  for (const row of list) {
    const found = /(\d{6})/.exec(str(row?.orderNumber ?? row?.number))
    if (found) counter = Math.max(counter, Number(found[1]))
  }
  for (let attempt = 0; attempt < 1000; attempt += 1) {
    counter += 1
    const number = `${prefix}-${counter}`
    if (!taken.has(number)) return number
  }
  return `${prefix}-${Date.now()}`
}

/**
 * The window the advertisement runs for, counted from the moment the money is
 * confirmed. `null` when the order carries no usable length.
 */
export function bannerActivationWindow(order, now = Date.now()) {
  const days = Math.min(MAX_TERM_DAYS, normalizeDays(order?.termDays))
  if (!days) return null
  const at = typeof now === 'number' ? now : new Date(now).getTime()
  if (!Number.isFinite(at)) return null
  return { startsAt: new Date(at).toISOString(), endsAt: new Date(at + days * DAY).toISOString(), days }
}

/** One line of the order's own history — the panel lists these under the card. */
export function bannerOrderEvent(type, label, { at = new Date().toISOString(), by = 'system', note = '' } = {}) {
  return { at, type: str(type), label: str(label), by: str(by, 'system'), note: str(note) }
}

// ---------------------------------------------------------------------------
// Validation — the ONLY gate between a form and db.json
// ---------------------------------------------------------------------------

/**
 * A payload from the order form (or the panel) → the fields safe to store, or a
 * sentence the buyer can act on.
 *
 * `terms` is the list of lengths the price list actually sells right now: a
 * purchase of a length nobody sells is refused here, so a browser can never
 * order «1 день» for a price the owner switched off.
 */
export function validateBannerOrderInput(input = {}, { terms = [] } = {}) {
  const record = input || {}

  // Імʼя, телефон і пошта перевіряються ТИМ САМИМ модулем, що й у формі
  // (src/lib/contactForm.js): девʼять цифр після +380, пошта у форматі
  // name@example.com, імʼя щонайменше з двох літер. Покупець не може отримати
  // від сервера іншу відповідь, ніж від екрана.
  const contacts = validateBuyerContacts({
    customerName: record.customerName ?? record.name,
    phone: record.phone,
    email: record.email,
  })
  if (!contacts.ok) return { ok: false, error: contacts.error, errors: contacts.errors }

  const { customerName, phone, email } = contacts.value

  const desktopRaw = str(record.desktopImageUrl ?? record.imageDesktopUrl)
  const desktop = bannerImageUrl(desktopRaw)
  if (!desktop) {
    return {
      ok: false,
      error: desktopRaw
        ? 'Зображення для комп’ютера має бути завантажене на сайт або посиланням https://.'
        : 'Завантажте зображення для комп’ютера — 1200 × 200 px.',
    }
  }

  const mobileRaw = str(record.mobileImageUrl ?? record.imageMobileUrl)
  const mobile = mobileRaw ? bannerImageUrl(mobileRaw) : ''
  if (mobileRaw && !mobile) {
    return {
      ok: false,
      error: 'Зображення для телефона має бути завантажене на сайт або посиланням https://.',
    }
  }

  const linkRaw = str(record.targetUrl ?? record.linkUrl)
  if (!linkRaw) return { ok: false, error: 'Вкажіть посилання, на яке веде баннер.' }
  const targetUrl = safeHref(linkRaw)
  if (!/^(https?:\/\/|\/(?!\/))/i.test(targetUrl)) {
    return { ok: false, error: 'Посилання має починатися з https:// або з / для сторінки сайту.' }
  }

  const termDays = normalizeDays(record.termDays ?? record.days)
  const sold = (Array.isArray(terms) ? terms : []).map((row) => normalizeDays(row)).filter(Boolean)
  if (!termDays) {
    return {
      ok: false,
      error: sold.length
        ? `Оберіть строк розміщення: ${sold.map((days) => bannerTermLabel(days)).join(', ')}.`
        : 'Оберіть строк розміщення.',
    }
  }
  if (sold.length && !sold.includes(termDays)) {
    return {
      ok: false,
      error: `Цей строк зараз не продається. Доступні: ${sold
        .map((days) => bannerTermLabel(days))
        .join(', ')}.`,
    }
  }

  return {
    ok: true,
    order: {
      customerName,
      phone,
      email,
      desktopImageUrl: desktop,
      mobileImageUrl: mobile,
      targetUrl,
      termDays,
    },
  }
}

// ---------------------------------------------------------------------------
// The picture a buyer uploads
// ---------------------------------------------------------------------------

/**
 * The type read out of the file itself, so an `.html` renamed to `.jpg` is
 * never stored in the public uploads folder. `''` when it is not a picture.
 */
export function sniffImageType(bytes) {
  if (!bytes || bytes.length < 12) return ''
  const ascii = (start, end) => {
    let out = ''
    for (let index = start; index < end; index += 1) out += String.fromCharCode(bytes[index])
    return out
  }
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg'
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return 'image/png'
  }
  if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46) return 'image/gif'
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'image/webp'
  return ''
}

export default normalizeBannerOrder
