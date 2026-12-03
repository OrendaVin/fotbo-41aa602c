// ── ЧТО СТРАНИЦА СПРАШИВАЕТ О БАННЕРАХ — one question, one address ──────────
//
// A public page must draw the advert the OWNER approved for ITSELF: that page,
// that place, that paid window. Answering that in the browser is what this
// module stops doing — `GET /api/public/banners` (server-public-banners.js)
// resolves and returns exactly one banner per place, already gated, and this
// service is the only thing on the front end that speaks to it.
//
// WHY A SERVICE AND NOT A `fetch` IN THE HOOK. Every request of this app goes
// through src/services/api.js; `apiRequest` is the client it exposes for routes
// that are not a collection. So the address, the headers and the error handling
// are the app's, and a second copy of them cannot drift.
//
// THE ANSWER IS VALIDATED, NOT TRUSTED. A stub, an old build or a proxy error
// page answers 200 with something that is not a resolution — an array, a
// string, an object without `slots`. `normalizePublicResolution()` returns
// `null` for all of those, and `null` means «this route could not be read»,
// which the caller treats as one thing only: draw nothing from it. It never
// turns into «no banners, all good» silently, because the two must be told
// apart by whoever is drawing.
//
// ONE BANNER PER PLACE IS ENFORCED HERE TOO. The server already sends at most
// one banner per place (resolvePublicBanners picks the winner by the owner's
// order). This normalisation still keeps a single entry per key and drops a
// banner whose own `slotKey` disagrees with the key it arrived under, so a
// malformed or hand-edited answer can never lay two pictures on top of each
// other in one place.
//
// NOTHING IS INVENTED. No default banner, no «тут може бути ваша реклама», no
// random size: a place with no banner simply has none, and a place absent from
// the answer is a place that does not stand on this page.
//
// TWO THINGS THIS MODULE STILL DECIDES, AND ONLY THESE. A picture address the
// browser would EXECUTE (`javascript:`, `data:`) is not a picture, and a link
// like that is not a link: the second is reduced to «no link» and the first
// drops the banner, so an executable address can never reach a visitor even if
// the row was written by hand. Everything else — may this banner be drawn, is it
// paid, is it inside its window — is the server's answer and is not re-decided
// here.

import { apiRequest } from './api.js'

/** The one public address of the banner system (see server-public-banners.js). */
export const PUBLIC_BANNERS_PATH = '/public/banners'

const text = (value) => (value == null ? '' : String(value).trim())
const isRecord = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value)

/**
 * A scheme a banner must never carry — whatever a hand-edited row says.
 *
 * The server refuses an unusable link before it answers (part 7.5), and this is
 * the second belt on the same door: an address the browser would EXECUTE is not
 * an advertisement, and a picture that is not a picture is not one either. Both
 * are dropped here rather than passed to a component that would have to know
 * about schemes.
 */
const UNSAFE_SCHEME = /^\s*(javascript|data|vbscript|blob|file)\s*:/i

/**
 * The advertiser's address, as the page may use it: a full URL, a path on this
 * site, a mail or a phone link — and nothing else. An unsafe scheme becomes «no
 * link» (the picture still shows), never something the browser runs.
 */
