// «Оплата послуги» — the data layer of the receipt screen (/payment/:kind/:id).
//
// A seller who picks a paid service for one of their listings — the VIP row,
// the ТОП row or a plan placement — is sent to a real payment page instead of
// finishing inside a small dialog. Everything that page needs from the server
// lives here:
//
//   • the SERVICE and its price — priced by the server from the owner's own
//     settings, never by the browser, so the amount printed on the receipt is
//     exactly the amount the owner will find in the bank;
//   • the REQUISITES — the card the transfer goes to;
//   • the PAYMENT REQUEST — the record the owner checks and confirms;
//   • the RECEIPT upload — proof of the transfer, attached to that record.
//
// Nothing here decides a price, and nothing here marks a service as bought:
// only the owner's confirmation in the panel does that.
//
// A TERM IS ALWAYS A NUMBER. The length of a paid row travels in the address
// (`?days=14`), and every reader of it used to dereference whatever it found
// there — which is how the page died with «Cannot read properties of null
// (reading 'days')» on an address that named no term, or a term the price list
// no longer sells. `safeTerm()` is now the only door a term comes through: a
// missing, broken or absurd value becomes 0 («the row's own length»), and the
// server answers with the length it actually priced.

import { sessionRequest } from '../../services/sessionClient.js'
import { getMyShop } from '../../services/sellersApi.js'
import { listMyPayments } from '../../services/paymentsApi.js'
import { payListingPromotion } from '../../services/walletApi.js'
import {
  durationLabel,
  planById,
  placementById,
  PROMOTION_PLACEMENTS,
} from '../../lib/promotions.js'

// --- The term ---------------------------------------------------------------

/** The bounds the site sells a term in — the same range the panel validates. */
const TERM_MIN = 1
const TERM_MAX = 365

/**
 * A term as the site accepts it: whole days between 1 and 365, or 0 when the
 * address named none. NEVER null, NEVER NaN — so `term` can be compared and
 * printed without a guard at every call site.
 */
export function safeTerm(value) {
  const days = Math.round(Number(value))
  if (!Number.isFinite(days) || days <= 0) return 0
  return Math.min(TERM_MAX, Math.max(TERM_MIN, days))
}

/**
 * The plan a row placement falls back to.
 *
 * `planById()` answers null for an address that names no plan (or names one
 * the price list dropped), and the old code turned that null straight into
 * `chosenPlan.days` — the crash this page was reported with. The fallback is a
 * real object with a real length, so the payload can always be built; the price
 * of that length still comes from the server.
 */
const FALLBACK_PLAN = { id: '7d', days: 7, price: 99, label: '7 днів' }

/** The same for a placement: `placementById()` normally falls back on its own,
 *  but an empty placement list would answer null — never dereference it. */
const FALLBACK_PLACEMENT = { id: 'top', label: 'ТОП каталогу' }

const planOf = (id) => planById(id) || planById(FALLBACK_PLAN.id) || FALLBACK_PLAN

const placementOf = (id) =>
  placementById(id) || PROMOTION_PLACEMENTS[0] || FALLBACK_PLACEMENT

// --- What the URL can say ---------------------------------------------------

// The two services the site sells for a listing, and every way an address may
// name them. A plain promotion is the row placement, so it is read from the
// query: ?plan=… makes it a plan, ?tier=… a paid row.
const TIER_KINDS = ['tier', 'listing-tier', 'listing_tier', 'listingtier', 'tiers']
const PLAN_KINDS = ['plan', 'placement', 'row', 'plans']
const GENERIC_KINDS = ['promotion', 'promo', 'service', 'listing']

/** 'tier' | 'plan' | '' — '' means the address is not a service payment. */
export function serviceKind(raw, { plan = '' } = {}) {
  const key = String(raw || '')
    .trim()
    .toLowerCase()
  if (TIER_KINDS.includes(key)) return 'tier'
  if (PLAN_KINDS.includes(key)) return 'plan'
  if (GENERIC_KINDS.includes(key)) return plan ? 'plan' : 'tier'
  return ''
}

/** «VIP-розміщення» / «ТОП-розміщення» — the name of a paid row in Ukrainian. */
const TIER_SERVICE_LABEL = { vip: 'VIP-розміщення', top: 'ТОП-розміщення' }

/** The last five characters of an id, the way the site numbers a listing in a
 *  payment purpose — «№4A2F1». */
