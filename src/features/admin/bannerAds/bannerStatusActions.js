// ── WHAT A BANNER ROW CAN DO, AND WHAT ITS HISTORY SAYS ────────────────────
//
// The last step of the banner programme gives the owner a LIST of banners they
// can act on: publish, pause, resume, unpublish, edit, and read the story of
// what happened. The list, the confirmation and the history dialog all need the
// same answers —
//
//   which moves does THIS banner allow right now?  (a draft cannot be paused)
//   what does its state mean, in the panel's six words?
//   what will the owner read after the move?
//   what exactly changed in a history entry, in Ukrainian?
//
// — so they are written ONCE here and printed by the screens. React-free on
// purpose: `scripts/banner-list-actions-check.mjs` renders the table and the
// dialog through esbuild, and it can also ask these functions directly, which is
// what keeps the panel and the test from drifting apart.
//
// THE RULES THEMSELVES ARE NOT HERE. «Is this banner live?», «is this move
// legal?» and «what does it write?» live in src/lib/bannerSchedule.js, which the
// server imports too. This module only puts a face on them: a label, a tone, a
// button, a sentence. A status printed here can never disagree with the badge
// the storefront acts on, because both come from `bannerStatus()`.

import {
  ARCHIVED_STATUS,
  BANNER_STATUS_LIST,
  bannerActionLabel,
  bannerAvailableActions,
  bannerIsArchived,
  bannerStatus,
  bannerStatusHint,
  bannerStatusLabel,
  bannerStatusTone,
  bannerTimeLeft,
  familyPageType,
  formatMoment,
  parseMoment,
  scheduleLabel,
} from '../../../lib/bannerSchedule.js'
// The CLOCK'S OWN ANSWER (part 7.4). The row's pill, its moves and the sentence
// about the automation all read `bannerListLiveStatus()` — the derivation the
// background scheduler records its transitions from — so the panel cannot print
// «Активний» about a campaign the site has already dropped (an ended paid period,
// a start date that has not come). It is the same function the server uses for
// the row it sends, so the two never disagree either.
import { bannerListLiveStatus, remainingLabel } from '../../../lib/bannerLifecycle.js'
import { pageTypeLabel } from '../../../lib/pageTypes.js'
import { BTN_DARK, BTN_GHOST } from './bannerAdsUi.js'

// ── The two sizes a row's buttons come in ─────────────────────────────────
// Declared before the table that uses them: a `const` read while the module body
// is still running would be in its temporal dead zone, and the panel would fail
// to load rather than fail to draw.

/** The row's positive move — «Опублікувати», «Відновити». */
export const BTN_ROW_GOLD =
  'inline-flex items-center justify-center gap-1 rounded-lg bg-gradient-to-r from-champagne via-gold to-primary px-2 py-1 text-[10.5px] font-extrabold text-dark shadow-sm shadow-gold/20 transition hover:brightness-110 active:scale-[.99] disabled:cursor-wait disabled:opacity-50'

/** A quiet move of the same row — «Призупинити», «Зняти», «Історія». */
export const BTN_ROW =
  'inline-flex items-center justify-center gap-1 rounded-lg border border-line-dark px-2 py-1 text-[10.5px] font-bold text-pewter transition-colors hover:border-gold/40 hover:text-champagne disabled:cursor-wait disabled:opacity-50'

/** A secondary action of the row, without colour. */
export const BTN_ROW_DARK = BTN_DARK

/** The one move that destroys something: quiet until pointed at, then red. */
export const BTN_ROW_DANGER =
  'inline-flex items-center justify-center gap-1 rounded-lg border border-line-dark px-2 py-1 text-[10.5px] font-bold text-pewter/90 transition-colors hover:border-danger/50 hover:text-danger disabled:cursor-wait disabled:opacity-50'

// ── The four moves, as buttons ─────────────────────────────────────────────

/**
 * One button per move. `publish` and `resume` bring a banner BACK to the site,
 * so they carry the gold; `pause` and `unpublish` take it away, so they stay
 * quiet — a list of rows must not become a wall of gold buttons.
 */