export function safeBannerHref(value) {
  const raw = text(value)
  if (!raw) return ''
  if (UNSAFE_SCHEME.test(raw)) return ''
  if (/^(https?:)?\/\//i.test(raw) || raw.startsWith('/') || /^(mailto|tel):/i.test(raw)) return raw
  return `https://${raw}`
}

/**
 * The address to ask, with the three facts the server resolves a page by.
 *
 * `path` is the address as it stands in the bar (a category page IS a query),
 * `pageId` / `pageType` are the registry's own page record (src/lib/sitePages.js)
 * — the same vocabulary the panel stored on the banner, so a banner sold for
 * «Каталог — Бокси» is recognised by its id and not only by a string compare.
 */
export function publicBannersQuery(target = {}) {
  const params = new URLSearchParams()
  if (text(target.path)) params.set('path', text(target.path))
  if (text(target.pageId)) params.set('pageId', text(target.pageId))
  if (text(target.pageType)) params.set('pageType', text(target.pageType))
  const query = params.toString()
  return query ? `${PUBLIC_BANNERS_PATH}?${query}` : PUBLIC_BANNERS_PATH
}

/** Is this what the route promises — a page, its places and their banners? */
export function isPublicResolution(body) {
  if (!isRecord(body)) return false
  if (!Array.isArray(body.slots)) return false
  if (!isRecord(body.banners)) return false
  return true
}

/** A place, with the geometry the drawing component asks for. */
function slotOfEntry(entry = {}) {
  const key = text(entry.slotKey)
  const size = isRecord(entry.size) ? entry.size : {}
  const width = Number(size.width) || 0
  const height = Number(size.height) || 0
  return {
    key,
    id: text(entry.slotId) || key,
    name: text(entry.name),
    position: text(entry.position),
    positionLabel: text(entry.positionLabel),
    pageTypes: Array.isArray(entry.pageTypes) ? entry.pageTypes.filter(Boolean).map(text) : [],
    width,
    height,
    size: { width, height },
    // The three display boxes the place sells (src/lib/bannerSize.js) — passed
    // through as they arrived, because they are the owner's numbers.
    sizes: entry.sizes || null,
    sizeSet: entry.sizeSet !== false,
    deviceDesktop: entry.deviceDesktop !== false,
    deviceMobile: entry.deviceMobile !== false,
    // The server has already applied the owner's switch: a place it closed
    // arrives with `emptyReason: 'slot-closed'` and never with a banner, so the
    // drawing component gets the same word it uses for a closed place.
    status: text(entry.emptyReason) === 'slot-closed' ? 'disabled' : 'active',
    orphan: false,
    // Why this place is empty — kept for the checks and for the panel's own
    // preview; the visitor never sees it.
    emptyReason: text(entry.emptyReason),
  }
}

/**
 * The route's answer, in the shape the pages draw — or `null` when the answer
 * is not a resolution at all.
 */
export function normalizePublicResolution(body) {
  if (!isPublicResolution(body)) return null

  const seen = new Set()
  const slots = []
  body.slots.forEach((entry) => {
    if (!isRecord(entry)) return
    const slot = slotOfEntry(entry)
    if (!slot.key || seen.has(slot.key)) return
    seen.add(slot.key)
    slots.push(slot)
  })

  const banners = {}
  Object.entries(body.banners).forEach(([key, banner]) => {
    const wanted = text(key)
    if (!wanted || !isRecord(banner) || !seen.has(wanted)) return
    if (text(banner.slotKey) && text(banner.slotKey) !== wanted) return
    const picture = text(banner.imageUrl)
    if (!picture || UNSAFE_SCHEME.test(picture)) return
    // The link is normalised here, once, so no component has to wonder whether an
    // address is executable: an unsafe one arrives as «no link».
    banners[wanted] = {
      ...banner,
      imageUrl: picture,
      href: safeBannerHref(banner.href ?? banner.linkUrl),
    }
  })

  const page = isRecord(body.page) ? body.page : {}
  return {
    page: {
      pageId: text(page.pageId),
      pageType: text(page.pageType),
      path: text(page.path),
    },
    pageKey: text(body.pageKey),
    slots,
    banners,
    counts: isRecord(body.counts) ? body.counts : { slots: slots.length, filled: Object.keys(banners).length },
  }
}

/**
 * What a page may draw right now — or `null` when the route could not be read.
 *
 * A failed request is not an error the visitor should meet: the pages draw
 * nothing and keep loading, exactly as they do when no banner is running.
 */
export async function fetchPublicBanners(target = {}, options = {}) {
  try {
    const body = await apiRequest(publicBannersQuery(target), {
      headers: { Accept: 'application/json' },
      // The paid window is part of the answer: yesterday's advert must not be
      // served from a cache on this very page load.
      cache: 'no-store',
      signal: options.signal,
    })
    return normalizePublicResolution(body)
  } catch {
    return null
  }
}
