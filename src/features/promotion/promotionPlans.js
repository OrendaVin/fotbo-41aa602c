// The promotion vocabulary the INTERFACE speaks.
//
// The numbers themselves (plans, prices, placements) live in
// src/lib/promotions.js, because the server reads the very same file when it
// records a promotion. This module only turns them into the words and labels a
// seller sees: «7 днів · 99 ₴», «залишилось 3 дні», «до 23 лист. 2026».

import {
  PROMOTION_PLANS,
  PROMOTION_PLACEMENTS,
  planById,
  placementById,
  daysLeft,
  isPromoted,
  tierById,
  tierEndAt,
  durationLabel,
} from '../../lib/promotions.js'
import { tierOffers } from '../../lib/tierPricing.js'

/** The pill a promoted listing wears on its card and on its page. */
export const TOP_LABEL = 'ТОП'

/** Ukrainian plural: plural(3, ['день', 'дні', 'днів']) → «3 дні». */
export function plural(count, forms) {
  const n = Math.abs(Number(count) || 0)
  const mod10 = n % 10
  const mod100 = n % 100
  if (mod10 === 1 && mod100 !== 11) return forms[0]
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return forms[1]
  return forms[2]
}

const hryvnia = (value) => `${Math.round(Number(value) || 0).toLocaleString('uk-UA')} ₴`

/** The four day plans as the dialog draws them: label, price, price per day. */
export const planCards = PROMOTION_PLANS.map((plan) => ({
  ...plan,
  priceLabel: hryvnia(plan.price),
  perDayLabel: `${hryvnia(Math.round(plan.price / plan.days))}/день`,
}))

/** Where the listing can be shown — «ТОП каталогу», «Виділення в розділі»… */
export const placementOptions = PROMOTION_PLACEMENTS

export const planLabel = (id) => planById(id)?.label || '—'
export const placementLabel = (id) => placementById(id).label

/** «23 лист. 2026» — the day a promotion ends. */
export function expiryLabel(until) {
  if (!until) return '—'
  const date = new Date(until)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleDateString('uk-UA', { day: 'numeric', month: 'short', year: 'numeric' })
}

/** «залишилось 3 дні» / «завершилось» — how much of a promotion is left. */
export function daysLeftLabel(until) {
  const days = daysLeft(until)
  if (days <= 0) return 'завершилось'
  return `залишилось ${days} ${plural(days, ['день', 'дні', 'днів'])}`
}

/** One line for a card or a row: «ТОП до 23 лист. 2026». */
export function promotedLine(listing) {
  if (!isPromoted(listing)) return ''
  return `${TOP_LABEL} до ${expiryLabel(listing.promotedUntil)}`
}

/** The sentence under a promoted listing on its own page. */
export function promotedNote(listing) {
  if (!isPromoted(listing)) return ''
  const tier = tierById(listing?.promotionTier)
  const where = tier ? `у ряді ${tier.label}` : 'у рекламі'
  return `Об’явлення ${where} — ${daysLeftLabel(
    listing.promotionExpiresAt || listing.promotedUntil
  )}, до ${expiryLabel(listing.promotionExpiresAt || listing.promotedUntil)}`
}

/** «ТОП каталогу · 7 днів · 99 ₴» — what was bought, in one line. */
export function promotionSummary(promotion) {
  if (!promotion) return ''
  return [
    placementLabel(promotion.placement),
    planLabel(promotion.plan),
    hryvnia(promotion.price),
  ]
    .filter(Boolean)
    .join(' · ')
}

// --- VIP and ТОП: the two rows the owner sells ------------------------------
//
// A listing is always published in the ordinary way first; VIP and ТОП are paid
// upgrades bought afterwards. Their prices and lengths are the owner's settings,
// never constants in the interface — so every screen reads them through
// `tierCards(settings)` and shows exactly what the server will charge.

/** Both tiers as the dialog draws them: on sale or not, price, length, and the
 *  LENGTHS they are sold in — with the prices from the owner's price list
 *  (РЕКЛАМА › Ціни та тарифи). `pricing` is the store read from
 *  /api/promotion-pricing; without it the older settings row answers, exactly
 *  as before. `offers` is the public campaigns answer (РЕКЛАМА › Акції та
 *  знижки): a term under a campaign then carries the struck-through base price,
 *  the price that will be charged, the saving and the end of the deal. */
export const tierCards = (settings, pricing = null, offers = null) =>
  tierOffers(settings, pricing, offers)

/** «VIP» / «ТОП» — the short name of a tier. */
export const tierLabel = (id) => tierById(id)?.label || '—'

/** «VIP-об’явлення» — the name a screen uses as a heading. */
export const tierTitle = (id) => tierById(id)?.title || '—'

/** «VIP · залишилось 3 дні» — what a listing wears right now, or ''. */
export function tierNote(listing) {
  const tier = tierById(listing?.promotionTier)
  if (!tier) return ''
  const left = daysLeft(listing?.promotionExpiresAt || listing?.promotedUntil)
  if (left <= 0) return ''
  return `${tier.label} · залишилось ${left} ${plural(left, ['день', 'дні', 'днів'])}`
}

/** «7 днів» — how long a tier runs, from the owner's settings. */
export const tierDuration = (days) => durationLabel(days)

/** The date a tier bought now would end — printed before the seller pays. */
export const tierEndLabel = (listing, days) => expiryLabel(tierEndAt(listing, days))

// --- Where «Оплатити» leads -------------------------------------------------
//
// Picking a row no longer pays for it inside the sheet. The chooser only says
// WHAT is bought; the money is handled on one dedicated screen — the receipt of
// /payment/:kind/:id — where the price, the card and the code live together.
// The addresses below are the only place that screen's shape is written down,
// so the chooser, the listing page and the cabinet always send the seller to
// the same place.

const idPart = (id) => encodeURIComponent(String(id || ''))

/** «/payment/tier/42?tier=vip&days=14» — the receipt of one paid row of a
 *  listing. The length is part of the address because VIP and ТОП are sold in
 *  several of them: the receipt must charge the length the seller picked, not
 *  the one the older settings row happens to hold. */
export const tierPayPath = (listingId, tierId, days = 0) => {
  const term = Math.round(Number(days) || 0)
  const row = String(tierId).toLowerCase() === 'top' ? 'top' : 'vip'
  return `/payment/tier/${idPart(listingId)}?tier=${row}${term > 0 ? `&days=${term}` : ''}`
}

/** «/payment/plan/42?plan=7d&placement=top» — the same for a plan placement. */
export const planPayPath = (listingId, { plan = '7d', placement = 'top' } = {}) =>
  `/payment/plan/${idPart(listingId)}?plan=${encodeURIComponent(plan)}&placement=${encodeURIComponent(
    placement
  )}`
