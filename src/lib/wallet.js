// The wallet vocabulary — ONE module shared by the server and the interface.
//
// The balance is a wallet for PROMOTION ONLY: a visitor tops it up and spends it
// on pushing their own listings to ТОП or VIP. A purchase in the shop is never
// paid from it — goods are paid by card, as they always were — so nothing here
// is ever mixed with the price of an order.
//
// The rules that decide what a top-up is worth (minimum, maximum, the bonus the
// owner switched on) live here, so the form, the banner in the cabinet and the
// route that actually credits the money can never disagree.
//
// Nothing here talks to the API: it is arithmetic and words.

import { normalizePromotionSettings } from './promotions.js'

export const WALLET_CURRENCY = 'UAH'

/** The smallest and the largest top-up the form accepts, in hryvnia. */
export const MIN_TOPUP = 50
export const MAX_TOPUP = 50000

/** The quick amounts offered as chips above the form. */
export const TOPUP_PRESETS = [100, 200, 500, 1000]

/** How the money arrives. The owner sees the method in the history. */
export const TOPUP_METHODS = [
  { id: 'card', label: 'Картка', hint: 'Visa або Mastercard' },
  { id: 'applepay', label: 'Apple Pay', hint: 'Оплата з телефона' },
  { id: 'googlepay', label: 'Google Pay', hint: 'Оплата з телефона' },
  { id: 'invoice', label: 'Рахунок', hint: 'Для ФОП і компаній' },
]

export const methodById = (id) =>
  TOPUP_METHODS.find((method) => method.id === String(id)) || TOPUP_METHODS[0]

/** Every kind of movement on the balance, with the word the history shows. */
export const TRANSACTION_TYPES = {
  topup: { label: 'Поповнення', tone: 'in' },
  bonus: { label: 'Бонус', tone: 'in' },
  expense: { label: 'Витрата', tone: 'out' },
  refund: { label: 'Повернення', tone: 'in' },
}

export const transactionType = (type) => TRANSACTION_TYPES[type] || TRANSACTION_TYPES.topup

// --- Top-up requests -------------------------------------------------------
//
// A top-up is a real transfer to the owner's card, so it has its own life:
// the visitor asks for the requisites, transfers the money, says they paid, and
// the owner confirms the arrival. The words below are the only place these
// states are named, so the cabinet and the panel always say the same thing.

export const TOPUP_REQUEST_STATUSES = {
  pending: {
    label: 'Чекає переказу',
    tone: 'new',
    hint: 'Перекажіть суму на картку й натисніть «Я переказав(ла)».',
  },
  claimed: {
    label: 'На перевірці',
    tone: 'progress',
    hint: 'Ми перевіряємо надходження — зазвичай це кілька годин у робочий час.',
  },
  approved: {
    label: 'Зараховано',
    tone: 'done',
    hint: 'Гроші на балансі — можна витрачати на рекламу.',
  },
  rejected: {
    label: 'Відхилено',
    tone: 'danger',
    hint: 'Переказ не підтверджено. Перевірте суму й код у коментарі.',
  },
  cancelled: {
    label: 'Скасовано',
    tone: 'muted',
    hint: 'Заявку скасовано — гроші не зараховувались.',
  },
}

export const topupRequestStatus = (status) =>
  TOPUP_REQUEST_STATUSES[String(status || 'pending')] || TOPUP_REQUEST_STATUSES.pending

/** A request that still waits for the money or for the owner's check. */
export const isOpenTopupRequest = (row) =>
  ['pending', 'claimed'].includes(String(row?.status || ''))

/** «BA-7K4M2Q» — the code the visitor writes in the payment comment. */
export const topupCode = (row) => String(row?.code || '')

/** «1 234 ₴» — every amount on the wallet screens. */
export const money = (value) => `${Math.round(Number(value) || 0).toLocaleString('uk-UA')} ₴`

/** «+110 ₴» / «−99 ₴» — a signed amount for a history row. */
export function signedMoney(amount, type) {
  const value = Math.round(Number(amount) || 0)
  const sign = transactionType(type).tone === 'out' ? '−' : '+'
  return `${sign}${Math.abs(value).toLocaleString('uk-UA')} ₴`
}

/** «100» / «100,50» / «1 000 ₴» → a whole number of hryvnia, or 0. */
export function normalizeAmount(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? Math.round(value) : 0
  const cleaned = String(value ?? '')
    .replace(/\s/g, '')
    .replace(',', '.')
    .replace(/[^\d.]/g, '')
  const parsed = Number.parseFloat(cleaned)
  return Number.isFinite(parsed) ? Math.round(parsed) : 0
}

