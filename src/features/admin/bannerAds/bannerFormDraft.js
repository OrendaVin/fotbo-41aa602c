// ── THE FORM'S OWN ARITHMETIC — no React, no fetch, no database ─────────────
//
// Everything the banner form needs to DECIDE lives here, so the panel, the
// server and the check scripts all ask the same functions:
//
//   what a fresh draft is            emptyDraft()
//   what an existing banner is       draftFromBanner(row)
//   which pages may be offered       pageChoices(pages, { query, type })
//   what a chosen page means         describePage(page) → parent, type, address
//   which places that page sells     placesForDraft(slots, draft)
//   how big those places are         sizeOfSlot(slot) · boxesOfSlot(slot)
//   whether the picture fits         fitOf(draft, slot)
//   what the save sends              payloadOf(draft) · problemsOf(draft, ctx)
//   what the period costs            termDaysOfDraft(draft) · quoteOfDraft(draft)
//
// WHY IT IS A MODULE AND NOT CODE INSIDE THE COMPONENT. Two readers already need
// these answers — the form and the banner table that lists what was saved — and
// a third (a test) cannot render JSX. A rule written inside a component can only
// be checked by driving the screen; a rule written here is one import away.
//
// NOTHING HERE INVENTS A PAGE OR A PLACE. Pages come from the Router's own
// registry (src/lib/sitePages.js), places from the canonical slot registry
// (src/lib/adSlotRegistry.js, overlaid by the owner's rows on the server). This
// module only filters and describes them.

import {
  DEVICE_LABELS,
  fitModeLabel,
  sizeLabel,
  slotSizeIsSet,
  slotSizeOf,
} from '../../../lib/bannerSize.js'
// The ONE fit engine: the three boxes of a place, the picture inside them and
// the proportion of the frame are computed there and nowhere else, so the panel's
// preview and the page a visitor loads cannot drift apart (part 7.3).
import { placeFit } from '../../../lib/bannerFit.js'
import {
  BANNER_EDITABLE_FIELDS,
  BANNER_STATUS,
  bannerFitWarning,
  bannerStatus,
  bannerStatusLabel,
  formatMoment,
  formSettings,
  normalizeMomentInput,
  parseMoment,
  placeHolder,
  slotsForPage,
  toInputMoment,
  validateBannerDraft,
} from '../../../lib/bannerSchedule.js'
// The clock's own derivation (part 7.4): what the two dates in the form mean, and
// when the site will start and finish the campaign without anybody pressing
// anything. The panel prints it; it never re-derives it.
import { bannerLifecycle, remainingLabel } from '../../../lib/bannerLifecycle.js'
import { termDaysForWindow, termForDays, quoteBannerPrice, BANNER_TERM_NOTE } from '../../../lib/bannerPricing.js'
import { publishGate } from '../../../lib/bannerPublishGate.js'
import { priceLabel } from '../../../lib/promotionPricing.js'
import { filterSitePages, pageTypeOptions } from '../../../lib/sitePages.js'
import { pageTypeHint, pageTypeLabel } from '../../../lib/pageTypes.js'
import { optionOfPage } from './pagePickerIndex.js'

const text = (value) => String(value ?? '').trim()

const DAY_MS = 24 * 60 * 60 * 1000

// ── Which places the site really draws ─────────────────────────────────────
//
// The registry (src/lib/adSlotRegistry.js) knows every place the panel may SELL,
// but a place is drawable only when a page mounts a strip for it. A registry
// entry nobody mounts would be a place an advertiser pays for and never sees, so
// the form refuses to offer it — and says why, instead of hiding the row.
//
// This list is not a second source of truth about the SITE: it mirrors the
// `slotKey="…"` mounts, and `scripts/ad-slots-mount-check.mjs` reads the real
// page files and fails the build when the two disagree. Adding a strip to a page
// is therefore a two-line change: the `<AdSlotMount slotKey="…" />` and this key.
export const DRAWABLE_SLOT_KEYS = new Set([
  'home_top',
  'home_mid',
  'home_bottom',
  'catalog',
  'catalog_grid',
  'catalog_bottom',
  'listing_inline',
  'shop_top',
  'shop_bottom',
  'content_top',
  'content_bottom',
])

/** Is this place drawn by a page at all? An `orphan` row never is. */
export const slotIsDrawn = (slot) => Boolean(slot) && !slot.orphan && DRAWABLE_SLOT_KEYS.has(text(slot.key))

/** The owner switched the place off — a banner there waits instead of showing. */
export const slotIsOff = (slot) => text(slot?.status) === 'disabled'

// ── The draft ──────────────────────────────────────────────────────────────

/**
 * A new banner: every field the form owns, empty, in the shape a controlled
 * input can hold. `price` stays a string until the save coerces it, because
 * «порожньо» and «0» are different answers to an owner.
 */