export const ACTION_META = {
  // «Позначити готовим» is the gate's verdict written down — a CHECK, not a
  // publication. It is quiet on purpose: the gold of a screen belongs to the one
  // move that puts the banner on a page, and a draft offering two gold buttons
  // would make «перевірити» look like «опублікувати».
  prepare: {
    id: 'prepare',
    label: 'Позначити готовим',
    tone: 'neutral',
    className: BTN_ROW,
    hint: 'Перевірити всі вісім умов публікації й записати стан «Готовий до публікації». На сайті банер ще не з’явиться.',
    confirm: '',
  },
  publish: {
    id: 'publish',
    label: 'Опублікувати',
    tone: 'gold',
    className: BTN_ROW_GOLD,
    hint: 'Показати банер на сайті — одразу або з дати початку, якщо вона в майбутньому.',
    confirm: '',
  },
  resume: {
    id: 'resume',
    label: 'Відновити',
    tone: 'gold',
    className: BTN_ROW_GOLD,
    hint: 'Повернути банер на сайт у межах його строку.',
    confirm: '',
  },
  pause: {
    id: 'pause',
    label: 'Призупинити',
    tone: 'warn',
    className: BTN_ROW,
    hint: 'Зняти з показу, не втрачаючи ні даних, ні історії.',
    confirm: '',
  },
  unpublish: {
    id: 'unpublish',
    label: 'Зняти',
    tone: 'danger',
    className: BTN_ROW,
    hint: 'Банер більше не показується. Дані та історія лишаються.',
    confirm:
      'Зняти банер із публікації? Він зникне з сайту, але дані, зображення й історія залишаться — повернути можна кнопкою «Опублікувати».',
  },
}

/** A move, ready for a button. An unknown word still renders honestly. */
export function actionMeta(action) {
  const id = String(action || '').trim()
  const base = ACTION_META[id] || ARCHIVE_META[id]
  if (base) return { className: BTN_GHOST, tone: 'neutral', hint: '', confirm: '', ...base }
  return {
    id,
    label: bannerActionLabel(id),
    tone: 'neutral',
    className: BTN_GHOST,
    hint: '',
    confirm: '',
  }
}

/**
 * The moves this row allows right now, in the order they should be offered.
 *
 * The legality comes from `bannerAvailableActions()` — one rule for the list, the
 * server and the tests. A banner whose paid window already ran out is offered
 * «Опублікувати» again: extending the period and publishing in one click is the
 * owner's most likely repair.
 *
 * A DRAFT GETS TWO MOVES, and only one of them is gold. «Позначити готовим» runs
 * the publication gate and records «Готовий до публікації» — the banner is then
 * known to be fit and nothing is on the site yet; «Опублікувати» is the owner's
 * decision to put it there. The server refuses both with the same checklist, so
 * the quiet button is never a way around the money, the picture or the link.
 */
export function bannerRowActions(row, now = Date.now()) {
  return bannerAvailableActions(row, now, bannerListLiveStatus(row, now)).map((id) => ({
    ...actionMeta(id),
    primary: id === 'publish' || id === 'resume',
  }))
}

// ── The two quiet moves of the row: archive and removal ────────────────────
//
// They are NOT part of `bannerAvailableActions`: those four moves change what
// the CAMPAIGN is doing, while these two change where the ROW lives. Mixing them
// into one list would have made the row of a running banner offer «Архівувати»
// beside «Призупинити» as an equal, and a list of thirty rows would then read as
// two ways to do the same thing. So the archive is drawn separately, at the end
// of the row, in the quiet grey of a housekeeping move.

export const ARCHIVE_META = {
  archive: {
    id: 'archive',
    label: 'Архівувати',
    className: BTN_ROW,
    hint: 'Прибрати зі списку й з сайту. Дані, зображення, оплати та історія збережуться.',
    confirm:
      'Прибрати банер у архів? Він зникне зі списку та із сайту, але дані, зображення, оплата й історія залишаться — повернути можна кнопкою «Повернути з архіву».',
  },
  restore: {
    id: 'restore',
    label: 'Повернути з архіву',
    className: BTN_ROW,
    hint: 'Повернути банер у список — у тому стані, який описують його дати.',
    confirm: '',
  },
  delete: {
    id: 'delete',
    label: 'Видалити',
    className: BTN_ROW_DANGER,
    hint: 'Видалити чернетку назавжди. Доступно лише для банера без оплат та історії.',
    confirm:
      'Видалити банер назавжди? Цю дію не можна скасувати. Якщо банер колись стояв на сайті або має оплату, його буде прибрано в архів, а не видалено.',
  },
}

/**
 * The housekeeping moves this row offers: «Архівувати» or «Повернути з архіву»,
 * and «Видалити» only where the server would really delete.
 *
 * `row.canDelete` comes from the server's own view (`bannerView`), so the button
 * appears exactly where the rule allows removal — never as a button that always
 * fails.
 */
