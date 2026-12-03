// The doors of the site: the sign-in form, the registration form, the shop
// application and the buyer↔seller chat.
//
// Reading is PUBLIC — the header has to know whether to show «Увійти» before
// anyone is signed in — so it goes to /api/auth/settings, which returns the
// booleans and nothing else. Writing is the owner's decision and needs the admin
// token, so it goes to /api/admin/auth-settings with the token api.js holds.
import { getToken } from './api.js'
import {
  PROMOTION_SETTINGS_DEFAULTS,
  normalizePromotionSettings,
} from '../lib/promotions.js'

export const AUTH_SETTINGS_ID = 'auth'

// Everything open. Used as the first-paint value and whenever the read fails:
// a network hiccup must never lock visitors out of their own accounts.
export const AUTH_SETTINGS_DEFAULTS = {
  loginEnabled: true,
  registrationEnabled: true,
  sellerRegisterEnabled: true,
  chatEnabled: true,
  updatedAt: null,
  updatedBy: '',
}

const normalize = (data) => ({
  ...AUTH_SETTINGS_DEFAULTS,
  ...(data || {}),
  loginEnabled: data?.loginEnabled !== false,
  registrationEnabled: data?.registrationEnabled !== false,
  sellerRegisterEnabled: data?.sellerRegisterEnabled !== false,
  chatEnabled: data?.chatEnabled !== false,
})

/** The four switches — public, never throws. */
export async function getAuthSettings() {
  try {
    const response = await fetch('/api/auth/settings')
    if (!response.ok) return { ...AUTH_SETTINGS_DEFAULTS }
    return normalize(await response.json())
  } catch {
    return { ...AUTH_SETTINGS_DEFAULTS }
  }
}

/** The owner's switches. Admin token required; the server stamps the change. */
export async function saveAuthSettings(changes) {
  const token = getToken()
  const response = await fetch('/api/admin/auth-settings', {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(changes || {}),
  })

  const data = await response.json().catch(() => null)
  if (!response.ok) {
    throw new Error(data?.error || 'Не вдалося зберегти налаштування доступу')
  }
  return normalize(data)
}

// --- Promotion settings -----------------------------------------------------
//
// The owner's prices for VIP and ТОП, how long each tier runs, and the bonus on
// a top-up. Reading is public — the home page and the promotion dialog need the
// prices before anyone signs in — so it goes to /api/promotion-settings, which
// answers with the numbers and nothing else. Writing needs the admin token.

/** The prices and the bonus as they are stored right now. Never throws: a
 *  network hiccup must not leave the home page without its rows. */
export async function getPromotionSettings() {
  try {
    const response = await fetch('/api/promotion-settings')
    if (!response.ok) return { ...PROMOTION_SETTINGS_DEFAULTS }
    return normalizePromotionSettings(await response.json())
  } catch {
    return { ...PROMOTION_SETTINGS_DEFAULTS }
  }
}

/** The owner's prices. Admin token required; the server stamps the change. */
export async function savePromotionSettings(changes) {
  const token = getToken()
  const response = await fetch('/api/admin/promotion-settings', {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(changes || {}),
  })

  const data = await response.json().catch(() => null)
  if (!response.ok) {
    throw new Error(data?.error || 'Не вдалося зберегти налаштування реклами')
  }
  return normalizePromotionSettings(data)
}
