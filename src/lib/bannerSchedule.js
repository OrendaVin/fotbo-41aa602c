// ── ONE BANNER, ONE CLOCK — the rules the form, the list and the site share ──
//
// A banner is a small contract with an advertiser:
//
//   { id, title, pageId, pageType, pagePath, slotKey,
//     imageUrl, imageWidth, imageHeight, avgColor,
//     href, price, startsAt, endsAt,
//     status,            ← what the OWNER decided: draft · published · paused · unpublished
//     enabled,           ← the same decision as the older switch the site already reads
//     sortOrder, orderId, createdAt, updatedAt, publishedAt, pausedAt, unpublishedAt }
//
// TWO QUESTIONS, TWO ANSWERS. The owner says what a banner IS («чернетка», «на
// паузі», «знято»); the calendar says what it LOOKS LIKE right now (waiting for
// its start, running, past its end). Conflating the two is how panels end up
// showing «активний» for a banner that vanished from the site a week ago. So:
//
//   bannerIntent(row)  → 'draft' | 'published' | 'paused' | 'unpublished'
//   bannerStatus(row)  → 'draft' | 'scheduled' | 'active' | 'paused' | 'expired' | 'unpublished'
//
// `bannerStatus()` is the only word a screen prints and the only question the
// storefront asks (`isBannerLive`). Nothing is stored twice: the derived status
// is computed from the stored intent plus the two dates, so extending a period
// on a banner that had run out brings it back with no second write anywhere.
//
// NOTHING HERE FETCHES AND NOTHING HERE RENDERS. The server
// (server-banner-form.js), the admin panel and the public pages all import this
// module, so there is exactly one definition of «live», one definition of
// «which page does this banner sit on», and one definition of what a valid form
// submission is. A rule written twice is a rule that will disagree with itself.
//
// ONE PICTURE, EVERY SCREEN. A banner carries the creative's own pixel size and
// nothing else; the size it is DRAWN at belongs to the place it stands in
// (`src/lib/bannerSize.js`), which is why the form shows a size it inherited
// instead of asking the owner to type one twice.

import { slotSizeIsSet, slotSizeOf } from './bannerSize.js'
import { PAGE_TYPES } from './pageTypes.js'
// The picture's own rules (formats, the bytes check, the proportion hint) live in
// ONE module shared with the server's upload door — see src/lib/bannerImageRules.js.
// The two helpers below keep their names because the form and the check scripts
// already call them; both now answer from that single implementation, so the
// panel's pre-check and the server's verdict can never drift apart.
import {
  bannerImageRules,
  imageRatioFit,
  imageRefProblem,
  imageWidthWarning,
  validateBannerImagePick,
} from './bannerImageRules.js'

// ── Collections ────────────────────────────────────────────────────────────

/** The banners themselves. The same collection the storefront has always read. */
export const BANNER_COLLECTION = 'adBanners'
/** Every change made to a banner, kept for the owner — never edited, never deleted. */
export const BANNER_HISTORY_COLLECTION = 'bannerHistory'
/** The form's own limits (file types, file size, minimum width, history cap). */
export const FORM_SETTINGS_COLLECTION = 'bannerFormSettings'
/** The id of the single settings row, as the other settings collections do it. */
export const FORM_SETTINGS_ID = 'bannerForm'

// ── The six words ──────────────────────────────────────────────────────────

export const BANNER_STATUS = {
  DRAFT: 'draft',
  // The gate's answer, not the site's: every fact a publication needs is in
  // place, and the only thing left is the owner's own decision to put it out.
  // Written into the row by the «позначити готовим» move (see
  // src/lib/bannerPublishGate.js for the checklist that allows it).
  READY: 'ready',
  SCHEDULED: 'scheduled',
  ACTIVE: 'active',
  PAUSED: 'paused',
  EXPIRED: 'expired',
  UNPUBLISHED: 'unpublished',
}

/**
 * The statuses, in the order the filter lists them: what is running first, what
 * needs a decision next, what is over last.
 *
 * `tone` is the pill colour from src/components/ui/StatusChip.jsx — a screen
 * passes it straight through, so no list invents its own red.
 */
export const BANNER_STATUS_LIST = [
  {
    id: BANNER_STATUS.ACTIVE,
    label: 'Активний',
    tone: 'buy',
    hint: 'Показується на сайті просто зараз.',
  },
  {
    id: BANNER_STATUS.SCHEDULED,
    label: 'Запланований',
    tone: 'gold',
    hint: 'Опублікований, але чекає на дату початку — на сайті його ще не видно.',
  },
  {
    id: BANNER_STATUS.READY,
    label: 'Готовий до публікації',
    tone: 'gold',
    hint: 'Усі умови виконані — назва, сторінка, місце, розмір, файл, посилання, строк і вартість. На сайті його ще немає: показ починається з кнопки «Опублікувати».',
  },
  {
    id: BANNER_STATUS.PAUSED,
    label: 'Призупинений',
    tone: 'warn',
    hint: 'Вимкнений власником: на сайті не показується, строк показу не витрачається.',
  },
  {
    id: BANNER_STATUS.DRAFT,
    label: 'Чернетка',
    tone: 'neutral',
    hint: 'Збережений, але не опублікований — на сайті його немає.',
  },
  {
    id: BANNER_STATUS.EXPIRED,
    label: 'Строк минув',
    tone: 'danger',
    hint: 'Дата завершення вже позаду — банер зник із сайту сам.',
  },
  {
    id: BANNER_STATUS.UNPUBLISHED,
    label: 'Знято з публікації',
    tone: 'danger',
    hint: 'Власник зняв банер із показу. Дані й історія лишилися.',
  },
]

const STATUS_META = Object.fromEntries(BANNER_STATUS_LIST.map((item) => [item.id, item]))

/**
 * «Активний» / «Чернетка» … — the label, with an optional override from the
 * settings row so the owner can rename a state without a code change.
 */
export function bannerStatusLabel(status, settings = null) {
  const key = String(status || '').trim()
  const override = settings?.statusLabels?.[key]
  if (String(override || '').trim()) return String(override).trim()
  if (key === ARCHIVED_STATUS) return BANNER_ARCHIVE_META.label
  return STATUS_META[key]?.label || 'Невідомо'
}

/** The pill colour of a status — the same six for every screen. */
export function bannerStatusTone(status) {
  const key = String(status || '').trim()
  if (key === ARCHIVED_STATUS) return BANNER_ARCHIVE_META.tone
  return STATUS_META[key]?.tone || 'neutral'
}

/** One sentence about what the status means, for a card or a tooltip. */
export function bannerStatusHint(status) {
  const key = String(status || '').trim()
  if (key === ARCHIVED_STATUS) return BANNER_ARCHIVE_META.hint
  return STATUS_META[key]?.hint || ''
}

// ── What the owner decided ─────────────────────────────────────────────────

export const BANNER_INTENT = {
  DRAFT: 'draft',
  READY: 'ready',
  PUBLISHED: 'published',
  PAUSED: 'paused',
  UNPUBLISHED: 'unpublished',
}

/**
 * An intent that is NOT «published» — the four ways a banner stays off the site.
 *
 * «Готовий до публікації» is one of them on purpose: passing the gate proves the
 * banner is FIT to be shown, and nothing more. A checklist that silently put a
 * strip on a page would be exactly the «it published itself» the owner must
 * never meet.
 */
