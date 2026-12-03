// «Історія перегляду» — the products the signed-in visitor opened, newest first.
//
// The list belongs to ONE account and is answered by the server for the session
// that asks, so it is never read from another visitor's data and never kept in
// localStorage: a reload, another device or a cleared browser all show the same
// history.

import { sessionRequest } from './sessionClient.js'

/** The signed-in visitor's history, newest first. */
export const getHistory = () => sessionRequest('/me/history')

/**
 * Remember that a product page was opened. The server keeps one row per product
 * and moves it to the top, so calling this on every visit is safe.
 */
export const addHistory = (entry) =>
  sessionRequest('/me/history', { method: 'POST', body: entry })

/** Forget one product. */
export const removeHistoryItem = (productId) =>
  sessionRequest(`/me/history/${encodeURIComponent(productId)}`, { method: 'DELETE' })

/** Forget everything. */
export const clearHistory = () => sessionRequest('/me/history', { method: 'DELETE' })
