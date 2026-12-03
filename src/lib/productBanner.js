// ── «Тов-баннер»: the paid strip on a listing page ──────────────────────────
//
// One advertising place, one product. A row of `db.json` → `productBanners` is
// a banner bought (or set up by the owner) for a FIXED WINDOW of time, and the
// listing page shows it between the description and the seller's other listings.
//
//   { id, name, imageDesktopUrl, imageMobileUrl, linkUrl,
//     enabled, startsAt, endsAt, status,
//     tariffDays, pricePaid, orderId, createdAt, updatedAt }
//
// TWO CLOCKS, ONE ANSWER — the same rule the site's other paid banners use.
// The owner can switch a banner off at any moment (`enabled`) and the paid term
// runs from `startsAt` to `endsAt`. `productBannerStatus()` reduces both to one
// word — `disabled` · `scheduled` · `active` · `expired` — and the page renders
// ONLY `active`. A banner whose term is over therefore disappears by itself:
// nobody has to remember to take it down, and a switched-off banner never
// reappears because its dates still say «in range».
//
// TWO PICTURES, TWO SHAPES. The place is 1200 × 200 on a computer and 600 × 300
// on a phone — a strip is unreadable on a telephone and a block is a hole on a
// desk — so a banner carries one image per shape and falls back to the wide one
// when the owner uploaded only that.
//
// This module is pure: no fetching, no React, no database. The server
// (server-product-banner.js), the panel and the listing page all read their
// rules from here, so «what is live» has exactly one definition.

import { isExternalHref, safeHref } from './adBanners.js'

export const PRODUCT_BANNER_COLLECTION = 'productBanners'

/** The two shapes of the place, in CSS pixels. One source for page and panel. */
export const PRODUCT_BANNER_SIZES = {
  desktop: { width: 1200, height: 200 },
  mobile: { width: 600, height: 300 },
}

export const PRODUCT_BANNER_TIMEZONE = 'Europe/Kyiv'

export const PRODUCT_BANNER_STATUS_LABELS = {
  active: 'Показується',
  scheduled: 'Заплановано',
  disabled: 'Вимкнено',
  expired: 'Термін минув',
}

/** The shortest useful term is one day — the first length the price list sells. */
const DAY = 24 * 60 * 60 * 1000
const MAX_TERM_DAYS = 365

const str = (value, fallback = '') =>
  value == null ? fallback : String(value).trim() || fallback

const bool = (value, fallback) => {
  if (value === true || value === 'true' || value === 1 || value === '1') return true
  if (value === false || value === 'false' || value === 0 || value === '0') return false
  return fallback
}

const money = (value) => {
  const parsed = Math.round(Number(value))
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0
}

const whole = (value, fallback = 0) => {
  const parsed = Math.round(Number(value))
  return Number.isFinite(parsed) ? parsed : fallback
}

/**
 * A date column → milliseconds. `2026-12-01T15:30` is read as the visitor's
 * local moment (what a `datetime-local` field means), `2026-12-01` as a whole
 * calendar day, anything else as ISO.
 */
export function timeOf(value) {
  if (value == null || value === '') return NaN
  if (typeof value === 'number') return Number.isFinite(value) ? value : NaN
  const text = String(value).trim()
  if (!text) return NaN
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(text)
    ? new Date(`${text}T00:00:00`).getTime()
    : new Date(text).getTime()
  return Number.isFinite(parsed) ? parsed : NaN
}

/** Milliseconds, for a comparison that must never be `NaN`. */
const safeTime = (value) => {
  const parsed = timeOf(value)
  return Number.isFinite(parsed) ? parsed : 0
}

/** An uploaded file on this site, or an https picture. Anything else is dropped. */
function mediaUrl(value) {
  const raw = str(value)
  if (!raw) return ''
  if (/^\/uploads\/[\w.-]+$/i.test(raw)) return raw
  if (/^https:\/\/[^\s]+$/i.test(raw)) return raw
  return ''
}

/**
 * One stored row → the record the site and the panel read. Forgiving on
 * purpose: a hand-edited db.json or a half-filled form must never leave the
 * page with `undefined` where a picture should be.
 */
