// Advertising campaigns — the only place the interface fetches them.
//
// The same store answers two audiences:
//
//   • the SITE (a seller choosing a term, the checkout that charges for it) —
//     reads the public endpoint, which needs no token and already carries the
//     price of every term under the campaign that applies to it;
//   • the PANEL (РЕКЛАМА › Акції та знижки) — reads and saves through the admin
//     routes, which the server guards with the admin token `api.js` keeps in
//     memory.
//
// Nothing here caches: a campaign the owner just paused must stop discounting
// the next purchase, so every read goes to the server with `no-store`.
//
// The arithmetic never lives here — it lives in src/lib/adPromotions.js, which
// the server uses too. A screen that reads `quote` from this module is reading
// the very number the server will charge.

import { apiRequest, authHeader } from './api.js'
import {
  AD_PROMOTION_TIMEZONE,
  resolveAdPrice,
  serviceOffers,
} from '../lib/adPromotions.js'

/**
 * A panel READ. Every `/admin/…` address is guarded by the bearer token
 * `api.js` keeps in memory; without it the server answers 401 «Unauthorized»,
 * which is what the «Знижки» tab used to show.
 */
const adminRead = (path) => apiRequest(path, { headers: authHeader() })

/**
 * A panel WRITE: the token AND a JSON body. `apiRequest` is the raw client and
 * adds neither, so both are added here — one place, every campaign action.
 */
const adminWrite = (method, path, body) =>
  apiRequest(path, {
    method,
    headers: { ...authHeader(), 'Content-Type': 'application/json' },
    body: JSON.stringify(body ?? {}),
  })

/** One public answer → the shape a screen reads. */
const readPublic = (data) => ({
  timezone: data?.timezone || AD_PROMOTION_TIMEZONE,
  currency: data?.currency || 'UAH',
  now: data?.now || new Date().toISOString(),
  promotions: Array.isArray(data?.promotions) ? data.promotions : [],
  offers: data?.offers && typeof data.offers === 'object' ? data.offers : {},
})

/** The live campaigns and the price of every term, as a visitor sees them. */
export async function getAdPromotions() {
  return readPublic(await apiRequest('/ad-promotions'))
}

/**
 * One term, priced right now — the public «what does VIP, 7 днів cost today».
 *
 * Returns null when the service does not exist, so a dialog can hide the offer
 * instead of printing 0 ₴.
 */
export async function getAdPromotionQuote({ service, days = 0, plan = '' } = {}) {
  const query = new URLSearchParams()
  if (service) query.set('service', service)
  if (plan) query.set('plan', plan)
  if (days) query.set('days', String(days))
  const data = await apiRequest(`/ad-promotions/quote?${query.toString()}`).catch(() => null)
  if (!data || !data.serviceKey) return null
  return data
}

// ---------------------------------------------------------------------------
// The panel
// ---------------------------------------------------------------------------

/**
 * One admin answer → the shape the panel reads.
 *
 * Every write answers with the whole store (the saved campaign plus the fresh
 * list, the counters and the journal), so the panel rebuilds its screen from
 * THIS function after a save as well — it never patches its own copy with a
 * guess, and what the owner sees is what the database holds.
 */
export function readAdminPayload(data) {
  return {
    timezone: data?.timezone || AD_PROMOTION_TIMEZONE,
    currency: data?.currency || 'UAH',
    now: data?.now || new Date().toISOString(),
    updatedAt: data?.updatedAt || null,
    promotions: Array.isArray(data?.promotions) ? data.promotions : [],
    counts: data?.counts || { active: 0, scheduled: 0, paused: 0, ended: 0 },
    services: Array.isArray(data?.services) ? data.services : [],
    events: Array.isArray(data?.events) ? data.events : [],
    snapshots: Array.isArray(data?.snapshots) ? data.snapshots : [],
  }
}

export async function getAdminAdPromotions() {
  return readAdminPayload(await adminRead('/admin/ad-promotions'))
}

export const createAdPromotion = (payload) =>
  adminWrite('POST', '/admin/ad-promotions', payload)

export const updateAdPromotion = (id, payload) =>
  adminWrite('PATCH', `/admin/ad-promotions/${encodeURIComponent(id)}`, payload)

export const pauseAdPromotion = (id) =>
  adminWrite('POST', `/admin/ad-promotions/${encodeURIComponent(id)}/pause`, {})

export const resumeAdPromotion = (id) =>
  adminWrite('POST', `/admin/ad-promotions/${encodeURIComponent(id)}/resume`, {})

export const endAdPromotion = (id) =>
  adminWrite('POST', `/admin/ad-promotions/${encodeURIComponent(id)}/end`, {})

/** Longer run: `{ days }` adds days to the current end, `{ endsAt }` sets it. */
export const extendAdPromotion = (id, payload) =>
  adminWrite('POST', `/admin/ad-promotions/${encodeURIComponent(id)}/extend`, payload)

export const deleteAdPromotion = (id) =>
  adminWrite('DELETE', `/admin/ad-promotions/${encodeURIComponent(id)}`, {})

// ---------------------------------------------------------------------------
// Readers a component can use without another request
// ---------------------------------------------------------------------------

/**
 * The terms of one service as a dialog should list them: base price, the price
 * after the campaign, the saving and the end of the deal. The server has already
 * resolved all of it, so this is a read, not a calculation.
 *
 * When the payload has not arrived yet the answer is an empty list, so a dialog
 * shows the plain price list instead of a broken line.
 */
export const offersOf = (payload, serviceKey) =>
  payload?.offers?.[serviceKey]?.tariffs || []

/** One term of the public payload, or null when it is not sold. */
export const offerOf = (payload, serviceKey, days) =>
  (payload?.offers?.[serviceKey]?.tariffs || []).find(
    (row) => Number(row.days) === Number(days),
  ) || null

/**
 * Price a term locally from a list of campaigns — for a screen that already
 * holds them and does not want a second request. The arithmetic is the shared
 * one, so the number matches the checkout.
 */
export const quoteLocally = ({ basePrice, serviceKey, days, promotions, now }) =>
  resolveAdPrice({ basePrice, serviceKey, days, promotions, now })

export { resolveAdPrice, serviceOffers }
