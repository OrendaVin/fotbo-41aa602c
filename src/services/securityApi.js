// The security layer's client: the CAPTCHA challenge, the admin sign-in that
// carries it, the password change and the panel's own session/event screens.
//
// Kept apart from api.js on purpose — these calls are about ACCESS, not about
// content, and every one of them is answered by the hardened routes in
// server.js. The admin token still lives in api.js memory only.
import { getToken, setToken } from './api.js'

async function call(path, { method = 'GET', body, token: explicitToken } = {}) {
  const token = explicitToken === undefined ? getToken() : explicitToken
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
    // The server writes visitor-facing Ukrainian messages; keep them, they are
    // more useful than a generic "request failed".
    const error = new Error(data?.error || 'Не вдалося виконати запит. Спробуйте ще раз.')
    error.status = response.status
    error.captchaRequired = Boolean(data?.captchaRequired)
    error.retryAfter = data?.retryAfter || null
    throw error
  }
  return data
}

/** A fresh arithmetic challenge. Public — the visitor has no session yet. */
export const fetchCaptcha = () => call('/captcha')

/** Admin sign-in. The challenge must be solved first; the server burns it. */
// `account` is the e-mail or login of an administrator account. Left empty, the
// server checks the owner's panel password instead — both are verified there.
export async function adminLogin(password, captcha, account = '') {
  const data = await call('/admin/login', {
    method: 'POST',
    body: {
      password,
      email: account,
      captchaId: captcha?.id || '',
      captchaAnswer: captcha?.answer || '',
    },
  })
  setToken(data.token)
  return data
}

/** Owner changes the panel password. Every other admin session is revoked. */
export const changeAdminPassword = (currentPassword, newPassword) =>
  call('/admin/password', { method: 'POST', body: { currentPassword, newPassword } })

/** Who is signed in to the panel right now. */
export const listAdminSessions = (token) => call('/admin/security/sessions', { token })

/** End one session server-side — the token stops working immediately. */
export const revokeAdminSession = (id, token) =>
  call(`/admin/security/sessions/${encodeURIComponent(id)}/revoke`, { method: 'POST', body: {}, token })

/** The security log, newest first. */
export const listSecurityEvents = () => call('/admin/security/events')

/** Plain-language overview of the protection that is actually active right now.
 *  Read-only: the server computes every status from its own configuration and
 *  the real rows in db.json, so nothing here can claim a protection that is off. */
export const fetchSecurityOverview = () => call('/admin/security/overview')

/** Server-side logout of the session this browser is using. The token is passed
 *  explicitly because the caller drops it from memory at the same moment. */
export async function revokeCurrentSession(token) {
  const rows = await listAdminSessions(token)
  const current = (Array.isArray(rows) ? rows : []).find((row) => row.current)
  if (current) await revokeAdminSession(current.id, token)
}
