// ── THE CLOCK OWNS THE CAMPAIGN — one derivation, one scheduler, no surprises ─
//
// A banner is a paid period, and the period runs whether or not anyone opens the
// panel:
//
//   «запланований»  the date has not come yet — nothing of it is on the site;
//   «активний»      the date has come, the money is confirmed, the strip runs;
//   «строк минув»   the date has gone — the strip leaves the page by itself.
//
// BEFORE THIS MODULE the words above were already derived (`bannerStatus()` in
// src/lib/bannerSchedule.js), so the site was correct the moment a page was
// reloaded. What was missing was the RECORD and the PUSH:
//
//   • nobody wrote «показ розпочато» into the history at 09:00 — only the owner
//     opening the panel wrote «строк минув», and only if he opened it;
//   • nothing ran without a request, so an advert could begin and end while the
//     server was busy and no line of the journal would say so;
//   • a window that passed during a restart was never noticed at all.
//
// So this module adds the two things that were missing — a DERIVATION that is
// safe across a restart, and a PLAN of the transitions that derivation implies —
// and adds them without a second definition of «live». Every verdict is still
// `bannerStatus()`, `isBannerLive()`, `bannerPaymentVerdict()` and `publishGate()`;
// what is new here is only WHEN they are asked and what is written down.
//
// ── WHY A PLAN AND NOT A WRITE ─────────────────────────────────────────────
//
// `planBannerTransitions(db, { now })` reads the database and answers with the
// list of things that must be recorded — it writes nothing. Whoever holds the
// write lock applies it (`applyBannerTransitions`). That is what makes the same
// code usable from three places without three behaviours:
//
//   the background tick   server-banner-lifecycle.js, every minute, no admin;
//   the boot catch-up     the same tick, run once at start-up;
//   the panel's sweep     /api/banner-form/sweep, still one click away.
//
// ── IDEMPOTENT BY CONSTRUCTION ─────────────────────────────────────────────
//
// Two markers live in `banner.lifecycle` and nothing else decides whether a
// transition already happened:
//
//   lifecycle.activatedFor   the window's START the activation was recorded for
//   lifecycle.completedFor   the window's END the completion was recorded for
//
// Both are the ISO instant of the moment they describe, so editing either date
// changes the key and the transition becomes due again — which is exactly what
// the brief asks for («пересчитай момент активации и завершения»). A tick that
// runs twice, a tick that overlaps a restart, a manual tick on top of the
// automatic one: the second one finds the marker and writes nothing. No counter
// to drift, no «in progress» flag to leak, nothing to clean up after a crash.
//
// ── THE WINDOW IS KYIV'S, NOT THE CONTAINER'S ──────────────────────────────
//
// «з 1 грудня 09:00» is a wall clock in Ukraine. A server in a UTC container
// that read the text with `new Date(...)` would start the campaign two hours
// early in winter and three in summer. Every moment is therefore read through
// `kyivLocalToIso()` (src/lib/adPromotions.js — the project's one Kyiv clock,
// which asks the platform's time-zone data, so the two clock changes a year are
// handled and not hardcoded). Values that already carry a zone (`…Z`, `+02:00` —
// what the form writes) are absolute and pass through untouched.
//
// ── WHAT IS NOT HERE ───────────────────────────────────────────────────────
//
// No price, no tariff, no payment confirmation, no VIP/ТОП. Activation is
// REFUSED for an unpaid banner, never granted on its behalf: this module reads
// the payment verdict of the existing pipeline and can only say «no». Confirm
// money — that is the owner's click, and it stays his.
//
// Pure: no fetch, no Express, no React. `db.json` is passed in, and the one
// function that mutates it (`applyBannerTransitions`) says so in its name.

import {
  ARCHIVED_STATUS,
  BANNER_COLLECTION,
  BANNER_HISTORY_COLLECTION,
  BANNER_INTENT,
  BANNER_STATUS,
  bannerHistoryEntry,
  bannerIntent,
  bannerIsArchived,
  bannerSnapshot,
  bannerStatus,
  bannerStatusLabel,
  formSettings,
  scheduleLabel,
} from './bannerSchedule.js'
// The payment half is the SAME verdict the storefront asks before it draws a
// strip — «оплачено» is not re-decided here, only read. It lives in its own
// module (src/lib/bannerPayment.js) so this file and the public resolution can
// both read it without importing each other.
import { bannerPaymentVerdict } from './bannerPayment.js'
// The 7.1 readiness gate: a banner may only be ACTIVATED if it could have been
// published. Nothing is re-checked by hand below.
import { publishGate } from './bannerPublishGate.js'
import { buildAdSlotRegistry } from './adSlotRegistry.js'
// The project's single Kyiv clock (DST-safe, read from the platform's tz data).
import { formatKyivDateTime, kyivLocalToIso } from './adPromotions.js'

const text = (value) => (value == null ? '' : String(value).trim())
const listOf = (db, key) => (Array.isArray(db?.[key]) ? db[key] : [])
const num = (value) => {
  const parsed = Math.round(Number(value))
  return Number.isFinite(parsed) ? parsed : 0
}

const DAY_MS = 24 * 60 * 60 * 1000

// ---------------------------------------------------------------------------
// Names
// ---------------------------------------------------------------------------

/** Every moment of the banner programme is read in Ukrainian time. */
export const BANNER_LIFECYCLE_TIMEZONE = 'Europe/Kyiv'

/** How often the background tick asks the clock. A minute is plenty for a day. */
export const BANNER_LIFECYCLE_TICK_MS = 60_000

/** The banners themselves — the only collection whose rows this module patches. */
export const BANNER_LIFECYCLE_BANNERS = BANNER_COLLECTION

/** Who signs a line the clock wrote. The panel signs with the admin's own name. */
export const SYSTEM_ACTOR = 'Автоматика'

/** Where the last run is kept, so a restart can still say when it last looked. */
export const BANNER_SCHEDULER_COLLECTION = 'bannerScheduler'
export const BANNER_SCHEDULER_ID = 'bannerScheduler'

/** The ring of recorded ticks — the last few runs, never a growing log. */
export const BANNER_TICKS_COLLECTION = 'bannerScheduleTicks'
export const BANNER_TICK_LIMIT = 40

/** How much of a banner's journal is kept, unless the form settings say less. */
export const BANNER_HISTORY_LIMIT = 500
export const BANNER_HISTORY_TOTAL_LIMIT = 5000

/** The two things the clock can do to a banner on its own. */
export const LIFECYCLE_TRANSITIONS = {
  ACTIVATE: 'activate',
  COMPLETE: 'complete',
}

/** «Показ розпочато» / «Строк показу завершено» — the words a history line uses. */
export const LIFECYCLE_TRANSITION_LABELS = {
  activate: 'Показ розпочато автоматично',
  complete: 'Строк показу минув',
}

/** Why a banner was NOT started — printed by the card, never stored. */
export const LIFECYCLE_SKIP_LABELS = {
  'owner-decision': 'Показ вимкнено власником — автоматика його не вмикає.',
  'bad-dates': 'У строку показу неможливо прочитати дату — банер не запускається, доки дати не виправлені.',
  'inverted-dates': 'Дата завершення раніше за дату початку — виправте строк показу.',
  gate: 'Банер не пройшов перевірку готовності до публікації.',
  payment: 'Оплату не підтверджено — банер не запускається.',
  'paid-window': 'Оплачений строк уже вичерпано — банер не виходить за його межі.',
  'not-yet': 'Дата початку ще не настала.',
}

// ---------------------------------------------------------------------------
// Kyiv time
// ---------------------------------------------------------------------------

