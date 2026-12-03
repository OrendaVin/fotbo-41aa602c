// ── The home page's data layer ──────────────────────────────────────────────
//
// ONE place the front page and the owner's control screens talk to the server
// about the front page:
//
//   reads (public, no token)
//     fetchHomeFeed({ city, q, category })   the whole page in one answer
//     fetchHomeListings({ scope, … })         one filtered, paged list
//     fetchHomeCategories()                   the tiles with their counters
//     fetchHomeAds(slot)                      what is live in a paid place
//     fetchHomeStats()                        the shop's own numbers
//
//   writes (the panel's token, verified by the server)
//     saveHomeBlocks / updateHomeBlock        visibility, order, size, heading
//     fetchAdminHomeConfig                    every control screen, in one read
//     create/update/removeHomeCategory        the tiles
//     reorderHomeCategories                   a drag, in one request
//     fetchAdminHomeBanners / create/update/removeHomeBanner
//
// TWO DIFFERENT FAILURES, TWO DIFFERENT ANSWERS:
//
//   • A READ NEVER THROWS. The front page must load on a bad network; a failed
//     feed returns `null` and the component keeps its own defaults, exactly like
//     `heroApi.js` does for the banner row.
//   • A WRITE THROWS, with the SERVER'S Ukrainian sentence. «Банер без
//     зображення…» is what the owner needs to see in the form, not
//     «PUT /api/home/admin/banners failed (400)».
//
// The routes themselves live in server-home.js; the rules behind them in
// src/lib/homeFeed.js. This file only carries the conversation.

import { apiRequest, authHeader, getToken } from './api.js'

export const HOME_FEED_PATH = '/home'

/** What a component sees when the feed could not be read — safe to destructure. */
export const EMPTY_HOME_FEED = {
  version: 0,
  generatedAt: '',
  hero: { main: null, slides: [] },
  blocks: [],
  categories: { tiles: [], total: 0, withListings: 0 },
  quickActions: [],
  listings: { new: [], promoted: { vip: [], top: [], counts: { vip: 0, top: 0 } }, total: 0 },
  ads: { slots: [], banners: {} },
  sellers: [],
  faq: [],
  stats: { listings: 0, sellers: 0, cities: 0, categories: 0, promoted: 0, vip: 0, top: 0 },
  meta: { limits: {} },
}

/** `{ city, q, category }` → `?city=…&q=…`; empty values are left out. */
function queryString(params = {}) {
  const search = new URLSearchParams()
  Object.entries(params || {}).forEach(([key, value]) => {
    if (value == null || value === '' || value === 'all') return
    search.set(key, String(value))
  })
  const text = search.toString()
  return text ? `?${text}` : ''
}

/** The sentence the server wrote, dug out of the client's error text. */
function serverMessage(error, fallback = 'Не вдалося зберегти. Спробуйте ще раз.') {
  const raw = String(error?.message || '')
  const start = raw.indexOf('{')
  if (start !== -1) {
    try {
      const body = JSON.parse(raw.slice(start))
      if (body?.error) return String(body.error)
    } catch {
      /* not JSON — fall through to the generic sentence */
    }
  }
  return fallback
}

/** A read: never throws, `null` when the server could not answer. */
async function read(path) {
  try {
    const data = await apiRequest(path, { headers: authHeader() })
    return data ?? null
  } catch {
    return null
  }
}

/** A write: carries the panel's token and throws the server's own message. */
async function write(path, method, body) {
  if (!getToken()) throw new Error('Потрібен вхід адміністратора.')
  try {
    return await apiRequest(path, {
      method,
      headers: { ...authHeader(), ...(body == null ? {} : { 'Content-Type': 'application/json' }) },
      body: body == null ? undefined : JSON.stringify(body),
    })
  } catch (error) {
    throw new Error(serverMessage(error))
  }
}

// ── Public reads ────────────────────────────────────────────────────────────

/**
 * The whole front page: banner, blocks, tiles with counters, the newest and the
 * paid listings, the live ad banners, the shops, the questions and the numbers.
 *
 * `null` means "the server did not answer" — the caller keeps its defaults
 * instead of rendering an empty page.
 */
export async function fetchHomeFeed(params = {}) {
  return read(`${HOME_FEED_PATH}${queryString(params)}`)
}

/** One list of listings, filtered and paged — for «показати ще» and the strips. */
export async function fetchHomeListings(params = {}) {
  const data = await read(`${HOME_FEED_PATH}/listings${queryString(params)}`)
  return data || { items: [], total: 0, hasMore: false, nextOffset: 0 }
}