export function emptyDraft() {
  return {
    title: '',
    pageId: '',
    pageType: '',
    pagePath: '',
    // The page in words: its own name and the branch above it. Stored with the
    // address so a saved banner can always say where it stands (see pageFieldsOf).
    pageLabel: '',
    parentCategoryLabel: '',
    slotKey: '',
    imageUrl: '',
    imageWidth: '',
    imageHeight: '',
    avgColor: '',
    imageFilename: '',
    href: '',
    price: '',
    // The paid period, in days. Left empty it is DERIVED from the two dates
    // below (see draftTermDays) — the form has no «days» box of its own, because
    // two places to say «7 днів» is one place too many.
    termDays: '',
    startsAt: '',
    endsAt: '',
    note: '',
  }
}

/**
 * A stored banner → the same shape.
 *
 * The two dates become what `<input type="datetime-local">` shows (local zone);
 * everything else is copied as it is stored. `imageFilename` is not stored — a
 * banner keeps the picture's address, not the name of the file it came from — so
 * the field falls back to the last segment of the address.
 */
export function draftFromBanner(row = {}) {
  const banner = row || {}
  const draft = emptyDraft()
  BANNER_EDITABLE_FIELDS.forEach((field) => {
    if (!Object.prototype.hasOwnProperty.call(banner, field)) return
    draft[field] = banner[field] == null ? '' : String(banner[field])
  })
  draft.startsAt = toInputMoment(banner.startsAt)
  draft.endsAt = toInputMoment(banner.endsAt)
  // The money is read the way it was WRITTEN. The banner's `price` column holds
  // the amount that is charged — which for a banner sold from the price list is
  // the tariff, not something the owner chose. Putting that number into the
  // «індивідуальна вартість» box would turn every edit into a manual price and
  // freeze the banner against the price list. So the box shows only a real
  // override, and the calculated amount is printed by the price block instead.
  const override = Number(banner.priceOverride) || 0
  draft.price = override > 0 ? String(override) : ''
  // The period is the two dates; a stored length is not copied back into a box
  // that would then outvote a date the owner changes afterwards.
  draft.termDays = ''
  draft.imageFilename = fileNameOf(banner.imageUrl)
  return draft
}

/** «/uploads/1794-banner.png» → «1794-banner.png» */
export function fileNameOf(url) {
  const raw = text(url)
  if (!raw) return ''
  const clean = raw.split('?')[0].split('#')[0]
  const parts = clean.split('/')
  return parts[parts.length - 1] || clean
}

/** Is the draft still untouched? Used to leave the screen without a warning. */
export function draftIsEmpty(draft = {}) {
  return Object.entries(emptyDraft()).every(
    ([key, value]) => String(draft?.[key] ?? '') === String(value)
  )
}

// ── Pages ──────────────────────────────────────────────────────────────────

/**
 * What a chosen page IS, in the words the form prints.
 *
 * A catalog page's name already carries its section — «Каталог — Бокси» — and a
 * sub-category's carries its parent tile — «Одяг і взуття — Кросівки». So the
 * parent is not guessed and not fetched a second time: it is read off the name
 * the registry built, and printed as its own line above the page's own name.
 */
export function describePage(page) {
  if (!page) return null
  const name = text(page.name)
  const split = name.split(/\s+—\s+/)
  const parent = split.length > 1 ? split[0] : ''
  const own = split.length > 1 ? split.slice(1).join(' — ') : name
  return {
    key: text(page.key),
    name,
    parent,
    own,
    path: text(page.path),
    type: text(page.type),
    typeLabel: pageTypeLabel(page.type),
    typeHint: pageTypeHint(page.type),
    adEnabled: Boolean(page.adEnabled),
    note: text(page.note),
    isCategory: ['category', 'subcategory'].includes(text(page.type)),
  }
}

/** The page the draft points at, out of the registry's own list. */
export function pageOfDraft(draft = {}, pages = []) {
  const wanted = text(draft?.pageId)
  if (!wanted) return null
  return (Array.isArray(pages) ? pages : []).find((page) => text(page.key) === wanted) || null
}

/** The draft fields a chosen page sets — one call, so they can never disagree. */
export function pageFieldsOf(page, pageIndex = null) {
  const described = describePage(page)
  if (!described) {
    return {
      pageId: '',
      pageType: '',
      pagePath: '',
      pageLabel: '',
      parentCategoryLabel: '',
    }
  }
  // The branch is named by the picker's index, which resolves it from the
  // ADDRESSES of the catalogue («Каталог · Одяг»), not from a title's wording.
  // Without the index (a caller that only has the record) the name is split —
  // still true, just less precise.
  const option = pageIndex ? optionOfPage(pageIndex, page) : null
  if (option) {
    return {
      pageId: option.id,
      pageType: option.type,
      pagePath: option.path,
      pageLabel: option.own,
      parentCategoryLabel: option.branch.join(' · '),
    }
  }
  return {
    pageId: described.key,
    pageType: described.type,
    pagePath: described.path,
    pageLabel: described.own,
    parentCategoryLabel: described.parent,
  }
}

