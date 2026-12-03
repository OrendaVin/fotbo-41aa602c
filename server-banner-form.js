// ── THE BANNER FORM'S DATA LAYER — one banner, one place, one clock ─────────
//
// «Банерна реклама» → «Усі банери» → «Додати банер» lets the owner pick a page,
// pick a place on it, upload ONE picture, set a link, a price and a period, and
// then publish. This module is everything behind that form, and the only place
// that writes a banner:
//
//   GET    /api/banner-form/options                  admin   places, limits, statuses
//   GET    /api/banner-form/banners                  admin   every banner as it stands
//   POST   /api/banner-form/banners                  admin   create (draft or published)
//   PATCH  /api/banner-form/banners/:id              admin   edit
//   DELETE /api/banner-form/banners/:id              admin   remove a draft nothing depends on
//   POST   /api/banner-form/banners/:id/actions/:do  admin   publish · pause · resume · unpublish
//                                                            · archive · restore
//   GET    /api/banner-form/banners/:id/history      admin   the change log of one banner
//   POST   /api/banner-form/sweep                    admin   record windows that ran out
//   GET    /api/banner-form/live                     public  what a page shows right now
//
// WHY THE RULES LIVE IN src/lib/bannerSchedule.js AND NOT HERE
//
//   The panel draws a status pill long before this route is called, the public
//   page decides on its own whether a strip is still paid for, and this module
//   has the last word when a save arrives. Three readers, ONE implementation:
//   «active», «this banner belongs on that page» and «this submission is valid»
//   are answered in that module and imported here. A second copy of those rules
//   is how a panel ends up saying «активний» about a banner the page never shows.
//
// NOTHING IS DELETED, EVER. A banner is paused, unpublished, or left to run out
// — and every one of those moves is written into `bannerHistory` with the values
// it had at that moment. An advertiser asking «коли ви зняли мій банер?» gets an
// answer years later, and an image that stops being shown keeps its address.
//
// THE PLACE IS THE AUTHORITY ON SIZE. The form never asks for a banner size: the
// chosen place already stores the creative's size and its three display caps
// (task 5), so the answer this module returns carries that geometry and the form
// only prints it. One picture, every screen — no second mobile file anywhere.
//
// WHAT THIS MODULE DOES NOT TOUCH. The promotions of listings (VIP/ТОП), the
// price list, the campaigns, the orders, the receipts and the payment engine stay
// exactly as they were: this module reads and writes `adBanners`,
// `bannerHistory`, `adSlots` (read only) and `bannerFormSettings` (read only),
// and nothing else. The rows a paid order already produced in `adBanners` keep
// working — they simply arrive with a schedule and no page, which means «every
// page of this kind», and the storefront shows them as it always did.

import { randomUUID } from 'crypto'
import { existsSync } from 'fs'
import { dirname, join } from 'path'
import { fileURLToPath } from 'url'

import { buildAdSlotRegistry } from './src/lib/adSlotRegistry.js'
import { displaySizes, resolveSlotSize, slotSizeIsSet, storedSizedSlotKeys } from './src/lib/bannerSize.js'
// The money: base price and campaign from the owner's own price list
// («Ціни та знижки» → «Банери на сайті»), settled onto the banner at every save.
// This module reads those rows and writes six numbers on the banner — it does not
// own a price table, does not touch VIP/ТОП and does not touch the checkout.
import {
  BANNER_PRICE_CURRENCY,
  applyBannerPricing,
  bannerPricingOf,
  bannerTerms,
} from './src/lib/bannerPricing.js'
// The picture's rules — formats, the bytes check, the proportion hint — are the
// SAME module the upload door and the panel use (src/lib/bannerImageRules.js).
// Here they are only READ OUT, so the form is told by the server what the server
// will accept, instead of keeping a second copy of the limits.
import { bannerImageRules } from './src/lib/bannerImageRules.js'
// THE GATE. One checklist decides whether a banner may be published — the same
// module the form draws its readiness strip from (src/lib/bannerPublishGate.js).
// Here it runs on the STORED row before any move that puts the banner on the
// site, so the three doors (the form's button, the card's strip, the row in the
// list) cannot disagree about what «готовий» means.
import { gateRefusal, gateSummary, publishGate } from './src/lib/bannerPublishGate.js'
import {
  ARCHIVED_STATUS,
  BANNER_ACTIONS,
  BANNER_COLLECTION,
  BANNER_EDITABLE_FIELDS,
  BANNER_HISTORY_COLLECTION,
  BANNER_STATUS,
  BANNER_STATUS_LIST,
  FORM_SETTINGS_COLLECTION,
  bannerActionLabel,
  bannerActionPatch,
  bannerArchivePatch,
  bannerAvailableActions,
  bannerChanges,
  bannerDeleteAllowed,
  bannerDeleteRefusal,
  bannerHistoryEntry,
  bannerIsArchived,
  bannerIsPublished,
  bannerOutranks,
  bannerRestorePatch,
  bannerSnapshot,
  bannerStatus,
  bannerStatusLabel,
  bannerTimeLeft,
  buildBannerRow,
  formSettings,
  placeHolder,
  placeTakenMessage,
  scheduleLabel,
  sortHistory,
  validateBannerDraft,
} from './src/lib/bannerSchedule.js'
// The CLOCK (part 7.4). The sweep below records an ended window through the very
// same plan the background scheduler runs, and every history line — the owner's
// and the automation's — goes through one `appendBannerHistory`, so the journal
// has a single set of rules and no ending is written twice.
import {
  BANNER_MONEY_FIELDS,
  SYSTEM_ACTOR,
  appendBannerHistory,
  applyBannerTransitions,
  bannerLifecycleView,
  planBannerTransitions,
  // Part 7.4 §5: an edit of the two dates recalculates BOTH moments at once —
  // the markers, the countdown and any transition the new window already makes
  // due — without confirming a payment or lengthening a paid period.
  resyncBannerSchedule,
} from './src/lib/bannerLifecycle.js'
// The PUBLIC gate (part 7.5). The `/live` answer a page may read is the same one
// `GET /api/public/banners` gives, from the same module — one door, not two.
import { resolvePublicBanners } from './src/lib/bannerVisibility.js'

const STORE = {
  banners: BANNER_COLLECTION,
  history: BANNER_HISTORY_COLLECTION,
  settings: FORM_SETTINGS_COLLECTION,
  slots: 'adSlots',
}

/** Where the site's own files live — the one place an uploaded picture can be. */
const PUBLIC_DIR = join(dirname(fileURLToPath(import.meta.url)), 'public')

/** A ceiling on the whole log, so one busy banner cannot grow db.json for ever. */
const HISTORY_TOTAL_LIMIT = 5000