const OFF_INTENTS = new Set([
  BANNER_INTENT.DRAFT,
  BANNER_INTENT.READY,
  BANNER_INTENT.PAUSED,
  BANNER_INTENT.UNPUBLISHED,
])

const INTENT_BY_STORED_STATUS = {
  draft: BANNER_INTENT.DRAFT,
  ready: BANNER_INTENT.READY,
  paused: BANNER_INTENT.PAUSED,
  unpublished: BANNER_INTENT.UNPUBLISHED,
  // Everything else — «published», a legacy «active»/«scheduled»/«expired», or
  // nothing at all — means «the owner wants this on the site»: the dates then
  // decide whether it is waiting, running or over.
  published: BANNER_INTENT.PUBLISHED,
  active: BANNER_INTENT.PUBLISHED,
  scheduled: BANNER_INTENT.PUBLISHED,
  expired: BANNER_INTENT.PUBLISHED,
}

/**
 * The owner's decision, from the stored row.
 *
 * Rows written before this module existed carry only `enabled` and two dates.
 * They are read the way the storefront has always read them: `enabled: false`
 * means the banner is off, which is a pause — the row and its history stay.
 */
export function bannerIntent(raw = {}) {
  const row = raw || {}
  const stored = text(row.status).toLowerCase()
  if (INTENT_BY_STORED_STATUS[stored]) {
    // A legacy row that says «active» but was switched off by the old toggle is
    // still off: the switch is the later decision, so it wins over the word.
    if (row.enabled === false && INTENT_BY_STORED_STATUS[stored] === BANNER_INTENT.PUBLISHED) {
      return BANNER_INTENT.PAUSED
    }
    return INTENT_BY_STORED_STATUS[stored]
  }
  if (row.enabled === false) return BANNER_INTENT.PAUSED
  return BANNER_INTENT.PUBLISHED
}

/** True when the stored row is meant to be on the site at all. */
export const bannerIsPublished = (row) => !OFF_INTENTS.has(bannerIntent(row))

// ── Time ───────────────────────────────────────────────────────────────────

const DAY_MS = 24 * 60 * 60 * 1000

/**
 * A stored moment as milliseconds.
 *
 * Accepts everything the panel and the database can hold:
 *   '2026-12-01'                 a calendar day  — start of day, or its very last
 *                                millisecond when `end` is true (a period that
 *                                ends «01.12» runs to the end of that day);
 *   '2026-12-01T09:30'           what <input type="datetime-local"> produces —
 *                                read in the owner's own time zone;
 *   '2026-12-01T09:30:00.000Z'   an ISO instant;
 *   a number                     already milliseconds.
 * Anything unreadable is NaN, and every caller treats NaN as «no date».
 */
export function parseMoment(value, { end = false } = {}) {
  if (value == null || value === '') return NaN
  if (typeof value === 'number') return Number.isFinite(value) ? value : NaN
  const raw = String(value).trim()
  if (!raw) return NaN

  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    const start = new Date(`${raw}T00:00:00`).getTime()
    return end ? start + DAY_MS - 1 : start
  }
  // A local datetime from a form field: no zone in the text means «here».
  const local = raw.match(/^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})(:\d{2})?$/)
  if (local) {
    const parsed = new Date(`${local[1]}T${local[2]}${local[3] || ':00'}`).getTime()
    return Number.isFinite(parsed) ? parsed : NaN
  }
  const parsed = new Date(raw).getTime()
  return Number.isFinite(parsed) ? parsed : NaN
}