/** A stored value that carries its own zone (`…Z`, `+02:00`) is absolute. */
const CARRIES_ZONE = /(?:Z|[+-]\d{2}:?\d{2})$/i

/** «2026-12-01» → «2026-12-02» — the calendar next day, no arithmetic on hours. */
function nextCalendarDay(day) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day)
  if (!match) return ''
  const moved = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + 1))
  const pad = (number) => String(number).padStart(2, '0')
  return `${moved.getUTCFullYear()}-${pad(moved.getUTCMonth() + 1)}-${pad(moved.getUTCDate())}`
}

/** Midnight in Kyiv on a calendar day, as milliseconds, or NaN. */
function kyivDayStartMs(day) {
  const iso = kyivLocalToIso(`${day}T00:00`)
  const ms = iso ? Date.parse(iso) : NaN
  return Number.isFinite(ms) ? ms : NaN
}

/**
 * A stored moment as milliseconds, read in Ukrainian time.
 *
 * Accepts everything the panel and the database hold:
 *   '2026-12-01T09:30:00.000Z'   an absolute instant — taken as it is;
 *   '2026-12-01T09:30'           a wall clock in Kyiv (what a legacy row has);
 *   '2026-12-01'                 a Kyiv calendar day — its start, or with
 *                                `end: true` its very last millisecond, so a
 *                                period that ends «01.12» covers the whole day;
 *   a number                     already milliseconds.
 *
 * NaN means «no readable date», and every caller treats it as «no date» rather
 * than inventing «now» — an empty window is open-ended, a broken one is refused.
 */
export function kyivMomentMs(value, { end = false } = {}) {
  if (value == null || value === '') return NaN
  if (typeof value === 'number') return Number.isFinite(value) ? value : NaN
  const raw = String(value).trim()
  if (!raw) return NaN

  const dayOnly = /^(\d{4}-\d{2}-\d{2})$/.exec(raw)
  if (dayOnly) {
    const start = kyivDayStartMs(dayOnly[1])
    if (!Number.isFinite(start)) return NaN
    if (!end) return start
    const after = kyivDayStartMs(nextCalendarDay(dayOnly[1]))
    return Number.isFinite(after) ? after - 1 : start + DAY_MS - 1
  }

  if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2})?$/.test(raw)) {
    const iso = kyivLocalToIso(raw)
    return iso ? Date.parse(iso) : NaN
  }

  const ms = Date.parse(raw)
  return Number.isFinite(ms) ? ms : NaN
}

/** Any moment → an ISO instant, read in Kyiv when it carries no zone. */
export function kyivIso(value, { end = false } = {}) {
  const ms = kyivMomentMs(value, { end })
  return Number.isFinite(ms) ? new Date(ms).toISOString() : ''
}

/** «01 груд. 2026, 09:30» — one moment, as every screen of the project prints it. */
export const lifecycleMomentLabel = (value) => formatKyivDateTime(value) || '—'

// ---------------------------------------------------------------------------
// The window of one banner
// ---------------------------------------------------------------------------

/**
 * When this banner runs, in milliseconds the whole project agrees on.
 *
 * `startKey` / `endKey` are the IDENTITY of the two boundaries: an ISO instant,
 * `'open'` for «без дати початку» and `''` for «без дати завершення». The
 * lifecycle markers compare against them, so an edit to either date is detected
 * without a second field to keep in step.
 */
export function bannerWindow(row = {}) {
  const startsAt = text(row?.startsAt)
  const endsAt = text(row?.endsAt)
  const startMs = kyivMomentMs(startsAt)
  const endMs = kyivMomentMs(endsAt, { end: true })
  const hasStart = Number.isFinite(startMs)
  const hasEnd = Number.isFinite(endMs)
  return {
    startsAt,
    endsAt,
    startMs: hasStart ? startMs : NaN,
    endMs: hasEnd ? endMs : NaN,
    hasStart,
    hasEnd,
    startKey: hasStart ? new Date(startMs).toISOString() : 'open',
    endKey: hasEnd ? new Date(endMs).toISOString() : '',
    // A date that is PRESENT but unreadable is a broken window, not an open one.
    broken: (Boolean(startsAt) && !hasStart) || (Boolean(endsAt) && !hasEnd),
    inverted: hasStart && hasEnd && endMs <= startMs,
  }
}

/**
 * The row with its zone-less dates turned into absolute instants.
 *
 * Only legacy rows can hold «2026-12-01T10:00». Converging such a value to the
 * instant it was always meant to be — Kyiv's 10:00 — is what lets the very same
 * `bannerStatus()` answer identically on the panel (a Kyiv browser) and on the
 * server (a UTC container). Every value the form writes already carries a zone,
 * so for a normal row this returns the row unchanged.
 */
export function withKyivWindow(row = {}) {
  const source = row && typeof row === 'object' ? row : {}
  const window = bannerWindow(source)
  if (!window.hasStart && !window.hasEnd) return source
  const next = { ...source }
  if (window.startsAt && !CARRIES_ZONE.test(window.startsAt) && window.hasStart) {
    next.startsAt = new Date(window.startMs).toISOString()
  }
  if (window.endsAt && !CARRIES_ZONE.test(window.endsAt) && window.hasEnd) {
    next.endsAt = new Date(window.endMs).toISOString()
  }
  return next
}

// ---------------------------------------------------------------------------
// The paid window
// ---------------------------------------------------------------------------

/**
 * The window the money actually bought, when the banner names an order.
 *
 * A placement may not run longer than it was paid for, so when the order behind
 * the banner carries its own two dates they CLAMP the banner's window. A banner
 * made in the panel names no order and has no clamp — its period is what the
 * price list sold, and that is the row itself.
 */
export function bannerPaidWindow(row = {}, { orders = [], adOrders = [] } = {}) {
  const verdict = bannerPaymentVerdict(row, { orders, adOrders })
  const order = verdict.order
  if (!order) return null
  const startMs = kyivMomentMs(order.startsAt)
  const endMs = kyivMomentMs(order.endsAt, { end: true })
  if (!Number.isFinite(startMs) && !Number.isFinite(endMs)) return null
  return {
    orderId: text(order.id),
    orderNumber: text(order.orderNumber || order.number),
    paid: verdict.state === 'paid',
    startMs: Number.isFinite(startMs) ? startMs : NaN,
    endMs: Number.isFinite(endMs) ? endMs : NaN,
  }
}

/**
 * The window a banner really runs in: its own dates, tightened by the paid ones.
 *
 * The clamp applies ONLY to a confirmed payment. An unpaid order has dates too,
 * and using them to decide when an unpaid advert may run would be reading the
 * paperwork backwards.
 */
export function effectiveBannerWindow(window, paid = null) {
  const strict = paid && paid.paid === true ? paid : null
  const startCandidates = [window.hasStart ? window.startMs : NaN, strict && Number.isFinite(strict.startMs) ? strict.startMs : NaN].filter((ms) => Number.isFinite(ms))
  const endCandidates = [window.hasEnd ? window.endMs : NaN, strict && Number.isFinite(strict.endMs) ? strict.endMs : NaN].filter((ms) => Number.isFinite(ms))
  const startMs = startCandidates.length ? Math.max(...startCandidates) : NaN
  const endMs = endCandidates.length ? Math.min(...endCandidates) : NaN
  const clampedByPaid =
    Boolean(strict) &&
    ((Number.isFinite(strict.endMs) && window.hasEnd && strict.endMs < window.endMs) ||
      (!window.hasEnd && Number.isFinite(strict.endMs)))
  // ── THE OTHER END OF THE SAME CLAMP ────────────────────────────────────
  //
  // A period typed from LAST Monday does not run before the money that bought it
  // begins. Editing a start backwards is therefore exactly as harmless as
  // editing an end forwards — and the owner deserves to be told, because the
  // sentence is a different one: «показ почнеться не раніше …», not «показ
  // зупиниться …». Reported separately so neither sentence has to guess which
  // end of the window it is talking about.
  const clampedStartByPaid =
    Boolean(strict) &&
    ((Number.isFinite(strict.startMs) && window.hasStart && strict.startMs > window.startMs) ||
      (!window.hasStart && Number.isFinite(strict.startMs)))
  return {
    startMs,
    endMs,
    hasStart: Number.isFinite(startMs),
    hasEnd: Number.isFinite(endMs),
    startKey: Number.isFinite(startMs) ? new Date(startMs).toISOString() : 'open',
    endKey: Number.isFinite(endMs) ? new Date(endMs).toISOString() : '',
    clampedByPaid,
    clampedStartByPaid,
  }
}

