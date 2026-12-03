// ONE switch for everything visitors publish: «приховати всі об’явлення
// користувачів» — and the same button to bring them back.
//
// The decision itself lives on the server (server.js: GET
// /api/admin/listings/visibility, POST .../hide-user, POST .../restore-user) and
// is stored as two flags on every listing: `createdByAdmin` (typed into the panel
// by the owner) and `adminHidden` (the sweep took it off the storefront). The
// storefront already reads those flags through isPublicListing(), so hiding is
// ONE write and nothing has to be kept in sync.
//
// This file only carries that state over the wire and normalizes it, so the panel
// never has to guess a missing number.
import { getToken } from './api.js'

/** The state before the first response: nothing known, nothing hidden. */
export const EMPTY_VISIBILITY_STATE = {
  totalListings: 0,
  adminOwnedCount: 0,
  userOwnedCount: 0,
  visibleUserCount: 0,
  hiddenCount: 0,
  sweepActive: false,
  lastSweepAt: '',
}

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

const count = (value) => Math.max(0, Math.round(Number(value) || 0))

/** One shape for the panel: numbers are numbers, the switch is a boolean. */
export const normalizeVisibilityState = (state) => {
  const userOwnedCount = count(state?.userOwnedCount)
  const hiddenCount = Math.min(userOwnedCount, count(state?.hiddenCount))
  return {
    ...EMPTY_VISIBILITY_STATE,
    ...(state || {}),
    totalListings: count(state?.totalListings),
    adminOwnedCount: count(state?.adminOwnedCount),
    userOwnedCount,
    hiddenCount,
    visibleUserCount: userOwnedCount - hiddenCount,
    // Derived, never trusted from the wire: the switch is ON exactly when
    // something is actually hidden.
    sweepActive: hiddenCount > 0,
    lastSweepAt: String(state?.lastSweepAt || ''),
  }
}

/**
 * What the switch looks like right now: the counts, the owner's own listings
 * (read-only — they stay on the site whatever the switch says) and how many
 * visitor listings sit in each catalog section.
 * @returns {Promise<{ state: object, ownListings: object[], byCollection: object[] }>}
 */
export async function fetchListingVisibility() {
  const data = await call('/admin/listings/visibility')
  return {
    state: normalizeVisibilityState(data?.state),
    ownListings: Array.isArray(data?.ownListings) ? data.ownListings : [],
    byCollection: Array.isArray(data?.byCollection) ? data.byCollection : [],
  }
}

/** Take every visitor listing off the storefront. Owner listings are untouched. */
export async function hideUserListings() {
  const data = await call('/admin/listings/hide-user', { method: 'POST', body: {} })
  return {
    affected: count(data?.affected),
    state: normalizeVisibilityState(data?.state),
  }
}

/** Put back everything the sweep took away. */
export async function restoreUserListings() {
  const data = await call('/admin/listings/restore-user', { method: 'POST', body: {} })
  return {
    affected: count(data?.affected),
    state: normalizeVisibilityState(data?.state),
  }
}