/** Milliseconds → the value a <input type="datetime-local"> shows (local zone). */
export function toInputMoment(value) {
  const ms = parseMoment(value)
  if (!Number.isFinite(ms)) return ''
  const date = new Date(ms)
  const pad = (number) => String(number).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`
}

/** Milliseconds → «01 груд. 2026, 09:30», or an em dash when there is no date. */
export function formatMoment(value, { withTime = true } = {}) {
  const ms = parseMoment(value)
  if (!Number.isFinite(ms)) return '—'
  return new Intl.DateTimeFormat('uk-UA', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  }).format(new Date(ms))
}

/**
 * The publication window as one line: «з 01 груд. 2026, 09:30 по 08 груд. 2026,
 * 09:30» · «з 01 груд. 2026, 09:30 — без обмеження» · «без обмеження строку».
 */
export function scheduleLabel(row = {}) {
  const start = parseMoment(row.startsAt)
  const end = parseMoment(row.endsAt, { end: true })
  if (!Number.isFinite(start) && !Number.isFinite(end)) return 'Без обмеження строку'
  if (Number.isFinite(start) && !Number.isFinite(end)) {
    return `з ${formatMoment(row.startsAt)} — без дати завершення`
  }
  if (!Number.isFinite(start) && Number.isFinite(end)) {
    return `до ${formatMoment(row.endsAt)}`
  }
  return `з ${formatMoment(row.startsAt)} по ${formatMoment(row.endsAt)}`
}

// ── What it looks like right now ───────────────────────────────────────────

/**
 * The six-word answer every screen prints: the owner's decision, then the clock.
 *
 * `now` is always passed in (never read inside) so a list, a test and a page
 * drawn at the same moment cannot disagree about what is running.
 */
export function bannerStatus(raw = {}, now = Date.now()) {
  const intent = bannerIntent(raw)
  if (intent === BANNER_INTENT.DRAFT) return BANNER_STATUS.DRAFT
  // «Готовий до публікації» outranks the clock: a banner waiting for its start
  // date has not been published at all, and reading it as «Запланований» would
  // tell the owner the site is about to show something it has never seen.
  if (intent === BANNER_INTENT.READY) return BANNER_STATUS.READY
  if (intent === BANNER_INTENT.PAUSED) return BANNER_STATUS.PAUSED
  if (intent === BANNER_INTENT.UNPUBLISHED) return BANNER_STATUS.UNPUBLISHED

  const start = parseMoment(raw?.startsAt)
  const end = parseMoment(raw?.endsAt, { end: true })
  if (Number.isFinite(start) && now < start) return BANNER_STATUS.SCHEDULED
  if (Number.isFinite(end) && now > end) return BANNER_STATUS.EXPIRED
  return BANNER_STATUS.ACTIVE
}

/**
 * The one question the storefront asks. A banner is on the page only when its
 * status is «active» AND it has a picture — an advertiser's missing file must
 * never become a broken-image icon between two rows of goods.
 *
 * AN ARCHIVED BANNER IS NEVER LIVE, whatever its dates say: archiving is the
 * owner's «прибрати з-перед очей», and a row that still had a future ending
 * would otherwise keep drawing itself on the page after it was put away.
 */
export function isBannerLive(row, now = Date.now()) {
  if (bannerIsArchived(row)) return false
  if (!text(row?.imageUrl)) return false
  return bannerStatus(row, now) === BANNER_STATUS.ACTIVE
}

/** How much of the paid window is left, in a shape a list can print. */
export function bannerTimeLeft(row = {}, now = Date.now()) {
  const start = parseMoment(row.startsAt)
  const end = parseMoment(row.endsAt, { end: true })
  if (Number.isFinite(start) && now < start) {
    const ms = start - now
    return { phase: 'before', ms, days: Math.ceil(ms / DAY_MS), label: daysLabel(ms, 'до початку') }
  }
  if (Number.isFinite(end)) {
    const ms = Math.max(0, end - now)
    return {
      phase: ms > 0 ? 'running' : 'over',
      ms,
      days: Math.ceil(ms / DAY_MS),
      label: ms > 0 ? daysLabel(ms, 'до кінця') : 'строк минув',
    }
  }
  return { phase: 'open', ms: Infinity, days: 0, label: 'без обмеження строку' }
}

function daysLabel(ms, suffix) {
  const days = Math.ceil(ms / DAY_MS)
  if (days <= 0) {
    const hours = Math.max(1, Math.ceil(ms / (60 * 60 * 1000)))
    return `${hours} год ${suffix}`
  }
  const mod10 = days % 10
  const mod100 = days % 100
  const word =
    mod10 === 1 && mod100 !== 11
      ? 'день'
      : mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)
        ? 'дні'
        : 'днів'
  return `${days} ${word} ${suffix}`
}

// ── Which page does a banner sit on ────────────────────────────────────────

/** The marker a banner uses when it is bought for a KIND of page, not one page. */
export const FAMILY_PAGE_PREFIX = 'type:'

/** «type:listing» — every listing page of the site, not one of them. */
export const familyPageId = (pageType) => `${FAMILY_PAGE_PREFIX}${text(pageType)}`

/** True when a page id names a whole kind of page. */
export const isFamilyPageId = (pageId) => text(pageId).startsWith(FAMILY_PAGE_PREFIX)

/** The page kind a family id stands for, or '' for a real page key. */
export function familyPageType(pageId) {
  return isFamilyPageId(pageId) ? text(pageId).slice(FAMILY_PAGE_PREFIX.length) : ''
}

const PAGE_TYPE_IDS = new Set(PAGE_TYPES.map((type) => type.id))

/** True for a page kind the site really has (src/lib/pageTypes.js). */
export const isKnownPageType = (pageType) => PAGE_TYPE_IDS.has(text(pageType))

/**
 * Does this banner belong on the page being rendered?
 *
 * `target` is what the page knows about itself:
 *   { pageId: 'catalog-category-boxes', pageType: 'category', path: '/catalog?category=boxes' }
 *
 * The rules, in order — deliberately generous, because a banner that hides for
 * a formal reason is a banner the advertiser paid for and did not get:
 *   1. the same page key            → yes;
 *   2. the same address             → yes (a renamed key never blinds a banner);
 *   3. a family banner of that kind → yes (a strip bought «on listings» runs on
 *                                     every listing page, including new ones);
 *   4. a banner with no page at all → yes (the whole site);
 *   5. anything else                → no.
 */
export function bannerMatchesPage(row = {}, target = {}) {
  const pageId = text(row.pageId)
  const pageType = text(row.pageType)
  const pagePath = text(row.pagePath)

  const wantedId = text(target.pageId)
  const wantedType = text(target.pageType)
  const wantedPath = text(target.path)

  if (!pageId && !pageType && !pagePath) return true
  if (pageId && wantedId && pageId === wantedId) return true
  if (pagePath && wantedPath && pagePath === wantedPath) return true

  const family = familyPageType(pageId) || (pageId ? '' : pageType)
  if (family && (!wantedType || family === wantedType)) return true
  return false
}

/**
 * Does a place stand on this page at all?
 *
 * The place knows its kinds (`slot.pageTypes`, from the registry) — «catalog»
 * covers the catalogue, the categories, the sub-categories and the search
 * results, and «global» covers every page of the site.
 */
export function slotServesPage(slot, target = {}) {
  if (!slot) return false
  const kinds = Array.isArray(slot.pageTypes) ? slot.pageTypes : [slot.pageType].filter(Boolean)
  if (kinds.includes('global')) return true
  const wantedType = text(target.pageType)
  if (!wantedType) return false
  if (kinds.includes(wantedType)) return true
  // A family slot: the owner attached the place to «listing» while the page
  // reports a finer kind — the registry's own template types decide.
  return false
}

/** The places a page may sell, in the registry's order. */
export function slotsForPage(slots = [], target = {}) {
  return (Array.isArray(slots) ? slots : []).filter((slot) => slotServesPage(slot, target))
}

// ── What a page shows ──────────────────────────────────────────────────────

/**
 * The live banners for a page, one per place.
 *
 * A place carries ONE banner at a time: if several advertisers were stacked on
 * the same strip, the first in the owner's order wins, so a page can never grow
 * a second band by accident. Returns `{ slotKey: banner }`.
 */
export function bannersForTarget(rows = [], target = {}, now = Date.now()) {
  const map = {}
  ;(Array.isArray(rows) ? rows : [])
    .filter((row) => row && row.enabled !== false)
    .filter((row) => isBannerLive(row, now))
    .filter((row) => bannerMatchesPage(row, target))
    .map((row) => ({ row, key: text(row.slotKey || row.slot) }))
    .filter((entry) => entry.key)
    .sort(
      (a, b) =>
        (Number(a.row.sortOrder) || 0) - (Number(b.row.sortOrder) || 0) ||
        String(a.row.id).localeCompare(String(b.row.id))
    )
    .forEach((entry) => {
      if (!map[entry.key]) map[entry.key] = entry.row
    })
  return map
}

/** The same answer as a flat list, in the places' order — what the API answers. */
export function liveBannerEntries(rows = [], target = {}, now = Date.now()) {
  const map = bannersForTarget(rows, target, now)
  return Object.keys(map).map((slotKey) => ({ slotKey, banner: publicBanner(map[slotKey]) }))
}

// ── Two banners, one place ─────────────────────────────────────────────────
//
// A place draws ONE banner at a time — that is the rule `bannersForTarget()`
// above enforces, and it is what stops a page growing a second band by
// accident. It is also, read the other way, the way an owner can promise an
// advertiser a place that the site will not actually give him: publish a second
// banner into a place that is already taken and one of the two silently stops
// being drawn, while both rows still say «Активний».
//
// So the form and the server ask this module one more question before a save is
// called a success: IS THE CHOSEN PLACE FREE on the pages this banner is sold
// for? The answer is derived from the very same rules as the drawing — the page
// matcher and the owner's order — so the sentence the panel prints can never
// disagree with what the visitor sees.

/** The pages a banner may appear on, in one record. */
export function bannerScope(row = {}) {
  return {
    pageId: text(row?.pageId),
    pageType: text(row?.pageType),
    pagePath: text(row?.pagePath),
  }
}

/**
 * Do two banners compete for at least one page?
 *
 * This is `bannerMatchesPage()` read backwards, and it follows it exactly:
 *   • a banner with no page at all covers the whole site → meets everything;
 *   • a family banner («type:listing») meets the banners of the pages of that
 *     kind, and the other family banners of the same kind;
 *   • two banners of two different pages (or two different sections) never meet,
 *     so they may share a key in the registry without competing.
 */
export function scopesOverlap(a = {}, b = {}) {
  const A = bannerScope(a)
  const B = bannerScope(b)
  const aEmpty = !A.pageId && !A.pageType && !A.pagePath
  const bEmpty = !B.pageId && !B.pageType && !B.pagePath
  if (aEmpty || bEmpty) return true

  const familyOf = (scope) => familyPageType(scope.pageId) || (scope.pageId ? '' : scope.pageType)
  const aFamily = familyOf(A)
  const bFamily = familyOf(B)

  if (!aFamily && !bFamily) {
    return A.pageId === B.pageId || (Boolean(A.pagePath) && A.pagePath === B.pagePath)
  }
  if (aFamily && bFamily) return aFamily === bFamily
  if (aFamily) return aFamily === B.pageType
  return bFamily === A.pageType
}

/**
 * Which of two competing banners is drawn first — `bannersForTarget()`'s own
 * order: the owner's `sortOrder`, then the id, so the answer is stable across
 * two reads a second apart.
 */
export function bannerOutranks(a = {}, b = {}) {
  const orderA = Number(a?.sortOrder) || 0
  const orderB = Number(b?.sortOrder) || 0
  if (orderA !== orderB) return orderA < orderB
  return String(a?.id ?? '').localeCompare(String(b?.id ?? '')) < 0
}

/**
 * The live banner that already holds this place on these pages — or null.
 *
 * `selfId` is the banner being saved: it may of course stand in its own place,
 * and asking «who is there?» must not answer «you are».
 */
export function placeHolder(candidate = {}, rows = [], { now = Date.now(), selfId = '' } = {}) {
  const slotKey = text(candidate?.slotKey || candidate?.slot)
  if (!slotKey) return null
  const ignore = text(selfId) || text(candidate?.id)
  const rivals = (Array.isArray(rows) ? rows : [])
    .filter((row) => row && String(row.id) !== ignore)
    .filter((row) => text(row.slotKey || row.slot) === slotKey)
    .filter((row) => isBannerLive(row, now))
    .filter((row) => scopesOverlap(candidate, row))
  if (!rivals.length) return null
  return rivals.reduce((best, row) => (bannerOutranks(row, best) ? row : best), rivals[0])
}

/**
 * One sentence about a taken place — printed by the form and by the server, so
 * the owner reads the same words wherever he meets the situation.
 */
export function placeTakenMessage(holder = {}) {
  const title = text(holder?.title) || 'без назви'
  const schedule = scheduleLabel(holder || {})
  const period = /по |^до /.test(schedule) ? ` (${schedule})` : ''
  return `У цьому місці вже показується банер «${title}»${period}. В одному місці показується лише один банер — цей з’явиться, коли перший завершиться або його знімуть.`
}

// ── What the storefront is allowed to see ──────────────────────────────────

/**
 * A banner as a visitor may read it.
 *
 * The price, the order it came from, the owner's note and the change dates are
 * the shop's business, not the visitor's: a page needs a picture, a link and the
 * place it stands in.
 */
export function publicBanner(row = {}) {
  const banner = row || {}
  return {
    id: text(banner.id),
    slotKey: text(banner.slotKey || banner.slot),
    pageId: text(banner.pageId),
    pageType: text(banner.pageType),
    title: text(banner.title),
    imageUrl: text(banner.imageUrl),
    imageWidth: Number(banner.imageWidth) || 0,
    imageHeight: Number(banner.imageHeight) || 0,
    avgColor: text(banner.avgColor),
    href: bannerHref(banner.href ?? banner.linkUrl),
  }
}

// ── Links ──────────────────────────────────────────────────────────────────

/**
 * A usable address: a full URL, a path on this site, a mail or a phone link.
 * «t.me/shop» typed without a scheme opens too — nobody should have to know
 * that «https://» is required.
 */
export function bannerHref(value) {
  const raw = text(value)
  if (!raw) return ''
  if (/^(https?:)?\/\//i.test(raw) || raw.startsWith('/') || /^(mailto|tel):/i.test(raw)) return raw
  return `https://${raw}`
}

