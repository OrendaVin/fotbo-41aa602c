// Promotion plans — ONE module shared by the server and the interface.
//
// A seller can push one listing to the top of its section for a few days. The
// plans, their prices and the placements live here so the dialog, the account
// page and the server that records the payment all read the same numbers.
//
// Nothing here talks to the API: it is the vocabulary of a promotion.

import { promotionWindows } from './listingTiers.js'

export const PROMOTION_PLANS = [
  { id: '3d', days: 3, price: 49, label: '3 дні', hint: 'Спробувати' },
  { id: '7d', days: 7, price: 99, label: '7 днів', hint: 'Найпопулярніший', popular: true },
  { id: '14d', days: 14, price: 169, label: '14 днів', hint: 'Два тижні' },
  { id: '30d', days: 30, price: 299, label: '30 днів', hint: 'Найвигідніше' },
]

export const PROMOTION_PLACEMENTS = [
  {
    id: 'top',
    label: 'ТОП каталогу',
    hint: 'Об’явлення стоїть першим у своєму розділі',
  },
  {
    id: 'category',
    label: 'Виділення в розділі',
    hint: 'Зелена позначка ТОП на картці',
  },
  {
    id: 'home',
    label: 'Головна сторінка',
    hint: 'Показ у блоці рекомендованих на головній',
  },
]

export const planById = (id) => PROMOTION_PLANS.find((plan) => plan.id === String(id)) || null

export const placementById = (id) =>
  PROMOTION_PLACEMENTS.find((item) => item.id === String(id)) || PROMOTION_PLACEMENTS[0]

export const PROMOTION_STATUS = {
  active: { label: 'Активне', tone: 'buy' },
  expired: { label: 'Завершилось', tone: 'muted' },
  cancelled: { label: 'Скасоване', tone: 'sold' },
}

const DAY_MS = 24 * 60 * 60 * 1000

/** When a promotion bought now would end. */
export function promotionEnd(startAt, days) {
  const start = startAt ? new Date(startAt).getTime() : Date.now()
  return new Date(start + Number(days || 0) * DAY_MS).toISOString()
}

/**
 * Does this listing carry a PAID PLACEMENT THAT IS RUNNING RIGHT NOW?
 *
 * Only «is one of the two running?» — the answer a screen needs to print a pill
 * or to offer «Продовжити». It is NOT a ranking rule: VIP and ТОП buy two
 * different addresses (see src/lib/listingTiers.js), so a feed must never lift a
 * row just because this is true. Ordering asks `compareFeedOrder()`.
 *
 * Read through `promotionWindows()` on purpose: a stored flag is not a payment.
 * Both windows are checked (`vipUntil` / `topUntil` as well as the shared
 * `promotionExpiresAt` / `promotedUntil`), so a seller who switched placements
 * keeps the days he paid for, and a placement whose date has passed is gone.
 */
export function isPromoted(listing, now = Date.now()) {
  const windows = promotionWindows(listing, now)
  return Boolean(windows.vip || windows.top)
}

/** Whole days left, rounded up — «залишилось 3 дні». */
export function daysLeft(until) {
  if (!until) return 0
  const diff = new Date(until).getTime() - Date.now()
  if (!Number.isFinite(diff) || diff <= 0) return 0
  return Math.ceil(diff / DAY_MS)
}

/** The status a stored promotion row has right now, not the one it was saved with. */
export function liveStatus(promotion) {
  if (!promotion) return 'expired'
  if (promotion.status === 'cancelled') return 'cancelled'
  const until = new Date(promotion.endAt || 0).getTime()
  return Number.isFinite(until) && until > Date.now() ? 'active' : 'expired'
}

/** «1 234 ₴» — the price of one plan, as the dialog shows it. */
export const planPrice = (plan) => `${Number(plan?.price || 0).toLocaleString('uk-UA')} ₴`

// --- VIP and ТОП: the two tiers the owner sells -----------------------------
//
// A listing is ALWAYS published in the ordinary way first. VIP and ТОП are
// paid upgrades on top of that: VIP takes the first row of the home page, ТОП
// the second one, and everything else follows below them.
//
// The owner sets the price and the length of each tier in the panel, and can
// switch either one off — so the numbers below are only the starting point,
// never the truth. The dialog, the home page, the cabinet and the routes that
// charge for a tier all read the stored settings through this module.

export const PROMOTION_TIERS = [
  {
    id: 'vip',
    label: 'VIP',
    title: 'VIP-об’явлення',
    hint: 'Перший ряд на головній сторінці — найпомітніше місце сайту',
    tone: 'vip',
  },
  {
    id: 'top',
    label: 'ТОП',
    title: 'ТОП-об’явлення',
    hint: 'Другий ряд на головній — одразу під VIP',
    tone: 'top',
  },
]

export const tierById = (id) => PROMOTION_TIERS.find((tier) => tier.id === String(id)) || null

/** The row in `promotionSettings` that holds the owner's prices. */
export const PROMOTION_SETTINGS_ID = 'promotion'