/**
 * The two moments a banner REALLY runs between, as text — for a journal line or
 * a sentence under a form.
 *
 * A window with no dates is open-ended, and this says so in words instead of
 * printing an empty string where a date should be: «без дати початку — без дати
 * завершення» is a fact, `— · —` is a hole.
 */
export function windowText(startMs, endMs) {
  const from = Number.isFinite(startMs) ? formatKyivDateTime(startMs) : 'без дати початку'
  const to = Number.isFinite(endMs) ? formatKyivDateTime(endMs) : 'без дати завершення'
  return `${from} — ${to}`
}

/**
 * The paid window as a plain fact — and the one place a CLIENT screen can get it.
 *
 * On the server the dates come from the billing rows, which a visitor's browser
 * has no business reading. So the panel hands the derived fact back with the row
 * (`lifecycle.paidWindow`, written by `bannerLifecycleView`), and a screen
 * derives the very same status with the very same rule instead of re-implementing
 * the clamp. A row with no stamp and no billing rows simply has no clamp — which
 * is exactly what a banner made in the panel has always been.
 */
export function paidWindowOf(row = {}, options = {}) {
  const source = row && typeof row === 'object' ? row : {}
  const { orders, adOrders } = options || {}
  if (Array.isArray(orders) || Array.isArray(adOrders)) {
    return bannerPaidWindow(source, { orders: orders || [], adOrders: adOrders || [] })
  }
  const stamped = source?.lifecycle?.paidWindow
  if (!stamped || typeof stamped !== 'object') return null
  const startMs = Number(stamped.startMs)
  const endMs = Number(stamped.endMs)
  if (!Number.isFinite(startMs) && !Number.isFinite(endMs)) return null
  return {
    orderId: text(stamped.orderId),
    orderNumber: text(stamped.orderNumber),
    paid: stamped.paid === true,
    startMs: Number.isFinite(startMs) ? startMs : NaN,
    endMs: Number.isFinite(endMs) ? endMs : NaN,
    stamped: true,
  }
}

/**
 * One banner's state, answered from the owner's decision and the clock alone.
 *
 * The window is the EFFECTIVE one (the dates tightened by the paid period), so
 * «активний» can never outlive the money that bought it. Shared by the two
 * readers that must never disagree: the storefront (may it be drawn?) and the
 * planner (may it be started, and what must be written down?).
 */
function statusOverWindow({ archived, intent, effective, now }) {
  if (archived) return ARCHIVED_STATUS
  if (intent === BANNER_INTENT.DRAFT) return BANNER_STATUS.DRAFT
  if (intent === BANNER_INTENT.READY) return BANNER_STATUS.READY
  if (intent === BANNER_INTENT.PAUSED) return BANNER_STATUS.PAUSED
  if (intent === BANNER_INTENT.UNPUBLISHED) return BANNER_STATUS.UNPUBLISHED
  if (effective.hasStart && now < effective.startMs) return BANNER_STATUS.SCHEDULED
  if (effective.hasEnd && now > effective.endMs) return BANNER_STATUS.EXPIRED
  return BANNER_STATUS.ACTIVE
}

/**
 * The state of one banner at `now` — the site's question, in one call.
 *
 * Used by the public resolution (`src/lib/bannerVisibility.js`) and by every
 * panel screen that prints a state, so «Активний» in the list, «Активний» in the
 * card and a strip on the page are one answer given once. `options.orders` /
 * `options.adOrders` are passed on the server; on a client the paid window is
 * read from the stamp the server left on the row (see `paidWindowOf`).
 */
export function bannerLiveStatus(row = {}, options = {}) {
  const source = row && typeof row === 'object' ? row : {}
  const now = Number.isFinite(options.now) ? options.now : Date.now()
  return statusOverWindow({
    archived: bannerIsArchived(source),
    intent: bannerIntent(source),
    effective: effectiveBannerWindow(bannerWindow(source), paidWindowOf(source, options)),
    now,
  })
}

/**
 * The word a LIST prints: the archive first, then the clock.
 *
 * One function for the chips, the filters and the row's pill (the panel imports
 * this instead of deriving a second time), so a banner can never be counted in
 * one state and shown in another.
 */
export function bannerListLiveStatus(row = {}, now = Date.now()) {
  const source = row && typeof row === 'object' ? row : {}
  if (bannerIsArchived(source)) return ARCHIVED_STATUS
  return bannerLiveStatus(source, { now })
}

// ---------------------------------------------------------------------------
// What the clock says about one banner
// ---------------------------------------------------------------------------

/**
 * The full picture of one banner **as of `now`** — the answer every screen of
 * the programme prints, and the one the planner decides from.
 *
 * Nothing is written: `activated` / `completed` say what has already been
 * RECORDED, `next` says what the clock will do next, and `effective` is the
 * window the site may really draw in.
 */
export function bannerLifecycle(row = {}, options = {}) {
  const source = row && typeof row === 'object' ? row : {}
  const now = Number.isFinite(options.now) ? options.now : Date.now()
  const archived = bannerIsArchived(source)
  const intent = bannerIntent(source)
  const window = bannerWindow(source)
  const normalized = withKyivWindow(source)
  const paid = paidWindowOf(source, options)
  const effective = effectiveBannerWindow(window, paid)
  // The state the SITE acts on: the owner's decision, then the clock over the
  // EFFECTIVE window (dates tightened by the paid period).
  const status = statusOverWindow({ archived, intent, effective, now })
  // The same question asked of the dates alone. Kept beside it because the card
  // has to be able to say «за датами банер уже мав би йти, але оплачений строк
  // коротший» — a sentence two different numbers are needed for.
  const rowStatus = archived ? ARCHIVED_STATUS : bannerStatus(normalized, now)
  const stored = source.lifecycle && typeof source.lifecycle === 'object' ? source.lifecycle : {}
  const payment = bannerPaymentVerdict(source, {
    orders: options.orders || [],
    adOrders: options.adOrders || [],
  })

  const activatedFor = text(stored.activatedFor)
  const completedFor = text(stored.completedFor)
  // ── THE OLD BOOLEAN, READ CAREFULLY ─────────────────────────────────────
  //
  // Rows written before this module existed carry `expiredRecorded: true` and no
  // marker. Reading it as «any end was recorded» was wrong the moment somebody
  // moved the ending: the flag describes the end the row HAD, so against a new,
  // still-future end it claims a completion that has not happened, and the
  // journal would never record the real one (a banner that ran for two months
  // and finished silently).
  //
  // So the flag is believed only when it can still describe what is stored:
  //   • the row kept `expiredFor` (the ending the line was written for) → it must
  //     equal the ending this row has now;
  //   • it kept nothing → it is believed only while the stored ending really is
  //     in the past, which is the state an expired row is in by definition.
  // An open-ended row never completed anything, so the flag means nothing there.
  const expiredFor = text(source.expiredFor)
  const legacyCompleted =
    !completedFor &&
    source.expiredRecorded === true &&
    (expiredFor
      ? expiredFor === effective.endKey
      : effective.hasEnd && now > effective.endMs)

  const activated = Boolean(activatedFor) && activatedFor === effective.startKey
  const completed = (Boolean(completedFor) && completedFor === effective.endKey) || legacyCompleted

  const next = nextTransitionOf({ status, window, effective, now })

  return {
    id: text(source.id),
    now,
    timezone: BANNER_LIFECYCLE_TIMEZONE,
    archived,
    intent,
    status,
    rowStatus,
    statusLabel: bannerStatusLabel(status),
    schedule: scheduleLabel(source),
    window,
    effective,
    paid,
    payment,
    activated,
    completed,
    // The countdown the card and the list print: when the clock does the next
    // thing, and how long that is from now.
    next,
    remainingMs: next ? next.at - now : NaN,
    last: {
      action: text(stored.lastTransitionAction),
      at: text(stored.lastTransitionAt),
      source: text(stored.derivationSource),
    },
    activatedAt: text(stored.activatedAt),
    completedAt: text(stored.completedAt),
    // A banner the clock can move on its own: published, not archived, with a
    // readable window. Everything else is the owner's decision to make.
    automatic: !archived && intent === BANNER_INTENT.PUBLISHED && !window.broken && !window.inverted,
  }
}

