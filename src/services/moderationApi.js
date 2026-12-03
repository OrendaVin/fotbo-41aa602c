// The owner's moderation tools: the queue of listings the automatic check
// flagged, the verdicts, and the blocklist that closes the site to a person.
//
// Every call here is answered by the hardened routes in server.js and needs the
// admin token, which api.js keeps in memory. The rules themselves (what counts
// as a suspicious e-mail, what «the same phone number» means) live in
// src/lib/listingValidation.js — this file only carries them over the wire.
import { getToken } from './api.js'

async function call(path, { method = 'GET', body } = {}) {
  const token = getToken()
  const response = await fetch(`/api${path}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  })

  const text = await response.text().catch(() => '')
  let data = null
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    data = null
  }

  if (!response.ok) {
    // The server writes Ukrainian messages meant for the owner — keep them.
    const error = new Error(data?.error || 'Не вдалося виконати запит. Спробуйте ще раз.')
    error.status = response.status
    throw error
  }
  return data
}

/**
 * Everything waiting for a decision: shops, listings, and the automatic check's
 * own queue (`pendingReview`, the most suspicious first).
 * @returns {Promise<{ sellers: object[], products: object[], pendingReview: object[] }>}
 */
export const fetchModerationQueue = () => call('/admin/moderation')

/**
 * Approve or reject one listing. The collection is required because the same id
 * can exist in two catalog sections.
 * @param {{ id: string, collection: string }} listing
 * @param {'approved'|'rejected'|'pending_review'} status
 * @param {string} [rejectionReason] what the seller reads in their cabinet
 */
export const decideListing = (listing, status, rejectionReason = '') =>
  call(`/admin/products/${encodeURIComponent(listing.id)}/status`, {
    method: 'POST',
    body: { status, collection: listing.collection, rejectionReason },
  })

/** Approve or reject one shop. */
export const decideSeller = (sellerId, status, rejectionReason = '') =>
  call(`/admin/sellers/${encodeURIComponent(sellerId)}/status`, {
    method: 'POST',
    body: { status, rejectionReason },
  })

// --- Blocklist -------------------------------------------------------------

/** Every block, active and lifted, newest first. */
export const listBlocks = () => call('/blocks')

/**
 * Add a block. The server validates the value and stores it in one comparable
 * form, so «067 214 55 08» and «+380672145508» are the same block.
 * @param {{ type: 'email'|'phone'|'ip'|'user', value: string, reason?: string, note?: string, userId?: string }} block
 */
export const createBlock = (block) => call('/blocks', { method: 'POST', body: block })

/** Lift or re-apply a block without deleting the record. */
export const setBlockActive = (id, active) =>
  call(`/blocks/${encodeURIComponent(id)}`, { method: 'PATCH', body: { active } })

/** Remove a block for good. */
export const deleteBlock = (id) => call(`/blocks/${encodeURIComponent(id)}`, { method: 'DELETE' })

/** The history of decisions — what the automatic check found and what was decided. */
export const listModerationLog = () => call('/moderationLog')