/** What the site uses until the owner saves something else. */
export const PROMOTION_SETTINGS_DEFAULTS = {
  id: PROMOTION_SETTINGS_ID,
  vipEnabled: true,
  vipPrice: 149,
  vipDurationDays: 7,
  topEnabled: true,
  topPrice: 79,
  topDurationDays: 7,
  topupBonusEnabled: true,
  topupBonusPercent: 2,
  updatedAt: null,
}

const wholeNumber = (value, fallback, min, max) => {
  const parsed = Math.round(Number(value))
  if (!Number.isFinite(parsed)) return fallback
  return Math.min(max, Math.max(min, parsed))
}

/**
 * One comparable shape for the settings, whatever the panel sent.
 *
 * Every number is clamped into a range the site can actually use: a price is
 * never negative, a duration is never zero days, a bonus is never above 100 %.
 * A missing or broken value falls back to the default instead of breaking the
 * home page or the top-up form.
 */
export function normalizePromotionSettings(row) {
  const source = row && typeof row === 'object' ? row : {}
  const defaults = PROMOTION_SETTINGS_DEFAULTS
  return {
    id: PROMOTION_SETTINGS_ID,
    vipEnabled: source.vipEnabled === undefined ? defaults.vipEnabled : source.vipEnabled !== false,
    vipPrice: wholeNumber(source.vipPrice, defaults.vipPrice, 0, 100000),
    vipDurationDays: wholeNumber(source.vipDurationDays, defaults.vipDurationDays, 1, 365),
    topEnabled: source.topEnabled === undefined ? defaults.topEnabled : source.topEnabled !== false,
    topPrice: wholeNumber(source.topPrice, defaults.topPrice, 0, 100000),
    topDurationDays: wholeNumber(source.topDurationDays, defaults.topDurationDays, 1, 365),
    topupBonusEnabled:
      source.topupBonusEnabled === undefined
        ? defaults.topupBonusEnabled
        : source.topupBonusEnabled !== false,
    topupBonusPercent: wholeNumber(source.topupBonusPercent, defaults.topupBonusPercent, 0, 100),
    updatedAt: source.updatedAt || null,
  }
}

/** «7 днів» / «1 день» — how long a tier lasts, as the dialog says it. */
export function durationLabel(days) {
  const value = Math.max(0, Math.round(Number(days) || 0))
  const mod10 = value % 10
  const mod100 = value % 100
  if (mod10 === 1 && mod100 !== 11) return `${value} день`
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${value} дні`
  return `${value} днів`
}

/**
 * One tier as the interface needs it: is it on sale, what does it cost, how
 * long does it run. `null` when the owner switched the tier off — a screen must
 * not offer what the server would refuse.
 */
export function tierSettings(settings, tierId) {
  const tier = tierById(tierId)
  if (!tier) return null
  const row = normalizePromotionSettings(settings)
  const enabled = tier.id === 'vip' ? row.vipEnabled : row.topEnabled
  const price = tier.id === 'vip' ? row.vipPrice : row.topPrice
  const days = tier.id === 'vip' ? row.vipDurationDays : row.topDurationDays
  return {
    ...tier,
    enabled,
    price,
    days,
    priceLabel: `${Number(price).toLocaleString('uk-UA')} ₴`,
    durationLabel: durationLabel(days),
  }
}

/** Both tiers, in the order the home page shows them. */
export const tierList = (settings) =>
  PROMOTION_TIERS.map((tier) => tierSettings(settings, tier.id)).filter(Boolean)

/** The tiers that are actually on sale right now. */
export const enabledTiers = (settings) => tierList(settings).filter((tier) => tier.enabled)

/**
 * The bonus a top-up of this size earns under the owner's campaign.
 *
 * The balance is a wallet for promotion only, so the bonus is what makes it
 * worth topping up: «поповніть 100 ₴ — отримайте 110 ₴». Rounded down, so the
 * site never promises a kopeck it does not credit.
 */
export function topupBonusFor(amount, settings) {
  const row = normalizePromotionSettings(settings)
  if (!row.topupBonusEnabled || row.topupBonusPercent <= 0) return 0
  const value = Math.max(0, Math.round(Number(amount) || 0))
  return Math.floor((value * row.topupBonusPercent) / 100)
}

/** «+2 % до поповнення» — the campaign in one line, or an empty string. */
export function topupBonusTerms(settings) {
  const row = normalizePromotionSettings(settings)
  if (!row.topupBonusEnabled || row.topupBonusPercent <= 0) return ''
  return `+${row.topupBonusPercent} % до поповнення`
}

/**
 * When a tier bought NOW would end.
 *
 * A live placement is extended, not restarted: the new days are added to what
 * is left, which is exactly what the server does when it records the purchase.
 * The dialog prints this date before the seller pays, so the promise on screen
 * and the row in the database are the same date.
 */
export function tierEndAt(listing, days) {
  const current = listing?.promotionExpiresAt || listing?.promotedUntil
  const until = current ? new Date(current).getTime() : 0
  const start = Number.isFinite(until) && until > Date.now() ? new Date(until) : new Date()
  return promotionEnd(start.toISOString(), days)
}