/**
 * What the draft's page selection IS, for the parts of the form that only print
 * it: the band under the title, the sentence about a page that left the list.
 *
 * `known` says whether the page is still among the site's real pages. A stored
 * banner whose page has since been renamed or withdrawn keeps its written name
 * and address — the form says exactly that instead of showing an empty field the
 * owner would read as «сторінку загублено».
 */
export function pageSummaryOf(draft = {}, pageIndex = null) {
  const page = pageOfDraft(draft, pageIndex ? pageIndex.options.map((option) => option.raw) : [])
  const option = pageIndex ? optionOfPage(pageIndex, page || draft) : null
  if (option) {
    return {
      known: true,
      name: option.own,
      branch: option.branch.join(' · '),
      path: option.path,
      typeLabel: option.typeLabel,
      adEnabled: option.adEnabled,
      label: [option.branch.join(' · '), option.own].filter(Boolean).join(' · '),
    }
  }
  const storedLabel = text(draft?.pageLabel)
  const storedParent = text(draft?.parentCategoryLabel)
  const storedPath = text(draft?.pagePath)
  if (!storedLabel && !storedParent && !storedPath) return null
  return {
    known: false,
    name: storedLabel || storedPath,
    branch: storedParent,
    path: storedPath,
    typeLabel: pageTypeLabel(draft?.pageType),
    adEnabled: false,
    label: [storedParent, storedLabel].filter(Boolean).join(' · ') || storedPath,
  }
}

/**
 * The rows the picker lists. Closed pages (cart, checkout, cabinet, an invoice)
 * are NOT filtered out: hiding them would make the site look smaller than it is.
 * They are listed, marked «реклами немає» and cannot be chosen.
 */
export function pageChoices(pages, { query = '', type = 'all', adOnly = false } = {}) {
  return filterSitePages(pages, { query, type, adOnly })
}

/** The type filter's options, with the real rows counted. */
export const pageTypeChoices = (pages) => pageTypeOptions(pages)

// ── Places ────────────────────────────────────────────────────────────────

/**
 * The places a page may sell: the registry's own answer, minus the ones no page
 * draws. A page without a choice yet (nothing picked) sells nothing, so the
 * picker can honestly say «спершу оберіть сторінку».
 */
export function placesForDraft(slots = [], draft = {}) {
  if (!text(draft?.pageType)) return []
  return slotsForPage(slots, {
    pageId: text(draft.pageId),
    pageType: text(draft.pageType),
    path: text(draft.pagePath),
  })
}

/** The same list split into «можна обирати» and «є в реєстрі, але не малюється». */
export function placeGroups(slots = [], draft = {}) {
  const all = placesForDraft(slots, draft)
  return {
    all,
    drawn: all.filter((slot) => slotIsDrawn(slot)),
    undrawn: all.filter((slot) => !slotIsDrawn(slot)),
  }
}

/** The place by its key, out of the list the options endpoint returned. */
export function slotOfDraft(slots = [], slotKey = '') {
  const wanted = text(slotKey)
  if (!wanted) return null
  return (
    (Array.isArray(slots) ? slots : []).find(
      (slot) => text(slot?.key) === wanted || text(slot?.id) === wanted
    ) || null
  )
}

/**
 * Which of these places already hold a live banner on these pages —
 * `{ [slotKey]: banner }`.
 *
 * The place draws one banner at a time, so this is what the picker marks with
 * «зайняте»: the owner sees the price of choosing that row before he uploads a
 * creative for a strip the page will not give him today. Nothing is hidden — an
 * occupied place stays choosable, because a second advert normally QUEUES behind
 * the first — but the row says who is standing there.
 */
export function occupiedPlaces(
  slots = [],
  draft = {},
  banners = [],
  { now = Date.now(), selfId = '' } = {}
) {
  const map = {}
  const candidate = {
    pageId: text(draft?.pageId),
    pageType: text(draft?.pageType),
    pagePath: text(draft?.pagePath),
  }
  ;(Array.isArray(slots) ? slots : []).forEach((slot) => {
    const holder = placeHolder({ ...candidate, slotKey: slot.key }, banners, {
      now,
      selfId: text(selfId),
    })
    if (holder) map[text(slot.key)] = holder
  })
  return map
}

// ── Sizes ─────────────────────────────────────────────────────────────────

/**
 * The size model of a place: the creative's own pixels, the display cap of each
 * screen, the height ceiling and the fit rule — resolved by the one function the
 * storefront draws with (src/lib/bannerSize.js).
 *
 * `slotSizeOf` reads the numbers from whichever level of the record carries them
 * — the registry spreads them, the form's options endpoint nests them under
 * `size` — so the panel prints the place's own numbers and never the layout
 * fallback (that fallback is why a 600-px tile used to read «1240 × 155»).
 */
export function sizeOfSlot(slot) {
  if (!slot) return null
  return slotSizeOf(slot)
}

