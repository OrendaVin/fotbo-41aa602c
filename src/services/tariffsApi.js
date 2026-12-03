// Tariffs, invoices, receipts and the owner's decisions — ONE client.
//
// // The purchase as the browser takes part in it:
//
//   1. the page lists the packages the owner saved (`fetchTariffCatalog`);
//   2. «Купити» names a package id and NOTHING else (`createTariffOrder`). The
//      server prices it, freezes the conditions into an order and answers with
//      the invoice to print — amount, term, publications, VIP/ТОП, the payment
//      purpose and the owner's bank details;
//   3. the buyer transfers the money and attaches the proof
//      (`uploadTariffReceipt`). The file is bound to THAT order — sending again
//      replaces the receipt, it never creates a second order;
//   4. the owner confirms in the panel (`adminConfirmOrder`). That call is the
//      only place a package becomes real.
//
// Two doors, two tokens — exactly like the rest of the site:
//   • the visitor's session (`sessionRequest`) for their own orders, plan,
//     promotions and receipts;
//   • the ADMIN token from api.js for everything under /admin.
//
// No amount is ever computed here. The browser sends an id, the server answers
// with the sum the owner set, and the invoice page prints that answer.

import { getToken } from './api.js'
import { getStoredToken } from './authApi.js'
import { sessionRequest } from './sessionClient.js'
import { deviceHeaders } from '../lib/deviceId.js'
import { receiptFileCheck } from '../lib/orderStatus.js'
import {
  FREE_LISTINGS,
  normalizePromotionService,
  normalizeTariffPlan,
  promotionServicesOf,
  tariffPlansOf,
} from '../lib/tariffs.js'

// --- Two small request helpers ----------------------------------------------

