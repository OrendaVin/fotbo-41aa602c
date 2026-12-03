// Presence client — «я ще на сайті».
//
// One tiny call, sent by the browser while a signed-in visitor has the tab
// open. It carries the VISITOR session token (the same one authApi.js keeps),
// never the admin token, and it changes nothing but the two presence fields on
// the account and its shop. The owner's panel reads those fields to show
// «На сайті» / «Був(ла) 5 хв тому».
//
// Failures are swallowed on purpose: presence is a nicety for the owner, and a
// dropped heartbeat must never surface as an error to the visitor.

import { getStoredToken } from './authApi.js'
import { deviceHeaders } from '../lib/deviceId.js'

/**
 * Marks the signed-in visitor as present right now.
 * @param {string} path the page they are on, e.g. "/catalog"
 * @returns {Promise<{lastSeenAt: string, isOnline: boolean}|null>} null when
 *          nobody is signed in or the request failed.
 */
export async function sendHeartbeat(path) {
  const token = getStoredToken()
  if (!token) return null
  try {
    const response = await fetch('/api/presence/heartbeat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        // The heartbeat is what keeps the panel's «Пристрій» line current.
        ...deviceHeaders(),
      },
      body: JSON.stringify({ path: String(path || '/') }),
    })
    if (!response.ok) return null
    return await response.json()
  } catch {
    return null
  }
}