/**
 * The lifecycle of one banner, as a PANEL row can carry it.
 *
 * Plain data only — ISO instants, finished labels, booleans — because this block
 * travels to a React screen (and to the checks) as JSON. Three things it adds to
 * the derivation above:
 *
 *   the countdown     «Далі: показ завершиться 08 груд. 2026, 09:00 · за 3 дні» —
 *                     the same two numbers `nextTransitionOf` decided;
 *   the money         the payment verdict, because activation is REFUSED for an
 *                     unpaid banner and the card must be able to say why;
 *   the paid window   handed back as a FACT (`paidWindow`), so the browser can
 *                     derive the identical status with the identical rule when
 *                     the stored dates are edited in an open form.
 *
 * Nothing here decides anything: it is `bannerLifecycle()` read out loud.
 */
export function bannerLifecycleView(row = {}, options = {}) {
  const source = row && typeof row === 'object' ? row : {}
  const info = bannerLifecycle(source, options)
  const settings = options.settings || null
  const next = info.next && Number.isFinite(info.next.at) ? info.next : null
  const remainingMs = next ? next.at - info.now : NaN
  const labels = LIFECYCLE_TRANSITION_LABELS
  return {
    timezone: info.timezone,
    status: info.status,
    statusLabel: bannerStatusLabel(info.status, settings),
    // The dates alone, without the money — see `bannerLifecycle().rowStatus`.
    rowStatus: info.rowStatus,
    schedule: info.schedule,
    automatic: info.automatic,
    activated: info.activated,
    completed: info.completed,
    activatedAt: info.activatedAt,
    completedAt: info.completedAt,
    next: next
      ? {
          action: next.action,
          at: new Date(next.at).toISOString(),
          label: next.label,
          remainingMs: Math.max(0, remainingMs),
          remainingLabel: remainingLabel(remainingMs),
        }
      : null,
    last: info.last && info.last.action
      ? {
          action: info.last.action,
          label: labels[info.last.action] || '',
          at: info.last.at,
          source: info.last.source,
        }
      : null,
    effective: {
      startsAt: info.effective.hasStart ? new Date(info.effective.startMs).toISOString() : '',
      endsAt: info.effective.hasEnd ? new Date(info.effective.endMs).toISOString() : '',
      hasStart: info.effective.hasStart,
      hasEnd: info.effective.hasEnd,
      clampedByPaid: info.effective.clampedByPaid,
      // Both ends of the same clamp, so a form that edits a date can say which
      // one the money is holding back.
      clampedStartByPaid: info.effective.clampedStartByPaid,
    },
    dates: { broken: info.window.broken, inverted: info.window.inverted },
    payment: {
      state: info.payment.state,
      blocked: info.payment.blocked,
      label: info.payment.label,
      reason: info.payment.reason,
      orderId: info.payment.orderId,
    },
    // The paid window as a fact for the client, never as a rule.
    paidWindow:
      info.paid && (Number.isFinite(info.paid.startMs) || Number.isFinite(info.paid.endMs))
        ? {
            orderId: text(info.paid.orderId),
            orderNumber: text(info.paid.orderNumber),
            paid: info.paid.paid === true,
            startMs: Number.isFinite(info.paid.startMs) ? info.paid.startMs : 0,
            endMs: Number.isFinite(info.paid.endMs) ? info.paid.endMs : 0,
          }
        : null,
  }
}

/** The next thing the clock will do to a banner, or null when nothing is due. */
function nextTransitionOf({ status, window, effective, now }) {  if (status === BANNER_STATUS.SCHEDULED) {
    return {
      action: LIFECYCLE_TRANSITIONS.ACTIVATE,
      at: effective.hasStart ? effective.startMs : NaN,
      label: effective.hasStart ? `Показ почнеться ${formatKyivDateTime(effective.startMs)}` : '',
    }
  }
  if (status === BANNER_STATUS.ACTIVE && effective.hasEnd) {
    return {
      action: LIFECYCLE_TRANSITIONS.COMPLETE,
      at: effective.endMs,
      label: `Показ завершиться ${formatKyivDateTime(effective.endMs)}`,
    }
  }
  return null
}

/** «2 дні» · «3 год 20 хв» · «менше хвилини» — how far away a moment is. */
export function remainingLabel(ms) {
  if (!Number.isFinite(ms)) return ''
  if (ms <= 0) return 'ось-ось'
  const minutes = Math.round(ms / 60000)
  if (minutes < 1) return 'менше хвилини'
  if (minutes < 60) return `${minutes} хв`
  const hours = Math.floor(minutes / 60)
  if (hours < 48) {
    const rest = minutes % 60
    return rest ? `${hours} год ${rest} хв` : `${hours} год`
  }
  return `${Math.floor(hours / 24)} ${plural(Math.floor(hours / 24), 'день', 'дні', 'днів')}`
}

/** Ukrainian plural for a number of things: 1 день · 2 дні · 5 днів. */
export function plural(count, one, few, many) {
  const mod10 = Math.abs(count) % 10
  const mod100 = Math.abs(count) % 100
  if (mod10 === 1 && mod100 !== 11) return one
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few
  return many
}

/**
 * May this banner be started by the clock as it stands?
 *
 * The brief lists the conditions and each one is answered by an existing module:
 * the readiness gate (part 7.1) for the eight facts a publication needs, the
 * payment verdict of the existing pipeline for the money, and the window for the
 * dates. Returns `{ ok, blockers }` — each blocker is one sentence the card can
 * print under «чому не запущено».
 */
