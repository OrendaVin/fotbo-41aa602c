// The Telegram bot's own endpoints — the ones that need to TALK to Telegram.
//
// The bot's switches (token, admin chat id, which events are announced) are read
// and saved through tariffsApi.js (`adminFetchTelegramSettings` /
// `adminSaveTelegramSettings`). Everything that requires a live call to the Bot
// API lives here instead, because it can fail for reasons the token cannot fix:
//
//   GET  /api/admin/telegram            status: counters, last send, last error
//   POST /api/admin/telegram/test       «Перевірити з'єднання» — one real message
//   POST /api/admin/telegram/chats      «Дізнатися мій Telegram ID»
//   POST /api/admin/telegram/flush      «Надіслати зараз» — drain the queue
//   POST /api/admin/telegram/resend     repeat one message
//   POST /api/admin/telegram/replay-skipped  «Надіслати пропущені» — the tariff
//                                       notices written before the bot worked
//
// The token itself never travels back: the server answers with `tokenSet` and
// the last four characters only, so a browser can never leak it.

import { getToken } from './api.js'

/** Admin-token JSON request — the same shape the panel's other clients use. */
async function adminRequest(path, { method = 'GET', body } = {}) {
  const token = getToken()
  const response = await fetch(`/api${path}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  if (response.status === 204) return null

  const data = await response.json().catch(() => null)
  if (!response.ok) {
    const error = new Error(data?.error || `Запит не вдався (${response.status})`)
    error.status = response.status
    error.detail = data?.detail || ''
    error.payload = data || null
    throw error
  }
  return data
}

/** What the panel draws: queue counters, the last attempt, the last problem. */
export const fetchTelegramStatus = () => adminRequest('/admin/telegram')

/**
 * The delivery log — one row per event the site ever announced: its dedupe key,
 * its status (queued / sending / retry / sent / failed / muted / skipped), the
 * number of attempts, Telegram's message id and the last error.
 *
 * This is the journal the server writes before anything leaves, so a message
 * that never reached the phone is still visible here — including the ones that
 * were produced while the bot had no token.
 *
 * `status` and `eventType` are server-side filters; `limit` is capped at 200.
 */
export const fetchTelegramLog = ({ status = '', eventType = '', limit = 60 } = {}) => {
  const params = new URLSearchParams()
  if (status) params.set('status', String(status))
  if (eventType) params.set('eventType', String(eventType))
  if (limit) params.set('limit', String(limit))
  const query = params.toString()
  return adminRequest(`/admin/telegram/log${query ? `?${query}` : ''}`)
}

/** The failures kept apart from the queue, so a resend never erases the record. */
export const fetchTelegramErrors = (limit = 15) =>
  adminRequest(`/admin/telegram/errors?limit=${Math.max(1, Math.min(200, Number(limit) || 15))}`)

/**
 * «Самоперевірка» — the server's own verdict on its own integration.
 *
 * The server runs this check by itself after every start (which is what an
 * update of the site looks like from here) and then on its own clock: every half
 * hour while everything works, and after 3, 6, 12 … minutes while something is
 * wrong — so a lost connection comes back without anyone pressing a button.
 *
 * GET  — the last stored verdict (never a network call, never a message).
 * POST — run the whole check again right now: the settings row, the switch, the
 *        token, the chat id, all six event types, the transport (getMe) and the
 *        sender. It never switches the integration off.
 */
export const fetchTelegramSelfCheck = () => adminRequest('/admin/telegram/self-check')

/** «Перевірити зараз» — the same check, run on demand. */
export const runTelegramSelfCheck = () =>
  adminRequest('/admin/telegram/self-check', { method: 'POST', body: {} })

/**
 * «Перевірити з’єднання»: the server asks Telegram who the bot is and sends one
 * real message to the admin chat. Returns { ok, message, bot, status }.
 */
export const testTelegram = () => adminRequest('/admin/telegram/test', { method: 'POST', body: {} })

/**
 * «Надіслати тестове повідомлення адміністратору»: the same route as the check
 * above, asked for the short line only — «Тестове повідомлення MARKET.
 * Telegram-бот успішно працює» — which goes to the Telegram ID stored in the
 * settings. Answers { ok, message, text, bot, status }.
 */
export const sendTelegramTestMessage = () =>
  adminRequest('/admin/telegram/test', { method: 'POST', body: { mode: 'ping' } })

/**
 * «Дізнатися мій ID»: the chats the bot has heard from, so the owner can pick
 * his own ID.
 */
export const fetchTelegramChats = () => adminRequest('/admin/telegram/chats', { method: 'POST', body: {} })

/**
 * Save the token pasted in the panel — the owner's own door to the bot.
 *
 * It is written to the server's database and never travels back: the answer
 * carries `tokenSet` and the last four characters only. The server checks it
 * against Telegram at the same moment (`verified: true` + `bot` when the Bot API
 * answered, `verified: false` + `warning` when it did not).
 *
 * `saveTelegramToken({ clear: true })` removes the stored token.
 */
export const saveTelegramToken = (input) =>
  adminRequest('/admin/telegram/token', {
    method: 'POST',
    body: typeof input === 'string' ? { token: input } : input || {},
  })

/**
 * «Надіслати зараз»: everything waiting goes out, failed rows included
 * (`all: true`, the panel's button).
 *
 * `all: false` only drains what is waiting — a row the owner just put back in
 * the queue with «Ще раз». It never revives the other failures, so one resend
 * cannot turn into twenty messages.
 */
export const flushTelegram = ({ all = true } = {}) =>
  adminRequest('/admin/telegram/flush', { method: 'POST', body: { all } })

/** Repeat one message the owner is looking at. */
export const resendTelegramMessage = (id) =>
  adminRequest('/admin/telegram/resend', { method: 'POST', body: { id: String(id || '') } })

/**
 * «Надіслати пропущені»: the tariff notices that were written while the bot had
 * no token — the orders, receipts, confirmations and rejections the owner never
 * saw on his phone. They go out in one batch (the server caps it), and the answer
 * says how many are still waiting.
 */
export const replaySkippedTelegram = () =>
  adminRequest('/admin/telegram/replay-skipped', { method: 'POST', body: {} })
