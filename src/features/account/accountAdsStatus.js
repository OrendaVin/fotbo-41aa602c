// ── «Моя реклама»: the words the cabinet prints about an advertising order ──
//
// src/lib/myAds.js derives WHAT an order is — its price breakdown, its two
// states (money and placement), its dates and the bucket it belongs to. It is
// the single source of truth and this module never recomputes any of it.
//
// What lives here is the second half: HOW that is said on the cabinet's cards.
// Which pill tone a service gets, what a thumbnail falls back to, what a window
// reads as in one line, what an empty bucket means, what the pay button says.
// Kept in one file so the list, the detail view and any later screen phrase the
// same order identically — a buyer must not read «завершено» on a card and
// «показується» in its own sheet.
//
// Pure: no fetch, no React, no dates of its own.

import { MY_AD_FILTERS, filterMyAds } from '../../lib/myAds.js'

/** The five buckets of the list: Усі · Активні · Очікують оплати · Завершені · Скасовані. */
export const AD_FILTERS = MY_AD_FILTERS

/** Only the orders of one bucket — the same rule the counters use. */
export const ordersFor = filterMyAds

/** What an empty bucket means, in the buyer's words rather than in ours. */
export const AD_FILTER_EMPTY = {
  all: 'Рекламних замовлень ще немає.',
  active: 'Немає активних розміщень — нічого не показується просто зараз.',
  pending: 'Усі рахунки закриті: оплачувати нічого.',
  completed: 'Завершених розміщень ще немає.',
  cancelled: 'Скасованих замовлень немає.',
}

/** A stable key for React and for the ?order= address — the id the feed gave. */
export const orderKey = (order) => String(order?.id || order?.orderNumber || '')

// The two paid tiers are the site's gold and slate accents; everything else is
// a neutral service label, so the pills that matter (payment, placement) keep
// the reader's eye.
const SERVICE_TONE = { vip: 'gold', top: 'info' }

export const serviceTone = (type) => SERVICE_TONE[type] || 'neutral'

/**
 * The pictures an order can carry: the two banner layouts, and the photo of the
 * listing a VIP/ТОП placement promotes. Empty strings, never null, so a caller
 * can test the whole object at once.
 */
export function artworkOf(order) {
  const row = order || {}
  const desktop = row.desktopImageUrl || ''
  const mobile = row.mobileImageUrl || ''
  const listing = row.listingImage || ''
  return { desktop, mobile, listing, any: Boolean(desktop || mobile || listing) }
}

/**
 * The 56px thumbnail of a row: the listing's own photo when the order promotes
 * one, otherwise the banner's desktop layout. `wide` says the picture is a 6×1
 * strip, so the card can draw it in a wider frame instead of cropping a square
 * out of the middle of an advertisement.
 */
export function thumbOf(order) {
  const art = artworkOf(order)
  if (art.listing) {
    return {
      url: art.listing,
      wide: false,
      alt: order?.listingName ? `Фото: ${order.listingName}` : 'Фото оголошення',
    }
  }
  const banner = art.desktop || art.mobile
  if (!banner) return null
  return {
    url: banner,
    wide: true,
    alt: order?.orderNumber
      ? `Банер замовлення №${order.orderNumber}`
      : 'Зображення рекламного банера',
  }
}

const days = (value) => {
  const count = Math.max(0, Math.round(Number(value) || 0))
  return `${count} дн.`
}

/**
 * The window of the placement as ONE line: when it is showing until, when it
 * starts, or why nothing is on the site yet. Derived states only — the card
 * never compares dates itself.
 */
export function windowPhrase(order) {
  const row = order || {}
  const term = row.termLabel ? `Строк ${row.termLabel}` : ''
  const withTerm = (text) => (term ? `${term} · ${text}` : text)

  switch (row.placementStatus) {
    case 'active':
      return withTerm(
        row.endsAtLabel
          ? `показується до ${row.endsAtLabel}${row.daysLeft > 0 ? ` · ${days(row.daysLeft)}` : ''}`
          : 'показується',
      )
    case 'scheduled':
      return withTerm(row.startsAtLabel ? `показ з ${row.startsAtLabel}` : 'показ почнеться найближчим часом')
    case 'expired':
      return withTerm(row.endsAtLabel ? `завершено ${row.endsAtLabel}` : 'завершено')
    case 'cancelled':
      return 'Розміщення скасовано'
    default:
      if (row.paymentStatus === 'paid') return withTerm('очікує підтвердження в панелі')
      if (row.paymentStatus === 'review') return withTerm('перевіряємо оплату — показ ще не почався')
      return withTerm('показ почнеться після оплати')
  }
}

/** The one button that moves an unpaid order forward. */
export const payLabel = (order) =>
  order?.paymentStatus === 'review' ? 'Дані оплати' : 'Сплатити'

/** An order can only be paid while the derivation gave it somewhere to pay. */
export const canPay = (order) => Boolean(order?.payPath)

/** The line under the price: where the amount came from. */
export function pricePhrase(order) {
  const row = order || {}
  if (row.includedInPlan) return row.planLabel || 'Включено в пакет'
  if (row.hasDiscount) {
    return row.promotionTitle
      ? `Акція «${row.promotionTitle}» · економія ${row.discountLabel}`
      : `Знижка ${row.discountLabel}`
  }
  return 'Ціна зафіксована в замовленні'
}