export function activationReadiness(row = {}, options = {}) {
  const source = row && typeof row === 'object' ? row : {}
  const {
    slots = [],
    settings = null,
    siblings = [],
    selfId = '',
    imageExists = null,
    orders = [],
    adOrders = [],
    now = Date.now(),
  } = options

  const blockers = []
  const window = bannerWindow(source)
  const paid = bannerPaidWindow(source, { orders, adOrders })
  const effective = effectiveBannerWindow(window, paid)

  if (window.broken) {
    blockers.push({ key: 'dates', label: 'Строк показу', message: LIFECYCLE_SKIP_LABELS['bad-dates'] })
  } else if (window.inverted) {
    blockers.push({ key: 'dates', label: 'Строк показу', message: LIFECYCLE_SKIP_LABELS['inverted-dates'] })
  }

  const gate = publishGate(withKyivWindow(source), {
    slots,
    settings,
    now,
    siblings,
    selfId: text(selfId) || text(source.id),
    imageExists,
  })
  if (!gate.ok) {
    ;(gate.blockers || []).forEach((row) => {
      blockers.push({ key: row.key, label: row.label, message: row.message })
    })
  }

  const payment = bannerPaymentVerdict(source, { orders, adOrders })
  if (payment.blocked) {
    blockers.push({
      key: 'payment',
      label: 'Оплата',
      message: payment.reason || payment.label || LIFECYCLE_SKIP_LABELS.payment,
    })
  }

  // A window clamped by an exhausted payment is over before it began: the money
  // bought a period that has already passed, so there is nothing to activate.
  if (effective.hasEnd && now > effective.endMs) {
    blockers.push({ key: 'paid-window', label: 'Оплачений строк', message: LIFECYCLE_SKIP_LABELS['paid-window'] })
  }

  return { ok: blockers.length === 0, blockers, gate, payment, window, effective, paid }
}

// ---------------------------------------------------------------------------
// The plan: what must be recorded right now
// ---------------------------------------------------------------------------

/**
 * Every transition the clock implies at `now`, and every banner it left alone.
 *
 * Reads `db`, writes nothing. Each transition carries the patch to store, the
 * history line to keep and the reason, so the caller only has to apply them.
 *
 * The order of the questions is deliberate — completion is decided BEFORE
 * activation, so a window that already ended is never «started» (a banner whose
 * whole period passed during a restart is recorded as started AND finished, in
 * that order, because both are true and the journal is read by a person).
 */
export function planBannerTransitions(db = {}, options = {}) {
  const database = db && typeof db === 'object' ? db : {}
  const now = Number.isFinite(options.now) ? options.now : Date.now()
  const rows = listOf(database, BANNER_COLLECTION)
  const slots = Array.isArray(options.slots)
    ? options.slots
    : buildAdSlotRegistry({ rows: listOf(database, 'adSlots') }).slots
  const settings = options.settings || formSettings(database.bannerFormSettings)
  const orders = listOf(database, 'bannerOrders')
  const adOrders = listOf(database, 'adOrders')
  const imageExists = typeof options.imageExists === 'function' ? options.imageExists : null
  const by = text(options.by) || SYSTEM_ACTOR
  const only = Array.isArray(options.only) && options.only.length ? new Set(options.only) : null
  const wants = (kind) => !only || only.has(kind)
  // ONE BANNER, WHEN THE CALLER ASKS FOR ONE.
  //
  // A save that only moves two dates must not quietly write into somebody
  // else's banner — the background tick owns the whole collection, and the
  // recalculation after an edit owns the row that was just edited (see
  // `resyncBannerSchedule`). The rest of the rows are still READ (they are the
  // neighbours a place-occupancy question needs), they are simply not planned.
  const onlyIds = Array.isArray(options.ids) && options.ids.length
    ? new Set(options.ids.map((id) => text(id)).filter(Boolean))
    : null

  const transitions = []
  const skipped = []
  const waits = []
  const counts = { activate: 0, complete: 0 }
  // Two facts this pass has to remember about a banner, because the END of the
  // same window is judged a few lines later:
  //   neverShown — the window passed entirely and the money was never confirmed,
  //                so no show happened and the completion must not claim one;
  //   announced  — this very pass records the beginning, so the ending is not
  //                «a window nobody saw».
  const neverShown = new Set()
  const announced = new Set()

  rows.forEach((row) => {
    if (!row || typeof row !== 'object') return
    const id = text(row.id)
    if (!id) return
    if (onlyIds && !onlyIds.has(id)) return

    const info = bannerLifecycle(row, { now, orders, adOrders })
    if (info.archived) return
    // The owner's own decisions — draft, ready, paused, taken down — are never
    // overruled by a clock. A paused campaign keeps its bought period; it simply
    // does not run while it is paused, which is what «призупинено» means.
    if (info.intent !== BANNER_INTENT.PUBLISHED) {
      skipped.push({ bannerId: id, kind: LIFECYCLE_TRANSITIONS.ACTIVATE, reason: 'owner-decision', label: LIFECYCLE_SKIP_LABELS['owner-decision'] })
      return
    }
    if (info.window.broken) {
      skipped.push({ bannerId: id, kind: LIFECYCLE_TRANSITIONS.ACTIVATE, reason: 'bad-dates', label: LIFECYCLE_SKIP_LABELS['bad-dates'] })
      return
    }
    if (info.window.inverted) {
      skipped.push({ bannerId: id, kind: LIFECYCLE_TRANSITIONS.ACTIVATE, reason: 'inverted-dates', label: LIFECYCLE_SKIP_LABELS['inverted-dates'] })
      return
    }

    const { window, effective } = info
    const startedByNow = !effective.hasStart || now >= effective.startMs
    const stillInWindow = !effective.hasEnd || now <= effective.endMs

    // ── 1. The start ──────────────────────────────────────────────────────
    //
    // A start is recorded once per WINDOW. The marker compares against the
    // window's own start, so the same window can never be announced twice — and
    // a window whose beginning was moved is a new window, whose beginning is
    // genuinely a second one (part 7.4 §5: «перерахувати момент активації»).
    if (wants(LIFECYCLE_TRANSITIONS.ACTIVATE) && !info.activated && startedByNow) {
      if (!stillInWindow) {
        // A whole period that passed while nobody was looking (a restart, an
        // outage). The dates are already known good here, and the acceptance
        // gate is not re-run — the facts of a finished window cannot be «fixed»
        // now, and refusing to record the truth would lose history the brief
        // asks to keep.
        //
        // ONE BLOCKER IS NEVER BYPASSED: THE MONEY. A banner whose payment is
        // not confirmed never reached a page (the public gate refuses it every
        // time), so recording «банер вийшов на сайт автоматично» about it would
        // be a fabrication in the file the owner reads, and it would look like
        // the automation confirming a payment nobody made. Nothing is recorded
        // for the show; the completion below says the window passed unshown.
        const pastPayment = bannerPaymentVerdict(row, { orders, adOrders })
        if (pastPayment.blocked) {
          neverShown.add(id)
          skipped.push({
            bannerId: id,
            kind: LIFECYCLE_TRANSITIONS.ACTIVATE,
            reason: 'payment',
            label: pastPayment.reason || pastPayment.label || LIFECYCLE_SKIP_LABELS.payment,
          })
        } else {
          transitions.push(
            activationTransition({ row, info, at: effective.hasStart ? effective.startMs : now, by, verify: false, now })
          )
          announced.add(id)
          counts.activate += 1
        }
      } else {
        const readiness = activationReadiness(row, {
          slots,
          settings,
          siblings: rows,
          selfId: id,
          imageExists,
          orders,
          adOrders,
          now,
        })
        if (readiness.ok) {
          transitions.push(
            activationTransition({ row, info, at: effective.hasStart ? effective.startMs : now, by, verify: true, now })
          )
          announced.add(id)
          counts.activate += 1
        } else {
          const first = readiness.blockers[0] || { key: 'gate', label: '', message: LIFECYCLE_SKIP_LABELS.gate }
          skipped.push({
            bannerId: id,
            kind: LIFECYCLE_TRANSITIONS.ACTIVATE,
            reason: first.key === 'payment' ? 'payment' : first.key === 'paid-window' ? 'paid-window' : 'gate',
            label: first.message || LIFECYCLE_SKIP_LABELS.gate,
            blockers: readiness.blockers,
          })
        }
      }
    }

    // ── 2. The end ────────────────────────────────────────────────────────
    if (wants(LIFECYCLE_TRANSITIONS.COMPLETE) && effective.hasEnd && now > effective.endMs && !info.completed) {
      // Was there anything to end? The banner is unfinished for the journal only
      // if it never started: no marker for this window, no earlier beginning on
      // the row, and nothing recorded above. A paid, running campaign always has
      // one of the three, so this can only be true of a placement the money never
      // opened — and that is said in words instead of «банер зник із сайту».
      const unshown = neverShown.has(id) || (!info.activated && !text(info.activatedAt) && !announced.has(id))
      transitions.push(completionTransition({ row, info, at: effective.endMs, by, now, unshown }))
      counts.complete += 1
    }

    if (info.next && info.next.action && Number.isFinite(info.next.at) && info.next.at > now) {
      waits.push({ bannerId: id, kind: info.next.action, at: info.next.at, label: info.next.label })
    }
  })

  return {
    now,
    timezone: BANNER_LIFECYCLE_TIMEZONE,
    scanned: rows.length,
    transitions,
    skipped,
    waits,
    counts,
  }
}

