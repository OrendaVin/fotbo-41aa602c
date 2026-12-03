// Клієнт «РЕКЛАМА › Статистика реклами».
//
// Дзеркало одного маршруту — server-ads-stats.js. Компонент не рахує гроші
// сам: він питає сервер і малює відповідь, тож цифра на екрані й цифра в базі
// — це одна цифра.
//
// Токен тут ЗАВЖДИ адмінський (api.js): дохід від реклами не є публічним.

import { apiRequest, authHeader } from './api.js'

/**
 * Знімок статистики за період.
 *
 * `filters` — `{ period, from, to }`: `period` це `today | 7d | 30d | month |
 * year | all | custom`, а `from`/`to` — звичайні дні `2026-11-01` (київські),
 * потрібні лише для `custom`. Порожні значення не надсилаються: сервер сам
 * бере типовий період, якщо нічого не вказано.
 *
 * Відповідь: `{ period, periods, summary, live, perService, promotions,
 * impressions, integrity, empty, hasOrders, now, timezone, currency }`.
 */
export function getAdStats(filters = {}) {
  const search = new URLSearchParams()
  const period = filters.period ? String(filters.period).trim() : ''
  if (period) search.set('period', period)
  for (const key of ['from', 'to']) {
    const value = filters[key] ? String(filters[key]).trim() : ''
    if (value) search.set(key, value)
  }
  const tail = search.toString()
  return apiRequest(`/admin/ads-stats${tail ? `?${tail}` : ''}`, { headers: authHeader() })
}