export function bannerRowSafeActions(row) {
  const archived = bannerIsArchived(row)
  const list = [{ ...ARCHIVE_META[archived ? 'restore' : 'archive'], primary: false, safe: true }]
  if (!archived && row?.canDelete) list.push({ ...ARCHIVE_META.delete, primary: false, safe: true })
  return list
}

// ── What a row says about itself ───────────────────────────────────────────

/** The state of a row: the panel's word, its tone, one sentence, the time left. */
export function bannerRowState(row, now = Date.now()) {
  // The paid-aware derivation: a campaign whose paid period ran out reads
  // «Строк минув» even when the dates typed in the form reach further, because
  // that is what the site does with it.
  const status = bannerListLiveStatus(row, now)
  return {
    status,
    archived: status === ARCHIVED_STATUS,
    label: bannerStatusLabel(status),
    tone: bannerStatusTone(status),
    hint: bannerStatusHint(status),
    schedule: scheduleLabel(row || {}),
    left: bannerTimeLeft(row || {}, now),
  }
}

// ── What the automation is doing with this banner ──────────────────────────
//
// Part 7.4 gave the site a clock that starts and finishes campaigns by itself.
// The owner must be able to answer one question about it without opening a log:
// «а що воно зробить із ЦИМ банером і коли?» — and, when it will do nothing, WHY.
//
// The facts come from the server, computed once per row (`bannerView` →
// `bannerLifecycleView()` in src/lib/bannerLifecycle.js): the next transition with
// its instant, what was already recorded, the payment verdict and the effective
// window. Only the COUNTDOWN is computed here, from the instant and the ticking
// `now` the panel already holds, so the number on screen stays true while the
// card is open.
//
// Nothing is invented: if the server did not send a `lifecycle` block (an older
// build, a check script with a bare row), this returns null and the strip prints
// exactly what it printed before.

const OWNER_DECISION_NOTE = {
  draft: 'Чернетка: автоматика не чіпає банер, доки його не опублікують.',
  ready: 'Готовий до публікації: показ почнеться лише після кнопки «Опублікувати».',
  paused: 'Показ призупинено власником — дати йдуть, але сам банер автоматика не поновлює.',
  unpublished: 'Банер знято з публікації — автоматика його не повертає.',
  archived: 'Банер в архіві — автоматика ним не керує.',
}

/**
 * One line about the clock, for the card.
 *
 * Returns `{ tone, text, hint, last, canTick }` or null, `tone` being the pill
 * palette of the panel (buy · gold · warn · danger · neutral) so the sentence is
 * coloured by what it means: green while a paid campaign runs, gold while it
 * waits for a date, red when nothing will happen because the money or the dates
 * say so.
 */
export function bannerAutomationNote(row, now = Date.now()) {
  const lifecycle = row?.lifecycle
  if (!lifecycle || typeof lifecycle !== 'object') return null

  const payment = lifecycle.payment || null
  const dates = lifecycle.dates || {}
  const status = String(lifecycle.status || '').trim()
  const next = lifecycle.next || null
  const last = lifecycle.last && lifecycle.last.action
    ? `${lifecycle.last.label || lifecycle.last.action} · ${formatMoment(lifecycle.last.at)}`
    : ''

  // 1. The money. An unpaid banner is never started by the clock — not «soon»,
  //    not «when the date comes»: refused, until somebody confirms the payment.
  if (payment && payment.blocked) {
    return {
      tone: 'danger',
      text: `Автоматика не запустить показ: ${String(payment.label || 'оплату не підтверджено').toLowerCase()}.`,
      hint: payment.reason || 'Банер вийде на сайт після підтвердження оплати.',
      last,
    }
  }

  // 2. A window nobody can read is a window nobody can start.
  if (dates.broken) {
    return {
      tone: 'warn',
      text: 'У строці показу не читається дата — автоматика не запускає банер, доки дати не виправлені.',
      hint: 'Поставте обидві дати у кроці 08 — або очистьте поле, якщо строк необмежений.',
      last,
    }
  }
  if (dates.inverted) {
    return {
      tone: 'warn',
      text: 'Дата завершення раніше за дату початку — автоматика не запускає цей банер.',
      hint: 'Виправте одну з дат у кроці 08: строк, що закінчується до початку, не існує.',
      last,
    }
  }

  // 3. The owner's own decision outranks the clock. Said plainly, so «чому він не
  //    запускається?» is answered before the owner starts hunting for a bug.
  if (OWNER_DECISION_NOTE[status]) {
    return { tone: 'neutral', text: OWNER_DECISION_NOTE[status], hint: '', last }
  }

  // 4. What happens next — with the countdown, computed from the instant the
  //    server sent and the clock this screen holds.
  if (next && next.at) {
    const at = Date.parse(next.at)
    const left = Number.isFinite(at) ? remainingLabel(at - now) : ''
    const waiting = next.action === 'activate'
    return {
      tone: waiting ? 'gold' : 'buy',
      text: left && left !== 'ось-ось' ? `${next.label} · за ${left}` : next.label,
      hint: waiting
        ? 'До цієї хвилини банер не видно на сайті — автоматика відкриє показ сама, без входу в панель.'
        : 'Після цієї хвилини банер зникне із сайту сам, а запис та історія залишаться в панелі.',
      last,
    }
  }

  // 5. Nothing ahead: the period is over (or has not been recorded yet).
  if (lifecycle.completed || status === 'expired') {
    return {
      tone: 'danger',
      text: lifecycle.completedAt
        ? `Показ завершено автоматично ${formatMoment(lifecycle.completedAt)} — запис та історія збережені.`
        : 'Строк показу минув — на сайті банера немає.',
      hint: 'Щоб показати його знову, поставте нову дату завершення й натисніть «Опублікувати».',
      last,
    }
  }

  return null
}

