// «Тов-баннер» — замовлення рекламного місця на сторінці оголошення.
//
// Один сервіс на весь шлях покупця й на панель власника:
//
//   • ГОСТЬ — ціни (offer), оформлення, пошук свого замовлення за номером і
//     телефоном або поштою, квитанція. Акаунт не потрібен ніде;
//   • ЗАРЕЄСТРОВАНИЙ — те саме плюс список власних замовлень у кабінеті;
//   • ПАНЕЛЬ — РЕКЛАМА › Замовлення реклами: список, картка, підтвердження
//     оплати (саме воно активує банер) і відхилення.
//
// Ключ доступу гостя (`accessToken`) тримає сам екран у памʼяті: він приходить
// у відповіді на оформлення або на пошук за контактом і не зберігається в
// браузері як дані сайту. Загубили — замовлення відкривається номером і
// телефоном/поштою, тобто тим, що покупець і так знає.
//
// Ціну ніколи не рахує браузер: він надсилає лише строк, а суму визначає
// сервер за прайсом і чинною акцією (див. bannerOfferOf у
// server-product-banner-orders.js).

import { authHeader, apiRequest } from './api.js'
import { getStoredToken } from './authApi.js'
import { deviceHeaders } from '../lib/deviceId.js'
import { sessionRequest } from './sessionClient.js'

/** Ключ доступу гостя додається до адреси — інакше сторінка оплати його не знає. */
const withKey = (path, token) =>
  token ? `${path}${path.includes('?') ? '&' : '?'}token=${encodeURIComponent(token)}` : path

/**
 * Файл (два зображення банера або квитанція) — це multipart, тому тут свій
 * маленький помічник: `sessionRequest` уміє лише JSON. Компоненти його не
 * викликають — вони кличуть функції цього сервісу.
 */
async function postForm(path, formData) {
  const token = getStoredToken()
  const response = await fetch(`/api${path}`, {
    method: 'POST',
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...deviceHeaders(),
    },
    body: formData,
  })

  const data = await response.json().catch(() => null)
  if (!response.ok) {
    const error = new Error(data?.error || 'Не вдалося завантажити файл')
    error.status = response.status
    throw error
  }
  return data
}

// ---------------------------------------------------------------------------
// Покупець
// ---------------------------------------------------------------------------

/** Що коштує місце зараз: строки, ціни, чинні акції та реквізити оплати. */
export function fetchBannerOffer() {
  return sessionRequest('/product-banner/offer')
}

/**
 * Оформити замовлення. Гість і зареєстрований покупець роблять це однаково —
 * сервер лише запамʼятає, чи був акаунт.
 */
export function createBannerOrder(input) {
  return sessionRequest('/product-banner/orders', { method: 'POST', body: input })
}

/** Знайти своє замовлення номером і телефоном або поштою (гостю — обовʼязково). */
export function lookupBannerOrder({ orderNumber, contact }) {
  return sessionRequest('/product-banner/order-status', {
    method: 'POST',
    body: { orderNumber, contact },
  })
}

/** Одне замовлення: з ключем доступу, зі своєю сесією або з токеном панелі. */
export function fetchBannerOrder(orderNumber, token = '') {
  return sessionRequest(withKey(`/product-banner/orders/${encodeURIComponent(orderNumber)}`, token))
}

/** «Я переказав(ла)» — замовлення переходить на перевірку оплати. */
export function claimBannerPayment(orderNumber, { token = '', method = 'card', note = '' } = {}) {
  return sessionRequest(`/product-banner/orders/${encodeURIComponent(orderNumber)}/claim`, {
    method: 'POST',
    body: { token, method, note },
  })
}

/** Прикріпити квитанцію до замовлення (повторне завантаження замінює файл). */
export function uploadBannerReceipt(orderNumber, file, { token = '' } = {}) {
  const form = new FormData()
  form.append('file', file)
  return postForm(withKey(`/product-banner/orders/${encodeURIComponent(orderNumber)}/receipt`, token), form)
}

/** Скасувати неоплачене замовлення. */
export function cancelBannerOrder(orderNumber, { token = '', reason = '' } = {}) {
  return sessionRequest(`/product-banner/orders/${encodeURIComponent(orderNumber)}/cancel`, {
    method: 'POST',
    body: { token, reason },
  })
}

/**
 * Завантажити зображення банера (для компʼютера або для телефона).
 * Повертає `{ url }` — саме це посилання потім їде в полі замовлення.
 */
export function uploadBannerImage(file) {
  const form = new FormData()
  form.append('file', file)
  return postForm('/product-banner/upload', form)
}

/** Адреса квитанції замовлення — для «переглянути» в кабінеті й у панелі. */
export const bannerReceiptUrl = (orderNumber, token = '') =>
  `/api${withKey(`/product-banner/orders/${encodeURIComponent(orderNumber)}/receipt`, token)}`