/**
 * The place's size, or the plain reason a banner cannot be built on it.
 *
 * Three states, each with one sentence the form can print as it is:
 *
 *   none     no place chosen yet — the size belongs to the place, so there is
 *            nothing to show and nothing to guess;
 *   unset    the place exists but nobody set the size of the creative that will
 *            stand in it (the numbers are the layout's default). A draft may be
 *            kept; a PUBLISH is refused — see validateBannerDraft — because the
 *            page would draw the picture at a width it never reserved;
 *   ok       the numbers are the place's own and the form only prints them.
 *
 * Nothing here can be typed: the banner form has no width or height input, on
 * purpose («розмір задається місцю, не банеру»).
 */
export function sizeGuardOf(slot) {
  if (!slot) {
    return {
      state: 'none',
      size: null,
      width: 0,
      height: 0,
      message: 'Розмір з’явиться, щойно ви оберете рекламне місце: він належить місцю, а не банеру.',
    }
  }
  const size = sizeOfSlot(slot)
  const width = Math.round(Number(size?.width) || 0)
  const height = Math.round(Number(size?.height) || 0)
  if (!width || !height) {
    return {
      state: 'none',
      size: null,
      width: 0,
      height: 0,
      message:
        'Для цього рекламного місця не задано розмір банера. Задайте ширину й висоту у вкладці «Місця розміщення» — у картці банера розмір не вводиться.',
    }
  }
  if (!slotSizeIsSet(slot)) {
    return {
      state: 'unset',
      size,
      width,
      height,
      message: `Власний розмір цього місця ще не задано — показано типовий розмір макета сторінки, ${sizeLabel(size)}. Задайте розмір у «Місцях розміщення», інакше банер не опублікується.`,
    }
  }
  return { state: 'ok', size, width, height, message: '' }
}

/**
 * The box each screen gets, in px — read from the ONE fit engine.
 *
 * Part 7.3 put the whole geometry of an advert in src/lib/bannerFit.js, because
 * the owner approves three boxes in the panel and the visitor is given three
 * boxes on the page: two copies of that arithmetic is exactly how a preview
 * starts promising a strip the site will not draw. So this reader no longer
 * does any sums of its own — it asks `placeFit()` (the same call the storefront
 * mounts, the panel previews and the publish gate checks) and hands the answer
 * on. A caller that needed `displayBox()` before needs nothing changed: the
 * numbers are the same numbers, now computed in one place.
 */
export function boxesOfSlot(slot) {
  if (!slot) return {}
  return placeFit(slot).boxes || {}
}

/**
 * The four lines the form prints under «Розмір цього місця»: the creative, the
 * three screens and the fit rule. Values are ready-made labels — a screen never
 * formats a number on its own.
 */
export function sizeRowsOfSlot(slot) {
  const size = sizeOfSlot(slot)
  if (!size) return []
  const boxes = boxesOfSlot(slot)
  const ceiling = Number(size.maxHeight) || 0
  return [
    { id: 'creative', label: 'Макет банера', value: sizeLabel(size) },
    { id: 'desktop', label: DEVICE_LABELS.desktop, value: sizeLabel(boxes.desktop) },
    { id: 'tablet', label: DEVICE_LABELS.tablet, value: sizeLabel(boxes.tablet) },
    { id: 'mobile', label: DEVICE_LABELS.mobile, value: sizeLabel(boxes.mobile) },
    {
      id: 'ceiling',
      label: 'Обмеження висоти',
      value: ceiling ? `${ceiling} px` : 'без обмеження',
    },
    { id: 'fit', label: 'Правило показу', value: fitModeLabel(size.fitMode) },
  ]
}

/** Which screens the place is switched on for — what the preview must respect. */
export function devicesOfSlot(slot) {
  return {
    desktop: slot?.deviceDesktop !== false,
    mobile: slot?.deviceMobile !== false,
  }
}

/**
 * Does the advertiser's picture suit the place?
 * Returns `{ level: 'none' | 'ok' | 'warn', message }` — the rule lives in
 * src/lib/bannerSchedule.js and is shared with the server's own validation.
 */
export function fitOf(draft = {}, slot = null) {
  return bannerFitWarning(
    { imageWidth: draft?.imageWidth, imageHeight: draft?.imageHeight },
    sizeOfSlot(slot) || {}
  )
}

// ── The schedule ──────────────────────────────────────────────────────────

/** The quick periods under the two date fields. `days: 0` means «без кінця». */
export const DATE_PRESETS = [
  { id: '7', label: '7 днів', days: 7 },
  { id: '14', label: '14 днів', days: 14 },
  { id: '30', label: '30 днів', days: 30 },
  { id: '0', label: 'Без кінця', days: 0 },
]

/** The end of a period `days` from now, as a datetime-local value. */
export function endAfterDays(days, now = Date.now()) {
  if (!Number(days)) return ''
  return toInputMoment(now + Number(days) * DAY_MS)
}