/** Is this top-up promotion running right now? */
export function promotionLive(promotion, now = Date.now()) {
  if (!promotion || promotion.active === false) return false
  const starts = promotion.startsAt ? new Date(promotion.startsAt).getTime() : 0
  const ends = promotion.endsAt ? new Date(promotion.endsAt).getTime() : 0
  if (Number.isFinite(starts) && starts > now) return false
  if (Number.isFinite(ends) && ends > 0 && ends < now) return false
  return true
}

/** The promotion a visitor should see: the first one that is running now. */
export function activeTopupPromotion(promotions, now = Date.now()) {
  const rows = Array.isArray(promotions) ? promotions : []
  return rows.find((promotion) => promotionLive(promotion, now)) || null
}

/** The promotion that applies to a top-up of this size, or null. */
export function promotionForAmount(promotions, amount, now = Date.now()) {
  const value = Number(amount) || 0
  const rows = (Array.isArray(promotions) ? promotions : []).filter((promotion) =>
    promotionLive(promotion, now)
  )
  return rows.find((promotion) => value >= (Number(promotion.minTopup) || 0)) || null
}

/**
 * The owner's top-up campaign, in the shape the wallet screens already speak.
 *
 * There is exactly ONE campaign — the bonus the owner sets in the panel
 * («Продвижение» → «Бонус до поповнення», «+2 % до поповнення»). It lives in
 * `promotionSettings`, not in a list of campaigns, so switching it off in the
 * panel switches it off on every screen at once: the banner, the form, the
 * cabinet and the route that credits the money all read this one row.
 *
 * Returns null when the campaign is off — a screen must never promise a bonus
 * the server would not credit.
 */
export function promotionFromSettings(settings) {
  const row = normalizePromotionSettings(settings)
  if (!row.topupBonusEnabled || row.topupBonusPercent <= 0) return null
  return {
    id: 'topup-bonus',
    title: `+${row.topupBonusPercent} % до поповнення балансу`,
    description:
      'Поповніть баланс — і отримайте більше грошей на рекламу своїх об’явлень. Бонус зараховується разом із поповненням, витратити його можна так само, як і звичайні гроші.',
    bonusType: 'percent',
    bonusValue: row.topupBonusPercent,
    minTopup: 0,
    maxBonus: 0,
    active: true,
    startsAt: '',
    endsAt: '',
  }
}

/** How much extra money a promotion adds to a top-up of this size. */
export function bonusFor(promotion, amount) {
  if (!promotion) return 0
  const value = Math.max(0, Math.round(Number(amount) || 0))
  if (value < (Number(promotion.minTopup) || 0)) return 0
  const raw =
    promotion.bonusType === 'fixed'
      ? Number(promotion.bonusValue) || 0
      : (value * (Number(promotion.bonusValue) || 0)) / 100
  const capped = promotion.maxBonus ? Math.min(raw, Number(promotion.maxBonus) || raw) : raw
  return Math.max(0, Math.round(capped))
}

/** What a top-up of this size actually puts on the balance. */
export function creditedAmount(amount, promotion) {
  const value = Math.max(0, Math.round(Number(amount) || 0))
  const bonus = bonusFor(promotion, value)
  return { amount: value, bonus, credited: value + bonus }
}

/** «+10% до поповнення від 100 ₴» — the terms in one line. */
export function promotionTerms(promotion) {
  if (!promotion) return ''
  const bonus =
    promotion.bonusType === 'fixed'
      ? `+${money(promotion.bonusValue)}`
      : `+${Number(promotion.bonusValue) || 0}%`
  const min = Number(promotion.minTopup) || 0
  return min > 0 ? `${bonus} до поповнення від ${money(min)}` : `${bonus} до будь-якого поповнення`
}

/** «до 30 лист. 2026» — when the promotion stops, or an empty string. */
export function promotionEndLabel(promotion) {
  if (!promotion?.endsAt) return ''
  const date = new Date(promotion.endsAt)
  if (Number.isNaN(date.getTime())) return ''
  return `до ${date.toLocaleDateString('uk-UA', { day: 'numeric', month: 'short', year: 'numeric' })}`
}

/** The balance of a wallet row, as a number. */
export const balanceOf = (wallet) => Math.max(0, Number(wallet?.balance) || 0)

/** Totals for the cabinet: how much came in, how much went out, how much was bonus. */
export function walletTotals(transactions) {
  const rows = Array.isArray(transactions) ? transactions : []
  return rows.reduce(
    (totals, row) => {
      const amount = Number(row.amount) || 0
      const type = row.type || 'topup'
      if (type === 'topup') totals.topups += amount
      else if (type === 'bonus') totals.bonus += amount
      else if (type === 'expense') totals.expenses += amount
      else if (type === 'refund') totals.refunds += amount
      return totals
    },
    { topups: 0, bonus: 0, expenses: 0, refunds: 0 }
  )
}

/** «12 лист. 2026, 14:05» — the date of a history row. */
export function transactionDate(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return `${date.toLocaleDateString('uk-UA', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })}, ${date.toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' })}`
}
