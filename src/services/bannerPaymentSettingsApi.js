// ── The requisites' client — one service for the panel and the buyer's page ──
//
// Everything that talks to `/api/banner-payment-settings…` goes through this
// file, so no screen builds an address, a header or an error sentence of its own:
//
//   getPublicBannerPaymentSettings()   PUBLIC — what a buyer may be shown. Never
//                                      throws: a page must still draw on a bad
//                                      network, and «оплату не показано» is a
//                                      correct answer while a card number cannot be.
//   fetchBannerPaymentSettings()       ADMIN — the row, the switch, the journal and
//                                      the field descriptions the form renders.
//   saveBannerPaymentSettings(values)  ADMIN — save the whole form (PUT).
//   setBannerPaymentsEnabled(open)     ADMIN — the one switch (PATCH).
//   fetchBannerPaymentHistory()        ADMIN — the journal alone.
//
// WHY THE PUBLIC READ IS FAIL-CLOSED. If the API cannot be reached, the answer is
// «прийом оплати недоступний», not a remembered card: showing a number we could
// not confirm is how a visitor transfers money to a card nobody is watching any
// more. Nothing about this file guesses.
//
// A REFUSAL CARRIES ITS FIELDS. The server answers a bad save with
// `{ error, errors: { recipientName: '…' } }`; that reaches the form as
// `error.fields`, so the sentence appears under the input that caused it instead
// of in one faceless red bar.

import { apiRequest, authHeader } from './api.js'
import {
  BANNER_PAYMENT_DEFAULT_INSTRUCTIONS,
  BANNER_PAYMENTS_CLOSED_NOTICE,
  BANNER_PAYMENT_CURRENCY,
  BANNER_SERVICE_NAME,
} from '../lib/bannerPaymentSettings.js'

const PUBLIC_PATH = '/banner-payment-settings'
const ADMIN_PATH = '/admin/banner-payment-settings'

/**
 * A failed call, said in words the owner can act on.
 *
 * `status` lets a screen tell «session over» (401) from «a field is wrong» (400),
 * and `fields` puts each message under its own input.
 */
function normalizeError(error) {
  const raw = String(error?.message || '')
  const statusMatch = raw.match(/\((\d{3})\)/)
  const status = Number(statusMatch?.[1] || 0)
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
          : 'Не вдалося виконати запит. Спробуйте ще раз.')
  )
  wrapped.status = status
  wrapped.fields = payload?.errors || {}
  wrapped.payload = payload
  return wrapped
}

async function call(path, options = {}) {
  try {
    return await apiRequest(path, options)
  } catch (error) {
    throw normalizeError(error)
  }
}

// ---------------------------------------------------------------------------
// The buyer's page
// ---------------------------------------------------------------------------

/** The answer used whenever the live one cannot be had — no card in it. */
export const CLOSED_BANNER_PAYMENT = {
  enabled: false,
  serviceName: BANNER_SERVICE_NAME,
  currency: BANNER_PAYMENT_CURRENCY,
  notice: BANNER_PAYMENTS_CLOSED_NOTICE,
  instructions: '',
  instructionLines: [],
  updatedAt: null,
}

/**
 * What this visitor may be shown right now.
 *
 * Public and never throws. While payment is closed — switched off by the owner OR
 * simply unreachable — the answer contains no card number at all, which is why a
 * payment page can print this object directly without deciding what to hide.
 */
export async function getPublicBannerPaymentSettings() {
  try {
    const data = await apiRequest(PUBLIC_PATH, { headers: {} })
    if (!data || typeof data !== 'object') return { ...CLOSED_BANNER_PAYMENT }
    if (data.enabled === false) {
      return {
        ...CLOSED_BANNER_PAYMENT,
        ...data,
        enabled: false,
        instructions: '',
        instructionLines: [],
      }
    }
    return data
  } catch {
    return { ...CLOSED_BANNER_PAYMENT }
  }
}

/**
 * The same public answer, but TELLING «ЗАКРИТО» APART FROM «НЕ ДОСТУКАЛИСЯ».
 *
 * `getPublicBannerPaymentSettings` above cannot throw, so it answers «closed»
 * both when the owner switched payment off and when the network died. A payment
 * page that already holds a real order needs those two told apart: one means
 * «платити зараз не можна», the other only means «перевірити не вдалося», and
 * hiding a card because a phone lost signal would be a lie about the owner's
 * decision.
 *
 * Returns `{ ok, settings, error }` — `ok: false` never carries a card either.
 */
export async function readPublicBannerPaymentSettings() {
  try {
    const data = await apiRequest(PUBLIC_PATH, { headers: {} })
    if (!data || typeof data !== 'object') {
      return { ok: false, settings: { ...CLOSED_BANNER_PAYMENT }, error: 'Порожня відповідь сервера.' }
    }
    const settings =
      data.enabled === false
        ? { ...CLOSED_BANNER_PAYMENT, ...data, enabled: false, instructions: '', instructionLines: [] }
        : data
    return { ok: true, settings, error: '' }
  } catch (error) {
    return {
      ok: false,
      settings: { ...CLOSED_BANNER_PAYMENT },
      error: String(error?.message || 'Не вдалося перевірити прийом оплати.'),
    }
  }
}

// ---------------------------------------------------------------------------
// The panel
// ---------------------------------------------------------------------------

/**
 * The row, the switch, the journal and the field descriptions.
 *
 * Resolves with `{ settings, status, history, meta }`. `meta.fields` is the form's
 * own description of its inputs (label, kind, limit, hint), so the tab renders the
 * same list the server validates against.
 */
export async function fetchBannerPaymentSettings() {
  const data = await call(ADMIN_PATH, { headers: authHeader() })
  return {
    settings: data?.settings || {},
    status: data?.status || {},
    history: Array.isArray(data?.history) ? data.history : [],
    meta: data?.meta || {},
  }
}

/**
 * Save the whole form.
 *
 * The server merges what it receives over the stored row, so a field this form
 * forgot cannot wipe a value somebody else set; and it answers with the saved row
 * and the journal, so the tab replaces its state in one move.
 */
export async function saveBannerPaymentSettings(values) {
  return call(ADMIN_PATH, {
    method: 'PUT',
    headers: { ...authHeader(), 'Content-Type': 'application/json' },
    body: JSON.stringify(values || {}),
  })
}

/**
 * The one switch: «прийом оплати відкрито / зупинено».
 *
 * Deliberately separate from the full save, so a switch cannot be tapped in a
 * half-filled form and quietly rewrite the other four fields.
 */
export async function setBannerPaymentsEnabled(open) {
  return call(ADMIN_PATH, {
    method: 'PATCH',
    headers: { ...authHeader(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ paymentsEnabled: Boolean(open) }),
  })
}

/** The journal on its own, newest first. */
export async function fetchBannerPaymentHistory() {
  const data = await call(`${ADMIN_PATH}/history`, { headers: authHeader() })
  return Array.isArray(data?.history) ? data.history : []
}

export { BANNER_PAYMENT_DEFAULT_INSTRUCTIONS }
export default fetchBannerPaymentSettings