export function normalizeProductBanner(raw = {}) {
  const record = raw || {}
  const desktop = record.imageDesktopUrl ?? record.imageUrl ?? record.image
  const mobile = record.imageMobileUrl ?? record.imageMobile

  return {
    id: record.id != null && record.id !== '' ? String(record.id) : '',
    name: str(record.name, str(record.title)),
    imageDesktopUrl: mediaUrl(Array.isArray(desktop) ? desktop.find(Boolean) : desktop?.url || desktop),
    imageMobileUrl: mediaUrl(Array.isArray(mobile) ? mobile.find(Boolean) : mobile?.url || mobile),
    linkUrl: safeHref(record.linkUrl || record.href),
    enabled: bool(record.enabled, true),
    startsAt: str(record.startsAt),
    endsAt: str(record.endsAt),
    status: str(record.status),
    tariffDays: Math.max(0, whole(record.tariffDays, 0)),
    pricePaid: money(record.pricePaid),
    orderId: str(record.orderId),
    createdAt: str(record.createdAt),
    updatedAt: str(record.updatedAt),
  }
}

/**
 * `disabled` · `scheduled` · `active` · `expired`, at a given moment.
 * A term given as a calendar day covers that whole day, so a banner that ends
 * on 01.12 is still up until the last second of 01.12.
 */
export function productBannerStatus(banner, now = Date.now()) {
  const record = banner || {}
  if (record.enabled === false) return 'disabled'

  const start = timeOf(record.startsAt)
  if (Number.isFinite(start) && now < start) return 'scheduled'

  const end = timeOf(record.endsAt)
  if (Number.isFinite(end)) {
    const lastMoment = String(record.endsAt).length === 10 ? end + DAY - 1 : end
    if (now > lastMoment) return 'expired'
  }
  return 'active'
}

/** The status word a `scheduled`-only row is stored with (the live one is derived). */
export const storedStatusFor = (banner, now = Date.now()) => productBannerStatus(banner, now)

/** The one question the listing page asks. */
export const isProductBannerLive = (banner, now = Date.now()) =>
  productBannerStatus(banner, now) === 'active'

export const productBannerStatusLabel = (banner, now = Date.now()) =>
  PRODUCT_BANNER_STATUS_LABELS[productBannerStatus(banner, now)] || ''

/** Whole days left in the paid term (0 when the term already ran out). */
export function productBannerDaysLeft(banner, now = Date.now()) {
  const end = timeOf(banner?.endsAt)
  if (!Number.isFinite(end)) return 0
  return Math.max(0, Math.ceil((end - now) / DAY))
}