/** The panel's own reads and writes: the ADMIN token, never the visitor session. */
async function adminRequest(path, { method = 'GET', body } = {}) {
  const token = getToken()
  const response = await fetch(`/api${path}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  if (response.status === 204) return null

  const data = await response.json().catch(() => null)
  if (!response.ok) {
    const error = new Error(data?.error || `Запит не вдався (${response.status})`)
    error.status = response.status
    throw error
  }
  return data
}

/** The buyer's own receipt file — a byte stream, not JSON. */
async function receiptResponse(orderId, { asAdmin = false } = {}) {
  const token = asAdmin ? getToken() : getStoredToken()
  const response = await fetch(`/api/tariffs/orders/${orderId}/receipt`, {
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...deviceHeaders(),
    },
  })
  if (!response.ok) {
    const data = await response.json().catch(() => null)
    const error = new Error(data?.error || 'Не вдалося відкрити квитанцію')
    error.status = response.status
    throw error
  }
  return response
}

// ===========================================================================
// Public: the packages on sale and where a transfer goes
// ===========================================================================

/**
 * Everything the tariff page needs in one call: the packages, the paid
 * services on top of them, and the free allowance the page promises.
 * Returns { plans, services, freeListings, currency }.
 */
export async function fetchTariffCatalog() {
  const data = await sessionRequest('/tariffs/plans')
  return {
    plans: tariffPlansOf(data?.plans || []),
    services: promotionServicesOf(data?.services || []),
    freeListings: Math.max(0, Math.round(Number(data?.freeListings ?? FREE_LISTINGS) || 0)),
    currency: data?.currency || 'UAH',
  }
}

/** The packages, cheapest step first. Switched-off ones are left out. */
export async function fetchTariffPlans({ includeInactive = false } = {}) {
  const rows = await sessionRequest('/tariffs/plans')
  return tariffPlansOf(rows?.plans || [], { includeInactive })
}

/** The paid services sold on top of a package, in the owner's order. */
export async function fetchPromotionServices({ includeInactive = false } = {}) {
  const rows = await sessionRequest('/tariffs/plans')
  return promotionServicesOf(rows?.services || [], { includeInactive })
}

/**
 * The owner's bank details: card, recipient, IBAN, bank and the transfer
 * instructions. Public on purpose — the invoice has to show them before anyone
 * pays — and edited only in the panel.
 */
export const fetchPaymentSettings = () => sessionRequest('/tariffs/payment-settings')

// ===========================================================================
// The buyer: one order, one invoice, one receipt
// ===========================================================================

/**
 * «Купити» — create the invoice for a package.
 *
 * The body is `{ planId }` and nothing else: the price, the term, the
 * publications and the bundled placements are read from the owner's row on the
 * server. Pressing the button twice on the same package reuses the open order
 * instead of leaving two invoices in the panel, so the answer carries `reused`.
 *
 * `idempotencyKey` is the same handle sent again: a request retried after a
 * dropped connection carries the key of the first attempt, and the server
 * answers with THAT invoice instead of freezing a second one.
 *
 * Returns { order, receipt, paymentSettings, reused? }.
 */
export const createTariffOrder = (planId, { idempotencyKey = '' } = {}) =>
  sessionRequest('/tariffs/orders', {
    method: 'POST',
    body: {
      planId: String(planId || ''),
      ...(idempotencyKey ? { idempotencyKey: String(idempotencyKey).slice(0, 120) } : {}),
    },
  })

/** One invoice, re-read after a reload — with its receipt and the card to pay to. */
export const fetchTariffOrder = (orderId) =>
  sessionRequest(`/tariffs/orders/${orderId}`)

/** The buyer's own orders, newest first — «Історія покупок» in the cabinet. */
export const fetchMyTariffOrders = () => sessionRequest('/me/tariff-orders')

/**
 * «Відправити оплату на перевірку» — upload the receipt of the transfer.
 *
 * The file is validated against the server's own rules first (JPG/JPEG/PNG/PDF,
 * up to 10 MB), then sent as multipart to the order it belongs to. Nothing is
 * credited here: the order moves to «Оплата на перевірці» and the owner is told
 * on Telegram and in the panel.
 *
 * Returns { order, receipt }.
 */
export async function uploadTariffReceipt(orderId, file) {
  if (!orderId) throw new Error('Немає замовлення для квитанції')

  const check = receiptFileCheck(file)
  if (!check.ok) throw new Error(check.error)

  const token = getStoredToken()
  const form = new FormData()
  form.append('file', file)

  const response = await fetch(`/api/tariffs/orders/${orderId}/receipt`, {
    method: 'POST',
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...deviceHeaders(),
    },
    body: form,
  })

  const data = await response.json().catch(() => null)
  if (!response.ok) {
    const error = new Error(data?.error || 'Не вдалося завантажити квитанцію')
    error.status = response.status
    throw error
  }
  return data
}

/**
 * The receipt image as a blob URL — the ONLY way to show the file, because it
 * lives outside the public folder and the route wants a token.
 *
 * The caller owns the URL and must `URL.revokeObjectURL(url)` when it unmounts.
 */
export async function fetchReceiptBlobUrl(orderId, { asAdmin = false } = {}) {
  if (!orderId) throw new Error('Немає замовлення')
  const response = await receiptResponse(orderId, { asAdmin })
  const blob = await response.blob()
  return URL.createObjectURL(blob)
}

/**
 * The same file, opened in a new tab — the panel's «Переглянути квитанцію».
 * The tab is claimed before the download starts, otherwise the browser treats
 * the late navigation as a pop-up and blocks it.
 */
export async function openReceiptFile(orderId, { asAdmin = false } = {}) {
  const tab = typeof window !== 'undefined' ? window.open('', '_blank') : null
  try {
    const url = await fetchReceiptBlobUrl(orderId, { asAdmin })
    if (tab) tab.location.href = url
    else window.location.href = url
    // The tab keeps its own copy of the blob; revoking after a minute is safe.
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
    return url
  } catch (error) {
    if (tab) tab.close()
    throw error
  }
}

// ===========================================================================
// The seller's cabinet: plan, counters, promotions
// ===========================================================================

/**
 * «Мій тариф»: the running package, what is left of it, the free allowance and
 * the purchase history.
 *
 * Returns { subscription, quota, freeListings, orders, notifications }:
 *   subscription — { planName, status, startsAt, endsAt, publicationsTotal,
 *                    publicationsUsed, vipTotal/Used, topTotal/Used, balance,
 *                    isLive } or null
 *   quota        — { freeLimit, freeUsed, freeRemaining, paidRemaining,
 *                    publicationsTotal, publicationsUsed, canPublish, … }
 */
export const fetchMyTariff = () => sessionRequest('/me/tariff')

/**
 * «Мої просування»: what VIP/ТОП placements are left, which of the seller's
 * listings can take one, and what was already spent.
 *
 * Returns { available, placementDays, subscription, listings, promotions }.
 */
export const fetchMyPromotions = () => sessionRequest('/me/promotions')

/**
 * Spend ONE bundled placement on ONE chosen listing. The server checks the
 * balance first, applies the placement and takes the counter in the same write,
 * so a placement can never be spent twice or land on a listing nobody chose.
 *
 * The caller names only `type` ('vip' | 'top') and `listingId` — the term and
 * the prices come from the running package.
 */
export const applyPromotion = ({ type, listingId }) =>
  sessionRequest('/me/promotions', {
    method: 'POST',
    body: {
      type: String(type || '') === 'vip' ? 'vip' : 'top',
      listingId: String(listingId || ''),
    },
  })

// ===========================================================================
// The owner's panel: orders, receipts, decisions
// ===========================================================================

/**
 * Every order, newest first, searchable by number, buyer or package name.
 * Returns { orders, totals, paymentSettings, unread }.
 */
export const adminFetchOrders = ({ q = '', status = '' } = {}) => {
  const params = new URLSearchParams()
  if (String(q).trim()) params.set('q', String(q).trim())
  if (String(status).trim()) params.set('status', String(status).trim())
  const query = params.toString()
  return adminRequest(`/admin/tariff-orders${query ? `?${query}` : ''}`)
}

/**
 * One order with its receipt, the package it credited and its journal.
 * Returns { order, receipt, receipts, subscription, allocations, events } —
 * `events` is every step the server recorded for this order, newest first.
 */
export const adminFetchOrder = (orderId) => adminRequest(`/admin/tariff-orders/${orderId}`)

/**
 * «Підтвердити оплату» — the single action that credits a package. Safe to
 * press twice: an order that is already paid is never activated again.
 */
export const adminConfirmOrder = (orderId) =>
  adminRequest(`/admin/tariff-orders/${orderId}/confirm`, { method: 'POST', body: {} })

/** «Відхилити оплату» — the reason is required and travels to the buyer. */
export const adminRejectOrder = (orderId, reason) =>
  adminRequest(`/admin/tariff-orders/${orderId}/reject`, {
    method: 'POST',
    body: { reason: String(reason || '').trim() },
  })

/**
 * «Скасувати замовлення» — close an invoice before any money moved. Nothing is
 * taken back because nothing was credited; a paid order refuses this.
 */
export const adminCancelOrder = (orderId, reason = '') =>
  adminRequest(`/admin/tariff-orders/${orderId}/cancel`, {
    method: 'POST',
    body: { reason: String(reason || '').trim() },
  })

/** The packages as the panel manages them, switched-off ones included. */
export const adminFetchPlans = () => adminRequest('/admin/tariff-plans')

/** A new package: name, price, publications, term, VIP/ТОП, features, order. */
export const adminCreatePlan = (payload) =>
  adminRequest('/admin/tariff-plans', { method: 'POST', body: payload || {} })

/** Edit a package. Orders already bought keep their frozen snapshot. */
export const adminUpdatePlan = (planId, payload) =>
  adminRequest(`/admin/tariff-plans/${planId}`, { method: 'PATCH', body: payload || {} })

/** Switch a package off — it leaves the price list, past orders stay untouched. */
export const adminDisablePlan = (planId) =>
  adminRequest(`/admin/tariff-plans/${planId}`, { method: 'DELETE' })

/** Every subscription ever credited: running, used up and expired. */
export const adminFetchSubscriptions = () => adminRequest('/admin/tariff-subscriptions')

/** The journal of every money decision — who did what, when. */
export const adminFetchAudit = () => adminRequest('/admin/audit-log')

/** The panel's own notifications (the same text the Telegram bot sends). */
export const adminFetchNotifications = () => adminRequest('/admin/notifications')

/** Mark one notification as read. */
export const adminMarkNotificationRead = (id) =>
  adminRequest(`/admin/notifications/${id}/read`, { method: 'POST', body: {} })

// --- Settings ---------------------------------------------------------------

/** The bank details currently printed on every invoice. */
export const adminFetchPaymentSettings = () => adminRequest('/admin/payment-settings')

/** Save them. Card, recipient, IBAN, bank and the instruction text. */
export const adminSavePaymentSettings = (payload) =>
  adminRequest('/admin/payment-settings', { method: 'PATCH', body: payload || {} })

/**
 * The Telegram bot as the panel may see it: whether a token exists and its last
 * four characters. The token itself never leaves the server.
 */
export const adminFetchTelegramSettings = () => adminRequest('/admin/telegram-settings')

/** Save the bot: token, admin chat id and which events are announced. */
export const adminSaveTelegramSettings = (payload) =>
  adminRequest('/admin/telegram-settings', { method: 'PATCH', body: payload || {} })

// ===========================================================================
// The earlier purchase flow (balance / card), kept working
//
// It is the door the tariff page used before invoices existed, and the panel's
// card-payment queue still finishes those purchases. Nothing new should use it:
// a package bought today goes through createTariffOrder → receipt → confirm.
// ===========================================================================

/** What was bought from the old dialog: plan, purchases and wallet balance. */
export const getMyTariff = () => sessionRequest('/me/tariffs')

/** Buy a package from the balance, or open a card transfer when it is short. */
export const buyTariffPlan = (planId) =>
  sessionRequest('/me/tariffs/purchase', {
    method: 'POST',
    body: { kind: 'plan', id: planId },
  })

/** Buy one promotion from the price list (VIP, ТОП, highlight, extra listing). */
export const buyPromotionService = ({ serviceId, listingId = '' }) =>
  sessionRequest('/me/tariffs/purchase', {
    method: 'POST',
    body: { kind: 'service', id: serviceId, listingId },
  })

// ===========================================================================
// Small re-exports, so a page can import everything from one file
// ===========================================================================

export { FREE_LISTINGS, normalizeTariffPlan, normalizePromotionService, tariffPlansOf, promotionServicesOf }