/** The category tiles with their live counters. */
export async function fetchHomeCategories() {
  const data = await read(`${HOME_FEED_PATH}/categories`)
  return data || { tiles: [], total: 0, withListings: 0 }
}

/** What is live in one paid place (or in all of them, when `slot` is empty). */
export async function fetchHomeAds(slot = '') {
  const data = await read(`${HOME_FEED_PATH}/ads${queryString({ slot })}`)
  return data || { slot, banner: null, banners: {} }
}

/** The shop's numbers: listings, shops, cities, categories, paid placements. */
export async function fetchHomeStats() {
  return (await read(`${HOME_FEED_PATH}/stats`)) || EMPTY_HOME_FEED.stats
}

// ── The panel: the page's skeleton ─────────────────────────────────────────

/**
 * Everything a home-page control screen needs, in ONE read: the blocks with
 * their defaults, the tiles (hidden ones included), the ad places, the banners,
 * the banner copy and the numbers.
 */
export async function fetchAdminHomeConfig() {
  return read(`${HOME_FEED_PATH}/admin/config`)
}

/** The blocks with the built-in defaults the owner can fall back to. */
export async function fetchHomeBlocks() {
  const data = await read(`${HOME_FEED_PATH}/admin/blocks`)
  return data || { blocks: [], defaults: [] }
}

/**
 * Save the block list. Accepts the whole list, or a single entry:
 *   saveHomeBlocks([{ key: 'newListings', itemsLimit: 6 }])
 *   saveHomeBlocks({ key: 'newListings', visible: false })
 */
export async function saveHomeBlocks(blocks) {
  const payload = Array.isArray(blocks) ? { blocks } : { blocks: [blocks] }
  return write(`${HOME_FEED_PATH}/admin/blocks`, 'PUT', payload)
}

/** Change one block: `updateHomeBlock('categories', { itemsLimit: 12 })`. */
export async function updateHomeBlock(key, changes = {}) {
  return write(`${HOME_FEED_PATH}/admin/blocks/${encodeURIComponent(key)}`, 'PATCH', changes)
}

// ── The panel: the category tiles ──────────────────────────────────────────

/** The tree as the panel edits it — hidden tiles and chips included. */
export async function fetchAdminHomeCategories() {
  const data = await read(`${HOME_FEED_PATH}/admin/categories`)
  return data || { tiles: [], rows: [] }
}

/** Add a tile (no `parentSlug`) or a chip under one. */
export async function createHomeCategory(payload) {
  return write(`${HOME_FEED_PATH}/admin/categories`, 'POST', payload)
}

/** Rename, re-aim, reorder or hide one row. */
export async function updateHomeCategory(id, changes) {
  return write(`${HOME_FEED_PATH}/admin/categories/${encodeURIComponent(id)}`, 'PATCH', changes)
}

/** Remove a row. A tile takes its chips with it. */
export async function removeHomeCategory(id) {
  return write(`${HOME_FEED_PATH}/admin/categories/${encodeURIComponent(id)}`, 'DELETE')
}

/**
 * A drag on the tiles, in one request:
 *   reorderHomeCategories([{ id: 'cars', sortOrder: 10 }, …])
 * or the whole row of one level:
 *   reorderHomeCategories(['cars', 'realestate'], { parentSlug: '' })
 */
export async function reorderHomeCategories(items, { parentSlug = '' } = {}) {
  const payload = Array.isArray(items) && items.every((entry) => typeof entry === 'string')
    ? { order: items, parentSlug }
    : { items }
  return write(`${HOME_FEED_PATH}/admin/categories/reorder`, 'POST', payload)
}

// ── The panel: the paid banners ────────────────────────────────────────────

/** Every banner with its live state (disabled · scheduled · active · expired). */
export async function fetchAdminHomeBanners() {
  const data = await read(`${HOME_FEED_PATH}/admin/banners`)
  return data || { banners: [], slots: [], live: {} }
}

/** A new banner: a slot, an image, a link and the paid window. */
export async function createHomeBanner(payload) {
  return write(`${HOME_FEED_PATH}/admin/banners`, 'POST', payload)
}

/** Change a banner's image, link, window or switch. */
export async function updateHomeBanner(id, changes) {
  return write(`${HOME_FEED_PATH}/admin/banners/${encodeURIComponent(id)}`, 'PATCH', changes)
}

export async function removeHomeBanner(id) {
  return write(`${HOME_FEED_PATH}/admin/banners/${encodeURIComponent(id)}`, 'DELETE')
}

export default fetchHomeFeed