/**
 * Do two moments look the same IN THIS FORM?
 *
 * A `datetime-local` field holds minutes, a stored row holds milliseconds, and
 * `draftFromBanner` truncates when it loads the row. Comparing the full instants
 * would therefore report «дати змінено» on a card nobody touched — the exact
 * sentence that is supposed to mean «the schedule will be recalculated on save».
 * The question is asked at the resolution the owner can actually change, so the
 * band appears when a date was edited and never because of a leftover second.
 */
export function sameInputMoment(a, b) {
  return toInputMoment(a) === toInputMoment(b)
}

/** Which preset the stored end date corresponds to — so the chip can be on. */
export function presetOf(draft = {}, now = Date.now()) {
  const end = String(draft?.endsAt || '').trim()
  if (!end) return '0'
  const ms = Date.parse(end.length <= 16 ? `${end}:00` : end)
  if (!Number.isFinite(ms)) return ''
  const days = Math.round((ms - now) / DAY_MS)
  const found = DATE_PRESETS.find((preset) => preset.days && Math.abs(preset.days - days) < 0.5)
  return found ? found.id : ''
}

// ── The money: which length the period is, and what it costs ──────────────

/**
 * How many days the draft's own dates add up to.
 *
 * The form has no «days» input — the dates ARE the period — so this is the one
 * answer the price block, the validation and the save all use. An explicit
 * `termDays` still wins (a screen that sells a package can set it), and an
 * empty budget of days means «без обмеження строку», which no tariff covers.
 */
export function termDaysOfDraft(draft = {}, now = Date.now()) {
  const explicit = Math.round(Number(draft?.termDays))
  if (Number.isFinite(explicit) && explicit > 0) return explicit
  return termDaysForWindow({ startsAt: draft?.startsAt, endsAt: draft?.endsAt }, now)
}

/**
 * The draft's period priced against the lengths on sale.
 *
 * `terms` is the list the options endpoint returned (`pricing.terms`) — the same
 * rows «Ціни та знижки» edits, already carrying the price of this moment. The
 * answer is the term the period pays for, whether it matched exactly, and the
 * sentence to print when it did not; nothing here formats money, because the
 * term's own labels already do.
 */
export function pricingOfDraft(draft = {}, terms = [], now = Date.now()) {
  const days = termDaysOfDraft(draft, now)
  const resolved = termForDays(days, terms)
  return {
    days,
    term: resolved.term,
    matched: Boolean(resolved.term),
    exact: Boolean(resolved.exact),
    note: resolved.note || '',
  }
}

/** The same quote the SERVER will settle on save, from the terms on screen. */
export function quoteOfDraft(draft = {}, terms = [], now = Date.now()) {
  const days = termDaysOfDraft(draft, now)
  return quoteBannerPrice({ termDays: days, now, terms })
}

/**
 * What the two dates in the form MEAN — before and after the save.
 *
 * The banner's state, its next automatic transition and the window the site will
 * really use are all derived by `bannerLifecycle()` (src/lib/bannerLifecycle.js)
 * — the engine the background scheduler plans its transitions from — so this is
 * not a second opinion about «коли банер стоятиме на сайті», it is the same one
 * asked about the values that are on screen right now.
 *
 * Two facts make it honest:
 *
 *   the row     a saved banner carries its own `lifecycle` block, including the
 *               PAID window. Editing a date does not lift the clamp: extending a
 *               period with the keyboard is not a payment, and the line says so;
 *   the diff    `datesChanged` compares the two fields with what is stored, so
 *               «після збереження показ перерахується» appears only when there is
 *               something to recalculate.
 *
 * A brand-new banner has nothing stored to compare with: the answer is then a
 * preview of its first period, which is what the band already prints.
 */