// ---------------------------------------------------------------------------
// Reading the store
// ---------------------------------------------------------------------------

const listOf = (db, key) => (Array.isArray(db?.[key]) ? db[key] : [])

const settingsOf = (db) => formSettings(db?.[STORE.settings])

/** Every place of the site, with the owner's own switches applied (read only). */
export function slotsOf(db) {
  return buildAdSlotRegistry({ rows: listOf(db, STORE.slots) }).slots
}

/**
 * Which places carry a picture size of their own (db.json → `adSlots`).
 *
 * A place registered by its layout alone has a room but no creative size: the
 * form can print the room, and a DRAFT can be kept, but a publish is refused
 * until somebody sets the numbers — that is the one place they live, and the
 * message the form shows says so. Read from the stored rows, so it is a fact
 * about the owner's data, not a guess about the layout.
 */
function sizedSlotKeys(db) {
  // The rule itself lives in src/lib/bannerSize.js, because the PUBLIC route asks
  // the same question before drawing a strip (part 7.5 §1). A second copy here
  // would sooner or later let the site draw a place the panel refuses to publish.
  return storedSizedSlotKeys(listOf(db, STORE.slots))
}

/** The registry + that one fact, for the three places that validate a save. */
function placesOf(db) {
  const sized = sizedSlotKeys(db)
  return slotsOf(db).map((slot) => ({ ...slot, sizeSet: sized.has(String(slot.key)) }))
}

/**
 * Is the banner's picture really on this server?
 *
 * The validator can only judge an ADDRESS: a path this site serves, or a picture
 * somebody hosts elsewhere. Whether the bytes are still there is a fact about the
 * disk — and a banner whose file was tidied away is a broken frame on a page, so
 * the gate is told to ask. Only the site's own uploads are checked: an outside
 * address is somebody else's server and answering «no» for it would refuse every
 * legitimately hosted creative.
 */