/** True for links that leave the site (opened in a new tab, `rel="sponsored"`). */
export const isExternalHref = (url) => /^(https?:)?\/\//i.test(text(url))

/** A link the owner typed is either usable or a mistake — never silently «fixed». */
export function hrefProblem(value) {
  const raw = text(value)
  if (!raw) return ''
  if (/\s/.test(raw)) return 'Адреса не може містити пробілів.'
  if (/^(mailto|tel):/i.test(raw)) return ''
  const withScheme = /^(https?:)?\/\//i.test(raw) ? raw : raw.startsWith('/') ? raw : `https://${raw}`
  if (withScheme.startsWith('/')) return ''
  try {
    const url = new URL(withScheme)
    if (!/^https?:$/.test(url.protocol)) return 'Посилання має бути http(s), адресою на сайті, mailto: або tel:'
    if (!url.hostname.includes('.')) return 'Адреса виглядає неповною — перевірте домен.'
    return ''
  } catch {
    return 'Це не схоже на адресу. Приклад: https://example.com або /catalog?category=boxes'
  }
}

// ── The form's limits ──────────────────────────────────────────────────────

export const DEFAULT_FORM_SETTINGS = {
  id: FORM_SETTINGS_ID,
  allowedMimeTypes: ['image/png', 'image/jpeg', 'image/webp', 'image/gif'],
  maxFileSizeMb: 8,
  minImageWidth: 600,
  historyLimit: 500,
  statusLabels: {},
}

/**
 * The longest a placement may be sold for, in days.
 *
 * Declared here (not imported from the pricing module) so this file stays free
 * of a cycle: `src/lib/bannerPricing.js` reads this module's moment parser, and
 * the two limits are the same number on purpose — a period nobody could price is
 * a period nobody should be able to store.
 */
export const BANNER_TERM_MAX_DAYS = 365

/** The settings row over the defaults: a missing key never disables a rule. */
export function formSettings(source = {}) {
  const row = Array.isArray(source)
    ? source[0] || {}
    : source && typeof source === 'object'
      ? source
      : {}
  const allowed = Array.isArray(row.allowedMimeTypes)
    ? row.allowedMimeTypes.map((type) => text(type)).filter(Boolean)
    : null
  return {
    ...DEFAULT_FORM_SETTINGS,
    ...row,
    id: text(row.id) || FORM_SETTINGS_ID,
    allowedMimeTypes: allowed && allowed.length ? allowed : DEFAULT_FORM_SETTINGS.allowedMimeTypes,
    maxFileSizeMb: positiveNumber(row.maxFileSizeMb, DEFAULT_FORM_SETTINGS.maxFileSizeMb),
    minImageWidth: positiveNumber(row.minImageWidth, DEFAULT_FORM_SETTINGS.minImageWidth),
    historyLimit: positiveNumber(row.historyLimit, DEFAULT_FORM_SETTINGS.historyLimit),
    statusLabels: row.statusLabels && typeof row.statusLabels === 'object' ? row.statusLabels : {},
  }
}

/** «PNG, JPG, WEBP» — what the file field says it accepts. One reader, one list. */
export function allowedTypesLabel(settings = DEFAULT_FORM_SETTINGS) {
  return bannerImageRules(settings).formatsLabel
}

/**
 * A picked file, judged before it is uploaded.
 * Returns `{ ok, error }` — the message is ready to print under the field.
 */
export function validateImageFile(file, settings = DEFAULT_FORM_SETTINGS) {
  return validateBannerImagePick(file, settings)
}

/**
 * How the uploaded creative fits the place it was bought for.
 *
 * A warning, never a refusal: a picture whose proportion differs from the
 * place's is scaled down and letterboxed, not cropped (the site draws every
 * strip with `object-contain`), so the advert still runs — the owner just ought
 * to know before the advertiser asks why there are bands at the sides.
 */