/** The patch + the journal line for «показ розпочато». */
function activationTransition({ row, info, at, by, verify, now = Date.now() }) {
  const moment = new Date(Number.isFinite(at) ? at : now).toISOString()
  const stampedAt = new Date(now).toISOString()
  const previous = row.lifecycle && typeof row.lifecycle === 'object' ? row.lifecycle : {}
  const patch = {
    lifecycle: {
      ...previous,
      activatedFor: info.effective.startKey,
      activatedAt: moment,
      lastTransitionAt: moment,
      lastTransitionAction: 'activated',
      nextTransitionAt: info.effective.hasEnd ? new Date(info.effective.endMs).toISOString() : '',
      derivedStatus: BANNER_STATUS.ACTIVE,
      derivationSource: 'scheduler',
    },
    // A new window cannot already have been closed, and the legacy flag would
    // otherwise hide the completion of this one.
    expiredRecorded: false,
    updatedAt: stampedAt,
  }
  // Dates that arrived without a zone are converged to the instant they always
  // meant, so the panel and the server can never read the same row differently.
  const converged = withKyivWindow(row)
  if (converged.startsAt !== row.startsAt) patch.startsAt = converged.startsAt
  if (converged.endsAt !== row.endsAt) patch.endsAt = converged.endsAt

  const next = { ...row, ...patch }
  return {
    bannerId: text(row.id),
    kind: LIFECYCLE_TRANSITIONS.ACTIVATE,
    at: moment,
    by,
    verified: Boolean(verify),
    fromStatus: BANNER_STATUS.SCHEDULED,
    toStatus: BANNER_STATUS.ACTIVE,
    patch,
    history: bannerHistoryEntry({
      bannerId: text(row.id),
      action: 'activated',
      by,
      at: Number.isFinite(at) ? at : now,
      snapshot: bannerSnapshot(next),
      fromStatus: BANNER_STATUS.SCHEDULED,
      toStatus: BANNER_STATUS.ACTIVE,
      note: verify
        ? `Строк показу відкрито ${info.effective.hasStart ? formatKyivDateTime(info.effective.startMs) : 'без дати початку'} — банер вийшов на сайт автоматично.`
        : `Строк показу відкрився ${info.effective.hasStart ? formatKyivDateTime(info.effective.startMs) : 'без дати початку'} — запис відновлено після перевірки.`,
    }),
  }
}

/**
 * The patch + the journal line for «строк показу завершено». */
function completionTransition({ row, info, at, by, now = Date.now(), unshown = false }) {
  const moment = new Date(Number.isFinite(at) ? at : now).toISOString()
  const previous = row.lifecycle && typeof row.lifecycle === 'object' ? row.lifecycle : {}
  const patch = {
    lifecycle: {
      ...previous,
      completedFor: info.effective.endKey,
      completedAt: moment,
      lastTransitionAt: moment,
      lastTransitionAction: 'expired',
      nextTransitionAt: '',
      derivedStatus: BANNER_STATUS.EXPIRED,
      derivationSource: 'scheduler',
    },
    // The older flag is written too: the rest of the project (and the owner's
    // eyes) still read it, and one completion must not look like two.
    expiredRecorded: true,
    expiredAt: moment,
    expiredFor: info.effective.endKey,
    updatedAt: new Date(now).toISOString(),
  }
  const next = { ...row, ...patch }
  return {
    bannerId: text(row.id),
    kind: LIFECYCLE_TRANSITIONS.COMPLETE,
    at: moment,
    by,
    verified: false,
    unshown: Boolean(unshown),
    // The two states the journal names around the line: a window that never ran
    // ended as a plan, not as a show.
    fromStatus: unshown ? BANNER_STATUS.SCHEDULED : BANNER_STATUS.ACTIVE,
    toStatus: BANNER_STATUS.EXPIRED,
    patch,
    history: bannerHistoryEntry({
      bannerId: text(row.id),
      // The project's own word for a window that ran out — the same one the
      // panel's sweep has always written, so the journal never learns a second
      // name for one event.
      action: 'expired',
      by,
      at: Number.isFinite(at) ? at : now,
      snapshot: bannerSnapshot(next),
      fromStatus: unshown ? BANNER_STATUS.SCHEDULED : BANNER_STATUS.ACTIVE,
      toStatus: BANNER_STATUS.EXPIRED,
      note: unshown
        ? info.payment?.blocked
          ? `Строк показу минув ${formatKyivDateTime(info.effective.endMs)} — показ не відбувся: оплату не підтверджено, тому банер на сайті не показувався.`
          : `Строк показу минув ${formatKyivDateTime(info.effective.endMs)} — показ не відбувся: банер жодного разу не вийшов на сайт.`
        : info.effective.clampedByPaid
          ? `Строк показу завершено ${formatKyivDateTime(info.effective.endMs)} — оплачений період вичерпано.`
          : `Строк показу завершено ${formatKyivDateTime(info.effective.endMs)} — банер зник із сайту автоматично.`,
    }),
  }
}

// ---------------------------------------------------------------------------
// Applying the plan
// ---------------------------------------------------------------------------

/**
 * One history line into the banner's journal, capped the way the panel caps it.
 *
 * Lifted out of server-banner-form.js so the clock and the administrator write
 * into the SAME journal with the same rules — a second cap would sooner or later
 * disagree with the first and drop a line somebody needs.
 */
export function appendBannerHistory(db, entry, options = {}) {
  if (!entry || !entry.bannerId) return false
  const limit = Math.max(1, num(options.limit) || BANNER_HISTORY_LIMIT)
  const totalLimit = Math.max(limit, num(options.totalLimit) || BANNER_HISTORY_TOTAL_LIMIT)
  const rows = listOf(db, BANNER_HISTORY_COLLECTION)
  const next = [...rows, entry]
  const own = next.filter((row) => row.bannerId === entry.bannerId)
  const other = next.filter((row) => row.bannerId !== entry.bannerId)
  const keptOwn = own.slice(Math.max(0, own.length - limit))
  const merged = [...other, ...keptOwn].sort((a, b) => String(a.at).localeCompare(String(b.at)))
  db[BANNER_HISTORY_COLLECTION] = merged.slice(Math.max(0, merged.length - totalLimit))
  return true
}

/**
 * Write a plan into `db` — the one place a transition becomes data.
 *
 * Applied IN ORDER, per banner: the activation lands first, the completion on
 * top of it, so the row's `lifecycle` block ends up describing the latest fact
 * and the journal reads chronologically. Returns the patched rows, which is what
 * the panel's sweep answers with.
 */
