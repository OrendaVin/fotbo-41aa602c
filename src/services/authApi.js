// Visitor accounts client. Separate from api.js on purpose: api.js carries the
// ADMIN token (memory only), while this one carries the VISITOR session token,
// which must survive a page reload — so it lives in localStorage. It is only a
// session handle, never app data: users, ratings and orders stay in db.json.

import { deviceHeaders } from '../lib/deviceId.js'

const TOKEN_KEY = 'bp_user_token'

export function getStoredToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || null
  } catch {
    return null
  }
}

export function setStoredToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token)
    else localStorage.removeItem(TOKEN_KEY)
  } catch {
    /* private mode — the session simply won't survive a reload */
  }
}

async function request(path, { method = 'GET', body, token } = {}) {
  const response = await fetch(`/api${path}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      // The browser's own handle — the server stores it with the account so the
      // owner sees «Chrome · Windows · комп’ютер» and can block that device.
      ...deviceHeaders(),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })

  if (response.status === 204) return null

  const data = await response.json().catch(() => null)
  if (!response.ok) {
    const error = new Error(data?.error || 'Не вдалося виконати запит')
    error.status = response.status
    // The server says when a fresh human check is needed (a challenge is
    // single-use, so any refused attempt burns it) and how long a lockout lasts.
    error.captchaRequired = Boolean(data?.captchaRequired)
    error.retryAfter = data?.retryAfter ?? null
    throw error
  }
  return data
}

/**
 * A fresh human-check challenge: { id, question, expiresAt }.
 * Public on purpose — the visitor has no session yet — and rate limited.
 */
export const getCaptcha = () => request('/captcha')

/**
 * Create an account. The account is active immediately (no e-mail step).
 * `captchaId` / `captchaAnswer` come from the <Captcha> widget.
 */
export async function register({ name, email, phone, password, login, captchaId, captchaAnswer }) {
  const data = await request('/auth/register', {
    method: 'POST',
    body: { name, email, phone, password, login, captchaId, captchaAnswer },
  })
  setStoredToken(data.token)
  return data.user
}

/** Sign in with the e-mail or the login. Throws with status 403 when blocked. */
export async function login({ email, password, login, captchaId, captchaAnswer }) {
  const data = await request('/auth/login', {
    method: 'POST',
    body: { email, login, password, captchaId, captchaAnswer },
  })
  setStoredToken(data.token)
  return data.user
}

/**
 * Update the signed-in visitor's own account: login, name, profile photo and
 * password. The e-mail and the phone are NOT changeable here — they are given
 * once at registration and only support changes them, so the server refuses
 * both (403, contactLocked). `phone` is accepted only to fill in a number on an
 * account created before the phone was asked for.
 */
export async function updateProfile({ login, name, phone, avatarUrl, currentPassword, newPassword }) {
  const token = getStoredToken()
  if (!token) throw new Error('Потрібно увійти в акаунт')
  return request('/auth/profile', {
    method: 'PATCH',
    token,
    body: { login, name, phone, avatarUrl, currentPassword, newPassword },
  })
}

/**
 * Upload the profile photo and save it on the account in one step.
 * GIF is accepted on purpose — an animated avatar is just an image to the
 * browser, so it plays in the header, the cabinet and the chat.
 * Returns { url, user } with the updated account.
 */
export async function uploadAvatar(file) {
  const token = getStoredToken()
  if (!token) throw new Error('Потрібно увійти в акаунт')

  const form = new FormData()
  form.append('file', file)

  const response = await fetch('/api/me/avatar', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  })
  const data = await response.json().catch(() => null)
  if (!response.ok) throw new Error(data?.error || 'Не вдалося завантажити фото')
  return data
}

/** The signed-in visitor, or null when there is no valid session. */
export async function me() {
  const token = getStoredToken()
  if (!token) return null
  try {
    return await request('/auth/me', { token })
  } catch (error) {
    if (error.status === 401 || error.status === 403) setStoredToken(null)
    return null
  }
}

export async function logout() {
  const token = getStoredToken()
  setStoredToken(null)
  if (!token) return
  try {
    await request('/auth/logout', { method: 'POST', token })
  } catch {
    /* the local session is already gone — nothing else to do */
  }
}