export function draftLifecycle(draft = {}, { banner = null, now = Date.now() } = {}) {
  const stored = banner && typeof banner === 'object' ? banner : null
  const startsAt = normalizeMomentInput(draft?.startsAt)
  const endsAt = normalizeMomentInput(draft?.endsAt)
  const storedStart = normalizeMomentInput(stored?.startsAt)
  const storedEnd = normalizeMomentInput(stored?.endsAt)
  // The stored row's own lifecycle (with the paid window inside) travels with the
  // draft, so the derivation sees the same facts the server will see on save.
  const row = {
    ...(stored || {}),
    startsAt,
    endsAt,
    // The question is «а що буде, коли я це опублікую?», so the owner's current
    // intent (a draft, a paused banner) is not part of the answer.
    status: 'published',
    enabled: true,
  }
  const info = bannerLifecycle(row, { now })
  // The window the site will really use — the typed dates tightened by the
  // PAID one. Printed beside the typed values, because the two can differ and
  // an owner who typed «до 31 грудня» over a seven-day payment must read
  // «показ завершиться 08 грудня» before saving, not after.
  const effectiveStart = info.effective.hasStart ? new Date(info.effective.startMs).toISOString() : ''
  const effectiveEnd = info.effective.hasEnd ? new Date(info.effective.endMs).toISOString() : ''
  return {
    status: info.status,
    statusLabel: bannerStatusLabel(info.status),
    startsAt,
    endsAt,
    startsAtLabel: startsAt ? formatMoment(startsAt) : 'одразу після публікації',
    endsAtLabel: endsAt ? formatMoment(endsAt) : 'без дати завершення',
    // What will actually happen, which is what the band promises.
    effectiveStart,
    effectiveEnd,
    effectiveStartLabel: effectiveStart ? formatMoment(effectiveStart) : 'одразу після публікації',
    effectiveEndLabel: effectiveEnd ? formatMoment(effectiveEnd) : 'без дати завершення',
    datesChanged: Boolean(stored) && (!sameInputMoment(startsAt, storedStart) || !sameInputMoment(endsAt, storedEnd)),
    clampedByPaid: info.effective.clampedByPaid,
    // A start typed BEFORE the paid period begins is held back by the same
    // clamp, and the sentence the owner needs is a different one.
    clampedStartByPaid: info.effective.clampedStartByPaid,
    // The two moments the engine will use. `effectiveEndMs` used to be called
    // `paidEndMs` — the rename says what the number is: the END of the window
    // the site will draw in, whether the money shortened it or not.
    effectiveStartMs: info.effective.hasStart ? info.effective.startMs : NaN,
    effectiveEndMs: info.effective.hasEnd ? info.effective.endMs : NaN,
    // Kept for the callers written before the rename: the same number.
    paidEndMs: info.effective.hasEnd ? info.effective.endMs : NaN,
    next: info.next && Number.isFinite(info.next.at)
      ? { action: info.next.action, at: new Date(info.next.at).toISOString(), label: info.next.label }
      : null,
    remaining: info.next && Number.isFinite(info.next.at) ? remainingLabel(info.next.at - now) : '',
  }
}

/**
 * What to add to the «Збережено» notice when the money holds the dates back.
 *
 * The server answers a save with a `schedule` report (`resyncBannerSchedule` in
 * src/lib/bannerLifecycle.js): the window it really stored, and whether the paid
 * period shortened either end of it. An owner who typed «до 31 грудня» over a
 * seven-day payment has to read «показ завершиться 08 грудня» in the same breath
 * as «Збережено» — otherwise the banner quietly stops a week early and the tab
 * is long closed. An empty string when the money did not interfere, so the usual
 * sentence is not padded with a sentence about nothing.
 */
export function scheduleClampSentence(schedule = null) {
  const clamp = schedule && typeof schedule === 'object' ? schedule.clamp : null
  const effective = schedule && typeof schedule === 'object' ? schedule.effective : null
  if (!clamp || (!clamp.start && !clamp.end) || !effective) return ''
  const parts = []
  if (clamp.start && effective.startsAt) {
    parts.push(`показ не почнеться раніше за ${formatMoment(effective.startsAt)}`)
  }
  if (clamp.end && effective.endsAt) {
    parts.push(`показ завершиться ${formatMoment(effective.endsAt)}`)
  }
  if (!parts.length) return ''
  return `Строк перераховано за оплаченим періодом: ${parts.join(', ')}. Зміна дат оплату не подовжує.`
}

/**
 * The money the price block prints: base → discount → total.
 *
 * Three rules, all of them the server's own (src/lib/bannerPricing.js →
 * applyBannerPricing), repeated here so the form can print the figure BEFORE the
 * save instead of promising one number and storing another:
 *
 *   the length     the two dates are the period; the tariff that covers it is
 *                  the one charged (an exact length wins, otherwise the shortest
 *                  that covers it) and `note` says which of the two happened;
 *   the campaign   the discount is the one the price list applies at this
 *                  moment — never a number typed into the form;
 *   the owner      an individual amount, when he named one, wins over the
 *                  tariff, and the discount is then read as «база − його сума».
 *
 * `priced` is false when nothing could be quoted at all (no dates, no tariff) —
 * the block then says so instead of printing «0 ₴» as if the banner were free.
 */
export function priceViewOfDraft(draft = {}, terms = [], now = Date.now()) {
  const quote = quoteOfDraft(draft, terms, now)
  const manual = Math.round(Number(draft?.price)) || 0
  // Typing the calculated figure into the box is not an override: the banner
  // keeps following the price list (same rule as the server's).
  const isManual = manual > 0 && manual !== quote.finalPrice
  const base = quote.basePrice
  const discount = isManual ? Math.max(0, base - manual) : quote.discountAmount
  const final = isManual ? manual : quote.finalPrice
  const percent = base > 0 && discount > 0 ? Math.round((discount / base) * 100) : 0
  // A period that has already run out is not «no period»: the dates are there,
  // they are simply behind us, and the sentence under the ledger must say that
  // rather than ask for a date the owner is looking at.
  const end = parseMoment(draft?.endsAt, { end: true })
  const expired = Number.isFinite(end) && end <= now

  return {
    ...quote,
    // The period the owner's dates make — the tariff's own length is `termDays`.
    days: quote.requestedDays,
    expired,
    note: !quote.termDays && expired ? BANNER_TERM_NOTE.expired : quote.note,
    manual,
    isManual,
    source: isManual ? 'manual' : 'price-list',
    base,
    discount,
    final,
    percent,
    baseLabel: priceLabel(base),
    discountLabel: priceLabel(discount),
    finalLabel: priceLabel(final),
    hasDiscount: discount > 0,
    priced: Boolean(quote.termDays) || isManual,
  }
}