export function bannerFitWarning(row = {}, slot = null) {
  return imageRatioFit(row, slot)
}

// ── The draft the form produces ────────────────────────────────────────────

/**
 * The fields a form owns. Anything else in a row is not the form's business.
 *
 * `pageLabel` and `parentCategoryLabel` are the page selection WRITTEN DOWN: the
 * name the owner chose («Кросівки») and the branch it sits in («Каталог ·
 * Одяг»), stored beside the address. Without them a saved banner knows only
 * `/catalog?category=clothing&q=кросівки`, so a table has to print a query
 * string at the owner, and a page that is later renamed (or a section the
 * catalogue stops publishing) would leave the banner with no readable scope at
 * all. With them the selection survives everything the site's page list does.
 */
export const BANNER_EDITABLE_FIELDS = [
  'title',
  'pageId',
  'pageType',
  'pagePath',
  'pageLabel',
  'parentCategoryLabel',
  'slotKey',
  'imageUrl',
  'imageWidth',
  'imageHeight',
  'avgColor',
  'href',
  'price',
  // The paid period in days — what the price list is asked for (see
  // src/lib/bannerPricing.js). Stored as a number of days, never as a tariff
  // copy: the amount itself is settled by that module on every save.
  'termDays',
  'startsAt',
  'endsAt',
  'sortOrder',
  'note',
]

/** «Назва банера» — the label of a field, for the history and the errors. */
export const BANNER_FIELD_LABELS = {
  title: 'Назва',
  pageId: 'Сторінка',
  pageType: 'Тип сторінки',
  pagePath: 'Адреса сторінки',
  pageLabel: 'Назва сторінки',
  parentCategoryLabel: 'Гілка каталогу',
  slotKey: 'Рекламне місце',
  imageUrl: 'Зображення',
  imageWidth: 'Ширина макета',
  imageHeight: 'Висота макета',
  avgColor: 'Колір тла',
  href: 'Посилання',
  price: 'Вартість',
  // The money settled by src/lib/bannerPricing.js. `price` is the amount that is
  // charged; `priceBase` is what the tariff said before a campaign — logged
  // beside it so a history line can explain a drop the owner did not cause.
  priceBase: 'Базова вартість',
  priceFinal: 'До сплати',
  priceOverride: 'Індивідуальна вартість',
  termDays: 'Строк показу',
  startsAt: 'Початок показу',
  endsAt: 'Завершення показу',
  sortOrder: 'Порядок у місці',
  note: 'Нотатка',
  status: 'Статус',
  enabled: 'Показується',
}

/**
 * The fields whose change earns a line of history.
 *
 * The two page labels are DERIVED from `pageId` and `pagePath`: moving a banner
 * to a sub-category would otherwise write «Сторінка», «Тип сторінки», «Адреса
 * сторінки», «Назва сторінки» і «Гілка каталогу» into the log for ONE decision —
 * and the log is read by a human.
 */
export const BANNER_HISTORY_FIELDS = BANNER_EDITABLE_FIELDS.filter(
  (field) => field !== 'pageLabel' && field !== 'parentCategoryLabel'
)

/**
 * «Каталог · Одяг · Кросівки» — the page of a banner, in one line.
 *
 * The labels are tried first, because they are what the owner chose; an address
 * is the fallback for a row written before a page could be named at all.
 */
export function bannerPageText(row = {}) {
  const label = text(row?.pageLabel)
  const parent = text(row?.parentCategoryLabel)
  if (label || parent) return [parent, label].filter(Boolean).join(' · ')
  return text(row?.pagePath)
}

/**
 * One submitted form → the values worth storing, plus everything wrong with it.
 *
 * `publish: true` is the difference between «зберегти чернетку» and
 * «опублікувати»: a draft may be half-filled, a published banner may not — it
 * must have a title, a page, a place and a picture, and its paid window must not
 * already be over.
 *
 * Returns `{ ok, errors, warnings, value }`; `errors` is keyed by field name, so
 * a form can put each message under its own input.
 */