// ---------------------------------------------------------------------------
// Кабінет покупця
// ---------------------------------------------------------------------------

/** Мої замовлення Тов-баннера. */
export function fetchMyBannerOrders() {
  return sessionRequest('/me/banner-orders')
}

// ---------------------------------------------------------------------------
// Панель — РЕКЛАМА › Замовлення реклами
// ---------------------------------------------------------------------------

const adminRequest = (path, options = {}) =>
  apiRequest(path, {
    ...options,
    headers: {
      ...authHeader(),
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    },
  })

/** Усі замовлення з рахунками, карткою оплати й чинним прайсом. */
export const fetchAdminBannerOrders = () => adminRequest('/admin/banner-orders')

/** Одне замовлення та його банер (якщо оплату вже підтверджено). */
export const fetchAdminBannerOrder = (id) =>
  adminRequest(`/admin/banner-orders/${encodeURIComponent(id)}`)

/** Гроші надійшли: банер створюється на куплений строк. */
export const confirmBannerOrderPayment = (id, note = '') =>
  adminRequest(`/admin/banner-orders/${encodeURIComponent(id)}/confirm`, {
    method: 'POST',
    body: JSON.stringify({ note }),
  })

/** Грошей немає (або кампанію відхилено) — нічого не активується. */
export const rejectBannerOrderPayment = (id, reason = '') =>
  adminRequest(`/admin/banner-orders/${encodeURIComponent(id)}/reject`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  })

/** Закрити неоплачене замовлення. */
export const cancelBannerOrderAsAdmin = (id, reason = '') =>
  adminRequest(`/admin/banner-orders/${encodeURIComponent(id)}/cancel`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  })

// ---------------------------------------------------------------------------
// Панель — РЕКЛАМА › Замовлення реклами: ЧЕРГА КЕРУВАННЯ
//
// Пʼять функцій нижче — один екран: пошук, фільтри, картка замовлення, журнал і
// дії. Уся правда про замовлення живе на сервері (src/lib/adOrderStatus.js
// читають обидві сторони), тому панель нічого не рахує сама: вона надсилає
// фільтри й показує те, що відповіли.
//
// Дію виконує СЕРВЕР, і його відповідь містить свіжу чергу разом із
// пересунутим замовленням — тому після підтвердження оплати панель не робить
// другого запиту й не може показати стан, якого в базі немає.
// ---------------------------------------------------------------------------

/** Фільтри → рядок запиту. Порожнє й «all» не надсилаються: це типові значення. */
function adOrderQuery(filters = {}) {
  const params = new URLSearchParams()
  const put = (key, value, fallback = '') => {
    const raw = value == null ? '' : String(value).trim()
    if (raw && raw !== fallback) params.set(key, raw)
  }
  put('q', filters.q)
  put('service', filters.service, 'all')
  put('payment', filters.payment, 'all')
  put('placement', filters.placement, 'all')
  put('from', filters.from)
  put('to', filters.to)
  put('sort', filters.sort, 'newest')
  put('page', filters.page > 1 ? filters.page : '')
  return params.toString()
}

/** Черга замовлень: пошук, фільтри, сортування, сторінки й лічильники. */
export function fetchAdOrders(filters = {}) {
  const query = adOrderQuery(filters)
  return adminRequest(`/admin/ad-orders${query ? `?${query}` : ''}`)
}

/** Одне замовлення в повному обсязі: стани, макети, квитанція, журнал, дії. */
export const fetchAdOrder = (id) => adminRequest(`/admin/ad-orders/${encodeURIComponent(id)}`)

/** Журнал замовлення окремим запитом — коли картка вже відкрита. */
export const fetchAdOrderEvents = (id) =>
  adminRequest(`/admin/ad-orders/${encodeURIComponent(id)}/events`)

/**
 * Одна дія власника: `confirm_payment` · `reject` · `pause` · `resume` ·
 * `disable`. Відповідь — свіжа черга плюс `moved` (замовлення, журнал, доступні
 * дії), тому екран оновлюється з однієї відповіді.
 */
export const runAdOrderAction = (id, action, { note = '', filters = {} } = {}) =>
  adminRequest(`/admin/ad-orders/${encodeURIComponent(id)}/action`, {
    method: 'POST',
    body: JSON.stringify({ action, note, filters }),
  })

/**
 * Файл квитанції як blob — щоб власник побачив скан, а не адресу. Файл лежить
 * поза публічною текою, тому його віддає захищений маршрут із токеном панелі.
 */
export async function fetchBannerReceiptBlob(orderNumber) {
  const response = await fetch(
    `/api/product-banner/orders/${encodeURIComponent(orderNumber)}/receipt`,
    { headers: authHeader() },
  )
  if (!response.ok) {
    const detail = await response.json().catch(() => null)
    throw new Error(detail?.error || `файл не відкрився (${response.status})`)
  }
  return response.blob()
}