export function applyBannerTransitions(db, plan = {}, options = {}) {
  const database = db && typeof db === 'object' ? db : {}
  const rows = listOf(database, BANNER_COLLECTION)
  const limit = Math.max(1, num(options.limit) || num(formSettings(database.bannerFormSettings).historyLimit) || BANNER_HISTORY_LIMIT)
  const applied = []
  const touched = new Map()

  ;(Array.isArray(plan.transitions) ? plan.transitions : []).forEach((transition) => {
    const bannerId = text(transition?.bannerId)
    if (!bannerId) return
    const index = rows.findIndex((row) => row && text(row.id) === bannerId)
    if (index < 0) return
    const current = rows[index]
    const patch = transition.patch || {}
    const next = { ...current, ...patch }
    // The lifecycle block is MERGED, not replaced: two transitions planned in one
    // pass (a whole window that passed during a restart) are computed from the
    // same stored row, so replacing the block would let the second one erase the
    // first one's markers and the next tick would do the work all over again.
    if (patch.lifecycle && current.lifecycle && typeof current.lifecycle === 'object') {
      next.lifecycle = { ...current.lifecycle, ...patch.lifecycle }
    }
    rows[index] = next
    touched.set(bannerId, next)
    if (transition.history) appendBannerHistory(database, transition.history, { limit })
    applied.push({ ...transition, row: next })
  })

  if (applied.length) database[BANNER_COLLECTION] = rows
  return { applied, transitions: applied, rows: [...touched.values()] }
}

// ---------------------------------------------------------------------------
// An edited period: recalculated at once, never re-priced, never paid
// ---------------------------------------------------------------------------
//
// The brief's §5 asks for four things when the owner moves a date, and all four
// are about the SAME two moments:
//
//   «зберегти нові значення»            the save already does that;
//   «перерахувати момент активації й
//    завершення»                        this module — see `resyncBannerSchedule`;
//   «оновити статус з урахуванням
//    нових дат»                         the status is derived from the window, so
//                                       it follows by itself — but the STAMPS the
//                                       row carries (`nextTransitionAt`,
//                                       `derivedStatus`) must follow too, or the
//                                       card prints yesterday's countdown;
//   «не допустити показу за межами
//    оплаченого строку»                 the paid clamp in `effectiveBannerWindow`,
//                                       now reported for BOTH ends of the window.
//
// WHAT THIS DOES NOT DO is as important as what it does. It never touches a
// payment field, never confirms money, never lengthens a paid period, never
// re-prices anything and never deletes a journal line. It moves the markers that
// tell the clock «this transition was already recorded for WHICH window», so the
// very next look — a tick a minute later, or the panel reading the row a second
// later — sees a schedule that matches the dates on screen.

/**
 * The fields a form may never set, whatever it sends.
 *
 * A save is a form, and a form is a browser: `{ startsAt, endsAt, paymentStatus:
 * 'paid' }` must not be a way to buy an advert with a keyboard. The row keeps
 * the money it already had, and the payment verdict stays the pipeline's
 * business (src/lib/bannerPayment.js) — confirmed by the owner's own click in
 * the admin's payment screens, not by an edit of two dates.
 */
export const BANNER_MONEY_FIELDS = [
  'paymentStatus',
  'paid',
  'paidAt',
  'paidConfirmedAt',
  'paidConfirmedBy',
  'receivedAt',
  'orderId',
  'bannerOrderId',
  'paymentId',
  'receiptUrl',
  'receiptId',
  'paidStartsAt',
  'paidEndsAt',
  'paidTermDays',
]

/** The four facts a screen prints about one window, in one shape. */
function windowSummary(info) {
  return {
    status: info.status,
    statusLabel: bannerStatusLabel(info.status),
    startsAt: info.effective.hasStart ? new Date(info.effective.startMs).toISOString() : '',
    endsAt: info.effective.hasEnd ? new Date(info.effective.endMs).toISOString() : '',
    label: windowText(info.effective.startMs, info.effective.endMs),
    activated: info.activated,
    completed: info.completed,
  }
}

/**
 * The sentence the journal keeps for an edit of the period.
 *
 * One wording, built from the derivation, so «що саме перерахувалось» is
 * readable years later without the two dates that used to be on the row. The
 * last clause is the promise of §5 in the owner's own words: a keyboard does not
 * confirm a payment and does not lengthen a paid period.
 */
export function scheduleRecalcNote({ before = null, after = null } = {}) {
  if (!after) return ''
  const parts = [`Строк перераховано: ${windowText(after.effective.startMs, after.effective.endMs)}.`]
  if (after.effective.clampedStartByPaid) {
    parts.push(
      `Оплачений період починається пізніше — раніше за ${formatKyivDateTime(after.effective.startMs)} показ не почнеться.`
    )
  }
  if (after.effective.clampedByPaid) {
    parts.push(
      `Оплачений період коротший — далі за ${formatKyivDateTime(after.effective.endMs)} показ не піде.`
    )
  }
  if (before && before.status !== after.status) {
    parts.push(`Стан: «${bannerStatusLabel(before.status)}» → «${bannerStatusLabel(after.status)}».`)
  }
  parts.push('Зміна дат оплату не підтверджує й оплачений період не подовжує.')
  return parts.join(' ')
}

/**
 * Recalculate ONE banner's schedule after its dates were edited.
 *
 * Called by the save (server-banner-form.js → `updateBanner`) the moment a new
 * row is stored. Three things happen, in this order:
 *
 *   1. THE MARKERS ARE RE-POINTED. `lifecycle.activatedFor` / `completedFor`
 *      are the identity of the window each transition was recorded FOR, so a
 *      moved boundary already makes the transition due again. What needs a
 *      decision is the banner whose SHOW NEVER STOPPED: it was on the site a
 *      minute ago and it is in its window now, only the numbers around it moved.
 *      Recording «показ розпочато» a second time about a strip that was never
 *      taken down is a false line in a journal an advertiser will read, so the
 *      marker is re-pointed at the new start and the journal gains the EDIT line
 *      that explains it instead. The mirror case — a start that moved into the
 *      future — clears the marker, because nothing of the new window happened
 *      yet and its beginning deserves its own line.
 *
 *   2. THE STAMPS ARE RECALCULATED (`nextTransitionAt`, `derivedStatus`), so the
 *      card prints the new countdown immediately instead of the old one.
 *
 *   3. THE TRANSITIONS THAT ARE ALREADY DUE ARE RECORDED — through the SAME
 *      plan/apply pair the background tick uses, restricted to this banner
 *      (`ids`). A date moved into the past therefore ends the campaign now, and
 *      a start moved behind us activates it now, with the same words, the same
 *      markers and the same refusal to touch an unpaid banner. Waiting up to a
 *      minute for the tick would leave the panel saying «Активний» about a
 *      stored window that has not opened yet — the exact disagreement this
 *      module exists to prevent.
 *
 * Returns a plain-fact report (`changed`, the two windows, the clamp, the
 * transitions recorded, the journal note) — nothing here is stored twice.
 */