// ── What the save sends, and what it refuses ──────────────────────────────

/**
 * The draft as the API wants it.
 *
 * Only the fields the form owns are sent. Two numbers are cast here rather than
 * in the component, because the server validates what it receives: a price left
 * empty is 0 (nothing owed), and a picture size the browser could not read — a
 * GIF, an SVG — is sent as `undefined` so an existing number is not erased.
 */
export function payloadOf(draft = {}) {
  const width = Number(draft?.imageWidth) || 0
  const height = Number(draft?.imageHeight) || 0
  const price = draft?.price === '' || draft?.price == null ? 0 : Number(draft.price)
  const priceIsNumber = Number.isFinite(price) && price > 0
  return {
    title: text(draft?.title),
    pageId: text(draft?.pageId),
    pageType: text(draft?.pageType),
    pagePath: text(draft?.pagePath),
    // The selection in words travels WITH the address: the table prints the
    // name, the history keeps it, and a page that is renamed later cannot leave
    // a stored banner with only a query string to show.
    pageLabel: text(draft?.pageLabel),
    parentCategoryLabel: text(draft?.parentCategoryLabel),
    slotKey: text(draft?.slotKey),
    imageUrl: text(draft?.imageUrl),
    imageWidth: width || undefined,
    imageHeight: height || undefined,
    avgColor: text(draft?.avgColor),
    href: text(draft?.href),
    price: priceIsNumber ? price : 0,
    // The amount the owner named himself, under the name the money side reads.
    // `0` means «не вказано» — then the price comes from the price list for the
    // period, which the server settles on every save (src/lib/bannerPricing.js).
    priceOverride: priceIsNumber ? price : 0,
    // The paid period. An empty box is not «no period»: the server derives it
    // from the two moments below, exactly as draftTermDays() does on screen.
    termDays: Number(draft?.termDays) > 0 ? Math.round(Number(draft.termDays)) : termDaysOfDraft(draft),
    // ── THE DATES TRAVEL WITH THEIR ZONE ─────────────────────────────────
    //
    // A `<input type="datetime-local">` gives «2026-12-01T10:00» — a wall clock
    // with no zone in it. The owner typed it on THEIR clock (Kyiv), the server
    // runs on another one (UTC in the container), and `new Date(text)` resolves
    // that same text in whatever zone happens to be reading it. Sent raw, the
    // two disagreed by the offset: an advertiser bought «з 10:00» and the strip
    // went live at 12:00 Kyiv, and the field jumped to 12:00 the moment the row
    // came back. So the moment is resolved HERE, once, on the clock it was typed
    // on, and then sent as an instant the server cannot misread. The empty value
    // stays empty («без обмеження строку»).
    startsAt: normalizeMomentInput(draft?.startsAt),
    endsAt: normalizeMomentInput(draft?.endsAt),
    note: text(draft?.note),
  }
}

/**
 * The one validation the form shows, run by the module the server runs.
 *
 * `publish` changes what is required: a draft may be half filled (that is what a
 * draft is for), a published banner needs a picture, a page and a period that has
 * not already run out.
 */
export function problemsOf(
  draft = {},
  { slots = [], settings = null, publish = false, now = Date.now(), banners = [], selfId = '' } = {}
) {
  return validateBannerDraft(payloadOf(draft), {
    slots,
    settings: settings || formSettings(null),
    publish: Boolean(publish),
    now,
    // The banners already on the site: a save must know whether the place it
    // aims at is free on these pages (see placeOccupant / placeTakenMessage).
    siblings: Array.isArray(banners) ? banners : [],
    selfId: text(selfId),
  })
}

/** The settings the upload field obeys — defaults when the row is not loaded yet. */
export const settingsOrDefault = (settings) => formSettings(settings || null)

// ── The publish gate: what the banner still lacks ──────────────────────────

/**
 * The checklist the gate prints, and the two questions it answers.
 *
 * A save is asked two different things, and they have two different thresholds:
 *
 *   «чи збережеться чернетка?»   a draft may lack a picture, a link, a period —
 *                                but the validator still demands a NAME, a PAGE
 *                                and a PLACE, because a banner with none of the
 *                                three is not a banner at all. Promising «any
 *                                set of fields» here would send the owner to a
 *                                red bar for pressing the button the strip told
 *                                him to press;
 *   «чи вийде вона на сайт?»     a publish needs all eight facts — name, page,
 *                                place, the place's size, the picture, the
 *                                link, the period and the money.
 *
 * WHO DECIDES. src/lib/bannerPublishGate.js — the same module the server runs
 * before it writes «Готовий до публікації» or puts a strip on a page. This
 * function is only the FORM's door to it: it turns the screen's draft into the
 * record the server would store (`payloadOf`) and passes the price list's own
 * quote for the period currently typed in — the one fact a stored row cannot
 * carry before it is saved. No rule is written here, so the strip can neither
 * promise the server's «опубліковано» nor refuse a save it would take.
 */
