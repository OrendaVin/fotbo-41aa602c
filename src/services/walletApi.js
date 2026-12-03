// Wallet client — the balance, its history and the top-up promotions.
//
// Two audiences, two tokens:
//   • the visitor (buyer / seller) reads and moves their OWN money through the
//     visitor session — /me/wallet routes answer for the signed-in account only;
//   • the owner manages the top-up promotions from the admin panel, through the
//     admin token that api.js carries.
//
// No component ever calls fetch() directly: everything goes through here.

import { list, create, update, remove, getToken } from './api.js'
import { sessionRequest } from './sessionClient.js'
import { getPromotionSettings } from './settingsApi.js'
import { promotionFromSettings } from '../lib/wallet.js'

// The admin panel's own reads carry the ADMIN token (api.js), never the visitor
// session — the two are different doors. api.js's request() is not exported, so
// the one admin-only read that is not a plain collection lives here.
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

// --- The visitor's own wallet ----------------------------------------------

/** Balance, totals and the top-up promotion running right now. */
export const getMyWallet = () => sessionRequest('/me/wallet')

/** Every movement on the balance, newest first. */
export const listMyTransactions = () => sessionRequest('/me/wallet/transactions')

/** Ask for a top-up: the server answers with the request (its code, the amount
 *  and the bonus it froze) and the card the money has to be transferred to.
 *  NOTHING is credited here — the owner confirms the arrival in the panel.
 *  The balance is a wallet for promotion only, so a top-up is never attached to
 *  an order: goods are paid by card. */
export const requestTopUp = ({ amount, method }) =>
  sessionRequest('/me/wallet/topup', {
    method: 'POST',
    body: { amount, method },
  })

/** The visitor's own top-up requests, newest first. */
export const listMyTopupRequests = () => sessionRequest('/me/wallet/topup-requests')

/** «Я переказав(ла)» — puts the request into the owner's queue. */
export const claimTopupRequest = (id) =>
  sessionRequest(`/me/wallet/topup-requests/${id}/claim`, { method: 'POST', body: {} })

/** The visitor changes their mind before the money is confirmed. */
export const cancelTopupRequest = (id) =>
  sessionRequest(`/me/wallet/topup-requests/${id}/cancel`, { method: 'POST', body: {} })

/** The card a top-up goes to — public, so the form can show it before sign-in. */
export const getTopupSettings = () => sessionRequest('/topup-settings')

/** Pay a promotion for one of the visitor's own listings from the balance.
 *  Answers 409 with `needTopUp: true` when there is not enough money. */
/** Buy a row placement with the OLD plan + placement pair (rows bought before
 *  the two tiers existed).
 *
 *  `idempotencyKey` is the key of ONE purchase attempt: the receipt page sends
 *  the same key with every retry of the same click, so a double tap, a retry
 *  after a timeout or a second tab cannot take the money twice. The key never
 *  names a price — the server re-reads the plan, its price and the balance. */
export const payListingPromotion = ({ listingId, plan, placement, idempotencyKey = '' }) =>
  sessionRequest('/me/wallet/promote', {
    method: 'POST',
    body: { listingId, plan, placement, ...(idempotencyKey ? { idempotencyKey } : {}) },
  })

/** Buy one of the two paid rows — VIP or ТОП — for one of the visitor's own
 *  listings.
 *
 *  Only the row and the LENGTH are sent: the price is read on the server from
 *  the owner's price list (РЕКЛАМА › Ціни та тарифи), so the browser can never
 *  name its own price. `days` is the term the seller picked in the sheet; without
 *  it the server takes the row's own length. The balance pays first; when it is
 *  short the answer is 202 with a card payment to transfer to, and the row starts
 *  only after the owner confirms the money arrived. */
export const payTierPromotion = ({ listingId, tier, days = 0 }) =>
  sessionRequest('/me/wallet/promote', {
    method: 'POST',
    body: { listingId, tier, ...(Number(days) > 0 ? { days: Number(days) } : {}) },
  })

// --- Public: the promotion banner ------------------------------------------

/** The top-up bonus running right now, as the wallet screens expect it.
 *
 *  The bonus is ONE number the owner sets in the panel, stored in
 *  `promotionSettings` — not a list of campaigns. So this reads the settings and
 *  turns them into the single promotion the banner, the form and the cabinet
 *  show; an empty list means the owner switched the bonus off, and then no
 *  screen promises anything. */
export const listLiveTopupPromotions = async () => {
  const settings = await getPromotionSettings()
  const promotion = promotionFromSettings(settings)
  return promotion ? [promotion] : []
}

// --- Admin: managing the promotions ----------------------------------------

/** Every promotion, including the switched-off ones. Admin token required.
 *  The public /topup-promotions route answers with the running ones only, so
 *  the panel reads its own list — otherwise a switched-off promotion would
 *  vanish from the screen the moment the owner turned it off. */
export const listTopupPromotions = () => adminRequest('/admin/topup-promotions')

export const createTopupPromotion = (promotion) => create('topupPromotions', promotion)

export const updateTopupPromotion = (id, changes) => update('topupPromotions', id, changes)

export const removeTopupPromotion = (id) => remove('topupPromotions', id)

/** Switch a promotion on. Only one runs at a time — the server switches the
 *  others off in the same write. */
export const activateTopupPromotion = (id) =>
  adminRequest(`/admin/topup-promotions/${id}/activate`, { method: 'POST', body: {} })

export const deactivateTopupPromotion = (id) =>
  adminRequest(`/admin/topup-promotions/${id}/deactivate`, { method: 'POST', body: {} })

// --- Admin: the top-up queue and the card it goes to ------------------------

/** Every top-up request, newest first — the panel's «Заявки на поповнення». */
export const listTopupRequests = () => adminRequest('/admin/topup-requests')

/** The money arrived: credit the balance with the amount and the bonus the
 *  request froze. The only place a top-up becomes money. */
export const approveTopupRequest = (id) =>
  adminRequest(`/admin/topup-requests/${id}/approve`, { method: 'POST', body: {} })

/** The money never arrived — nothing is credited, the reason is kept. */
export const rejectTopupRequest = (id, note = '') =>
  adminRequest(`/admin/topup-requests/${id}/reject`, { method: 'POST', body: { note } })

/** The card a top-up is transferred to, as the panel stores it. */
export const getTopupSettingsAdmin = () => adminRequest('/topup-settings')

/** Save the requisites. Validated on the server, so a broken card number can
 *  never reach a visitor who is about to send money. */
export const saveTopupSettings = (changes) =>
  adminRequest('/admin/topup-settings', { method: 'PATCH', body: changes })

// --- Admin: the money itself ------------------------------------------------

/** Every wallet on the site, for the panel's «Гаманці» list. */
export const listWallets = () => list('wallets')

/** Every movement of every balance — the panel's audit trail. */
export const listWalletTransactions = () => list('walletTransactions')