/**
 * The page a banner was sold for, as two readings: what it is called and where
 * it opens.
 *
 * A banner bought for a whole KIND of page («type:listing») has no single
 * address, so it says so in words instead of printing a route that would not
 * open the banner.
 *
 * THE NAME IS THE STORED ONE. `pageLabel` («Кросівки») and
 * `parentCategoryLabel` («Каталог · Одяг») are written down by the form when the
 * page is chosen, so the table prints «Каталог · Одяг · Кросівки» instead of a
 * percent-encoded query string — and still prints it for a page that the
 * catalogue has since renamed or dropped. `path` remains the address the row
 * opens, and stays the fallback for rows written before a page could be named.
 */
export function bannerPageOf(row) {
  const record = row || {}
  const family = familyPageType(record.pageId)
  const path = String(record.pagePath || '').trim()
  if (family) {
    return { name: `Усі сторінки типу «${pageTypeLabel(family)}»`, path: '', family: true, label: '', branch: '' }
  }
  const label = String(record.pageLabel || '').trim()
  const branch = String(record.parentCategoryLabel || '').trim()
  if (label || branch) {
    return {
      name: [branch, label].filter(Boolean).join(' · '),
      path,
      family: false,
      label,
      branch,
    }
  }
  if (path) return { name: path, path, family: false, label: '', branch: '' }
  if (record.pageType) {
    return { name: `Сторінки типу «${pageTypeLabel(record.pageType)}»`, path: '', family: true, label: '', branch: '' }
  }
  // A row written before pages existed — every page of the site, as before.
  return { name: 'Увесь сайт', path: '', family: true, label: '', branch: '' }
}

/** «Головна — під банером · під шапкою» — the place and where it stands. */
export function bannerPlaceOf(row) {
  const record = row || {}
  const name = String(record.slotName || record.slotKey || '—').trim()
  const position = String(record.slotPosition || '').trim()
  return position ? `${name} · ${position}` : name
}

/**
 * «1240 × 155» — the size of the creative where it stands, in pixels.
 *
 * THE NUMBER IS THE PLACE'S, NEVER THE BANNER'S. `slotSize` is resolved on read
 * by the server from the `adSlots` row the banner points at
 * (server-banner-form.js → `slotView` → src/lib/bannerSize.js), so resizing a
 * place once on «Місця розміщення» changes the number in every row that stands
 * in it at the same moment: no banner keeps yesterday's rectangle, because no
 * banner stores one. That is also why this column cannot disagree with the
 * form's step 03 and with what the page really draws — all three read the same
 * seven numbers.
 *
 * A banner whose place has since been deleted falls back to the pixels of its
 * OWN picture — a real fact about the file — and a banner that has neither says
 * «—» instead of inventing a plausible box.
 */
