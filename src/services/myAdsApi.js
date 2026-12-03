// «Моя реклама» — the two calls of the cabinet's own advertising list.
//
// The subsection reads ONE answer: the server composes the feed from the
// advertising rows the site already has (тов-баннер, VIP, ТОП, підняття,
// виділення, банери на сайті) and derives every status against the clock, so
// this client only asks and prints. There is nothing to create, confirm or
// cancel from here — paying an open order leads to the screen that holds its
// invoice, never to a second one.
//
// Both calls go through the visitor session: the routes answer for the signed-in
// account only, and guest traffic gets 401 rather than somebody else's orders.

import { sessionRequest } from './sessionClient.js'
import { getStoredToken } from './authApi.js'
import { deviceHeaders } from '../lib/deviceId.js'

/**
 * Every advertising order of the signed-in visitor.
 *
 * Returns `{ now, timezone, orders, counts, spent, services }`, where each order
 * already carries its labels, its price breakdown, its two states (payment and
 * placement) and the bucket it belongs to (`lifecycle`: active · pending ·
 * completed · cancelled).
 */
export const listMyAds = () => sessionRequest('/me/ads')

/** One order of the signed-in visitor — the detail view. */
export const getMyAd = (id) => sessionRequest(`/me/ads/${encodeURIComponent(String(id))}`)

/**
 * The buyer's own receipt of an advertising order, opened in a new tab.
 *
 * A slip is not a picture on the site: it sits behind the guarded route that
 * answers only its owner (or the owner of the shop), and that route wants the
 * session in the `Authorization` header — which a plain `<a href>` cannot send.
 * So the file is read with the session and handed to the tab as a blob URL; the
 * tab is claimed BEFORE the download starts, otherwise the browser treats the
 * late navigation as a pop-up and blocks it.
 */
export async function openMyAdReceipt(path) {
  const raw = String(path || '')
  if (!raw) throw new Error('Квитанції за цим замовленням немає')

  const tab = typeof window !== 'undefined' ? window.open('', '_blank') : null
  try {
    const token = getStoredToken()
    const response = await fetch(raw, {
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...deviceHeaders(),
      },
    })
    if (!response.ok) throw new Error('Квитанцію не знайдено')

    const blob = await response.blob()
    const url = URL.createObjectURL(blob)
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
