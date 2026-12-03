// ── Paid banners: what is live, and where ───────────────────────────────────
//
// A banner row (`db.json` → `adBanners`) is a small contract with the advertiser:
//
//   { id, slotKey, title, imageUrl, href, startsAt, endsAt,
//     enabled, sortOrder, orderId, createdAt }
//
// TWO CLOCKS, ONE ANSWER. The owner can switch a banner off at any moment, and
// the paid window runs from `startsAt` to `endsAt`. `adBannerStatus()` reduces
// both to one word — `disabled` · `scheduled` · `active` · `expired` — and the
// page renders ONLY `active`. A banner whose time is up therefore disappears by
// itself, without anyone remembering to take it down, and an unpaid banner never
// sneaks onto the front page.
//
// `orderId` is the receipt link: a banner bought through the payment pipeline
// names the order it came from, so «who paid for this place» has an answer.
//
// This module is pure — no fetching, no React. The service that reads the
// collection is `src/services/adBannersApi.js`; keeping the rules here means the
// admin list, the home page and the tests all agree on what "live" means.
//
// SIX WORDS, NOT FOUR — AND THEY COME FROM THE PANEL'S OWN VOCABULARY.
//
// The banner form lets the owner say what a banner IS («чернетка», «на паузі»,
// «знято з публікації») as well as when it runs. `src/lib/bannerSchedule.js` is
// the one place that turns those two facts into a word, and this module now asks
// it instead of re-deriving the answer from `enabled` and the two dates. That
// matters on the storefront: a row saved as a DRAFT has no `enabled: false` (the
// owner never published it yet), so a rule that only looked at the switch would
// happily print an unfinished banner on the front page. «Ніколи не показуй те,
// що не опубліковане» is the same sentence in the panel and on the page because
// it is the same code.
//
// The legacy names stay: three of the six states (active · scheduled · expired)
// are what the older readers already understand, and everything the owner
// switched off — draft, pause, withdrawn — reads to them as one honest word,
// `disabled`.

import { BANNER_STATUS, bannerStatus } from './bannerSchedule.js'

export const AD_BANNERS_COLLECTION = 'adBanners'

/** A link is usable only with a scheme or as a path on this site. */
export function safeHref(value) {
  const raw = String(value || '').trim()
  if (!raw) return ''
  // An address the browser would EXECUTE is not an advertisement. The server
  // already refuses such a link before answering (part 7.5) and the public
  // service reduces it to «no link»; this is the last belt, for a row that
  // reached a component some other way. Nothing here «fixes» such a value into
  // `https://javascript:…` — it becomes no link at all.
  if (/^\s*(javascript|data|vbscript|blob|file)\s*:/i.test(raw)) return ''
  if (/^(https?:)?\/\//i.test(raw) || raw.startsWith('/') || raw.startsWith('mailto:') || raw.startsWith('tel:')) {
    return raw
  }
  return `https://${raw}`
}

export const isExternalHref = (url) => /^(https?:)?\/\//i.test(String(url || ''))

const str = (value, fallback = '') =>
  value == null ? fallback : String(value).trim() || fallback

const bool = (value, fallback) => {
  if (value === true || value === 'true' || value === 1 || value === '1') return true
  if (value === false || value === 'false' || value === 0 || value === '0') return false
  return fallback
}

/** A date column may arrive as ISO, a date input value or a timestamp. */
function timeOf(value) {
  if (value == null || value === '') return NaN
  if (typeof value === 'number') return value
  const text = String(value).trim()
  // `2026-12-01` is a calendar day, not midnight UTC: read it as local end-of-day
  // for an end date and local start for a start date — the caller decides which
  // by passing the value it stored, so both are parsed the same way here.
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(text) ? new Date(`${text}T00:00:00`).getTime() : new Date(text).getTime()
  return Number.isFinite(parsed) ? parsed : NaN
}

/**
 * One stored banner → the record the site and the panel read.
 * `imageUrl` may be a plain string, an array of uploads, or `{ url }`.
 */