export function resyncBannerSchedule(db = {}, bannerId = '', options = {}) {
  const database = db && typeof db === 'object' ? db : {}
  const id = text(bannerId)
  const now = Number.isFinite(options.now) ? options.now : Date.now()
  const by = text(options.by) || SYSTEM_ACTOR
  const rows = listOf(database, BANNER_COLLECTION)
  const index = rows.findIndex((row) => row && text(row.id) === id)
  if (index < 0) return { changed: false, bannerId: id, reason: 'missing', note: '', transitions: [] }

  const row = rows[index]
  const previous = options.previous && typeof options.previous === 'object' ? options.previous : row
  const orders = listOf(database, 'bannerOrders')
  const adOrders = listOf(database, 'adOrders')
  const before = bannerLifecycle(previous, { now, orders, adOrders })
  const current = bannerLifecycle(row, { now, orders, adOrders })

  const startMoved = before.effective.startKey !== current.effective.startKey
  const endMoved = before.effective.endKey !== current.effective.endKey
  if (!startMoved && !endMoved) {
    // Nothing to recalculate: the two dates are the ones that were already
    // there (a save that only moved a picture, a note or a link). Not one line
    // is written, and the row is handed back untouched.
    return {
      changed: false,
      bannerId: id,
      startMoved: false,
      endMoved: false,
      before: windowSummary(before),
      after: windowSummary(current),
      transitions: [],
      note: '',
      row,
    }
  }

  const stored = row.lifecycle && typeof row.lifecycle === 'object' ? row.lifecycle : {}
  const startMarker = text(stored.activatedFor)
  const endMarker = text(stored.completedFor)
  const markerStale = Boolean(startMarker) && startMarker !== current.effective.startKey
  const endMarkerStale = Boolean(endMarker) && endMarker !== current.effective.endKey
  const opensNow =
    (!current.effective.hasStart || now >= current.effective.startMs) &&
    (!current.effective.hasEnd || now <= current.effective.endMs)
  const waitingStart = current.effective.hasStart && now < current.effective.startMs
  const published = !current.archived && current.intent === BANNER_INTENT.PUBLISHED
  // The show never stopped — see the note above.
  const showContinues = published && opensNow && before.status === BANNER_STATUS.ACTIVE
  const reopened = !current.effective.hasEnd || now <= current.effective.endMs

  const lifecycle = {
    ...stored,
    nextTransitionAt:
      current.next && Number.isFinite(current.next.at) ? new Date(current.next.at).toISOString() : '',
    derivedStatus: current.status,
    derivationSource: 'reschedule',
    lastRescheduledAt: new Date(now).toISOString(),
    lastRescheduledBy: by,
  }
  const patch = { lifecycle }
  if (markerStale && showContinues) lifecycle.activatedFor = current.effective.startKey
  else if (markerStale && waitingStart) lifecycle.activatedFor = ''
  if (endMarkerStale && reopened) {
    // The ending this row was closed for is not its ending any more: the note
    // that said so goes with it, and the new ending is recorded when it comes.
    lifecycle.completedFor = ''
    lifecycle.completedAt = ''
    patch.expiredRecorded = false
    patch.expiredAt = ''
    patch.expiredFor = ''
  }

  rows[index] = { ...row, ...patch }
  database[BANNER_COLLECTION] = rows

  // 3. What the new window makes due right now — the same engine, one banner.
  const plan = planBannerTransitions(database, { now, ids: [id], by, settings: options.settings })
  const applied = applyBannerTransitions(database, plan)
  const saved = listOf(database, BANNER_COLLECTION).find((one) => one && text(one.id) === id) || null
  const after = saved ? bannerLifecycle(saved, { now, orders, adOrders }) : current
  const paid = after.paid

  return {
    changed: true,
    bannerId: id,
    at: new Date(now).toISOString(),
    startMoved,
    endMoved,
    showContinues,
    reopened: endMarkerStale && reopened,
    before: windowSummary(before),
    after: windowSummary(after),
    // The window the site will really use, and the money that can shorten it.
    effective: {
      startsAt: after.effective.hasStart ? new Date(after.effective.startMs).toISOString() : '',
      endsAt: after.effective.hasEnd ? new Date(after.effective.endMs).toISOString() : '',
      label: windowText(after.effective.startMs, after.effective.endMs),
      clampedStartByPaid: Boolean(after.effective.clampedStartByPaid),
      clampedByPaid: Boolean(after.effective.clampedByPaid),
    },
    clamp: {
      start: Boolean(after.effective.clampedStartByPaid),
      end: Boolean(after.effective.clampedByPaid),
      paidStartsAt: paid && Number.isFinite(paid.startMs) ? new Date(paid.startMs).toISOString() : '',
      paidEndsAt: paid && Number.isFinite(paid.endMs) ? new Date(paid.endMs).toISOString() : '',
      orderId: text(paid?.orderId),
    },
    next: after.next && Number.isFinite(after.next.at)
      ? { action: after.next.action, at: new Date(after.next.at).toISOString(), label: after.next.label }
      : null,
    transitions: applied.applied.map((transition) => ({
      kind: transition.kind,
      at: transition.at,
      fromStatus: transition.fromStatus,
      toStatus: transition.toStatus,
    })),
    note: scheduleRecalcNote({ before, after }),
    row: saved,
  }
}

// ---------------------------------------------------------------------------
// The tick log — what the scheduler did and when
// ---------------------------------------------------------------------------

/** The persisted state of the scheduler: the last run and the running totals. */
export function schedulerSnapshot(db = {}) {
  const rows = listOf(db, BANNER_SCHEDULER_COLLECTION)
  return rows.find((row) => row && text(row.id) === BANNER_SCHEDULER_ID) || null
}

/**
 * Record one run of the tick.
 *
 * The ring keeps the last few runs and NOT one row per minute: a banner system
 * that grew db.json by a record a minute would be paying for its own audit with
 * the owner's disk. Only a run that did something — or a boot/manual run — is
 * stored, so the log is a list of events, not of heartbeats.
 */
export function recordSchedulerRun(db, run = {}, options = {}) {
  const database = db && typeof db === 'object' ? db : {}
  const limit = Math.max(1, num(options.limit) || BANNER_TICK_LIMIT)
  const entry = {
    id: text(run.id) || `tick-${Date.now()}`,
    ranAt: text(run.ranAt) || new Date().toISOString(),
    tickReason: text(run.tickReason) || 'interval',
    scanned: num(run.scanned),
    activated: num(run.activated),
    completed: num(run.completed),
    skipped: num(run.skipped),
    durationMs: num(run.durationMs),
    note: text(run.note),
  }
  const rows = listOf(db, BANNER_TICKS_COLLECTION)
  database[BANNER_TICKS_COLLECTION] = [...rows, entry].slice(Math.max(0, rows.length + 1 - limit))

  const previous = schedulerSnapshot(database) || {}
  const totals = {
    ticks: num(previous.totals?.ticks) + 1,
    activated: num(previous.totals?.activated) + entry.activated,
    completed: num(previous.totals?.completed) + entry.completed,
  }
  const state = {
    id: BANNER_SCHEDULER_ID,
    timezone: BANNER_LIFECYCLE_TIMEZONE,
    tickMs: num(options.tickMs) || BANNER_LIFECYCLE_TICK_MS,
    lastTickAt: entry.ranAt,
    tickReason: entry.tickReason,
    lastRun: entry,
    totals,
    updatedAt: entry.ranAt,
  }
  const collection = listOf(database, BANNER_SCHEDULER_COLLECTION)
  const index = collection.findIndex((row) => row && text(row.id) === BANNER_SCHEDULER_ID)
  if (index >= 0) collection[index] = { ...collection[index], ...state }
  else collection.push(state)
  database[BANNER_SCHEDULER_COLLECTION] = collection
  return state
}

/** The last runs, newest first — what the section's status panel prints. */
export function schedulerTicks(db = {}, { limit = 10 } = {}) {
  const rows = listOf(db, BANNER_TICKS_COLLECTION)
  return rows.slice(Math.max(0, rows.length - Math.max(1, num(limit) || 10))).reverse()
}

export default planBannerTransitions
