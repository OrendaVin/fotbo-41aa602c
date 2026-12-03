// Клієнт «РЕКЛАМА › Оплати та квитанції».
//
// Дзеркало маршрутів server-ads-payments.js — жодного fetch у компонентах:
//   список платежів із пошуком і фільтрами;   один платіж зі своєю історією;
//   квитанція (файл або картинка);            дві дії — підтвердити / відхилити.
//
// Токен тут ЗАВЖДИ адмінський (api.js), а не сесія покупця: це двері власника.
// Квитанція приходить із заголовком Authorization, тому її не можна вставити в
// <img src> — вона завантажується як blob і показується локальним URL.

import { apiRequest, authHeader, getToken } from './api.js'

const query = (params = {}) => {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    const text = value == null ? '' : String(value).trim()
    if (text && text !== 'all') search.set(key, text)
  }
  const tail = search.toString()
  return tail ? `?${tail}` : ''
}

/**
 * Уся черга платежів: `{ payments, summary, totals, facets, now, timezone }`.
 * `query` — `{ q, service, status, from, to }`; порожні значення не надсилаються.
 */
export const listAdsPayments = (filters = {}) =>
  apiRequest(`/admin/ads-payments${query(filters)}`, { headers: authHeader() })

/** Один платіж: `{ payment, history }` — квитанція та історія змін статусів. */
export const getAdPayment = (id) =>
  apiRequest(`/admin/ads-payments/${encodeURIComponent(id)}`, { headers: authHeader() })

/**
 * Гроші надійшли — підтвердити. Відповідь містить свіжий список, тож панель
 * перемальовується з одного запиту.
 */
export const confirmAdPayment = (id, note = '', filters = {}) =>
  apiRequest(`/admin/ads-payments/${encodeURIComponent(id)}/confirm`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeader() },
    body: JSON.stringify({ note, filters }),
  })

/** Гроші не надійшли — відхилити. Причина обовʼязкова. */
export const rejectAdPayment = (id, reason, filters = {}) =>
  apiRequest(`/admin/ads-payments/${encodeURIComponent(id)}/reject`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeader() },
    body: JSON.stringify({ reason, filters }),
  })

/**
 * Квитанція як blob-адреса для перегляду в панелі.
 *
 * Файл закритий адмінським токеном, тому браузер не може взяти його звичайним
 * посиланням. Повертає `{ url, type }` — викликач зобовʼязаний звільнити адресу
 * через `URL.revokeObjectURL()`.
 */
export async function fetchAdPaymentReceipt(id) {
  const token = getToken()
  const response = await fetch(
    `/api/admin/ads-payments/${encodeURIComponent(id)}/receipt`,
    { headers: token ? { Authorization: `Bearer ${token}` } : {} },
  )

  if (!response.ok) {
    const data = await response.json().catch(() => null)
    throw new Error(data?.error || 'Не вдалося відкрити квитанцію')
  }

  const blob = await response.blob()
  return { url: URL.createObjectURL(blob), type: blob.type }
}