/** `01.12.2026, 15:30` in Kyiv — the timezone the owner works in. */
export function formatKyivDateTime(value) {
  const time = timeOf(value)
  if (!Number.isFinite(time)) return ''
  const parts = new Intl.DateTimeFormat('uk-UA', {
    timeZone: PRODUCT_BANNER_TIMEZONE,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).formatToParts(new Date(time))
  const get = (type) => parts.find((part) => part.type === type)?.value || ''
  return `${get('day')}.${get('month')}.${get('year')}, ${get('hour')}:${get('minute')}`
}

/**
 * The banner the listing page shows right now: at most ONE, the most recently
 * started live campaign, so the place can never grow a second strip and one
 * advertisement is never printed twice.
 */
export function liveProductBanner(rows = [], now = Date.now()) {
  const live = (Array.isArray(rows) ? rows : [])
    .map(normalizeProductBanner)
    .filter((banner) => banner.id && banner.imageDesktopUrl && isProductBannerLive(banner, now))

  live.sort(
    (a, b) =>
      safeTime(b.startsAt) - safeTime(a.startsAt) ||
      String(b.createdAt).localeCompare(String(a.createdAt)) ||
      String(b.id).localeCompare(String(a.id)),
  )

  return live[0] || null
}

/** The two pictures of one banner, the phone one falling back to the wide one. */
export function productBannerImages(banner) {
  const record = banner || {}
  const desktop = mediaUrl(record.imageDesktopUrl)
  const mobile = mediaUrl(record.imageMobileUrl)
  return { desktop: desktop || mobile, mobile: mobile || desktop }
}

/**
 * What the listing page receives. Deliberately thin: a picture per shape and a
 * link — no price, no order, no owner's notes belong on a public page.
 */
export function publicProductBanner(banner, now = Date.now()) {
  if (!banner) return null
  const record = normalizeProductBanner(banner)
  const images = productBannerImages(record)
  if (!images.desktop || !isProductBannerLive(record, now)) return null

  return {
    id: record.id,
    name: record.name,
    imageDesktopUrl: images.desktop,
    imageMobileUrl: images.mobile,
    linkUrl: record.linkUrl,
    external: isExternalHref(record.linkUrl),
    endsAt: record.endsAt,
  }
}

/** The panel's row: the stored record plus what a screen needs to print it. */
export function productBannerSummary(banner, now = Date.now()) {
  const record = normalizeProductBanner(banner)
  const status = productBannerStatus(record, now)
  return {
    ...record,
    status,
    statusLabel: PRODUCT_BANNER_STATUS_LABELS[status] || '',
    daysLeft: productBannerDaysLeft(record, now),
    startsAtLabel: formatKyivDateTime(record.startsAt),
    endsAtLabel: formatKyivDateTime(record.endsAt),
    hasDesktopImage: Boolean(record.imageDesktopUrl),
    hasMobileImage: Boolean(record.imageMobileUrl),
  }
}

/** One line for the audit journal — «who changed what» stays readable. */
export const productBannerAuditLine = (banner, now = Date.now()) => {
  const record = normalizeProductBanner(banner)
  const term = `${formatKyivDateTime(record.startsAt) || 'зараз'} – ${formatKyivDateTime(record.endsAt) || '—'}`
  return `${record.name || record.id}: ${PRODUCT_BANNER_STATUS_LABELS[productBannerStatus(record, now)] || ''}, ${term}`.slice(0, 900)
}

/**
 * A payload from the panel → a row safe to store, or a sentence saying what is
 * missing. This is the ONLY gate between a form and db.json: nothing that would
 * make the place blank, half-empty or endless gets through.
 */
export function validateProductBannerInput(input = {}, { now = Date.now(), existing = null } = {}) {
  const record = input || {}

  const name = str(record.name).slice(0, 120)
  if (name.length < 2) return { ok: false, error: 'Вкажіть назву баннера — щонайменше 2 символи.' }

  const desktopRaw = str(record.imageDesktopUrl)
  const desktop = mediaUrl(desktopRaw)
  if (!desktop) {
    return {
      ok: false,
      error: desktopRaw
        ? 'Зображення для комп’ютера має бути завантажене на сайт або посиланням https://.'
        : 'Завантажте зображення для комп’ютера — 1200 × 200 px.',
    }
  }

  const mobileRaw = str(record.imageMobileUrl)
  const mobile = mobileRaw ? mediaUrl(mobileRaw) : ''
  if (mobileRaw && !mobile) {
    return {
      ok: false,
      error: 'Зображення для телефона має бути завантажене на сайт або посиланням https://.',
    }
  }

  const linkRaw = str(record.linkUrl)
  if (!linkRaw) return { ok: false, error: 'Вкажіть посилання, на яке веде баннер.' }
  const linkUrl = safeHref(linkRaw)
  if (!/^(https?:\/\/|\/(?!\/))/i.test(linkUrl)) {
    return { ok: false, error: 'Посилання має починатися з https:// або з / для сторінки сайту.' }
  }

  const startRaw = str(record.startsAt)
  const endRaw = str(record.endsAt)

  const startTime = startRaw ? timeOf(startRaw) : now
  if (startRaw && !Number.isFinite(startTime)) {
    return { ok: false, error: 'Дата початку показу не читається — оберіть її ще раз.' }
  }
  if (!endRaw) return { ok: false, error: 'Вкажіть дату й час завершення показу.' }

  const endTimeRaw = timeOf(endRaw)
  if (!Number.isFinite(endTimeRaw)) {
    return { ok: false, error: 'Дата завершення показу не читається — оберіть її ще раз.' }
  }
  // A calendar day given without a time covers that whole day.
  const endTime = /^\d{4}-\d{2}-\d{2}$/.test(endRaw) ? endTimeRaw + DAY - 1 : endTimeRaw

  if (endTime <= startTime) {
    return { ok: false, error: 'Завершення показу має бути пізніше за початок.' }
  }
  if (endTime - startTime > MAX_TERM_DAYS * DAY) {
    return { ok: false, error: `Термін показу не може бути довшим за ${MAX_TERM_DAYS} днів.` }
  }

  const tariffDays = whole(record.tariffDays, existing?.tariffDays || 0)

  return {
    ok: true,
    banner: {
      name,
      imageDesktopUrl: desktop,
      imageMobileUrl: mobile,
      linkUrl,
      enabled: bool(record.enabled, true),
      startsAt: new Date(startTime).toISOString(),
      endsAt: new Date(endTime).toISOString(),
      tariffDays: Math.min(MAX_TERM_DAYS, Math.max(0, tariffDays)),
      pricePaid: money(record.pricePaid ?? existing?.pricePaid),
    },
  }
}

export default liveProductBanner