export function validateBannerDraft(input = {}, options = {}) {
  const {
    slots = [],
    now = Date.now(),
    settings = DEFAULT_FORM_SETTINGS,
    publish = false,
    // The banners already on the site, and which of them is being saved: a save
    // into a place that is taken must say so (see «Two banners, one place»).
    siblings = [],
    selfId = '',
  } = options
  const row = input || {}
  const errors = {}
  const warnings = {}

  const title = text(row.title)
  if (!title) errors.title = 'Назва банера обов’язкова.'
  else if (title.length < 2) errors.title = 'Назва надто коротка — хоча б 2 символи.'

  const pageType = text(row.pageType)
  if (!pageType) errors.pageType = 'Оберіть сторінку розміщення.'
  else if (!isKnownPageType(pageType)) errors.pageType = 'Невідомий тип сторінки.'

  const pageId = text(row.pageId)
  if (!pageId) errors.pageId = 'Оберіть сторінку розміщення.'

  const slotKey = text(row.slotKey)
  const slot = (Array.isArray(slots) ? slots : []).find(
    (candidate) => candidate && (candidate.key === slotKey || candidate.id === slotKey)
  )
  if (!slotKey) errors.slotKey = 'Оберіть рекламне місце.'
  else if (Array.isArray(slots) && slots.length && !slot) {
    errors.slotKey = 'Такого рекламного місця немає на сайті.'
  } else if (slot && pageType) {
    const kinds = Array.isArray(slot.pageTypes) ? slot.pageTypes : [slot.pageType].filter(Boolean)
    if (!kinds.includes('global') && !kinds.includes(pageType)) {
      errors.slotKey = 'Це місце не стоїть на вибраній сторінці — оберіть інше.'
    }
    if (slot.status === 'disabled') {
      warnings.slotKey = 'Місце вимкнене в панелі — банер з’явиться на сайті після його ввімкнення.'
    }
  }

  // ── The place owns the size ───────────────────────────────────────────────
  //
  // A banner has no size of its own: the strip it stands in does, and the form
  // only PRINTS that size. So a place whose own numbers were never set is not a
  // place a picture can be published into — the numbers on screen would be the
  // layout's default, and the page would draw the creative at a width it never
  // reserved. Setting them is one field away in «Місця розміщення», and both
  // sentences below say exactly that instead of leaving the owner with a red
  // frame and no idea where the number lives.
  //
  // A draft is still allowed: a half-filled banner is what a draft is for, and
  // the note tells the owner what to fix before publishing.
  if (slot) {
    const placeSize = slotSizeOf(slot)
    const missing = !Number(placeSize?.width) || !Number(placeSize?.height)
    if (missing) {
      errors.size =
        'Для цього рекламного місця не задано розмір банера. Задайте ширину й висоту у вкладці «Місця розміщення» — у картці банера розмір не вводиться.'
    } else if (!slotSizeIsSet(slot)) {
      const sentence = `Власний розмір цього місця не задано — показано типовий розмір макета сторінки, ${placeSize.width} × ${placeSize.height} px. Задайте його у вкладці «Місця розміщення».`
      if (publish) errors.size = `${sentence} Без цього банер не опублікується.`
      else warnings.size = sentence
    }
  }

  // ── Two banners, one place ────────────────────────────────────────────────
  //
  // The place draws one banner. A publish that lands beside another advertiser's
  // strip would take the money and show nothing, so the save says it out loud —
  // unless the strip standing there is this very banner, which is the normal
  // case of editing a running advert.
  if (publish && slotKey) {
    const key = text(selfId) || text(row.id)
    const mine = key ? (Array.isArray(siblings) ? siblings : []).find((one) => String(one?.id) === key) : null
    const holder = placeHolder({ ...row, slotKey }, siblings, { now, selfId: key })
    const alreadyDrawn = Boolean(mine) && isBannerLive(mine, now) && Boolean(holder) && bannerOutranks(mine, holder)
    if (holder && !alreadyDrawn) {
      warnings.slotKey = [warnings.slotKey, placeTakenMessage(holder)].filter(Boolean).join(' ')
    }
  }

  const imageUrl = text(row.imageUrl)
  if (publish && !imageUrl) errors.imageUrl = 'Для публікації потрібне зображення банера.'
  // Where the picture points is part of what a banner IS: a saved address that
  // is neither a file this site serves nor an addressed picture is a broken
  // frame on the page, so it is refused here — once, for the form and the
  // server alike (see src/lib/bannerImageRules.js).
  if (imageUrl) {
    const referenceProblem = imageRefProblem(imageUrl)
    if (referenceProblem) errors.imageUrl = referenceProblem
  }

  // ── The link a visitor clicks ─────────────────────────────────────────────
  //
  // A banner without an address is a picture: the advertiser pays for a click
  // that can never happen, and the visitor taps a strip and stays where he was.
  // So a PUBLISH needs an address, while a draft may wait for one — and a
  // mistyped address is refused in both cases, because «майже правильна» links
  // are the ones that land on a 404.
  const hrefRaw = text(row.href)
  const linkProblem = hrefProblem(hrefRaw)
  if (linkProblem) errors.href = linkProblem
  else if (publish && !hrefRaw) {
    errors.href = 'Для публікації вкажіть посилання — куди перейде відвідувач після натискання.'
  }

  const price = Number(row.price)
  if (row.price !== '' && row.price != null && !Number.isFinite(price)) {
    errors.price = 'Вартість має бути числом.'
  } else if (Number.isFinite(price) && price < 0) {
    errors.price = 'Вартість не може бути від’ємною.'
  }

  // ── The paid period ───────────────────────────────────────────────────────
  //
  // A banner is sold by length, and the length is what the price list is asked
  // for (src/lib/bannerPricing.js). The form derives it from the two dates, so
  // an empty value is normal — it means «нічого не продано», and the price is
  // settled from the dates instead. What is refused is a number nobody could
  // bill: a fraction of a day, a negative length, or a decade.
  let termDays = 0
  const termRaw = row.termDays
  if (termRaw !== '' && termRaw != null) {
    const parsed = Math.round(Number(termRaw))
    if (!Number.isFinite(parsed)) {
      errors.termDays = 'Строк показу має бути числом днів.'
    } else if (parsed < 0) {
      errors.termDays = 'Строк показу не може бути від’ємним.'
    } else if (parsed > BANNER_TERM_MAX_DAYS) {
      errors.termDays = `Строк показу не може бути довшим за ${BANNER_TERM_MAX_DAYS} днів.`
    } else {
      termDays = parsed
    }
  }

  const start = parseMoment(row.startsAt)
  const end = parseMoment(row.endsAt, { end: true })
  if (text(row.startsAt) && !Number.isFinite(start)) errors.startsAt = 'Не вдалося прочитати дату початку.'
  if (text(row.endsAt) && !Number.isFinite(end)) errors.endsAt = 'Не вдалося прочитати дату завершення.'
  if (Number.isFinite(start) && Number.isFinite(end) && end <= start) {
    errors.endsAt = 'Дата завершення має бути пізніше за дату початку.'
  }
  if (publish && Number.isFinite(end) && end < now) {
    errors.endsAt = 'Строк показу вже минув — змініть дату завершення, щоб опублікувати.'
  }

  const width = Number(row.imageWidth) || 0
  const narrowWarning = imageWidthWarning(width, settings)
  if (publish && narrowWarning) warnings.imageUrl = narrowWarning
  const fit = bannerFitWarning({ imageWidth: row.imageWidth, imageHeight: row.imageHeight }, slot)
  if (fit.level === 'warn') warnings.fit = fit.message

  const ok = Object.keys(errors).length === 0
  return {
    ok,
    errors,
    warnings,
    value: {
      title,
      pageId,
      pageType,
      pagePath: text(row.pagePath),
      // The page's own name and the branch it sits in, as the picker printed
      // them. Stored beside the address so the banner can always say WHERE it
      // stands in words a person reads, even if the page list changes later.
      pageLabel: text(row.pageLabel),
      parentCategoryLabel: text(row.parentCategoryLabel),
      slotKey,
      imageUrl,
      imageWidth: width || undefined,
      imageHeight: Number(row.imageHeight) || undefined,
      avgColor: text(row.avgColor),
      href: bannerHref(hrefRaw),
      price: Number.isFinite(price) && price > 0 ? price : 0,
      // The period the price is asked for. `0` means «looking at the dates
      // instead» — the pricing module derives it from the two moments then.
      termDays,
      startsAt: normalizeMomentInput(row.startsAt),
      endsAt: normalizeMomentInput(row.endsAt),
      sortOrder: Number(row.sortOrder) || 0,
      note: text(row.note),
    },
  }
}

/** A date as the database keeps it: an ISO instant, or an empty string. */
export function normalizeMomentInput(value) {
  const ms = parseMoment(value)
  return Number.isFinite(ms) ? new Date(ms).toISOString() : ''
}

// ── Lifecycle actions ──────────────────────────────────────────────────────

/**
 * The four moves the owner has. Each one is a decision, never a deletion: the
 * row keeps its picture, its price and its history, and can always come back.
 */
export const BANNER_ACTIONS = [
  {
    id: 'prepare',
    label: 'Перевірити готовність',
    tone: 'neutral',
    hint: 'Перевіряє всі умови публікації й записує стан «Готовий до публікації». На сайті банер ще не з’являється.',
  },
  {
    id: 'publish',
    label: 'Опублікувати',
    tone: 'gold',
    hint: 'Банер з’явиться на сайті — одразу або з дати початку, якщо вона в майбутньому.',
  },
  { id: 'pause', label: 'Призупинити', tone: 'warn', hint: 'Зняти з показу, не втрачаючи нічого.' },
  { id: 'resume', label: 'Відновити', tone: 'buy', hint: 'Повернути банер на сайт у межах його строку.' },
  {
    id: 'unpublish',
    label: 'Зняти з публікації',
    tone: 'danger',
    hint: 'Банер більше не показується. Дані та історія лишаються.',
  },
]

export const bannerActionLabel = (action) =>
  BANNER_ACTIONS.find((item) => item.id === text(action))?.label || text(action)

/**
 * Which moves make sense for the banner as it stands — what a row's buttons show.
 *
 * `derivedStatus` is optional and is the state the CALLER already derived — the
 * paid-aware one from src/lib/bannerLifecycle.js (`bannerListLiveStatus`). The
 * panel passes it so a campaign whose paid period ran out is offered «повторити
 * публікацію» rather than «призупинити» something that is not running; a caller
 * that passes nothing gets the dates-only answer this function has always given.
 *
 * AN ARCHIVED BANNER HAS NO MOVES. It is on no page, so «оприлюднити» about it
 * would be a lie and «призупинити» would be a move on nothing; the row offers
 * «повернути з архіву» instead (see `bannerRowSafeActions` in the panel).
 */
