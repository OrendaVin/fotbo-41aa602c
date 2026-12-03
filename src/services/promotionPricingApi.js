// The price list of advertising — the only place the interface fetches it.
//
// The same store answers two audiences:
//
//   • the SITE (a seller choosing a term, the checkout that charges for it) —
//     reads the public endpoint, which needs no token;
//   • the PANEL (РЕКЛАМА › Ціни та тарифи) — reads and saves through the admin
//     routes, which the server guards with the admin token that `api.js` keeps
//     in memory.
//
// Every response is normalised by src/lib/promotionPricing.js before it reaches
// a component, so a screen never has to guess whether a price is a string, and
// a checkout can trust the number it prints is the number the server stores.
//
// Nothing here caches: a price the owner just saved must be the price the next
// purchase charges, so every read goes to the server with `no-store`.

import { apiRequest, authHeader } from './api.js'
import {
  normalizePricingState,
  pricingServicesOf,
  tariffsFor,
  priceOf,
} from '../lib/promotionPricing.js'

/**
 * A panel READ. The admin addresses answer only to the bearer token `api.js`
 * keeps in memory — without it the server answers 401 «Unauthorized», which is
 * exactly what «Ціни» showed before this line existed.
 */
const adminRead = (path) => apiRequest(path, { headers: authHeader() })

/**
 * A panel WRITE. Two things travel together and both are required: the token
 * (or the answer is 401) and a JSON body with `Content-Type: application/json`
 * (or the server has nothing to parse and the save is lost). `apiRequest` is
 * the raw client — it does not add either, so they are added here, once.
 */
const adminWrite = (method, path, body) =>
  apiRequest(path, {
    method,
    headers: { ...authHeader(), 'Content-Type': 'application/json' },
    body: JSON.stringify(body ?? {}),
  })

/** One answer → the shape every screen reads. */
function readState(data) {
  const state = normalizePricingState(
    { services: data?.services || [], tariffs: data?.tariffs || [] },
    { fillDefaults: false },
  )
  return {
    ...state,
    currency: data?.currency || 'UAH',
    updatedAt: data?.updatedAt || null,
    history: Array.isArray(data?.history) ? data.history : [],
  }
}

/**
 * The prices the site charges, as a visitor sees them. Public: no token.
 *
 * A failure is not fatal for the caller — the screens that need a price show a
 * clear «ціни недоступні» state instead of charging a guess, so this throws and
 * lets the caller decide.
 */
export async function getPromotionPricing() {
  const data = await apiRequest('/promotion-pricing')
  return readState(data)
}

/** The same store for the panel, plus the journal of price changes. */
export async function getAdminPromotionPricing() {
  const data = await adminRead('/admin/promotion-pricing')
  return readState(data)
}

/**
 * Save the whole price list at once. The panel normally saves one service, but
 * a full replace stays available (and is what the seed check uses).
 */
export async function savePromotionPricing({ services, tariffs }) {
  const data = await adminWrite('PUT', '/admin/promotion-pricing', { services, tariffs })
  return readState(data)
}

/**
 * Save ONE service: its switch and its own list of lengths.
 *
 * `tariffs` are `{ days, price, active }` rows — the server keeps one row per
 * length, refuses a duplicate and answers with the stored store, which is what
 * the panel then shows.
 */
export async function savePromotionService(code, { enabled, tariffs }) {
  const body = {}
  if (enabled !== undefined) body.enabled = enabled !== false
  if (Array.isArray(tariffs)) {
    body.tariffs = tariffs.map((row) => ({
      days: row.days,
      price: row.price,
      active: row.active !== false,
    }))
  }
  const data = await adminWrite(
    'PATCH',
    `/admin/promotion-pricing/${encodeURIComponent(code)}`,
    body,
  )
  return readState(data)
}

/** The journal of price changes, newest first (panel only). */
export async function getPromotionPriceHistory() {
  const data = await adminRead('/admin/promotion-pricing/history')
  return Array.isArray(data?.history) ? data.history : []
}

// The readers a screen needs, re-exported so a component imports ONE module for
// the price list instead of reaching into src/lib as well.
export { pricingServicesOf, tariffsFor, priceOf }