export function normalizeAdBanner(raw = {}) {
  const record = raw || {}
  const image = Array.isArray(record.imageUrl)
    ? record.imageUrl.find(Boolean)
    : record.imageUrl
  const imageUrl = typeof image === 'string' ? image : image?.url || ''

  return {
    ...record,
    id: record.id != null && record.id !== '' ? String(record.id) : '',
    slotKey: str(record.slotKey, str(record.slot)),
    title: str(record.title),
    imageUrl: String(imageUrl || '').trim(),
    href: safeHref(record.href || record.linkUrl),
    startsAt: str(record.startsAt),
    endsAt: str(record.endsAt),
    enabled: bool(record.enabled, true),
    sortOrder: Number(record.sortOrder) || 0,
    orderId: str(record.orderId),
  }
}

const DAY = 24 * 60 * 60 * 1000

/**
 * The storefront's four words for the panel's six.
 *
 * `active` / `scheduled` / `expired` are shared with the panel and mean exactly
 * the same thing. Everything the owner took off the site — a draft, a pause, a
 * withdrawn banner — is `disabled` here, because the storefront only ever needs
 * to answer one question («may this be drawn?») and the answer is «no».
 */
const STOREFRONT_STATUS = {
  [BANNER_STATUS.ACTIVE]: 'active',
  [BANNER_STATUS.SCHEDULED]: 'scheduled',
  [BANNER_STATUS.EXPIRED]: 'expired',
}

/**
 * `disabled` · `scheduled` · `active` · `expired`, at a given moment.
 *
 * Delegated on purpose: the form, the list, the panel, the server and this
 * renderer all ask `bannerStatus` from src/lib/bannerSchedule.js, so a banner
 * cannot be «Активний» in one place and gone from the page in another. An end
 * date given as a calendar day (`2026-12-01`) still covers that whole day.
 */
export function adBannerStatus(banner, now = Date.now()) {
  return STOREFRONT_STATUS[bannerStatus(banner || {}, now)] || 'disabled'
}

/** The single question the renderer asks. */
export const isAdBannerLive = (banner, now = Date.now()) => adBannerStatus(banner, now) === 'active'

/** Whole days left in the paid window (0 when there is no end date). */
export function adBannerDaysLeft(banner, now = Date.now()) {
  const end = timeOf(banner?.endsAt)
  if (!Number.isFinite(end)) return 0
  return Math.max(0, Math.ceil((end - now) / DAY))
}

/**
 * What a slot shows right now: live banners only, in the owner's order.
 * A slot carries one banner at a time — if the advertiser stacked several, the
 * first one wins, so the page never grows a second band by accident.
 */
export function liveBannersForSlot(banners = [], slotKey, now = Date.now(), limit = 1) {
  if (!slotKey) return []
  return (Array.isArray(banners) ? banners : [])
    .map(normalizeAdBanner)
    .filter((banner) => banner.slotKey === slotKey && isAdBannerLive(banner, now))
    .sort((a, b) => a.sortOrder - b.sortOrder || String(a.id).localeCompare(String(b.id)))
    .slice(0, Math.max(1, limit))
}

/** Every slot with its live banner, for a page that holds several places. */
export function liveBannersBySlot(banners = [], slotKeys = [], now = Date.now()) {
  const map = {}
  slotKeys.forEach((key) => {
    map[key] = liveBannersForSlot(banners, key, now, 1)[0] || null
  })
  return map
}

/** A payload from the panel → a row safe to store. */
export function sanitizeAdBanner(input = {}) {
  const banner = normalizeAdBanner(input)
  return {
    id: banner.id,
    slotKey: banner.slotKey,
    title: banner.title,
    imageUrl: banner.imageUrl,
    imageWidth: Number(input.imageWidth) || undefined,
    imageHeight: Number(input.imageHeight) || undefined,
    avgColor: str(input.avgColor),
    href: banner.href,
    startsAt: banner.startsAt,
    endsAt: banner.endsAt,
    enabled: banner.enabled,
    sortOrder: banner.sortOrder,
    orderId: banner.orderId,
  }
}

export default liveBannersForSlot