export function bannerSizeText(row) {
  const place = row?.slotSize
  const placeBox = {
    width: Math.round(Number(place?.width) || 0),
    height: Math.round(Number(place?.height) || 0),
  }
  const ownBox = {
    width: Math.round(Number(row?.imageWidth) || 0),
    height: Math.round(Number(row?.imageHeight) || 0),
  }
  const box = placeBox.width > 0 && placeBox.height > 0 ? placeBox : ownBox
  if (!(box.width > 0 && box.height > 0)) return '—'
  return `${box.width} × ${box.height}`
}

/** The price of the placement, or «—» when owner and price list both say nothing. */
export function bannerPriceText(row) {
  // A banner that came through the form carries its price settled by
  // src/lib/bannerPricing.js — base, campaign and final already formatted, and
  // read off the row rather than recalculated, so the table and the form agree.
  const settled = row?.pricing
  if (settled && Number(settled.final) > 0) return settled.finalLabel
  const price = Number(row?.price) || 0
  if (price <= 0) return '—'
  return `${price.toLocaleString('uk-UA')} ₴`
}

// ── The list: sorting, counting, filtering ─────────────────────────────────
//
// The list answers one question at a time, and an owner with fifty banners asks
// it in five ways: «де мій банер?» (search), «що зараз стоїть?» (state),
// «що я купив на цій сторінці?» (page), «що стоїть у цьому місці?» (place) and
// «що показувалося в ці дні?» (period). All five narrow the SAME array of rows
// that came from the server — no second read, no second list.

const STATUS_RANK = Object.fromEntries([
  ...BANNER_STATUS_LIST.map((item, index) => [item.id, index]),
  // The archive is last: what is running, then what waits, then what is over,
  // and only at the end what the owner has already put away.
  [ARCHIVED_STATUS, BANNER_STATUS_LIST.length],
])

/**
 * What the owner wants first: what is running, then what waits for a date, then
 * what needs a decision. Within one state — the most recently touched on top.
 */
export function sortBannerRows(rows = [], now = Date.now()) {
  return [...(Array.isArray(rows) ? rows : [])].sort((a, b) => {
    const rankA = STATUS_RANK[bannerListLiveStatus(a, now)] ?? 99
    const rankB = STATUS_RANK[bannerListLiveStatus(b, now)] ?? 99
    if (rankA !== rankB) return rankA - rankB
    return String(b.updatedAt || b.createdAt || '').localeCompare(
      String(a.updatedAt || a.createdAt || '')
    )
  })
}

/**
 * One number per state, plus the total — the chips above the table.
 *
 * `total` counts the WORKING list (everything not archived) and `archived` the
 * archive, so the chips add up to what the table really shows: an archived
 * banner can never be counted as «Активний» and then be missing from the rows.
 */
export function bannerCounts(rows = [], now = Date.now()) {
  const counts = { total: 0, archived: 0 }
  BANNER_STATUS_LIST.forEach((status) => {
    counts[status.id] = 0
  })
  ;(Array.isArray(rows) ? rows : []).forEach((row) => {
    const status = bannerListLiveStatus(row, now)
    if (status === ARCHIVED_STATUS) {
      counts.archived += 1
      return
    }
    counts.total += 1
    if (counts[status] != null) counts[status] += 1
  })
  return counts
}

/** The status filter's options: only the states this list really has. */
export function bannerStatusOptions(rows = [], { all = 'Усі стани' } = {}, now = Date.now()) {
  const counts = bannerCounts(rows, now)
  return [
    { id: 'all', label: all, count: counts.total, tone: 'neutral' },
    ...BANNER_STATUS_LIST.filter((status) => counts[status.id] > 0).map((status) => ({
      id: status.id,
      label: status.label,
      tone: status.tone,
      count: counts[status.id],
    })),
    // The archive gets a chip of its own, and only when it holds something —
    // an empty «В архіві 0» would be a permanent question mark on the screen.
    ...(counts.archived > 0
      ? [{ id: ARCHIVED_STATUS, label: 'В архіві', count: counts.archived, tone: 'neutral' }]
      : []),
  ]
}

/** A row's page as a filter value: its key, or `__site` for «the whole site». */
export const pageFilterValue = (row) => String(row?.pageId || '').trim() || '__site'

