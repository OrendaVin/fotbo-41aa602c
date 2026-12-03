// Shared fetch helper for the VISITOR session (buyer / seller).
//
// api.js carries the ADMIN token, authApi.js carries the visitor session. The
// marketplace services (sellers, chat) need the visitor session too, so they
// share this one helper instead of each writing its own fetch. The token is the
// session handle stored by authApi — never app data.

import { getStoredToken } from './authApi.js'
import { deviceHeaders } from '../lib/deviceId.js'

export async function sessionRequest(path, { method = 'GET', body } = {}) {
  const token = getStoredToken()
  const response = await fetch(`/api${path}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      // Which browser this is — the server turns it into the device key the
      // owner sees in the panel and can block.
      ...deviceHeaders(),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })

  if (response.status === 204) return null

  const data = await response.json().catch(() => null)
  if (!response.ok) {
    const error = new Error(data?.error || 'Не вдалося виконати запит')
    error.status = response.status
    error.captchaRequired = Boolean(data?.captchaRequired)
    error.retryAfter = data?.retryAfter ?? null
    // The server's own machine-readable reason (`quota_exceeded`, …) and the
    // flag that says «this refusal has a way out: a package». A screen can now
    // offer the button that fixes the refusal instead of only printing words.
    error.code = data?.code || ''
    error.needsPlan = Boolean(data?.needsPlan)
    error.quota = data?.quota || null
    throw error
  }
  return data
}