export function bannerAvailableActions(raw = {}, now = Date.now(), derivedStatus = '') {
  if (bannerIsArchived(raw)) return []
  const status = text(derivedStatus) || bannerStatus(raw, now)
  // A draft may be CHECKED before it is shown: «позначити готовим» runs the gate
  // and writes the verdict into the row, without putting anything on the site.
  if (status === BANNER_STATUS.DRAFT) return ['prepare', 'publish']
  // Ready is the state the gate produced — the only move left is the owner's.
  if (status === BANNER_STATUS.READY) return ['publish']
  if (status === BANNER_STATUS.PAUSED) return ['resume', 'unpublish']
  if (status === BANNER_STATUS.UNPUBLISHED) return ['publish']
  if (status === BANNER_STATUS.EXPIRED) return ['publish', 'unpublish']
  return ['pause', 'unpublish']
}

/**
 * A move applied to a row → the patch to store, or the reason it cannot happen.
 *
 * The patch carries BOTH the intent and the legacy `enabled` switch, because the
 * storefront still reads the switch: one decision, written where both layers
 * look for it, so the two can never disagree.
 */
export function bannerActionPatch(raw = {}, action, { now = Date.now() } = {}) {
  const row = raw || {}
  const id = text(action)
  const status = bannerStatus(row, now)
  const moment = new Date(now).toISOString()

  // ── «Готовий до публікації» ────────────────────────────────────────────
  //
  // The gate's verdict, written down. It is a state of the ROW and not of the
  // site: the legacy switch stays off, so a banner that passed every check is
  // still nowhere near a page until somebody presses «Опублікувати». What it
  // buys the owner is time — the check is done, the record says when, and the
  // publication itself is one click that can no longer fail.
  if (id === 'prepare') {
    return {
      patch: {
        status: BANNER_INTENT.READY,
        enabled: false,
        preparedAt: moment,
        updatedAt: moment,
      },
      from: status,
      to: BANNER_STATUS.READY,
    }
  }

  if (id === 'publish' || id === 'resume') {
    if (!text(row.imageUrl)) {
      return { error: 'Спочатку завантажте зображення банера — без нього публікувати нічого.' }
    }
    const end = parseMoment(row.endsAt, { end: true })
    if (Number.isFinite(end) && end < now) {
      return { error: 'Строк показу вже минув — поставте нову дату завершення й повторіть.' }
    }
    return {
      patch: {
        status: BANNER_INTENT.PUBLISHED,
        enabled: true,
        publishedAt: text(row.publishedAt) || moment,
        updatedAt: moment,
      },
      from: status,
      to: bannerStatus({ ...row, status: BANNER_INTENT.PUBLISHED, enabled: true }, now),
    }
  }

  if (id === 'pause') {
    return {
      patch: { status: BANNER_INTENT.PAUSED, enabled: false, pausedAt: moment, updatedAt: moment },
      from: status,
      to: BANNER_STATUS.PAUSED,
    }
  }

  if (id === 'unpublish') {
    return {
      patch: {
        status: BANNER_INTENT.UNPUBLISHED,
        enabled: false,
        unpublishedAt: moment,
        updatedAt: moment,
      },
      from: status,
      to: BANNER_STATUS.UNPUBLISHED,
    }
  }

  return { error: 'Невідома дія з банером.' }
}

// ── Putting a banner away: the archive ─────────────────────────────────────
//
// A banner is money. Somebody paid for it, its picture is an invoice of its own,
// and its history is the answer to «коли ви його зняли?» years later — so the
// panel must be able to tidy its list WITHOUT destroying that record.
//
// Two ways out, decided by what the banner already did:
//
//   «Архівувати»  always possible. The row leaves the working list and the site
//                 and keeps everything: picture, price, period, history. It is
//                 one click back (`restore`) and it is never drawn on a page
//                 while it is in the archive (`isBannerLive`).
//   «Видалити»    only for a banner that never left the drafts — no paid period,
//                 no order, nothing in the history but its own creation. Those
//                 rows carry no financial record, so removing them loses
//                 nothing.
//
// Anything else is REFUSED for deletion (by the server, not just by a hidden
// button): a banner that once stood on a page is archived instead.

/** The list status of a row: «archived» wins over the six states of the clock. */
export const ARCHIVED_STATUS = 'archived'

/** True when the banner sits in the archive. */
export function bannerIsArchived(raw = {}) {
  return Boolean(text(raw?.archivedAt))
}

/**
 * The word a LIST prints for a row: the archive, or the six states the
 * storefront and the panel share. Everything that counts, filters or sorts a
 * list asks this, so an archived row can never be counted as «Активний».
 */
export function bannerListStatus(raw = {}, now = Date.now()) {
  return bannerIsArchived(raw) ? ARCHIVED_STATUS : bannerStatus(raw, now)
}

/** «В архіві» — the seventh word of the list (the storefront has six). */
export const BANNER_ARCHIVE_META = {
  id: ARCHIVED_STATUS,
  label: 'В архіві',
  tone: 'neutral',
  hint: 'Прибрано зі списку й з сайту. Дані, зображення, оплати та історія збережені.',
}

/** Put a banner away. The owner's decision, not a deletion. */
export function bannerArchivePatch(raw = {}, { now = Date.now() } = {}) {
  const row = raw || {}
  if (bannerIsArchived(row)) return { error: 'Банер уже в архіві.' }
  const moment = new Date(now).toISOString()
  return {
    patch: {
      archivedAt: moment,
      // The owner's decision is WRITTEN DOWN beside the archive, because the
      // switch below erases it: `enabled: false` reads back as «на паузі», so
      // without this the archive could never be undone into the right state.
      archivedIntent: bannerIntent(row),
      // The legacy switch is written too, so a storefront that still reads only
      // `enabled` stops drawing the row the very moment it is archived.
      enabled: false,
      updatedAt: moment,
    },
    from: bannerStatus(row, now),
    to: ARCHIVED_STATUS,
  }
}

/** Take a banner back out of the archive — into the state it had when put away. */
export function bannerRestorePatch(raw = {}, { now = Date.now() } = {}) {
  const row = raw || {}
  if (!bannerIsArchived(row)) return { error: 'Банер не в архіві.' }
  const moment = new Date(now).toISOString()
  // Archiving switched the legacy `enabled` off, so it cannot be the source of
  // truth here: what the owner decided before the archive was stored in
  // `archivedIntent`, and the switch is written to agree with it again — a
  // published banner comes back on the site, a draft comes back as a draft.
  const intent = text(row.archivedIntent) || bannerIntent({ ...row, enabled: true })
  const published = intent === BANNER_INTENT.PUBLISHED
  const next = { ...row, archivedAt: '', archivedIntent: '', enabled: published }
  return {
    patch: { archivedAt: '', archivedIntent: '', enabled: published, updatedAt: moment },
    from: ARCHIVED_STATUS,
    to: bannerStatus(next, now),
  }
}