/** The pages this list really has, in the order the rows arrived. */
export function bannerPageOptions(rows = []) {
  const seen = new Map()
  ;(Array.isArray(rows) ? rows : []).forEach((row) => {
    const value = pageFilterValue(row)
    if (seen.has(value)) {
      seen.get(value).count += 1
      return
    }
    // A row written before the picker stored a page's name knows only its key:
    // it prints the key rather than borrowing the «Увесь сайт» fallback, so two
    // different pages can never appear under one label in the filter.
    const named = bannerPageOf(row).name
    const label = value !== '__site' && (!named || named === 'Увесь сайт') ? value : named
    seen.set(value, { id: value, label, count: 1 })
  })
  return [...seen.values()].sort((a, b) => a.label.localeCompare(b.label, 'uk'))
}

/** The places this list really has — name and where it stands, with a count. */
export function bannerSlotOptions(rows = []) {
  const seen = new Map()
  ;(Array.isArray(rows) ? rows : []).forEach((row) => {
    const value = String(row?.slotKey || '').trim()
    if (!value) return
    if (seen.has(value)) {
      seen.get(value).count += 1
      return
    }
    seen.set(value, { id: value, label: bannerPlaceOf(row), count: 1 })
  })
  return [...seen.values()].sort((a, b) => a.label.localeCompare(b.label, 'uk'))
}

/** The filters, empty — one shape for the state, the reset button and the tests. */
export const EMPTY_BANNER_FILTERS = {
  query: '',
  status: 'all',
  pageId: '',
  slotKey: '',
  from: '',
  to: '',
}

/** True when at least one filter narrows the list (the reset button appears). */
export function filtersAreOn(filters = {}) {
  return Object.keys(EMPTY_BANNER_FILTERS).some(
    (key) => String(filters?.[key] ?? '') !== String(EMPTY_BANNER_FILTERS[key])
  )
}

/** A fresh, empty filter set — what the reset button puts back. */
export const emptyFilters = () => ({ ...EMPTY_BANNER_FILTERS })

/**
 * The search field looks at what the owner would type: the banner's name, the
 * page, the place, the advertiser's link — and the ID, because a number off a
 * receipt («#12» or «12») is how a paid banner is found again.
 */