export function imageIsStored(url) {
  const raw = String(url || '').trim()
  if (!raw) return false
  if (/^(https?:)?\/\//i.test(raw) || /^(mailto|tel):/i.test(raw)) return true
  if (!raw.startsWith('/')) return false
  const clean = raw.split('?')[0].split('#')[0]
  try {
    return existsSync(join(PUBLIC_DIR, clean))
  } catch {
    return true
  }
}

/**
 * The gate, asked about one stored banner.
 *
 * The place list, the picture's existence and the banners already standing in
 * the same places are all things only the server knows — so they are gathered
 * here, once, and every door uses this function instead of assembling them.
 */
function gateOf(db, row, { now = Date.now(), quote = null } = {}) {
  return publishGate(row, {
    slots: placesOf(db),
    settings: settingsOf(db),
    now,
    siblings: listOf(db, STORE.banners),
    selfId: String(row?.id || ''),
    imageExists: imageIsStored,
    quote,
  })
}

/** A place as the form needs it: what it covers, and how big it is. */
function slotView(slot) {
  const size = resolveSlotSize(slot || {}, slot || {})
  const boxes = displaySizes(size)
  return {
    key: slot.key,
    id: slot.id || slot.key,
    name: slot.name,
    pageType: slot.pageType,
    pageTypes: Array.isArray(slot.pageTypes) ? slot.pageTypes : [slot.pageType].filter(Boolean),
    position: slot.position,
    positionLabel: slot.positionLabel,
    status: slot.status,
    orphan: Boolean(slot.orphan),
    deviceDesktop: slot.deviceDesktop !== false,
    deviceMobile: slot.deviceMobile !== false,
    // Carried through, not recomputed: the form must refuse a publish into a
    // place whose size was never set, and it can only know that from here.
    sizeSet: slotSizeIsSet(slot),
    size: {
      width: size.width,
      height: size.height,
      maxWidth: size.maxWidth,
      tabletMaxWidth: size.tabletMaxWidth,
      mobileMaxWidth: size.mobileMaxWidth,
      maxHeight: size.maxHeight,
      fitMode: size.fitMode,
      ratio: size.ratio,
      ratioCss: size.ratioCss,
      proportion: size.proportion,
    },
    sizes: boxes,
  }
}

/** «Головна — під банером» — the place's name, or its key if the place is gone. */
const slotName = (slots, key) =>
  slots.find((slot) => slot.key === key || slot.id === key)?.name || String(key || '—')

/**
 * One stored banner → the record the panel prints.
 *
 * Nothing is stored twice: `status`, the time left and the moves available are
 * all derived on read, so a period that ran out while the panel was closed is
 * already «строк минув» when the owner opens it.
 *
 * THE STATE IS THE CLOCK'S OWN (part 7.4). `lifecycle` below is
 * `bannerLifecycleView()` — the derivation the background scheduler plans its
 * transitions from — so the card, the list, the history and the strip a visitor
 * receives cannot describe the same banner differently. Two consequences the
 * panel now shows honestly: a period ended by the PAID window reads «Строк
 * минув» even when the dates typed in the form reach further, and an unpaid
 * banner is reported as such instead of pretending it is about to start.
 */
export function bannerView(
  row,
  { slots = [], now = Date.now(), history = [], readiness = null, settings = null, db = null, orders = null, adOrders = null } = {}
) {
  const slot = slots.find((candidate) => candidate.key === (row.slotKey || row.slot)) || null
  const place = slot ? slotView(slot) : null
  // The billing rows the paid window is read from. A caller that has the whole
  // database passes it; a caller that already holds the two lists passes them
  // directly. Neither present → no clamp, which is the panel-made banner.
  const billing = {
    orders: Array.isArray(orders) ? orders : db ? listOf(db, 'bannerOrders') : [],
    adOrders: Array.isArray(adOrders) ? adOrders : db ? listOf(db, 'adOrders') : [],
  }
  const lifecycle = bannerLifecycleView(row, { now, settings, ...billing })
  const status = lifecycle.status
  const left = bannerTimeLeft(row, now)
  // The price is READ OFF the row, never recalculated here: the amount was
  // settled when the banner was saved (src/lib/bannerPricing.js), and a price
  // list edited since then must not rewrite what an advertiser was quoted.
  const pricing = bannerPricingOf(row)
  const historyCount = history.filter((entry) => entry.bannerId === String(row.id)).length
  return {
    ...row,
    id: String(row.id || ''),
    slotKey: String(row.slotKey || row.slot || ''),
    slotName: place ? place.name : `${String(row.slotKey || row.slot || '')} — місце не знайдено`,
    slotPosition: place?.positionLabel || '',
    slotSize: place ? place.size : null,
    slotSizes: place ? place.sizes : null,
    // The clock's answer, not a second opinion: «активний» / «запланований» /
    // «строк минув» come from `bannerLifecycle()`, the same call the scheduler
    // and the storefront make.
    status,
    statusLabel: lifecycle.statusLabel,
    // What the LIST prints: the six states of the clock, or «В архіві».
    listStatus: status,
    // Everything the card needs to explain the automation: the next transition
    // with its countdown, the last one, the money, and the effective window.
    lifecycle,
    published: bannerIsPublished(row),
    schedule: scheduleLabel(row),
    timeLeft: left,
    // The moves follow the same state the pill prints: a campaign whose paid
    // period is over is offered «Опублікувати» again (the repair), not «Пауза».
    actions: bannerAvailableActions(row, now, status),
    historyCount,
    // ── Can this row be removed for good? ──────────────────────────────────
    //
    // Answered HERE, once, so the list shows the button only where the server
    // would accept it and a refusal carries the sentence that explains it. A
    // banner that was ever published or sold is archived instead — see
    // src/lib/bannerSchedule.js → `bannerDeleteAllowed`.
    archived: bannerIsArchived(row),
    archivedAt: String(row.archivedAt || ''),
    canDelete: bannerDeleteAllowed(row, { historyCount }),
    deleteRefusal: bannerDeleteAllowed(row, { historyCount })
      ? ''
      : bannerDeleteRefusal(row, { historyCount }),
    // Base → campaign → final, with the labels already formatted, so the table,
    // the form and the summary strip print one identical line of money.
    pricing,
    termLabel: pricing.termLabel,
    // ── Is this banner fit to be shown? ────────────────────────────────────
    //
    // The same checklist the form draws and the server refuses with, condensed
    // to a verdict, a count and the rows that fail. It travels with every row
    // (`null` only for a caller that did not ask), so the list can print «6 з 8»
    // without opening the card — and it is DERIVED, never stored: a row cannot
    // carry yesterday's verdict about a picture that has been deleted since.
    readiness: readiness || null,
  }
}

/** Every banner, newest first — what the «Усі банери» table lists. */
export function bannersView(db, now = Date.now()) {
  // The places come from the SAME reader the validator uses (`placesOf`), so the
  // size a row prints and the size the gate checks are one number, not two.
  const slots = placesOf(db)
  const history = listOf(db, STORE.history)
  return listOf(db, STORE.banners)
    .map((row) =>
      bannerView(row, {
        slots,
        now,
        history,
        // The billing rows, so the paid window of a banner bought through an
        // order tightens its dates here exactly as it does on the site.
        db,
        // An archived row is on no page, so «готова вона до публікації?» about it
        // is a question with no meaning — and eight validator runs per row on a
        // screen that never asks them would only cost time.
        readiness: bannerIsArchived(row) ? null : gateSummary(gateOf(db, row, { now })),
      })
    )
    .sort((a, b) => {
      const rank = { [BANNER_STATUS.ACTIVE]: 0, [BANNER_STATUS.SCHEDULED]: 1 }
      const delta = (rank[a.status] ?? 2) - (rank[b.status] ?? 2)
      if (delta) return delta
      return String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
    })
}

/** How many banners stand in each state — the chips above the table. */
export function bannerCounts(rows = []) {
  const counts = { total: 0, archived: 0 }
  BANNER_STATUS_LIST.forEach((status) => {
    counts[status.id] = 0
  })
  rows.forEach((row) => {
    // An archived banner is counted in the archive, never in «Активний»: the
    // chips above the working list must add up to the list itself.
    if (row.listStatus === ARCHIVED_STATUS || row.archived) {
      counts.archived += 1
      return
    }
    counts.total += 1
    if (counts[row.listStatus] != null) counts[row.listStatus] += 1
  })
  counts.live = counts[BANNER_STATUS.ACTIVE] || 0
  return counts
}

/** The options a fresh form needs: the places, the limits and the vocabulary. */
export function bannerFormOptions(db) {
  const settings = settingsOf(db)
  const slots = placesOf(db).map(slotView)
  // The picture's own rules, as the SERVER will apply them to the upload: the
  // accepted formats, the file ceiling and the minimum width. The field prints
  // them and pre-checks against them, so a file refused by this answer is
  // refused before it has travelled anywhere (src/lib/bannerImageRules.js).
  const images = bannerImageRules(settings)
  return {
    settings: {
      allowedMimeTypes: settings.allowedMimeTypes,
      maxFileSizeMb: settings.maxFileSizeMb,
      minImageWidth: settings.minImageWidth,
      historyLimit: settings.historyLimit,
    },
    images: {
      allowedMimeTypes: images.allowedMimeTypes,
      formats: images.formats,
      formatsLabel: images.formatsLabel,
      accept: images.accept,
      maxFileSizeMb: images.maxFileSizeMb,
      maxBytes: images.maxBytes,
      minImageWidth: images.minImageWidth,
      // One picture for every screen — said once, in the answer, so no screen
      // has to invent the sentence.
      mobileUploadRequired: false,
    },
    slots,
    // The price list a banner is sold from, with the price of this moment per
    // length — the SAME rows «Ціни та знижки» edits, read through the same
    // campaign engine the checkout charges with. The form prints base, discount
    // and final from here and never types a price of its own.
    pricing: { ...bannerTerms(db), currency: BANNER_PRICE_CURRENCY },
    statuses: BANNER_STATUS_LIST.map((status) => ({
      ...status,
      label: bannerStatusLabel(status.id, settings),
    })),
    actions: BANNER_ACTIONS,
    counts: bannerCounts(bannersView(db)),
    generatedAt: new Date().toISOString(),
  }
}

// ---------------------------------------------------------------------------
// Writing: the history first, so no move is ever lost
// ---------------------------------------------------------------------------

function pushHistory(db, entry, limit) {
  // The cap and the ordering live in ONE place now (src/lib/bannerLifecycle.js →
  // `appendBannerHistory`), so a line the administrator wrote and a line the
  // clock wrote obey the same rules — a second copy would eventually drop a
  // different one of the two, and the journal is read by a person.
  appendBannerHistory(db, entry, { limit, totalLimit: HISTORY_TOTAL_LIMIT })
}

/** The banner's row by id, or null. */
function findBanner(db, id) {
  const wanted = String(id || '')
  return listOf(db, STORE.banners).find((row) => String(row.id) === wanted) || null
}

/** Where the row sits in the collection — used to replace it in place. */
function indexOfBanner(db, id) {
  return listOf(db, STORE.banners).findIndex((row) => String(row.id) === String(id))
}

function replaceBanner(db, id, next) {
  const rows = listOf(db, STORE.banners)
  const index = indexOfBanner(db, id)
  if (index < 0) return null
  rows[index] = next
  db[STORE.banners] = rows
  return next
}

const asPublishFlag = (body) =>
  body?.publish === true || String(body?.status || '').toLowerCase() === 'published'

/** Drops the values that say nothing (`undefined`), so a save cannot erase a number. */
const compact = (value = {}) =>
  Object.fromEntries(Object.entries(value).filter(([, entry]) => entry !== undefined))

const hasOwn = (object, key) =>
  Boolean(object) && Object.prototype.hasOwnProperty.call(object, key)

/**
 * The amount the OWNER named, if he named one.
 *
 * `priceOverride` is the form's «індивідуальна вартість»; `price` is the same
 * figure under the name every earlier screen used. When neither is in the body
 * (`null`) the banner keeps following the price list — a save that only moves a
 * picture must not freeze yesterday's tariff as today's manual price.
 */
function overrideOf(body = {}, values = {}) {
  if (hasOwn(body, 'priceOverride')) return body.priceOverride
  if (hasOwn(body, 'price')) return values?.price
  return null
}

/**
 * Create a banner.
 *
 * `publish: true` publishes it in the same breath — the form's two buttons are
 * «Зберегти чернетку» and «Опублікувати», and both arrive here. A draft may be
 * half-filled; a published banner is validated as such.
 */
export function createBanner(db, body = {}, { now = Date.now(), by = 'admin' } = {}) {
  const settings = settingsOf(db)
  const slots = placesOf(db)
  const publish = asPublishFlag(body)
  const check = validateBannerDraft(body, {
    slots,
    now,
    settings,
    publish,
    // A publish must know what the places already hold, or it walks into an
    // occupied strip and the advertiser's banner is never drawn.
    siblings: listOf(db, STORE.banners),
  })
  if (!check.ok) return { error: 'Перевірте поля форми.', errors: check.errors }

  const id = randomUUID()
  // The price is settled BEFORE the row is built: the period (or the owner's own
  // amount) goes in, the tariff and the live campaign come out, and the banner
  // stores the copy — never a reference to a price list that may change tonight.
  const priced = applyBannerPricing(check.value, {
    db,
    now,
    override: overrideOf(body, check.value),
  })

  // ── THE GATE, ON THE ROW THAT WOULD BE STORED ─────────────────────────
  //
  // A publish is refused by the same checklist the panel draws, asked about the
  // record as it is about to exist — that is, AFTER the price list has settled
  // the amount, because «скільки це коштує» is one of the facts a publication
  // stands on. Nothing is written when it fails: a half-made banner is worse
  // than none, and the owner gets the sentence for the field that caused it.
  if (publish) {
    const gate = publishGate(priced, {
      slots,
      settings,
      now,
      siblings: listOf(db, STORE.banners),
      selfId: id,
      imageExists: imageIsStored,
    })
    const refusal = gateRefusal(gate)
    if (refusal) return refusal
  }

  const row = buildBannerRow(priced, { id, publish, now })
  db[STORE.banners] = [...listOf(db, STORE.banners), row]

  pushHistory(
    db,
    bannerHistoryEntry({
      bannerId: id,
      action: 'created',
      by,
      at: now,
      snapshot: bannerSnapshot(row),
      toStatus: bannerStatus(row, now),
      note: publish ? 'Створено й опубліковано' : 'Збережено як чернетку',
    }),
    settings.historyLimit
  )
  if (publish) {
    pushHistory(
      db,
      bannerHistoryEntry({
        bannerId: id,
        action: 'publish',
        by,
        at: now,
        snapshot: bannerSnapshot(row),
        toStatus: bannerStatus(row, now),
      }),
      settings.historyLimit
    )
  }

  // The count of history lines travels back with the row: the form prints
  // «Історія змін · 4» right after the save, and a zero there would be a lie.
  return {
    row: bannerView(row, { slots, now, history: listOf(db, STORE.history), db }),
    warnings: check.warnings,
  }
}

/**
 * Edit a banner.
 *
 * The edit keeps the banner's own state: a published banner stays published, a
 * draft stays a draft — only the form's fields change, and only what really
 * changed is written into the history.
 */
export function updateBanner(db, id, body = {}, { now = Date.now(), by = 'admin' } = {}) {
  const before = findBanner(db, id)
  if (!before) return { error: 'Банер не знайдено.' }

  const settings = settingsOf(db)
  const slots = placesOf(db)

  // Only the form's own fields are taken from the body: a save cannot smuggle a
  // new status or a new creation date in behind the lifecycle's back. The list
  // is the ONE the rules module declares (BANNER_EDITABLE_FIELDS), so a field
  // added to the form is never silently dropped by a second, stale copy here.
  const merged = { ...before }
  BANNER_EDITABLE_FIELDS.forEach((field) => {
    if (Object.prototype.hasOwnProperty.call(body, field)) merged[field] = body[field]
  })

  // ── THE MONEY IS NOT PART OF THIS FORM ──────────────────────────────────
  //
  // «Зміна дат не повинна автоматично підтверджувати оплату» — so every payment
  // fact is copied back from the STORED row, whatever arrived in the body. The
  // list comes from the lifecycle module, so this rule and the scheduler's cannot
  // drift apart, and `{ startsAt, endsAt, paymentStatus: 'paid' }` stays what it
  // is: two dates. Money is confirmed by the owner's own click in the payment
  // screens, which src/lib/bannerPayment.js READS and never writes.
  BANNER_MONEY_FIELDS.forEach((field) => {
    if (hasOwn(before, field)) merged[field] = before[field]
    else delete merged[field]
  })

  // A banner that is ON the site right now is validated as one: its picture and
  // its period have to be real. A draft, a paused banner or one whose period has
  // already run out may be edited freely — that is how the owner fixes it, and
  // refusing «строк минув» here would lock a banner the site no longer shows.
  //
  // The DRAFT rules are asked first, so a live banner can still be repaired field
  // by field; the publication gate below then holds it to the full list on the
  // record that would really be stored. Both come from src/lib/bannerSchedule.js
  // and src/lib/bannerPublishGate.js — nothing is decided here.
  const state = bannerStatus(before, now)
  const onSite = state === BANNER_STATUS.ACTIVE || state === BANNER_STATUS.SCHEDULED
  const check = validateBannerDraft(merged, {
    slots,
    now,
    settings,
    publish: false,
    siblings: listOf(db, STORE.banners),
    selfId: String(id),
  })
  if (!check.ok) return { error: 'Перевірте поля форми.', errors: check.errors }

  const next = {
    ...before,
    // A field the form left empty is not an instruction to erase what was
    // stored: `undefined` (a picture size the browser could not read) simply
    // keeps the previous number.
    ...compact(check.value),
    // The intent and the legacy switch are the lifecycle's business, not the
    // form's: editing a picture must not quietly republish a paused banner.
    status: before.status,
    enabled: before.enabled,
    updatedAt: new Date(now).toISOString(),
  }

  // ── The money, settled again ──────────────────────────────────────────────
  //
  // Moved dates change the length, a new length changes the tariff, a campaign
  // may have started or ended since the last save — so the price is recomputed
  // from the price list on EVERY edit, exactly as on create. What the owner
  // typed himself (`price` / `priceOverride` in the body) keeps winning; when he
  // typed nothing, the amount already stored as an override is kept instead of
  // being wiped by a save that only touched a picture.
  const storedOverride = Number(before.priceOverride) || 0
  let priced = applyBannerPricing(next, {
    db,
    now,
    override: hasOwn(body, 'priceOverride') || hasOwn(body, 'price')
      ? overrideOf(body, check.value)
      : storedOverride,
  })

  // A period moved forward gives the banner a second life: the «expired» mark of
  // the first one is cleared, so the new ending is reported when it comes.
  if (before.expiredRecorded) {
    const end = Date.parse(priced.endsAt || '')
    if (Number.isFinite(end) && end > now) {
      priced.expiredRecorded = false
      priced.expiredAt = ''
    }
  }

  // ── A RECORDED VERDICT DOES NOT OUTLIVE THE FACTS IT DESCRIBED ──────────
  //
  // «Готовий до публікації» is the gate's answer, written into the row by the
  // «позначити готовим» move. An edit — the picture replaced by nothing, the
  // place changed to one with no size, the link emptied, the period moved into
  // the past — can make that answer false, and a card that went on claiming it
  // would be a pill the owner cannot trust. So the word falls back to «Чернетка»
  // the moment the record as it would be stored stops passing, and the history
  // line carries both states («Готовий до публікації → Чернетка»).
  //
  // THE OTHER DIRECTION IS DELIBERATELY NOT AUTOMATIC: an edit that happens to
  // complete the eight facts does not record a verdict either. Publication and
  // the check behind it stay the owner's own two clicks — a save may never put a
  // strip on a page, and may never say it is fit to.
  let demoted = false
  if (bannerStatus(before, now) === BANNER_STATUS.READY) {
    const stillReady = publishGate(priced, {
      slots,
      settings,
      now,
      siblings: listOf(db, STORE.banners),
      selfId: String(id),
      imageExists: imageIsStored,
    })
    if (!stillReady.ok) {
      priced = {
        ...priced,
        status: BANNER_STATUS.DRAFT,
        enabled: false,
        preparedAt: '',
        readyDroppedAt: new Date(now).toISOString(),
      }
      demoted = true
    }
  }

  // ── A LIVE BANNER IS HELD TO THE PUBLICATION GATE ──────────────────────
  //
  // Editing a banner that is on the site must not be the back door that removes
  // its picture, its link or its price: the site would go on drawing a strip
  // nobody can click. So the same checklist the publish button runs is asked
  // about the record as it would be stored — and a save that would break it is
  // refused in the field that broke it, with the banner itself left untouched.
  if (onSite) {
    const gate = publishGate(priced, {
      slots,
      settings,
      now,
      siblings: listOf(db, STORE.banners),
      selfId: String(id),
      imageExists: imageIsStored,
    })
    const refusal = gateRefusal(gate)
    if (refusal) return refusal
  }

  const changes = bannerChanges(before, priced)
  // The checklist travels back with the saved row, exactly as it does after a
  // move: the card prints «8 з 8» (or the two things standing in the way) without
  // asking the server a second time, and the number is computed from the record
  // that was JUST stored — never from the payload the form sent.
  const readiness = gateSummary(
    publishGate(priced, {
      slots,
      settings,
      now,
      siblings: listOf(db, STORE.banners),
      selfId: String(id),
      imageExists: imageIsStored,
    })
  )
  // The withdrawal of a verdict is a change even when no field moved (a place
  // that lost its size, a file that disappeared from the disk): returning
  // «unchanged» here would leave the row claiming «Готовий до публікації» after
  // the server has just said it is not.
  if (!changes.length && !demoted) {
    return {
      row: bannerView(priced, { slots, now, history: listOf(db, STORE.history), readiness, db }),
      unchanged: true,
      warnings: check.warnings,
    }
  }

  replaceBanner(db, id, priced)

  // ── THE PERIOD WAS EDITED → THE SCHEDULE IS RECALCULATED NOW ────────────
  //
  // Part 7.4 §5 in one call: the two moments the new dates describe become the
  // ones the engine plans from (markers re-pointed, countdown restamped), and
  // anything the new window makes due is recorded at once — with the same
  // words and the same markers the background tick uses, so the two can never
  // write one event twice. It reads the paid window and only ever refuses:
  // a payment is not confirmed here, and a period is not lengthened here.
  //
  // The report travels back with the save (`schedule`), because an owner who
  // typed 30 days over a 7-day payment must read «показ завершиться …» on the
  // screen right after the save, not discover it a minute later.
  const schedule = resyncBannerSchedule(db, id, { now, by, previous: before, settings })
  const saved = findBanner(db, id) || priced

  pushHistory(
    db,
    bannerHistoryEntry({
      bannerId: String(id),
      action: 'updated',
      by,
      at: now,
      changes,
      snapshot: bannerSnapshot(saved),
      fromStatus: bannerStatus(before, now),
      toStatus: bannerStatus(saved, now),
      // One sentence for the recalculation, built from the derivation — see
      // `scheduleRecalcNote`. Empty on a save that did not move a date, so the
      // journal does not claim a recalculation that never happened.
      note: schedule.note || '',
    }),
    settings.historyLimit
  )
  return {
    row: bannerView(saved, { slots, now, history: listOf(db, STORE.history), readiness, db }),
    changed: changes,
    warnings: check.warnings,
    readyDropped: demoted,
    schedule,
  }
}

/**
 * Publish · pause · resume · unpublish.
 *
 * One function for the four moves, because they are one idea: the owner decides
 * whether the site shows this banner. The rule that a move is legal, and what it
 * writes, lives in src/lib/bannerSchedule.js (`bannerActionPatch`).
 */
export function actOnBanner(db, id, action, { now = Date.now(), by = 'admin' } = {}) {
  const before = findBanner(db, id)
  if (!before) return { error: 'Банер не знайдено.' }

  const allowed = ['prepare', 'publish', 'pause', 'resume', 'unpublish', 'archive', 'restore']
  if (!allowed.includes(String(action))) return { error: 'Невідома дія з банером.' }

  const settings = settingsOf(db)

  // ── THE ARCHIVE, BEFORE ANYTHING ELSE ──────────────────────────────────
  //
  // Putting a banner away and taking it back are not moves of the campaign —
  // they are moves of the ROW: none of them deletes a picture, a price or a
  // history line, and both are written into the log like every other move. An
  // archived banner leaves the working list and the site at once; bringing it
  // back returns it to the state its own dates describe.
  if (String(action) === 'archive' || String(action) === 'restore') {
    const result =
      String(action) === 'archive'
        ? bannerArchivePatch(before, { now })
        : bannerRestorePatch(before, { now })
    if (result.error) return { error: result.error }
    const next = { ...before, ...result.patch }
    replaceBanner(db, id, next)
    pushHistory(
      db,
      bannerHistoryEntry({
        bannerId: String(id),
        action,
        by,
        at: now,
        snapshot: bannerSnapshot(next),
        fromStatus: result.from,
        toStatus: result.to,
      }),
      settings.historyLimit
    )
    return {
      row: bannerView(next, { slots: slotsOf(db), now, history: listOf(db, STORE.history), db }),
      archived: String(action) === 'archive',
    }
  }

  // A banner in the archive is not on the site and has no campaign to move: its
  // row offers «повернути з архіву», and publishing one from behind the archive
  // would put a strip nobody asked for back on a page.
  if (bannerIsArchived(before)) {
    return { error: 'Банер прибрано в архів — спершу поверніть його з архіву.' }
  }

  // ── THE SAME GATE, WHICHEVER BUTTON WAS PRESSED ─────────────────────────
  //
  // A banner reaches the site through three doors: «Опублікувати» in the form,
  // the same button on the state strip of the card, and the row's button in the
  // list. If only the form's save checked the banner, the other two would be a
  // way to push a link-less or picture-less strip onto a page — so the gate is
  // run HERE, on the row as it is stored, before the move is applied. The
  // refusal names the field, exactly as the form's own save does, so the panel
  // can print each sentence where the fix is.
  if (String(action) === 'prepare' || String(action) === 'publish' || String(action) === 'resume') {
    const gate = gateOf(db, before, { now })
    const refusal = gateRefusal(gate)
    if (refusal) return refusal

    // ── «ПОЗНАЧИТИ ГОТОВИМ» — THE GATE'S VERDICT, WRITTEN DOWN ──────────
    //
    // Every fact a publication needs is in place, so the row may say so. It does
    // NOT go on the site: the state is the owner's note «перевірено, можна
    // публікувати», and the publication stays a separate, deliberate click. A
    // second press changes nothing and writes no line.
    if (String(action) === 'prepare') {
      if (bannerStatus(before, now) === BANNER_STATUS.READY) {
        return {
          row: bannerView(before, { slots: slotsOf(db), now, history: listOf(db, STORE.history), db }),
          unchanged: true,
        }
      }
      // A CHECK IS FOR WHAT HAS NOT BEEN DECIDED YET. Recording «готовий» on a
      // banner that is already on the site (or paused, or taken down) would
      // change what the site does while claiming to change nothing — and a live
      // strip would quietly disappear from a page nobody asked to clear. The
      // legality comes from `bannerAvailableActions`, the same rule the panel's
      // buttons are drawn from, so a refused move is a button that never appears.
      if (!bannerAvailableActions(before, now).includes('prepare')) {
        return {
          error: `Позначити готовим можна лише чернетку — цей банер зараз «${bannerStatusLabel(
            bannerStatus(before, now)
          )}».`,
        }
      }
      const patch = bannerActionPatch(before, 'prepare', { now })
      if (patch.error) return { error: patch.error }
      const ready = { ...before, ...patch.patch }
      replaceBanner(db, id, ready)
      pushHistory(
        db,
        bannerHistoryEntry({
          bannerId: String(id),
          action: 'prepare',
          by,
          at: now,
          snapshot: bannerSnapshot(ready),
          fromStatus: patch.from,
          toStatus: patch.to,
        }),
        settings.historyLimit
      )
      return {
        row: bannerView(ready, {
          slots: placesOf(db),
          now,
          history: listOf(db, STORE.history),
          readiness: gateSummary(gate),
          db,
        }),
        readiness: gateSummary(gate),
      }
    }
  }

  const result = bannerActionPatch(before, action, { now })
  if (result.error) return { error: result.error }

  // ── A SECOND «ОПУБЛІКУВАТИ» IS NOT A SECOND PUBLICATION ────────────────
  //
  // The form's button, the card's state bar and the row in the list all call
  // this route, and a double click is a normal thing to do. A journal that says
  // «Опубліковано» three times for one banner is a journal nobody can trust when
  // an advertiser asks «коли ви його поставили?» — so a move that would change
  // nothing answers with the row as it stands and writes no line at all. An
  // expired banner is the exception: its publication is refused above by the
  // gate, which is the honest answer, not this one.
  const state = bannerStatus(before, now)
  const alreadyOn =
    (String(action) === 'publish' || String(action) === 'resume') &&
    bannerIsPublished(before) &&
    state !== BANNER_STATUS.EXPIRED
  if (alreadyOn) {
    return {
      row: bannerView(before, { slots: slotsOf(db), now, history: listOf(db, STORE.history), db }),
      unchanged: true,
    }
  }

  const slots = slotsOf(db)
  const next = { ...before, ...result.patch }

  // A move onto the site may land beside a banner that already holds the same
  // place on the same pages. That is not a refusal — a second advert often
  // QUEUES behind the first — but it is the answer to «чому мого банера не
  // видно?», so it travels back with the move.
  const holder =
    String(action) === 'publish' || String(action) === 'resume'
      ? placeHolder(next, listOf(db, STORE.banners), { now, selfId: String(id) })
      : null
  const warning = holder && !bannerOutranks(next, holder) ? placeTakenMessage(holder) : ''

  // Publishing on a date in the future is not an error — it is a plan. The
  // history says which of the two happened, so the log is readable later.
  replaceBanner(db, id, next)
  pushHistory(
    db,
    bannerHistoryEntry({
      bannerId: String(id),
      action,
      by,
      at: now,
      snapshot: bannerSnapshot(next),
      fromStatus: bannerStatus(before, now),
      toStatus: bannerStatus(next, now),
      note: bannerActionLabel(action),
    }),
    settings.historyLimit
  )

  // Extending a period that had already run out gives the banner a new life:
  // the «expired» mark has to be cleared, or the sweep would never report the
  // next ending.
  if (String(action) === 'publish' || String(action) === 'resume') {
    if (next.expiredRecorded) {
      const cleared = { ...next, expiredRecorded: false, expiredAt: '' }
      replaceBanner(db, id, cleared)
      return { row: bannerView(cleared, { slots, now, history: listOf(db, STORE.history), db }), warning }
    }
  }

  return { row: bannerView(next, { slots, now, history: listOf(db, STORE.history), db }), warning }
}

/**
 * Remove a banner for good — only when nothing depends on it.
 *
 * A draft that was never published, never sold and never edited beyond its own
 * creation carries no financial or advertising record, so a genuine removal
 * loses nothing: the row goes, and with it the single history line that says it
 * was created. Anything else is REFUSED here — the list offers «Архівувати» for
 * those, which keeps the picture, the money and the story.
 *
 * The refusal is the server's, not the panel's: a button that happens to be
 * hidden is not a rule, and this route is reachable by any admin request.
 */
export function deleteBanner(db, id) {
  const before = findBanner(db, id)
  if (!before) return { error: 'Банер не знайдено.' }

  const historyCount = bannerHistory(db, id).length
  if (!bannerDeleteAllowed(before, { historyCount })) {
    return {
      error: bannerDeleteRefusal(before, { historyCount }) || 'Цей банер не можна видалити — приберіть його в архів.',
      refused: true,
      canArchive: true,
    }
  }

  db[STORE.banners] = listOf(db, STORE.banners).filter((row) => String(row.id) !== String(id))
  // The creation line of a removed draft would otherwise be an orphan entry in
  // the log — «створено банер, якого немає» is not a fact worth keeping.
  db[STORE.history] = listOf(db, STORE.history).filter(
    (entry) => String(entry.bannerId) !== String(id)
  )
  return { deleted: true, id: String(id), title: String(before.title || '') }
}

/** The history of one banner, newest first. */
export function bannerHistory(db, id) {
  const wanted = String(id || '')
  return sortHistory(listOf(db, STORE.history).filter((entry) => entry.bannerId === wanted))
}

/**
 * Record the windows that ran out.
 *
 * Expiry is already true without this (the status is derived from the clock), so
 * the site is correct before the sweep runs. What the sweep adds is the LINE IN
 * THE HISTORY — and since part 7.4 it writes that line through the SAME engine
 * the background scheduler uses (`planBannerTransitions` /
 * `applyBannerTransitions` in src/lib/bannerLifecycle.js), so a manual press and
 * an automatic tick can never record the same ending twice or in two different
 * words: the row's `lifecycle.completedFor` marker decides, once.
 */
export function sweepExpiredBanners(db, { now = Date.now(), by = 'system' } = {}) {
  const settings = settingsOf(db)
  const slots = slotsOf(db)
  const plan = planBannerTransitions(db, {
    now,
    only: ['complete'],
    by: by === 'system' ? SYSTEM_ACTOR : by,
    slots: placesOf(db),
    settings,
  })
  const applied = applyBannerTransitions(db, plan, { limit: settings.historyLimit })
  return { expired: applied.rows.map((row) => bannerView(row, { slots, now, db })) }
}

// ---------------------------------------------------------------------------
// Serving: what a page shows right now
// ---------------------------------------------------------------------------

/**
 * The live banners of one page, one per place.
 *
 * `target` is what the page knows about itself — the same shape the panel uses
 * (`src/lib/sitePages.js`): `{ pageId, pageType, path }`. A banner whose period
 * has not started, has run out, is paused or unpublished is not in the answer,
 * and neither is one with a link to a picture that was never uploaded.
 */
export function liveForTarget(db, target = {}, now = Date.now()) {
  // THE SAME GATE THE PUBLIC ROUTE USES (part 7.5). This address has always been
  // public — a page asks what it may draw — but it used to answer from the two
  // dates and the owner's switch alone: no place registry, no payment, no
  // readiness. A banner that had never been published, or one nobody had paid
  // for, could reach a page through this door while the shop's own gate said no.
  // Now both doors are the same door: `resolvePublicBanners()` decides, with the
  // disk check, the form's settings and the order pipeline behind it.
  const answer = resolvePublicBanners(db, target, { now, imageExists: imageIsStored })
  return Object.entries(answer.banners || {}).map(([slotKey, banner]) => ({ slotKey, banner }))
}

// ---------------------------------------------------------------------------
// Routes
// ---------------------------------------------------------------------------

/**
 * The person behind a request, as the history will name them.
 *
 * There are two ways into this panel: the shared owner password and an account
 * promoted to administrator. The journal has to answer «хто це зробив» years
 * later, so the second door names the account and the first keeps the word the
 * owner already knows («admin»). A failure to look the session up never blocks a
 * save — an unnamed line is worse than none, but a lost banner is worse still.
 */
function actorOf(req, db, deps) {
  if (typeof deps?.sessionOf !== 'function') return 'admin'
  let session = null
  try {
    session = deps.sessionOf(req)
  } catch {
    session = null
  }
  if (!session) return 'admin'
  const subject = String(session.subjectId || 'admin')
  if (subject === 'admin') return 'admin'
  const account = listOf(db, 'users').find((user) => String(user.id) === subject) || null
  const name = String(account?.name || account?.login || account?.email || '').trim()
  return name || subject
}

export function registerBannerFormRoutes(app, dependencies = {}) {
  const deps = dependencies || {}
  const { readDb, writeDb, isAuthed, limiter } = deps

  if (typeof readDb !== 'function') {
    throw new Error('registerBannerFormRoutes: readDb is required')
  }
  if (typeof writeDb !== 'function') {
    throw new Error('registerBannerFormRoutes: writeDb is required')
  }

  const adminOnly = (req, res) => {
    if (typeof isAuthed === 'function' && isAuthed(req)) return true
    res.status(401).json({ error: 'Потрібен вхід адміністратора.' })
    return false
  }

  const adminLimit =
    typeof limiter === 'function'
      ? limiter({ name: 'banner-form', limit: 240, windowMs: 5 * 60 * 1000 })
      : (_req, _res, next) => next()

  const liveLimit =
    typeof limiter === 'function'
      ? limiter({ name: 'banner-form-live', limit: 900, windowMs: 5 * 60 * 1000 })
      : (_req, _res, next) => next()

  // ── What the form needs before it draws itself ──────────────────────────
  app.get('/api/banner-form/options', adminLimit, (req, res) => {
    if (!adminOnly(req, res)) return
    try {
      res.set('Cache-Control', 'no-store')
      res.json(bannerFormOptions(readDb()))
    } catch (error) {
      res.status(500).json({ error: 'Не вдалося прочитати рекламні місця.', detail: String(error?.message || error) })
    }
  })

  // ── Every banner, as it stands right now ────────────────────────────────
  app.get('/api/banner-form/banners', adminLimit, (req, res) => {
    if (!adminOnly(req, res)) return
    try {
      const db = readDb()
      const rows = bannersView(db)
      res.set('Cache-Control', 'no-store')
      res.json({ banners: rows, counts: bannerCounts(rows), generatedAt: new Date().toISOString() })
    } catch (error) {
      res.status(500).json({ error: 'Не вдалося прочитати банери.', detail: String(error?.message || error) })
    }
  })

  // ── Create ──────────────────────────────────────────────────────────────
  app.post('/api/banner-form/banners', adminLimit, (req, res) => {
    if (!adminOnly(req, res)) return
    try {
      const db = readDb()
      const result = createBanner(db, req.body || {}, { by: actorOf(req, db, deps) })
      if (result.error) return res.status(400).json(result)
      writeDb(db)
      res.status(201).json({ banner: result.row, warnings: result.warnings || {} })
    } catch (error) {
      res.status(500).json({ error: 'Не вдалося зберегти банер.', detail: String(error?.message || error) })
    }
  })

  // ── The history of one banner ───────────────────────────────────────────
  app.get('/api/banner-form/banners/:id/history', adminLimit, (req, res) => {
    if (!adminOnly(req, res)) return
    try {
      const db = readDb()
      res.set('Cache-Control', 'no-store')
      res.json({ bannerId: String(req.params.id), history: bannerHistory(db, req.params.id) })
    } catch (error) {
      res.status(500).json({ error: 'Не вдалося прочитати історію.', detail: String(error?.message || error) })
    }
  })

  // ── May THIS banner be published? ───────────────────────────────────────
  //
  // The checklist, asked about the STORED row: every fact with the value it
  // holds now and the sentence saying what to fix. It reads and answers — a
  // banner that is not ready is not touched by asking. The form uses it before
  // it offers the gold button; nothing else has to re-implement the rules.
  app.get('/api/banner-form/banners/:id/readiness', adminLimit, (req, res) => {
    if (!adminOnly(req, res)) return
    try {
      const db = readDb()
      const row = findBanner(db, req.params.id)
      if (!row) return res.status(404).json({ error: 'Банер не знайдено.' })
      const gate = gateOf(db, row)
      res.set('Cache-Control', 'no-store')
      res.json({
        bannerId: String(row.id),
        readiness: gateSummary(gate),
        checks: gate.rows.map((checkRow) => ({
          key: checkRow.key,
          label: checkRow.label,
          value: checkRow.value,
          ok: checkRow.ok,
          required: checkRow.required,
          message: checkRow.message,
          hint: checkRow.hint,
        })),
        errors: gate.errors,
        warnings: gate.warnings,
        validatedAt: gate.validatedAt,
      })
    } catch (error) {
      res.status(500).json({ error: 'Не вдалося перевірити готовність банера.', detail: String(error?.message || error) })
    }
  })

  // ── Edit ────────────────────────────────────────────────────────────────
  app.patch('/api/banner-form/banners/:id', adminLimit, (req, res) => {
    if (!adminOnly(req, res)) return
    try {
      const db = readDb()
      const result = updateBanner(db, req.params.id, req.body || {}, { by: actorOf(req, db, deps) })
      if (result.error) {
        return res.status(result.errors ? 400 : 404).json(result)
      }
      if (!result.unchanged) writeDb(db)
      res.json({
        banner: result.row,
        unchanged: Boolean(result.unchanged),
        warnings: result.warnings || {},
        // The saved record no longer passes the publication gate, so the
        // verdict it carried was withdrawn («Готовий до публікації» →
        // «Чернетка»). The form prints it, because an owner who removed a
        // picture deserves to know why the pill changed under his hands.
        readyDropped: Boolean(result.readyDropped),
        // «Дати змінено → ось обидва перераховані моменти, ось де їх спиняє
        // оплачений період» — the report of `resyncBannerSchedule`. Absent on a
        // save that moved no date, so the form can tell the two apart.
        schedule: result.schedule || null,
      })
    } catch (error) {
      res.status(500).json({ error: 'Не вдалося зберегти зміни.', detail: String(error?.message || error) })
    }
  })

  // ── Publish · pause · resume · unpublish ────────────────────────────────
  app.post('/api/banner-form/banners/:id/actions/:action', adminLimit, (req, res) => {
    if (!adminOnly(req, res)) return
    try {
      const db = readDb()
      const result = actOnBanner(db, req.params.id, req.params.action, {
        by: actorOf(req, db, deps),
      })
      if (result.error) return res.status(400).json(result)
      writeDb(db)
      res.json({
        banner: result.row,
        warning: result.warning || '',
        unchanged: Boolean(result.unchanged),
        // The checklist behind the move, when the move asked it: a card prints
        // «8 з 8» right after «Готовий до публікації» without a second request.
        readiness: result.readiness || result.row?.readiness || null,
      })
    } catch (error) {
      res.status(500).json({ error: 'Не вдалося змінити стан банера.', detail: String(error?.message || error) })
    }
  })

  // ── Remove for good — only a banner nothing depends on ──────────────────
  //
  // The answer is either «видалено» or the sentence explaining why it was not:
  // a banner that was ever on the site or behind a payment keeps its record, and
  // the panel puts it in the archive instead (POST …/actions/archive).
  app.delete('/api/banner-form/banners/:id', adminLimit, (req, res) => {
    if (!adminOnly(req, res)) return
    try {
      const db = readDb()
      const result = deleteBanner(db, req.params.id)
      if (result.error) return res.status(result.refused ? 409 : 404).json(result)
      writeDb(db)
      res.json(result)
    } catch (error) {
      res.status(500).json({ error: 'Не вдалося видалити банер.', detail: String(error?.message || error) })
    }
  })

  // ── Recording the windows that ran out ──────────────────────────────────
  app.post('/api/banner-form/sweep', adminLimit, (req, res) => {
    if (!adminOnly(req, res)) return
    try {
      const db = readDb()
      const { expired } = sweepExpiredBanners(db, { now: Date.now() })
      if (expired.length) writeDb(db)
      res.json({ expired: expired.map((row) => row.id), count: expired.length })
    } catch (error) {
      res.status(500).json({ error: 'Не вдалося оновити строки показу.', detail: String(error?.message || error) })
    }
  })

  // ── What a page shows right now ─────────────────────────────────────────
  //
  // Public on purpose: a banner is a picture and a link, and the visitor's own
  // page is the one asking. No price, no order, no note leaves this route.
  app.get('/api/banner-form/live', liveLimit, (req, res) => {
    try {
      const db = readDb()
      const target = {
        pageId: String(req.query.pageId || req.query.page || ''),
        pageType: String(req.query.pageType || ''),
        path: String(req.query.path || ''),
      }
      const entries = liveForTarget(db, target)
      res.set('Cache-Control', 'no-store')
      res.json({
        target,
        entries,
        banners: Object.fromEntries(entries.map((entry) => [entry.slotKey, entry.banner])),
        now: new Date().toISOString(),
      })
    } catch (error) {
      res.status(500).json({ error: 'Не вдалося прочитати банери.', detail: String(error?.message || error) })
    }
  })
}

export { STORE as BANNER_FORM_STORE }
