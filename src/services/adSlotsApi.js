// ── The places' client — one service for «Місця розміщення» ─────────────────
//
// Everything that talks to `/api/ad-slots…` goes through this file, so no screen
// builds an address, a header or an error sentence of its own:
//
//   fetchAdSlots()                 ADMIN  the whole registry: every place, its
//                                         size on three screens, its switches
//   fetchAdSlot(key)               ADMIN  one place + its journal
//   saveAdSlot(key, values)        ADMIN  change a place (validated on the server)
//   setAdSlotEnabled(key, open)    ADMIN  the one switch, written as one field
//   fetchAdSlotHistory(key)        ADMIN  the journal alone
//
// WHY THE VALIDATION IS NOT RE-DONE HERE. «Is this width wider than the column?»,
// «is this name readable?», «did anything actually move?» are answered in
// src/lib/adSlotRegistry.js and enforced by server-ad-slots-registry.js. A second
// copy in the client is how a form starts accepting a number the server refuses.
// This file only moves bytes and turns a refusal into a sentence a person can act
// on — and keeps `error.fields`, so a message lands under the input that caused
// it instead of in one faceless red bar.
//
// A READ THROWS. This is the owner's screen: if the server could not be asked, the
// tab must say so and offer «Спробувати ще» rather than draw a list that looks
// real.

import { apiRequest, authHeader } from './api.js'

const BASE = '/ad-slots'

/** A failed call, with the server's own reason kept and a readable sentence made. */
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
          : 'Не вдалося виконати запит. Спробуйте ще раз.')
  )
  wrapped.status = status
  wrapped.fields = payload?.errors && typeof payload.errors === 'object' ? payload.errors : {}
  return wrapped
}

/** The registry as the panel reads it. Throws an Error whose message is printable. */
export async function fetchAdSlots() {
  try {
    const data = await apiRequest(BASE, { headers: authHeader() })
    return {
      slots: Array.isArray(data?.slots) ? data.slots : [],
      summary: data?.summary || null,
      sizes: data?.sizes || null,
      sources: data?.sources || {},
      historyTotal: Number(data?.historyTotal) || 0,
      meta: data?.meta || {},
      generatedAt: data?.generatedAt || '',
    }
  } catch (error) {
    throw normalizeError(error)
  }
}

/** One place and its journal. */
export async function fetchAdSlot(key) {
  try {
    const data = await apiRequest(`${BASE}/${encodeURIComponent(key)}`, { headers: authHeader() })
    return {
      slot: data?.slot || null,
      history: Array.isArray(data?.history) ? data.history : [],
    }
  } catch (error) {
    throw normalizeError(error)
  }
}

/**
 * Change a place.
 * Resolves with `{ saved, slot, changes, history, summary, message }`.
 * `saved: false` means nothing moved — the row is returned as it stands, which is
 * a correct answer, not a failure.
 */
export async function saveAdSlot(key, values = {}) {
  try {
    const data = await apiRequest(`${BASE}/${encodeURIComponent(key)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...authHeader() },
      body: JSON.stringify(values || {}),
    })
    return {
      saved: data?.saved === true,
      slot: data?.slot || null,
      changes: Array.isArray(data?.changes) ? data.changes : [],
      history: Array.isArray(data?.history) ? data.history : [],
      summary: data?.summary || null,
      message: String(data?.message || ''),
    }
  } catch (error) {
    throw normalizeError(error)
  }
}

/** The on/off switch — one field, so a stray form value can never ride along. */
export const setAdSlotEnabled = (key, open) => saveAdSlot(key, { visible: open !== false })

/** The journal of one place, newest first. */
export async function fetchAdSlotHistory(key) {
  try {
    const data = await apiRequest(`${BASE}/${encodeURIComponent(key)}/history`, {
      headers: authHeader(),
    })
    return {
      history: Array.isArray(data?.history) ? data.history : [],
      limit: Number(data?.limit) || 0,
    }
  } catch (error) {
    throw normalizeError(error)
  }
}

export const AD_SLOTS_API_PATH = BASE
