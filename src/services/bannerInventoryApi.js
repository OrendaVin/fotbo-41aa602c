// ── The inventory's client: pages' companions — categories and ad places ────
//
// ONE read, one shape, one honest failure:
//
//   fetchBannerInventory()      GET /api/banner-inventory  (admin token)
//     → { categories: [ { id, name, type, route, availability, children… } ],
//         slots:      [ { id, key, name, pageType, position, deviceDesktop,
//                         deviceMobile, status,
//                         width, height, maxWidth, tabletMaxWidth,
//                         mobileMaxWidth, maxHeight, fitMode,
//                         sizeDesktop, sizeTablet, sizeMobile, sizes… } ],
//         slotSummary, slotSizes, summary, sources, generatedAt }
//
// THE READ THROWS, AND THAT IS ON PURPOSE. Unlike the storefront's feeds (which
// must load on a bad network and therefore return null), this screen is the
// OWNER'S, and it must never pretend: if the server could not be asked, the tab
// shows a sentence and a «Спробувати ще» button instead of a tree that looks
// real. `useBannerInventory()` catches it, falls back to the addresses the
// storefront itself links, and marks the answer as a fallback.
//
// The Ukrainian sentence the owner reads is built HERE, because only the client
// knows what a 401 means in the panel: the session ended, and the screen has to
// say so instead of «401».

import { apiRequest, authHeader } from './api.js'

export const BANNER_INVENTORY_PATH = '/banner-inventory'

/** A failed read, said in words an owner can act on. */
function friendlyError(error) {
  const raw = String(error?.message || '')
  if (/\(401\)/.test(raw) || /Unauthorized/i.test(raw)) {
    return 'Сесія панелі завершилася — увійдіть у панель ще раз, щоб побачити категорії.'
  }
  if (/Failed to fetch|NetworkError|Load failed/i.test(raw)) {
    return 'Немає зв’язку із сервером. Перевірте з’єднання й спробуйте ще раз.'
  }
  // The server's own sentence, when it wrote one («Не вдалося прочитати…»).
  const detail = raw.match(/\{[\s\S]*"error"\s*:\s*"([^"]+)"/)
  if (detail) return detail[1]
  return 'Не вдалося прочитати категорії каталогу. Спробуйте ще раз.'
}

/**
 * The inventory behind «Місця розміщення»: the catalog tree AND the places a
 * banner can stand in.
 * Resolves with `{ categories, slots, summary, slotSummary, sources, generatedAt }`,
 * or throws an Error whose message is already the sentence for the screen.
 *
 * `slots` is the canonical registry (src/lib/adSlotRegistry.js) merged with the
 * rows the owner edited. It carries page kind, position, both device switches,
 * status and the sizes the layout reserved — everything the panel needs to list
 * and manage a place. The real addresses a place covers (`pageRoutes`) are NOT
 * here: the Router lives in the browser, so the screen fills them in with
 * `normalizeAdSlots(rows, { pages: getSitePages() })`.
 */
export async function fetchBannerInventory() {
  try {
    const data = await apiRequest(BANNER_INVENTORY_PATH, { headers: authHeader() })
    const categories = Array.isArray(data?.categories) ? data.categories : []
    const slots = Array.isArray(data?.slots) ? data.slots : []
    return {
      categories,
      slots,
      summary: data?.summary || {},
      slotSummary: data?.slotSummary || {},
      // How many places already carry a measured size (src/lib/bannerSize.js)
      // and how many the owner changed from the room the layout reserves.
      slotSizes: data?.slotSizes || {},
      sources: data?.sources || {},
      generatedAt: String(data?.generatedAt || ''),
    }
  } catch (error) {
    throw new Error(friendlyError(error))
  }
}