export function publishChecklist(
  draft = {},
  { slots = [], settings = null, now = Date.now(), banners = [], selfId = '', terms = [], currency = '₴' } = {}
) {
  // ── ONE GATE, ONE ANSWER ────────────────────────────────────────────────
  //
  // The rows used to be assembled here. They are assembled ONCE now — in
  // src/lib/bannerPublishGate.js, the module the server runs before it writes
  // «Готовий до публікації» or puts a strip on a page. This function is the
  // FORM's door to that gate: it turns the screen's draft into the record the
  // server would store (`payloadOf`) and hands it the price list's own quote for
  // the period currently typed in — the one fact a record cannot carry before it
  // is saved.
  //
  // It is a delegation and not a copy on purpose: a row printed here that the
  // server did not apply is exactly how a panel promises a publication and then
  // answers «перевірте поля» on the button it has just offered.
  const price = priceViewOfDraft(draft, terms, now)
  return {
    ...publishGate(payloadOf(draft), {
      slots,
      settings,
      now,
      siblings: banners,
      selfId,
      // The file's own name, so the row reads «banner-catalog.png · 1240 × 155 px»
      // instead of the upload address.
      pictureName: text(draft?.imageFilename),
      quote: {
        final: price.final,
        finalLabel: price.finalLabel,
        baseLabel: price.baseLabel,
        discountLabel: price.discountLabel,
        hasDiscount: price.hasDiscount,
        source: price.source,
      },
    }),
    currency,
  }
}

// ── What the bar at the bottom says ────────────────────────────────────────

/**
 * The label of the two buttons, decided in one place so the panel never prints
 * «Опублікувати» on a banner that is on the site already.
 *
 * `mode` is one of 'create' | 'draft' | 'ready' | 'published' | 'paused'
 * | 'unpublished' | 'expired' — the last five come from the banner's derived status.
 */
export function actionLabels(mode) {
  if (mode === 'create') {
    return { save: 'Зберегти чернетку', publish: 'Опублікувати', hint: '' }
  }
  if (mode === 'published') {
    return {
      save: 'Зберегти зміни',
      publish: 'Оновити на сайті',
      hint: 'Банер уже на сайті: зміни з’являться одразу після збереження.',
    }
  }
  if (mode === 'paused') {
    return { save: 'Зберегти зміни', publish: 'Відновити на сайті', hint: 'Банер призупинено — на сайті його не видно.' }
  }
  if (mode === 'expired') {
    return {
      save: 'Зберегти зміни',
      publish: 'Опублікувати знову',
      hint: 'Строк показу минув. Щоб повернути банер, змініть дату завершення.',
    }
  }
  if (mode === 'unpublished') {
    return { save: 'Зберегти зміни', publish: 'Опублікувати знову', hint: 'Банер знято з публікації.' }
  }
  if (mode === 'ready') {
    return {
      save: 'Зберегти зміни',
      publish: 'Опублікувати',
      hint: 'Усі умови виконані — на сайті банера ще немає. Показ почнеться з кнопки «Опублікувати».',
    }
  }
  return { save: 'Зберегти чернетку', publish: 'Опублікувати', hint: 'Чернетка не показується на сайті.' }
}

/**
 * The mode of the bar, from the banner the panel holds (null while creating).
 *
 * The mode is the banner's DERIVED state, not the word stored in the row: a
 * banner whose period ran out is still stored as «опублікований», but the only
 * honest advice for it is «Опублікувати знову» with a note to move the end date
 * — and a bar that said «Оновити на сайті» would be inviting the owner to press
 * a button the server refuses. `published` covers both the running and the
 * planned banner: in either case the row is on the site already.
 */
export function formModeOf(banner, now = Date.now()) {
  if (!banner) return 'create'
  const status = bannerStatus(banner, now)
  if (status === BANNER_STATUS.ACTIVE || status === BANNER_STATUS.SCHEDULED) return 'published'
  return status || BANNER_STATUS.DRAFT
}

/**
 * Has the owner typed anything the stored banner does not have yet?
 *
 * The form saves on a button, so between the last save and now the screen holds
 * changes that exist nowhere else. This is the fact behind the quiet «Є
 * незбережені зміни» mark and the warning before leaving the form — no browser
 * storage, no autosave: the draft lives in the database, and this only says
 * whether the screen has moved ahead of it.
 */
export function draftIsDirty(draft = {}, banner = null) {
  if (!banner) return !draftIsEmpty(draft)
  const stored = draftFromBanner(banner)
  return Object.keys(emptyDraft()).some(
    (key) => String(draft?.[key] ?? '') !== String(stored?.[key] ?? '')
  )
}