export const shortNumber = (id) =>
  String(id || '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .slice(-5)
    .toUpperCase()

/** What is being bought, in words the buyer recognises. The server's own label
 *  for a row is written in another language, so the two paid rows are named
 *  here and only a plan placement takes the server's Ukrainian label. */
export function serviceLabelOf(service) {
  const tier = String(service?.tier || '').toLowerCase()
  if (TIER_SERVICE_LABEL[tier]) return TIER_SERVICE_LABEL[tier]
  return String(service?.serviceLabel || 'Розміщення оголошення').trim()
}

/** «Оплата VIP-розміщення №4A2F1 · Market» — the line the buyer writes in the
 *  comment of the transfer, so the owner can find the money. */
export function purposeOf(service, brand = 'Market') {
  if (!service) return ''
  const name = serviceLabelOf(service)
  const number = shortNumber(service.productId)
  return [`Оплата ${name}`, number ? `№${number}` : '', brand ? `· ${brand}` : '']
    .filter(Boolean)
    .join(' ')
}

/**
 * The length of the bought service, in days — the server's own number first.
 *
 * `fallback` is what the address asked for. A receipt must never print «—»
 * beside an amount: when neither the server nor the address names a term, 0 is
 * returned and the caller prints the dash itself.
 *
 * Order: the length the server actually priced, then the length stored on the
 * quote's own snapshot, then the address's term. Every reader of a term goes
 * through here, so no screen ever dereferences `.days` off something it did not
 * check.
 */
export function termOf(service, fallback = 0) {
  return (
    safeTerm(service?.durationDays) ||
    safeTerm(service?.days) ||
    safeTerm(service?.meta?.days) ||
    safeTerm(fallback)
  )
}

/** The length the site falls back on when nothing at all names one — the length
 *  the owner's older settings row sells a paid row in by default. */
export const DEFAULT_SERVICE_DAYS = 7

/**
 * ONE quote, in the only shape the payment screens read.
 *
 * The server answers `/me/payments/service/prepare` with the thing being bought:
 * its name, its amount, the base price and the saving of the campaign, and the
 * LENGTH it priced. Any of those can be absent — an older row in db.json, a
 * service whose price list the owner emptied, a campaign that ended between two
 * requests — and the page used to dereference what came back as if it were
 * always complete. This is the single door: it answers a complete object with a
 * real length, a real amount and a name, or `null` when there is nothing to
 * print at all (the page then says so instead of crashing).
 *
 * Nothing here decides a price: the amount, the base price and the discount are
 * the server's own numbers, only made safe to print.
 */
export function normalizeServiceQuote(raw, { fallbackDays = 0 } = {}) {
  if (!raw || typeof raw !== 'object') return null
  const days = termOf(raw, fallbackDays) || DEFAULT_SERVICE_DAYS
  const whole = (value) => Math.max(0, Math.round(Number(value) || 0))
  return {
    ...raw,
    serviceType: String(raw.serviceType || 'promotion'),
    productId: String(raw.productId || ''),
    productTitle: String(raw.productTitle || ''),
    tier: raw.tier ? String(raw.tier) : raw.tier,
    serviceLabel: String(raw.serviceLabel || '').trim(),
    days,
    durationDays: days,
    amount: whole(raw.amount),
    basePrice: whole(raw.basePrice ?? raw.price),
    discountAmount: whole(raw.discountAmount),
    meta: raw.meta && typeof raw.meta === 'object' ? raw.meta : {},
  }
}

/** «7 днів» — how long the bought service runs. */
export function durationOf(service, fallback = 0) {
  const days = termOf(service, fallback)
  return days > 0 ? durationLabel(days) : '—'
}

/** The body both service routes accept, built from the address.
 *
 *  For a paid row the TERM travels with the row: VIP and ТОП are sold in several
 *  lengths, and the server prices the length named here from the owner's price
 *  list — never from a number the browser made up. */
export function servicePayload({ kind, id, tier, plan, placement, days }) {
  const payload = { serviceType: 'promotion', productId: String(id || '') }

  if (kind === 'plan') {
    const chosenPlan = planOf(plan)
    payload.tier = 'row'
    payload.plan = chosenPlan.id
    payload.placement = placementOf(placement).id
    payload.durationDays = safeTerm(chosenPlan.days) || FALLBACK_PLAN.days
    return payload
  }

  payload.tier = String(tier || '').toLowerCase() === 'top' ? 'top' : 'vip'
  const term = safeTerm(days)
  if (term > 0) payload.days = term
  return payload
}

/**
 * The order as it must survive the whole conversation: what is bought, for
 * which listing, for how long, at which price and through which door.
 *
 * It is built from the SERVER's quote (and from the request once one exists),
 * never from the address, so the receipt, the cabinet and the owner's panel
 * read one and the same picture of the purchase.
 */
export function serviceSnapshotOf(service, { request = null, paid = null } = {}) {
  if (!service) return []
  const amount = Math.max(0, Number(request?.amount ?? paid?.price ?? service.amount) || 0)
  const base = Math.max(0, Number(service.basePrice ?? service.price) || 0)
  const discount = Math.max(0, Number(service.discountAmount) || 0)
  const status = paid
    ? 'Оплачено'
    : request?.status === 'claimed'
      ? 'На перевірці'
      : request?.status === 'cancelled'
        ? 'Скасовано'
        : request
          ? 'Чекає переказу'
          : 'Не оплачено'
  const method = paid
    ? 'Баланс акаунта'
    : request?.status === 'claimed' || request?.status === 'pending'
      ? 'Переказ на картку'
      : ''

  return [
    { label: 'Замовлення', value: request?.reference || paid?.orderNumber || '—', mono: true },
    { label: 'Оголошення', value: String(service.productTitle || '—') },
    { label: 'ID оголошення', value: shortNumber(service.productId) || '—', mono: true },
    { label: 'Послуга', value: serviceLabelOf(service) },
    { label: 'Термін', value: durationOf(service) },
    ...(discount > 0 && base > discount
      ? [
          { label: 'Звичайна ціна', value: `${base.toLocaleString('uk-UA')} ₴` },
          { label: 'Знижка', value: `−${discount.toLocaleString('uk-UA')} ₴` },
        ]
      : []),
    { label: 'Сума', value: `${amount.toLocaleString('uk-UA')} ₴` },
    ...(method ? [{ label: 'Спосіб оплати', value: method }] : []),
    { label: 'Стан оплати', value: status },
  ]
}

/** A key for ONE purchase attempt. The same key is sent with every retry of the
 *  same click, so the server can answer a second request with the first
 *  purchase instead of charging the balance again. */
export function purchaseKey() {
  const random =
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
  return `promo-${random}`.slice(0, 120)
}

// --- The server -------------------------------------------------------------

/** Price the service without creating anything. Answers with the service and
 *  the card, so the receipt can be printed before a kopeck is sent. */
export const prepareServicePayment = (payload) =>
  sessionRequest('/me/payments/service/prepare', { method: 'POST', body: payload })

/** Open the payment request. `submit: false` records the intent while the
 *  buyer is still transferring — the request waits, nothing is activated. */
export const createServicePayment = (payload, { receiptUrl = '', submit = false } = {}) =>
  sessionRequest('/me/payments/service', {
    method: 'POST',
    body: { ...payload, receiptUrl, submit },
  })

/** «Я переказав(ла)» — the request moves into the owner's queue. The receipt
 *  travels with it when the buyer attached one. */
export const claimServicePayment = (id, receiptUrl = '') =>
  sessionRequest(`/me/payments/${id}/claim`, { method: 'POST', body: { receiptUrl } })

/** The buyer changes their mind before the money is confirmed. */
export const cancelServicePayment = (id) =>
  sessionRequest(`/me/payments/${id}/cancel`, { method: 'POST', body: {} })

/** Upload the transfer receipt (a photo or a PDF) and get its served URL back.
 *  ONE implementation for the whole site — the same one the order payment panel
 *  uses (see src/services/paymentsApi.js), re-exported here because the service
 *  receipt screen asks this module for everything about a purchase. */
export { uploadPaymentReceipt } from '../../services/paymentsApi.js'

// --- The seller's own material ---------------------------------------------

/** The listing being paid for, with the catalog section it belongs to. Read
 *  through the shop, so a listing of somebody else simply is not found. */
export async function loadOwnListing(productId) {
  const shop = await getMyShop()
  const rows = Array.isArray(shop?.products) ? shop.products : []
  return rows.find((row) => String(row.id) === String(productId)) || null
}

/**
 * A payment for this listing that is still waiting for its money.
 *
 * A seller may have pressed «Оплатити», written the code down and closed the
 * tab — the request then sits in the owner's panel. Opening the page again must
 * show that very request instead of opening a second one, so the same transfer
 * is never recorded twice.
 */
export async function openListingPayment(listingId) {
  try {
    const rows = await listMyPayments()
    const list = Array.isArray(rows) ? rows : []
    return (
      list.find(
        (row) =>
          String(row.refId) === String(listingId) &&
          ['pending', 'claimed'].includes(String(row.status))
      ) || null
    )
  } catch {
    return null
  }
}

/**
 * Pay for the service from the balance.
 *
 * A seller may already have money on the wallet, and then the transfer is
 * pointless. The server decides: it pays and answers with the running
 * promotion, or it answers `needsPayment` with a card request when the balance
 * is short — the page then falls back to the transfer.
 *
 * `idempotencyKey` is the ONE thing that makes this safe to retry: the same key
 * sent twice (a double click, a retry after a timeout, a second tab of the same
 * purchase) is answered with the purchase that already happened instead of a
 * second charge. The balance, the price and the term are still re-read on the
 * server — the key only says «this is the same attempt», it never names a sum.
 */
export function payFromBalance({ kind, id, tier, plan, placement, days, idempotencyKey = '' }) {
  const key = String(idempotencyKey || '').slice(0, 120)

  if (kind === 'plan') {
    return payListingPromotion({
      listingId: id,
      plan: planOf(plan).id,
      placement: placementOf(placement).id,
      idempotencyKey: key,
    })
  }

  const row = String(tier || '').toLowerCase() === 'top' ? 'top' : 'vip'
  const term = safeTerm(days)
  return sessionRequest('/me/wallet/promote', {
    method: 'POST',
    body: {
      listingId: String(id || ''),
      tier: row,
      ...(term > 0 ? { days: term } : {}),
      ...(key ? { idempotencyKey: key } : {}),
    },
  })
}
