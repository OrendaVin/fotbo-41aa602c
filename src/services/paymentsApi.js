// The card-payment client — the buyer's side of a transfer to the shop's card.
//
// When the balance cannot cover a purchase, the site opens a payment request:
// the buyer gets the card, the amount and a reference code, transfers the money
// and says «Я переказав(ла)». Nothing is credited or activated by these calls —
// the owner checks the bank and confirms in the panel.
//
// Two audiences, two tokens:
//   • the visitor reads and moves their OWN payments through the visitor
//     session (/me/payments routes answer for the signed-in account only);
//   • the owner reads the whole queue and decides, through the admin token.

import { getToken } from './api.js'
import { sessionRequest } from './sessionClient.js'
import { getStoredToken } from './authApi.js'
import { deviceHeaders } from '../lib/deviceId.js'

// The admin panel's own reads carry the ADMIN token (api.js), never the visitor
// session — the two are different doors.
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
  if (!response.ok) throw new Error(data?.error || `Запит не вдався (${response.status})`)
  return data
}

// --- The visitor's own payments ---------------------------------------------

/** Every card payment of the signed-in visitor, newest first. */
export const listMyPayments = () => sessionRequest('/me/payments')

/** One payment, with the card it has to be transferred to. */
export const getMyPayment = (id) => sessionRequest(`/me/payments/${id}`)

/** «Я переказав(ла)» — puts the payment into the owner's queue. A receipt the
 *  buyer attached is sent along, so the owner can check the transfer on the
 *  same screen. */
export const claimPayment = (id, receiptUrl = '') =>
  sessionRequest(`/me/payments/${id}/claim`, {
    method: 'POST',
    body: receiptUrl ? { receiptUrl } : {},
  })

/** The buyer changes their mind before the money is confirmed. */
export const cancelPayment = (id) =>
  sessionRequest(`/me/payments/${id}/cancel`, { method: 'POST', body: {} })

/** The card a purchase is transferred to — public, so the checkout can show it
 *  before anyone signs in. */
export const getPaymentCard = () => sessionRequest('/payment-card')

// --- Paying an order --------------------------------------------------------

/** The buyer's own order: what it costs and whether it is already paid. The
 *  payment page reads it after a reload, so an order paid by a confirmed card
 *  transfer shows a receipt instead of asking for money again. */
export const getMyOrder = (orderId) => sessionRequest(`/me/orders/${orderId}`)

/** Open (or reuse) the card payment for an order. The card is the ONLY way to
 *  pay for goods — the balance is a wallet for promoting listings. */
export const createOrderCardPayment = (orderId) =>
  sessionRequest(`/orders/${orderId}/card-payment`, { method: 'POST', body: {} })

// --- Paying for a service of a listing --------------------------------------
//
// A promotion (VIP, ТОП or a place in a row) is bought in two steps. The screen
// first asks the server to PRICE the service — so the amount and the term the
// buyer reads are the ones the owner set, never numbers the page guessed — and
// then turns that same order into a payment request. The receipt is uploaded
// first and its path travels with the request, because a transfer to a card
// cannot confirm itself.
//
// The payload of both calls is one shape:
//   { serviceType: 'promotion' | 'banner', productId, tier?, plan?, placement?,
//     bannerType?, durationDays?, campaignTitle?, linkUrl?, imageUrl? }

/** Price a service before anything is created: «VIP на 7 днів — 149 ₴».
 *  Returns { service, card } — what is being bought and where to transfer it. */
export const prepareServicePayment = (payload) =>
  sessionRequest('/me/payments/service/prepare', { method: 'POST', body: payload })

/** Turn the priced service into a payment request. The money is NOT taken and
 *  the promotion is NOT switched on: the owner confirms the transfer in the
 *  panel. Returns { request, card }. */
export const createServicePayment = (payload) =>
  sessionRequest('/me/payments/service', { method: 'POST', body: payload })

/**
 * Attach a payment receipt — a photo or a PDF of the bank transfer. The file
 * lands in /uploads and its path is what the payment request carries, so the
 * owner opens it from the panel. Returns { url, filename, originalName }.
 */
export async function uploadPaymentReceipt(file) {
  const token = getStoredToken()
  const form = new FormData()
  form.append('file', file)
  const response = await fetch('/api/me/payments/receipt', {
    method: 'POST',
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...deviceHeaders(),
    },
    body: form,
  })
  const data = await response.json().catch(() => null)
  if (!response.ok) throw new Error(data?.error || 'Не вдалося завантажити квитанцію')
  return data
}

// --- Paying for a tariff: the invoice, the card and the receipt --------------
//
// A tariff is not bought from the balance and not from a card form: the buyer
// chooses a package, gets an invoice built by the server, transfers the money to
// the owner's card and attaches the bank receipt. The owner confirms it in the
// panel and only then is the package credited.
//
// The functions live in tariffsApi.js — one implementation, imported by the
// invoice page, the buyer's cabinet and the panel alike. They are re-exported
// here under payment-side names so a payment screen can take everything it
// needs from this module.

export {
  fetchPaymentSettings as getTariffPaymentDetails,
  createTariffOrder as openTariffInvoice,
  fetchTariffOrder as getTariffInvoice,
  fetchMyTariffOrders as listMyTariffInvoices,
  uploadTariffReceipt as sendTariffReceipt,
  fetchReceiptBlobUrl as getTariffReceiptUrl,
} from './tariffsApi.js'

// --- Admin: the queue -------------------------------------------------------

/** Every card payment, newest first — the panel's «Оплати карткою». */
export const listPaymentRequests = () => adminRequest('/admin/payment-requests')

/** The money arrived: finish what the payment was for (activate the promotion,
 *  confirm the order). The only place a card payment becomes real. */
export const confirmPaymentRequest = (id, note = '') =>
  adminRequest(`/admin/payment-requests/${id}/confirm`, { method: 'POST', body: { note } })

/** The money never arrived — nothing is activated, the reason is kept. */
export const rejectPaymentRequest = (id, note = '') =>
  adminRequest(`/admin/payment-requests/${id}/reject`, { method: 'POST', body: { note } })
