// «Тов-баннер» — єдине місце, де інтерфейс читає рекламне місце на сторінці
// оголошення.
//
// Два адресати, один сховище:
//
//   • САЙТ (сторінка оголошення) — читає публічну адресу, яка не потребує
//     токена і відповідає лише тим банером, чий строк діє просто зараз;
//   • ПАНЕЛЬ (РЕКЛАМА › Тов-баннер) — читає й пише через адмін-адреси, які
//     сервер закриває токеном, що `api.js` тримає лише в памʼяті.
//
// Відповідь завжди проходить через `normalizeProductBanner()` з
// src/lib/productBanner.js, тому екран ніколи не гадає, чи поле прийшло рядком,
// і не показує порожню рамку замість зображення.
//
// Нічого не кешується: банер, строк якого щойно минув, має зникнути зі
// сторінки при наступному ж відкритті, а не після перезавантаження кешу.

import { apiRequest, authHeader } from './api.js'
import { PRODUCT_BANNER_SIZES, normalizeProductBanner } from '../lib/productBanner.js'

/** Спільна частина відповіді: розміри місця й поточний момент сервера. */
function readMeta(data) {
  return {
    now: data?.now || null,
    timezone: data?.timezone || 'Europe/Kyiv',
    sizes: data?.sizes || PRODUCT_BANNER_SIZES,
  }
}

/**
 * A write: the JSON body AND the panel's token. Both must go together — the
 * server reads the body only when the request says «application/json», and it
 * answers 401 to any admin address without the bearer token.
 */
function write(method, path, body) {
  return apiRequest(path, {
    method,
    headers: { ...authHeader(), 'Content-Type': 'application/json' },
    body: JSON.stringify(body ?? {}),
  })
}

/**
 * Те, що показує сторінка оголошення: чинний банер або `null`.
 *
 * `null` — це нормальний стан, а не помилка: коли нічого не куплено або строк
 * минув, рекламний блок на сторінці просто не малюється.
 */
export async function getLiveProductBanner() {
  const data = await apiRequest('/product-banner')
  const banner = data?.banner ? normalizeProductBanner(data.banner) : null
  return { ...readMeta(data), banner }
}

/** Усі банери для панелі: зі строком, статусом і чинним цінником. */
export async function getAdminProductBanners() {
  const data = await apiRequest('/admin/product-banners', { headers: authHeader() })
  return {
    ...readMeta(data),
    banners: (Array.isArray(data?.banners) ? data.banners : []).map(normalizeProductBanner),
    counts: data?.counts || { active: 0, scheduled: 0, disabled: 0, expired: 0 },
    liveBannerId: data?.liveBannerId || null,
    terms: Array.isArray(data?.terms) ? data.terms : [],
    updatedAt: data?.updatedAt || null,
  }
}

/** Створити банер. Повертає свіжий список панелі. */
export async function createProductBanner(input) {
  const data = await write('POST', '/admin/product-banners', input)
  return getAdminProductBannersAfter(data)
}

/** Змінити банер: зображення, посилання, строк або перемикач показу. */
export async function updateProductBanner(id, changes) {
  const data = await write('PATCH', `/admin/product-banners/${encodeURIComponent(id)}`, changes)
  return getAdminProductBannersAfter(data)
}

/** Увімкнути або вимкнути показ банера (строк від цього не змінюється). */
export async function setProductBannerEnabled(id, enabled) {
  return updateProductBanner(id, { enabled: Boolean(enabled) })
}

/** Прибрати банер, за який ще ніхто не платив (оплачений лише вимикають). */
export async function deleteProductBanner(id) {
  const data = await write('DELETE', `/admin/product-banners/${encodeURIComponent(id)}`)
  return getAdminProductBannersAfter(data)
}

/**
 * The server answers every write with the WHOLE store (the fresh list, the
 * counters, the price list). The panel is rebuilt from that answer instead of
 * from its own guess — so what the owner sees is what the database holds — and
 * only a server that answered without a list is asked again.
 */
function getAdminProductBannersAfter(data) {
  if (!Array.isArray(data?.banners)) return getAdminProductBanners()
  return {
    ...readMeta(data),
    banners: data.banners.map(normalizeProductBanner),
    counts: data?.counts || { active: 0, scheduled: 0, disabled: 0, expired: 0 },
    liveBannerId: data?.liveBannerId || null,
    terms: Array.isArray(data?.terms) ? data.terms : [],
    updatedAt: data?.updatedAt || null,
  }
}