export function bannerSearchHaystack(row) {
  const page = bannerPageOf(row)
  return [
    row?.title,
    row?.id,
    `#${row?.id ?? ''}`,
    row?.slotKey,
    row?.slotName,
    row?.slotPosition,
    row?.pageId,
    page.name,
    row?.pageLabel,
    row?.parentCategoryLabel,
    page.path,
    row?.href,
    row?.note,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
}

/**
 * The rows the table shows: the five filters, applied at once.
 *
 * THE PERIOD FILTER IS AN OVERLAP, not a "starts inside" test: the owner typing
 * «1–7 грудня» wants the banners that were ON THE SITE at some moment of those
 * days, which includes one bought for a month that already began in November. A
 * banner with no dates is open-ended, so it meets every period — the same way it
 * does on the site.
 */
export function filterBannerRows(
  rows = [],
  filters = {},
  now = Date.now()
) {
  const { query = '', status = 'all', pageId = '', slotKey = '', from = '', to = '' } = filters || {}
  const wanted = String(status || 'all')
  const needle = String(query || '').trim().toLowerCase().replace(/^#/, '')
  const pageWanted = String(pageId || '').trim()
  const slotWanted = String(slotKey || '').trim()
  const fromMs = from ? parseMoment(from) : NaN
  const toMs = to ? parseMoment(to, { end: true }) : NaN

  return (Array.isArray(rows) ? rows : []).filter((row) => {
    const state = bannerListLiveStatus(row, now)

    // The archive is a place of its own: «усі стани» means the working list.
    if (wanted === ARCHIVED_STATUS) {
      if (state !== ARCHIVED_STATUS) return false
    } else if (state === ARCHIVED_STATUS) {
      return false
    } else if (wanted !== 'all' && state !== wanted) {
      return false
    }

    if (pageWanted && pageFilterValue(row) !== pageWanted) return false
    if (slotWanted && String(row?.slotKey || '').trim() !== slotWanted) return false

    if (Number.isFinite(fromMs) || Number.isFinite(toMs)) {
      const start = parseMoment(row?.startsAt)
      const end = parseMoment(row?.endsAt, { end: true })
      if (Number.isFinite(toMs) && Number.isFinite(start) && start > toMs) return false
      if (Number.isFinite(fromMs) && Number.isFinite(end) && end < fromMs) return false
    }

    if (!needle) return true
    return bannerSearchHaystack(row).includes(needle)
  })
}

// ── After a move ───────────────────────────────────────────────────────────

/**
 * What the owner reads after pressing a row's button — one sentence, describing
 * the state the banner is REALLY in now (the server's answer, not the wish).
 */
export function actionNotice(action, row, now = Date.now()) {
  const id = String(action || '').trim()
  const status = row ? bannerStatus(row, now) : ''
  const schedule = row ? scheduleLabel(row) : ''

  // A CHECK, NOT A PUBLICATION. The one sentence that has to be unambiguous:
  // every condition is met, the record says so, and the site still shows
  // nothing — otherwise the owner closes the tab believing he has published.
  if (id === 'prepare') {
    const when = String(row?.preparedAt || '').trim()
    const at = when ? formatMoment(when) : ''
    const checked = at ? `Готовність перевірено ${at}` : 'Готовність перевірено'
    if (status === 'ready') return `${checked}. Банер позначено «Готовий до публікації» — на сайті його ще немає: показ почнеться з кнопки «Опублікувати».`
    if (status === 'active' || status === 'scheduled') {
      return `${checked}. Банер уже опубліковано — його стан визначають строки показу (${schedule}).`
    }
    return `${checked}. Стан банера — ${bannerStatusLabel(status).toLowerCase()}.`
  }
  if (id === 'publish' || id === 'resume') {
    if (status === 'active') return `Банер опубліковано — він уже на сайті (${schedule}).`
    if (status === 'scheduled') {
      return `Банер опубліковано, показ почнеться ${schedule.replace(/^з /, '')}. До тієї дати на сайті його не видно.`
    }
    if (status === 'expired') {
      return 'Банер опубліковано, але строк показу вже минув — поставте нову дату завершення.'
    }
    return 'Банер опубліковано.'
  }
  if (id === 'pause') {
    return 'Банер призупинено — на сайті його не видно. Строк показу не витрачається.'
  }
  if (id === 'unpublish') return 'Банер знято з публікації. Дані й історія збережені.'
  if (id === 'archive') {
    return 'Банер прибрано в архів — зі списку й з сайту. Дані, зображення, оплата та історія збережені; повернути можна з фільтра «В архіві».'
  }
  if (id === 'restore') {
    return 'Банер повернуто з архіву — він знову у списку, і сайт показує його за його строками.'
  }
  if (id === 'delete') return 'Банер видалено назавжди.'
  return 'Готово.'
}

/** The sentence to confirm before a destructive move, or '' when none is needed. */
export const confirmFor = (action) => actionMeta(action).confirm

// ── The history ────────────────────────────────────────────────────────────

/** One stored value → a line the owner can read. */
export function historyValue(field, value) {
  const raw = value == null ? '' : value
  const text = String(raw).trim()
  const key = String(field || '')

  if (key === 'startsAt' || key === 'endsAt') {
    const ms = parseMoment(raw, { end: key === 'endsAt' })
    return Number.isFinite(ms) ? formatMoment(raw) : 'без дати'
  }
  if (key === 'price') {
    const price = Number(raw) || 0
    return price > 0 ? `${price.toLocaleString('uk-UA')} ₴` : 'без вартості'
  }
  if (key === 'imageUrl') return text ? 'завантажене зображення' : 'без зображення'
  if (text === 'true') return 'так'
  if (text === 'false') return 'ні'
  return text || '—'
}

/** «Чернетка → Активний» — the two states a history entry connects. */
export function historyStatusLine(entry) {
  const from = String(entry?.fromStatus || '').trim()
  const to = String(entry?.toStatus || '').trim()
  if (!from || !to || from === to) return ''
  return `${bannerStatusLabel(from)} → ${bannerStatusLabel(to)}`
}

/** The changed fields of one entry, ready to print under its title. */
export function historyRows(entry) {
  const changes = Array.isArray(entry?.changes) ? entry.changes : []
  return changes.map((change) => ({
    field: String(change.field || ''),
    label: String(change.label || change.field || ''),
    from: historyValue(change.field, change.from),
    to: historyValue(change.field, change.to),
  }))
}

/** «Змінено» · «Опубліковано» · «Строк показу минув» — the word of one entry. */
export function historyTitle(entry) {
  const label = String(entry?.label || '').trim()
  if (label) return label
  const action = String(entry?.action || '').trim()
  if (action) return bannerActionLabel(action)
  return 'Змінено'
}

/** Who made the change, in the panel's words. */
export function historyActor(entry) {
  const by = String(entry?.by || '').trim()
  if (!by || by === 'admin') return 'Адміністратор'
  if (by === 'system') return 'Система'
  if (by === 'buyer' || by === 'user') return 'Замовник'
  return by
}

/** «01 груд. 2026, 09:30» — when it happened. */
export const historyMoment = (entry) => formatMoment(entry?.at)

/** The tone of a history entry: a move onto the site is green, off the site red. */
export function historyTone(entry) {
  const action = String(entry?.action || '').trim()
  if (action === 'publish' || action === 'resume' || action === 'created' || action === 'restore') return 'buy'
  // «Показ розпочато» is written by the clock, not by the owner, and it puts the
  // banner ON a page: green, exactly like a publication. The author column
  // («Автоматика») is what tells the two apart — not a different colour.
  if (action === 'activated') return 'buy'
  if (action === 'prepare') return 'gold'
  if (action === 'pause') return 'warn'
  if (action === 'unpublish' || action === 'expired') return 'danger'
  return 'neutral'
}

// ── The timeline of one banner ─────────────────────────────────────────────
//
// The log below is the full truth and reads like a log: newest first, every
// field that moved, twenty lines for a banner that had a busy month. The owner
// opening it after a phone call from an advertiser asks one question first —
// «а що з ним узагалі сталося і в якому порядку?» — and a list of twenty rows
// answers it slowly.
//
// So the dialog draws the same facts ONCE, as a quiet line of milestones, and
// leaves the log underneath for the details. The steps are not a second source
// of truth: each one is the EARLIEST real entry with that action (a banner
// paused five times has one pause step, at the first time it was paused), and
// the one step that has not happened yet comes from the server's own `next`
// transition — never from a guess about what a date «should» mean.

const TIMELINE_STEPS = {
  created: { label: 'Створено', tone: 'neutral' },
  prepare: { label: 'Готовий до публікації', tone: 'gold' },
  publish: { label: 'Опубліковано', tone: 'buy' },
  resume: { label: 'Відновлено', tone: 'buy' },
  activated: { label: 'Показ розпочато', tone: 'buy' },
  pause: { label: 'Призупинено', tone: 'warn' },
  unpublish: { label: 'Знято з публікації', tone: 'danger' },
  expired: { label: 'Строк минув', tone: 'danger' },
  archive: { label: 'Прибрано в архів', tone: 'neutral' },
  restore: { label: 'Повернуто з архіву', tone: 'neutral' },
}

/**
 * The milestones of one banner, oldest first, plus the next one the clock will
 * write — `{ id, label, tone, at, done, pending }`.
 *
 * `entries` are the stored history lines (any order); `banner` supplies the
 * not-yet-happened step from the server's `lifecycle.next`. An empty answer
 * means the banner has done nothing yet, and the dialog simply draws no line —
 * a timeline of guesses is worse than no timeline.
 */
export function historyTimeline(entries = [], { banner = null } = {}) {
  const rows = Array.isArray(entries) ? entries : []
  const seen = new Map()
  rows.forEach((entry) => {
    const action = String(entry?.action || '').trim()
    const meta = TIMELINE_STEPS[action]
    if (!meta) return
    const at = parseMoment(entry?.at)
    const known = seen.get(action)
    // The FIRST time an action was written is the milestone; a banner paused and
    // resumed ten times still has one «Призупинено» on the line.
    if (known && !(Number.isFinite(at) && at < known.at)) return
    seen.set(action, {
      id: action,
      label: meta.label,
      tone: meta.tone,
      at: Number.isFinite(at) ? at : 0,
      moment: Number.isFinite(at) ? formatMoment(entry?.at) : '',
      done: true,
      pending: false,
    })
  })

  const steps = [...seen.values()].sort((a, b) => a.at - b.at)

  // The one step nobody has written yet: what the clock will do next, taken from
  // the server's own lifecycle block (the same block the state strip prints).
  const next = banner?.lifecycle?.next || null
  const nextAt = next?.at ? parseMoment(next.at) : NaN
  if (next && Number.isFinite(nextAt)) {
    const waiting = String(next.action || '') === 'activate'
    steps.push({
      id: waiting ? 'scheduled' : 'complete',
      label: waiting ? 'Показ почнеться' : 'Показ завершиться',
      tone: waiting ? 'gold' : 'neutral',
      at: nextAt,
      moment: formatMoment(next.at),
      done: false,
      pending: true,
    })
  }
  return steps
}
