// ── The section's status client — one read, no writes, no card numbers ──────
//
// «Банерна реклама» needs four answers before its tabs can draw their counters:
// is payment open, what file may be uploaded, where can banners stand, and what
// is waiting for the owner. They come from ONE endpoint (`/api/admin/banner-ad-
// settings`), assembled by server-banner-ad-settings.js from the rows those four
// modules already wrote:
//
//   fetchBannerAdSettings()   ADMIN — the whole status of the section
//
// WHY IT IS READ-ONLY. Every value here is WRITTEN somewhere else — the card by
// «Налаштування оплати реклами», the limits by the banner form, the places by
// «Місця розміщення», the banners by «Усі банери». This service must never
// become a second way to save those: two doors onto one row is how a card number
// changes in a screen that forgot to write the journal.
//
// THE CARD IS MASKED HERE TOO. `cardMask` is «•••• 1005» — enough to recognise
// WHICH card is set. The full number belongs to the payment tab, which asks for
// it explicitly and journals every change.

import { apiRequest, authHeader } from './api.js'

const PATH = '/admin/banner-ad-settings'

/** A failed read, said in words an owner can act on. */
function normalizeError(error) {
  const raw = String(error?.message || '')
  const status = Number(raw.match(/\((\d{3})\)/)?.[1] || 0)
  const jsonStart = raw.indexOf('{')
  let payload = null
  if (jsonStart >= 0) {
    try {
      payload = JSON.parse(raw.slice(jsonStart))
    } catch {
      payload = null
    }
  }
  const wrapped = new Error(
    payload?.error ||
      (status === 401
        ? 'Сесія панелі завершилася — увійдіть у панель ще раз.'
        : /Failed to fetch|NetworkError|Load failed/i.test(raw)
          ? 'Немає зв’язку із сервером. Перевірте з’єднання й спробуйте ще раз.'
          : 'Не вдалося прочитати стан банерної реклами. Спробуйте ще раз.')
  )
  wrapped.status = status
  return wrapped
}

/**
 * The section's settings and its station in one answer.
 * Resolves with `{ service, payments, uploads, places, banners, orders, sources,
 * generatedAt }` — or throws an Error whose message is already printable.
 */
export async function fetchBannerAdSettings() {
  try {
    const data = await apiRequest(PATH, { headers: authHeader() })
    return {
      service: data?.service || null,
      payments: data?.payments || null,
      uploads: data?.uploads || null,
      places: data?.places || null,
      banners: data?.banners || null,
      orders: data?.orders || null,
      sources: data?.sources || {},
      generatedAt: data?.generatedAt || '',
    }
  } catch (error) {
    throw normalizeError(error)
  }
}

/**
 * The same read, but never fatal: a tab that only wants a counter must still
 * draw on a bad network. Returns `null` when the server could not answer, so the
 * screen shows no number rather than a wrong one.
 */
export async function fetchBannerAdSettingsSafe() {
  try {
    return await fetchBannerAdSettings()
  } catch {
    return null
  }
}

export const BANNER_AD_SETTINGS_PATH = PATH