/**
 * May this banner be removed for good?
 *
 * Only a banner that never became anything: still a draft, never published,
 * never sold (no order behind it) and with no history beyond the line that says
 * it was created. Everything else is archived — the picture, the price and the
 * story stay, which is what an advertiser's question years later needs.
 */
export function bannerDeleteAllowed(raw = {}, { historyCount = 0 } = {}) {
  const row = raw || {}
  if (bannerIntent(row) !== BANNER_INTENT.DRAFT) return false
  if (text(row.orderId) || text(row.paymentId) || text(row.bannerOrderId)) return false
  if (text(row.publishedAt) || text(row.pausedAt) || text(row.unpublishedAt)) return false
  return Number(historyCount) <= 1
}

/** One sentence explaining why a banner may not be deleted. */
export function bannerDeleteRefusal(raw = {}, { historyCount = 0 } = {}) {
  const row = raw || {}
  if (text(row.orderId) || text(row.paymentId) || text(row.bannerOrderId)) {
    return 'За банером стоїть оплачене замовлення — видаляти його не можна. Приберіть його в архів: дані, оплата й історія лишаться.'
  }
  if (text(row.publishedAt) || text(row.pausedAt) || text(row.unpublishedAt)) {
    return 'Банер уже стояв на сайті — його історія потрібна. Приберіть його в архів замість видалення.'
  }
  if (Number(historyCount) > 1) {
    return 'У банера вже є історія змін — видаляти її не можна. Приберіть банер в архів: він зникне зі списку й з сайту, а записи лишаться.'
  }
  return ''
}

// ── The stored row ─────────────────────────────────────────────────────────

/**
 * Validated form values → the row db.json keeps.
 *
 * `id` and `createdAt` are the server's business; everything else is the
 * validated value plus the intent the form asked for.
 */
export function buildBannerRow(values = {}, options = {}) {
  const { id = '', createdAt = '', publish = false, now = Date.now() } = options
  const moment = new Date(now).toISOString()
  const intent = publish ? BANNER_INTENT.PUBLISHED : BANNER_INTENT.DRAFT
  const row = {
    ...values,
    status: intent,
    enabled: publish,
    updatedAt: moment,
  }
  if (id) row.id = id
  row.createdAt = createdAt || moment
  if (publish) row.publishedAt = moment
  return row
}

// ── The history ────────────────────────────────────────────────────────────

/** The part of a banner worth remembering: what it was when it changed. */
export function bannerSnapshot(row = {}) {
  const banner = row || {}
  return {
    title: text(banner.title),
    pageId: text(banner.pageId),
    pageType: text(banner.pageType),
    pagePath: text(banner.pagePath),
    // Kept in the snapshot so a history line can be read years later without
    // re-deriving the page from a catalogue that has since been reorganised.
    pageLabel: text(banner.pageLabel),
    parentCategoryLabel: text(banner.parentCategoryLabel),
    slotKey: text(banner.slotKey || banner.slot),
    imageUrl: text(banner.imageUrl),
    href: text(banner.href),
    price: Number(banner.price) || 0,
    // The money as the price list settled it, kept in the snapshot so a history
    // line says WHICH tariff produced an amount and whether a campaign was on.
    priceBase: Number(banner.priceBase) || 0,
    priceFinal: Number(banner.priceFinal) || Number(banner.price) || 0,
    priceSource: text(banner.priceSource),
    termDays: Number(banner.termDays) || 0,
    startsAt: text(banner.startsAt),
    endsAt: text(banner.endsAt),
    status: text(banner.status),
    enabled: banner.enabled !== false,
  }
}

/**
 * The fields that really changed between two versions of a banner, as
 * `{ field, label, from, to }` — an empty list is a save that changed nothing,
 * and the history says so instead of pretending there was an edit.
 */
export function bannerChanges(before = {}, after = {}, fields = BANNER_HISTORY_FIELDS) {
  const from = bannerSnapshot(before)
  const to = bannerSnapshot(after)
  const list = []
  fields.forEach((field) => {
    const beforeValue = field in from ? from[field] : before?.[field]
    const afterValue = field in to ? to[field] : after?.[field]
    if (sameValue(beforeValue, afterValue)) return
    list.push({
      field,
      label: BANNER_FIELD_LABELS[field] || field,
      from: beforeValue ?? '',
      to: afterValue ?? '',
    })
  })
  return list
}

function sameValue(a, b) {
  const normalize = (value) => {
    if (value == null) return ''
    if (typeof value === 'number') return String(value)
    if (typeof value === 'boolean') return value ? 'true' : 'false'
    return String(value).trim()
  }
  return normalize(a) === normalize(b)
}

/**
 * One line of a banner's history.
 *
 * `snapshot` is the banner as it became, so the story can be read years later
 * without joining a dozen rows that may since have changed.
 */
export function bannerHistoryEntry(options = {}) {
  const {
    bannerId = '',
    action = '',
    by = 'admin',
    at = Date.now(),
    changes = [],
    snapshot = {},
    note = '',
    fromStatus = '',
    toStatus = '',
  } = options
  const moment = new Date(at).toISOString()
  return {
    id: `${text(bannerId) || 'banner'}-${moment}-${Math.random().toString(36).slice(2, 8)}`,
    bannerId: text(bannerId),
    action: text(action),
    label: historyLabel(action, { fromStatus, toStatus }),
    at: moment,
    by: text(by) || 'admin',
    note: text(note),
    changes: Array.isArray(changes) ? changes : [],
    snapshot,
    fromStatus: text(fromStatus),
    toStatus: text(toStatus),
  }
}

/** «Опубліковано» · «Змінено» · «Знято з публікації» — the word in the history. */
export function historyLabel(action, { fromStatus = '', toStatus = '' } = {}) {
  const key = text(action)
  if (key === 'created') return 'Створено'
  if (key === 'updated') return 'Змінено'
  if (key === 'prepare' || key === 'ready') return 'Готовий до публікації'
  if (key === 'publish') {
    return toStatus === BANNER_STATUS.SCHEDULED ? 'Заплановано показ' : 'Опубліковано'
  }
  if (key === 'pause') return 'Призупинено'
  if (key === 'resume') return 'Відновлено'
  if (key === 'unpublish') return 'Знято з публікації'
  if (key === 'archive') return 'Прибрано в архів'
  if (key === 'restore') return 'Повернуто з архіву'
  if (key === 'expired') return 'Строк показу минув'
  // The clock's own two lines (part 7.4). They are written by the background
  // scheduler (src/lib/bannerLifecycle.js) with the author «Автоматика», so the
  // owner can tell a move he made from one the dates made for him.
  if (key === 'activated') return 'Показ розпочато'
  if (key === 'image') return 'Змінено зображення'
  return fromStatus && toStatus ? `Статус: ${fromStatus} → ${toStatus}` : 'Змінено'
}

/** The newest entries first — what a history dialog prints. */
export function sortHistory(entries = []) {
  return [...(Array.isArray(entries) ? entries : [])].sort(
    (a, b) => parseMoment(b?.at) - parseMoment(a?.at)
  )
}

// ── Small helpers ──────────────────────────────────────────────────────────

function text(value) {
  return value == null ? '' : String(value).trim()
}

function positiveNumber(value, fallback) {
  const number = Number(value)
  return Number.isFinite(number) && number > 0 ? number : fallback
}

export default bannerStatus
