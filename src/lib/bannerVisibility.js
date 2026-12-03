// ── MAY THIS BANNER APPEAR ON THIS PAGE, IN THIS PLACE, RIGHT NOW? ──────────
//
// The panel can say a banner is «Активний». The page must still not draw it if
// the banner belongs to another address, if its paid window has not opened, if
// nobody paid for it or if the place it was sold into does not exist on the page
// the visitor opened. Those are five different questions, and before this module
// the storefront answered them in the browser from the raw collections — which
// meant the answer was whatever the last reader remembered, and a check script
// had no way to ask the same question the page asks.
//
// So the resolution moved to the server, and the rules moved here, where they
// are pure: no fetch, no React, no database. One function answers for one page:
//
//   resolvePublicBanners(db, target) → {
//     page,                 what page the answer is about
//     slots: [ … ],         the places that stand on THIS page, each with the
//                           ONE banner drawn in it (or none, and why)
//     banners: { … },       the same answer as a map, keyed by place
//     refused: [ … ],       candidates that were turned away, with the reason —
//                           the visitor never sees this list; the owner and the
//                           checks do
//     counts: { … },        how many places, how many filled, how many refused
//   }
//
// NOTHING HERE INVENTS A RULE. Every verdict is delegated:
//
//   is it published, is the window open, is there a picture
//                            → src/lib/bannerLifecycle.js (`bannerLifecycle`,
//                              `bannerLiveStatus`) — the SAME derivation the
//                              background scheduler plans its transitions from,
//                              which itself rests on src/lib/bannerSchedule.js
//                              (`bannerStatus`, `isBannerLive`, `bannerIntent`)
//   does it belong to this page
//                            → `bannerMatchesPage` (the SAME matcher the panel
//                              uses to warn «this place is taken»)
//   does the place stand on this page
//                            → `slotServesPage` over the registry
//                              (src/lib/adSlotRegistry.js), whose templates are
//                              the places the layout really mounts
//   is the place open       → `slotIsOpen` (src/lib/adSlotMount.js), the very
//                              function the drawing component asks
//   how big is the strip    → `slotSizeOf` / `displaySizes`
//                              (src/lib/bannerSize.js) — the place owns the size
//   is it paid for          → `bannerPaymentVerdict`
//                              (src/lib/bannerPayment.js) over the order the
//                              banner names, or the payment state on the row
//
// A rule written twice is a rule that will disagree with itself; this file adds
// no vocabulary of its own, only the ORDER in which the existing questions are
// asked and the sentences a refusal is explained with.
//
// ── THE CLOCK IS THE ONE THE SCHEDULER KEEPS ──────────────────────────────
//
// Since part 7.4 the banner's state has TWO readers: the storefront (asking «may
// I draw this now?») and the background tick (asking «what does the clock make
// true, and what must be written down?»). They must never answer differently, so
// this module no longer derives the state itself — it asks `bannerLifecycle()`,
// the function the planner is built on. Three consequences are visible on a page:
//
//   • a period that ended — including one ended by the PAID window, which can be
//     shorter than the dates typed in the panel — is refused, not drawn;
//   • a period that has not opened yet is refused, even if the row says
//     «Активний» because somebody edited its dates a minute ago;
//   • the two instants the page receives are the EFFECTIVE ones, so the browser's
//     own minute-clock (`isBannerLive` in useAdSlotBanners) drops the strip at
//     the exact second the paid period closes, not at the one typed in the form.
//
// ── PAYMENT IS NOT ASSUMED ─────────────────────────────────────────────────
//
// The brief is explicit: a banner nobody paid for must not be on a page, and a
// page must never treat a banner as paid «just because it looks ready». So:
//
//   • a banner that NAMES an order (`orderId`, `bannerOrderId`, `paymentId`, or
//     an order that points back at it) is judged by that order alone — confirmed
//     money, or nothing on the page;
//   • a banner that carries its own payment state (`paymentStatus`, `paid`,
//     `paidAt`) is judged by it, and every state except «підтверджено» blocks;
//   • a banner that names an order which cannot be found is NOT shown: a
//     missing receipt is not a receipt;
//   • a banner with NO payment fact at all is the panel-made case — the banner
//     record this very section creates, priced by the price list and published
//     through the readiness gate of part 7.1, which is where its money is
//     settled. It is reported as `no-record` — «оплату не зафіксовано в записі
//     банера» — never as «paid».
//
// ── PART 7.5: THE GATE ASKS THE WHOLE QUESTION, EVERY TIME ────────────────
//
// A strip on a page is money somebody paid and a promise the shop made, so the
// list of facts a public banner must satisfy is answered in ONE place and in one
// order — the cheapest and most absolute first, so the refusal names the first
// thing that is really wrong:
//
//   1. the row exists and is not archived;
//   2. the owner published it (draft · ready · paused · withdrawn never draw);
//   3. the clock says it runs now (its own dates, tightened by the paid period);
//   4. it has a picture, and the picture really is on this server (the route
//      hands `imageExists()` in — a browser cannot know, a check script can
//      pretend);
//   5. it names a real KIND of page the site has (an id whose kind the project
//      no longer knows is a page that is gone);
//   6. it belongs to the page the visitor opened (`bannerMatchesPage`);
//   7. its place exists in the registry, STANDS on that page, and is switched on;
//   8. the money is confirmed by the existing order pipeline — never by an
//      upload and never by a click on «я оплатив»;
//   9. and it would have passed part 7.1's readiness gate as it stands right now:
//      title, page, place, the place's own size, the file, a usable link, a
//      period read in Kyiv time and the price the price list settled.
//
// Every failure is OMITTED, never repaired: the page draws nothing for that
// place and closes up as if it had never reserved one. Nothing throws at the
// visitor — a single unreadable row is refused by itself, so one damaged record
// cannot take the whole catalogue down.
//
// ── TWO DEVICES, DATES AND ORDER ARE NOT THIS FILE'S JOB ───────────────────
//
// Responsive drawing (which screens a place shows on, how the one picture is
// scaled) is part 7.3. The RECORD of a window that ran out is the scheduler's
// (`lifecycle` markers on the row, src/lib/bannerLifecycle.js). This module
// answers «may it be drawn at all, right now» and hands the place's own numbers
// to whoever draws it.

import {
  BANNER_COLLECTION,
  BANNER_STATUS,
  FORM_SETTINGS_COLLECTION,
  bannerMatchesPage,
  bannerOutranks,
  familyPageType,
  formSettings,
  isKnownPageType,
  publicBanner,
  slotServesPage,
} from './bannerSchedule.js'
import {
  AD_ORDERS_COLLECTION,
  BANNER_ORDERS_COLLECTION,
  BANNER_PAYMENT_STATE,
  bannerPaymentVerdict,
} from './bannerPayment.js'
// The one derivation of «what does the clock say about this banner», shared with
// the scheduler that writes the transitions down (part 7.4).
import { bannerLifecycle } from './bannerLifecycle.js'
// Part 7.1's readiness gate — the SAME checklist a publication is decided by.
// A banner may only stand on a page if it could have been published at all, and
// this is the module that owns that question (the panel asks it too, so the two
// can never print different words about one record).
import { publishGate } from './bannerPublishGate.js'
import { AD_SLOT_KEYS, buildAdSlotRegistry } from './adSlotRegistry.js'
import { slotIsOpen } from './adSlotMount.js'
import { displaySizes, slotSizeIsSet, slotSizeOf, storedSizedSlotKeys } from './bannerSize.js'
import { pageKey } from './sitePages.js'

/** Where the owner's places live — the registry merges them over its templates. */
export const AD_SLOTS_COLLECTION = 'adSlots'

// The payment half lives in src/lib/bannerPayment.js (the lifecycle engine reads
// it too, and one import pointing back at the other would be a circle). It is
// re-exported here so every existing importer keeps its address.
export { BANNER_PAYMENT_STATE, bannerPaymentVerdict }

const text = (value) => (value == null ? '' : String(value).trim())
const listOf = (db, key) => (Array.isArray(db?.[key]) ? db[key] : [])

/** `text()`, but a value whose `toString` throws answers «порожньо» instead. */
const safeText = (value) => {
  try {
    return text(value)
  } catch {
    return ''
  }
}

/**
 * A row the readiness gate may be asked to COMPARE AGAINST — or null.
 *
 * The gate is handed the stored banners beside the one under judgement, to tell
 * «це місце вже зайняте» (a warning, never a refusal). Those neighbours are
 * read as text, and a hand-edited row whose column cannot even be turned into
 * text would throw inside that comparison — which the gate's own guard turns
 * into «готовність перевірити не вдалося», i.e. one broken record would refuse
 * the banner standing NEXT TO it. So a neighbour is normalised here first: the
 * fields a comparison reads become plain strings, and a row that still cannot
 * be read is left out of the comparison instead of poisoning it.
 */
function readableRow(row) {
  if (!row || typeof row !== 'object') return null
  try {
    const clean = { ...row }
    ;['slotKey', 'slot', 'id', 'title', 'pageId', 'pageType', 'pagePath', 'status', 'startsAt', 'endsAt'].forEach(
      (field) => {
        if (clean[field] == null) return
        clean[field] = text(clean[field])
      }
    )
    return clean
  } catch {
    return null
  }
}

/** The two places a banner's money can be written down. */
const billingSources = (db) => ({
  orders: listOf(db, BANNER_ORDERS_COLLECTION),
  adOrders: listOf(db, AD_ORDERS_COLLECTION),
})

// ---------------------------------------------------------------------------
// The page
// ---------------------------------------------------------------------------

/**
 * What the visitor's address says about the page — the three fields
 * `bannerMatchesPage()` reads, plus nothing else.
 *
 * `pageId` and `pageType` are what the panel stored when the banner was bought;
 * the browser knows them (src/lib/sitePages.js → `pageTargetOf`) and sends them
 * with the request. `path` is the address as it stands in the bar.
 */
export function normalizeTarget(target = {}) {
  const source = target && typeof target === 'object' ? target : {}
  const path = text(source.path || source.url || source.location)
  const pageId = text(source.pageId || source.page)
  const pageType = text(source.pageType)
  return {
    pageId,
    pageType,
    path,
    // Did the CALLER name the page? A type filled in later by `inferPageType()`
    // is evidence about the address, not the visitor's own page id — so it may
    // not switch off the address comparison below. An object that already went
    // through this function keeps its own answer.
    named: typeof source.named === 'boolean' ? source.named : Boolean(pageId || pageType),
  }
}

/** «/catalog/» and «/catalog» are the same page of the same site. */
const cleanBase = (value) => text(value).replace(/\/+$/, '') || '/'

/**
 * Does an address fall INSIDE the page a banner was sold for?
 *
 * This is the fallback for a request that could not name its page (a check, a
 * crawler, an old client): the banner's address is compared with the visitor's.
 * The two rules follow the panel's own page picker:
 *
 *   • a banner sold for a page WITHOUT a query (`/catalog`) runs on exactly that
 *     address and not on a filtered view of it — «Каталог» and «Каталог — Бокси»
 *     are two different pages of the site, and the panel sells them separately;
 *   • a banner sold for a page WITH a query (`/catalog?category=boxes`) runs on
 *     that address and on its narrower views (`&q=…`, `&sort=…`), because those
 *     are the same page with the chips narrowed.
 *
 * Nothing else matches: a different address is a different page.
 */
export function pageAddressWithin(pagePath, visitorPath) {
  const [pageBase, pageQuery = ''] = text(pagePath).split('?')
  const [visitBase, visitQuery = ''] = text(visitorPath).split('?')
  if (!text(pagePath) || !text(visitorPath)) return false
  if (cleanBase(pageBase) !== cleanBase(visitBase)) return false

  const wanted = [...new URLSearchParams(pageQuery)].filter(([key]) => key)
  const given = new URLSearchParams(visitQuery)
  if (!wanted.length) return [...given.keys()].length === 0
  return wanted.every(([key, value]) => given.get(key) === value)
}

/** Does the banner belong to the page the visitor is on? */
export function bannerBelongsToPage(row = {}, target = {}) {
  const page = normalizeTarget(target)
  if (bannerMatchesPage(row, page)) return true
  // Only when the caller could not name the page: the address is then the only
  // evidence there is, and guessing a page id from a URL on the server would be
  // the second page vocabulary this project must not have.
  if (page.named) return false
  return pageAddressWithin(row?.pagePath, page.path)
}

/**
 * Which KIND of page an address is — asked of the banner that was sold for it.
 *
 * A place belongs to kinds of pages (`slot.pageTypes` in the registry), so a
 * request that names no page type cannot be told which places stand on it: the
 * catalogue's strip covers sections and search results, the front page's does
 * not. The browser always knows its own page and says so; a crawler or a check
 * that sends only the address falls back to this — the kind the stored banner
 * itself was sold for, never a guess typed into the server.
 */
export function inferPageType(rows = [], target = {}) {
  const page = normalizeTarget(target)
  if (page.pageType) return page.pageType
  const found = (Array.isArray(rows) ? rows : []).find(
    (row) => row && typeof row === 'object' && pageAddressWithin(row.pagePath, page.path)
  )
  if (!found) return ''
  return familyPageType(found.pageId) || text(found.pageType)
}

// ---------------------------------------------------------------------------
// The verdict for one banner
// ---------------------------------------------------------------------------

/** Every word a refusal can carry — the reason a place stays empty. */
export const PUBLIC_BANNER_REFUSALS = {
  archived: 'Банер в архіві — на сайті він не показується.',
  draft: 'Чернетку не показуємо: банер ще не опубліковано.',
  ready: 'Банер готовий до публікації, але не опублікований — на сайті його ще немає.',
  paused: 'Показ призупинено власником.',
  unpublished: 'Банер знято з публікації.',
  scheduled: 'Строк показу ще не почався.',
  expired: 'Строк показу вже минув.',
  'paid-window': 'Оплачений строк показу вичерпано — банер не виходить за його межі.',
  'no-image': 'У банері немає зображення — показувати нічого.',
  // The picture has an address the site serves, but the bytes are gone: a broken
  // frame between two rows of goods is not something a visitor should meet.
  'image-missing': 'Файл зображення відсутній на сервері — показувати нічого.',
  'no-page': 'Банер не прив’язаний до сторінки сайту — показати його ніде.',
  'unknown-page': 'Сторінки, для якої куплено банер, більше немає на сайті.',
  'other-page': 'Банер куплено для іншої сторінки.',
  'unknown-slot': 'Рекламного місця з таким ключем немає в реєстрі місць.',
  'other-slot-page': 'Це рекламне місце не стоїть на цій сторінці.',
  'slot-closed': 'Рекламне місце вимкнене в панелі.',
  payment: 'Оплату не підтверджено.',
  // The readiness gate of part 7.1, asked again at the moment of drawing. Each
  // sentence names the fact, and the gate's own message (handed through as
  // `label`) says what to fix and where the fix lives.
  'bad-link': 'Посилання банера некоректне — реклама без робочого переходу не показується.',
  'size-unset': 'Для рекламного місця не задано розмір — банер не має де стояти.',
  'no-price': 'Вартість розміщення не зафіксована — банер не пройшов перевірку готовності.',
  'not-ready': 'Банер не пройшов перевірку готовності до публікації.',
  // Two banners in one place: the place draws the first in the owner's order and
  // the second waits. There is no rotation system in this project, and none is
  // invented here — the waiting banner says exactly that.
  queued: 'У цьому місці вже стоїть інший банер — цей покажеться, коли той завершиться.',
}

const STATUS_REFUSAL = {
  [BANNER_STATUS.DRAFT]: 'draft',
  [BANNER_STATUS.READY]: 'ready',
  [BANNER_STATUS.PAUSED]: 'paused',
  [BANNER_STATUS.UNPUBLISHED]: 'unpublished',
  [BANNER_STATUS.SCHEDULED]: 'scheduled',
  [BANNER_STATUS.EXPIRED]: 'expired',
}

/**
 * Is the page a banner was sold for a page this site still has?
 *
 * The server cannot read the Router (`src/lib/sitePages.js` is filled by the
 * browser), so the only thing it can honestly check is the KIND of page: a row
 * that names a kind the project no longer knows describes a page that is gone,
 * and a banner drawn against it would stand nowhere. An empty page is caught by
 * the readiness gate below, which asks for a page explicitly.
 */
export function pageKindProblem(row = {}) {
  const banner = row && typeof row === 'object' ? row : {}
  const pageType = text(banner.pageType)
  if (pageType && !isKnownPageType(pageType)) return 'unknown-page'
  const family = familyPageType(banner.pageId)
  if (family && !isKnownPageType(family)) return 'unknown-page'
  return ''
}

/**
 * Which refusal a readiness blocker becomes, in the page's own words.
 *
 * The gate speaks about fields («Зображення», «Посилання», «Розмір місця»); a
 * page refuses for a reason («файл зник», «посилання некоректне»). The map keeps
 * the second vocabulary from being invented twice — and the gate's own sentence
 * travels beside it as `label`, so the owner still reads what to fix.
 */
const GATE_REFUSAL = {
  title: 'not-ready',
  page: 'no-page',
  place: 'other-slot-page',
  size: 'size-unset',
  image: 'image-missing',
  link: 'bad-link',
  period: 'not-ready',
  price: 'no-price',
}

/**
 * Part 7.1's readiness gate, asked at the moment of drawing.
 *
 * Called with the same options the panel uses (the places, the form's settings,
 * the sibling banners and — on the server — the disk check), so a banner that
 * could not be published today cannot be drawn today either. A gate that cannot
 * answer at all FAILS CLOSED: an advert nobody can vouch for is not shown.
 */
export function publicReadiness(row = {}, options = {}) {
  const banner = row && typeof row === 'object' ? row : {}
  const {
    slots = [],
    settings = null,
    siblings = [],
    now = Date.now(),
    imageExists = null,
  } = options || {}
  try {
    return publishGate(banner, {
      slots,
      settings,
      now,
      siblings,
      selfId: text(banner.id),
      imageExists: typeof imageExists === 'function' ? imageExists : null,
    })
  } catch (error) {
    return {
      ok: false,
      blockers: [
        {
          key: 'title',
          label: 'Готовність',
          message: `Перевірити готовність банера не вдалося: ${text(error?.message) || 'невідома помилка'}`,
        },
      ],
      error,
    }
  }
}

/**
 * One stored banner, judged for one page and one place.
 *
 * The order of the questions is deliberate: the cheapest and the most absolute
 * first, so the reason printed is the FIRST thing that is wrong rather than the
 * last one checked.
 *
 * The state comes from `bannerLifecycle()` — the derivation the background
 * scheduler records its transitions from — so a banner the clock has finished
 * (or has not started) can never be drawn just because the row still carries the
 * word «опубліковано».
 *
 * The facts only the server can check (the file on disk, the places of the
 * layout, the form's settings) arrive in `options`; a caller that has none of
 * them (a check script judging the rules alone) simply gets that half skipped —
 * never guessed.
 */
export function publicBannerVerdict(row = {}, options = {}) {
  const banner = row && typeof row === 'object' ? row : {}
  const {
    slot = null,
    target = {},
    now = Date.now(),
    orders = [],
    adOrders = [],
    slots = [],
    settings = null,
    siblings = [],
    imageExists = null,
    // The place's key the row claims — the caller may pass a place it could not
    // find in the registry, which is a refusal of its own.
    slotKey = '',
  } = options

  const lifecycle = bannerLifecycle(banner, { now, orders, adOrders })
  const payment = lifecycle.payment
  const refuse = (reason, message = '') => ({
    visible: false,
    reason,
    label:
      text(message) ||
      (reason === 'payment'
        ? payment.reason || PUBLIC_BANNER_REFUSALS.payment
        : PUBLIC_BANNER_REFUSALS[reason] || 'Банер не показується.'),
    payment,
    status: lifecycle.status,
  })

  if (lifecycle.archived) return refuse('archived')

  if (lifecycle.status !== BANNER_STATUS.ACTIVE) {
    // A period that ended because the MONEY ran out is not the same sentence as
    // a period the owner sold too short: the first one needs another payment,
    // and the panel has to be able to say so.
    const paidEnded =
      lifecycle.status === BANNER_STATUS.EXPIRED && lifecycle.effective.clampedByPaid
    return refuse(paidEnded ? 'paid-window' : STATUS_REFUSAL[lifecycle.status] || 'draft')
  }

  if (!text(banner.imageUrl)) return refuse('no-image')

  // A page has to BE a page of this site before it can carry an advert.
  const kindProblem = pageKindProblem(banner)
  if (kindProblem) return refuse(kindProblem)

  if (!bannerBelongsToPage(banner, target)) return refuse('other-page')

  const key = text(slotKey) || text(banner.slotKey || banner.slot)
  if (!Array.isArray(AD_SLOT_KEYS) || !AD_SLOT_KEYS.includes(key)) return refuse('unknown-slot')
  if (!slot) return refuse('unknown-slot')
  if (!slotServesPage(slot, normalizeTarget(target))) return refuse('other-slot-page')
  if (!slotIsOpen(slot)) return refuse('slot-closed')

  // The money is the owner's click, never a side effect of a picture being
  // uploaded — so the order pipeline is asked BEFORE anything else can approve.
  if (payment.blocked) return refuse('payment')

  // …and the whole readiness checklist, as it stands right now: a title, a page,
  // the place's own size, a file that is really there, a link a visitor can
  // follow, a readable period and the price the price list settled.
  const readiness = publicReadiness(banner, { slots, settings, siblings, now, imageExists })
  if (readiness && readiness.ok === false) {
    const first = (readiness.blockers || [])[0] || null
    const gateKey = text(first?.key)
    let reason = GATE_REFUSAL[gateKey] || 'not-ready'
    // «Оберіть сторінку» and «сторінки більше немає» are two different sentences;
    // the row itself tells which one applies.
    if (reason === 'no-page' && text(banner.pageId)) reason = 'unknown-page'
    return refuse(reason, text(first?.message) || '')
  }

  return { visible: true, reason: '', label: '', payment, status: lifecycle.status }
}

// ---------------------------------------------------------------------------
// What the visitor receives
// ---------------------------------------------------------------------------

/**
 * The banner as a page needs it: a picture, a link, the pixels of the picture
 * and the box the PLACE draws it in.
 *
 * No price, no order, no owner's note, no date of change — the visitor does not
 * need the shop's paperwork (see `publicBanner` in src/lib/bannerSchedule.js).
 *
 * THE TWO INSTANTS ARE THE EFFECTIVE ONES. `startsAt` / `endsAt` here are the
 * window the banner really runs in — its own dates tightened by the paid period
 * — not the raw columns. The page re-checks the clock itself every minute so a
 * tab left open overnight drops an advert that has ended; handing it the row's
 * dates would let a banner whose payment ran out at noon stay on that tab until
 * somebody reloaded.
 */
export function publicSlotBanner(row = {}, slot = null, options = {}) {
  const thin = publicBanner(row)
  const size = slotSizeOf(slot)
  const sizes = displaySizes(size)
  const { now = Date.now(), orders = [], adOrders = [] } = options || {}
  const lifecycle = bannerLifecycle(row, { now, orders, adOrders })
  const { effective } = lifecycle
  return {
    ...thin,
    // The place's own size — what the frame is proportioned by. The creative's
    // own pixels stay beside it (`imageWidth`/`imageHeight`), so a renderer can
    // put `width`/`height` on the <img> without ever stretching the file.
    width: size.width,
    height: size.height,
    sizes,
    // «Кросівки» — the picture's alt text; the place name is the fallback.
    alt: text(thin.title) || text(slot?.name) || 'Реклама',
    external: /^(https?:)?\/\//i.test(text(thin.href)),
    // THE PAID WINDOW, IN THE VISITOR'S COPY OF THE ADVERT — and nowhere else
    // is it needed: the page draws the banner the server approved and re-checks
    // only ONE thing on its own, the clock. Without these two instants a tab
    // left open overnight would keep an advert that ended at midnight until the
    // visitor reloaded, and the queued banner behind it could not take its turn
    // without asking the server at the right second. They are the advert's own
    // running hours — not the order, not the price, not the owner's note.
    startsAt: effective.hasStart ? new Date(effective.startMs).toISOString() : '',
    endsAt: effective.hasEnd ? new Date(effective.endMs).toISOString() : '',
  }
}

// ---------------------------------------------------------------------------
// The whole page
// ---------------------------------------------------------------------------

/**
 * Every place of one page with the ONE banner that stands in it.
 *
 * A place carries one banner at a time. When several are live in the same place
 * (an advertiser whose campaign ran into another's), the owner's own order
 * decides — `bannerOutranks`, the same comparator `bannersForTarget()` uses — so
 * the page can never grow a second band and the answer is stable across two
 * reads a second apart. There is no rotation system in this project and none is
 * invented here: the banner that loses is reported in `refused` as
 * «queued behind another banner», which is what the owner needs to hear.
 */
export function resolvePublicBanners(db = {}, target = {}, options = {}) {
  const database = db && typeof db === 'object' ? db : {}
  const { now = Date.now(), imageExists = null } = options || {}
  const page = normalizeTarget(target)

  const rows = listOf(database, BANNER_COLLECTION)
  const { orders, adOrders } = billingSources(database)
  // The form's own limits (allowed formats, the minimum width, the history cap):
  // the readiness gate reads them, so a banner is judged by the rules the panel
  // saved it under — not by a copy of them.
  const settings = formSettings(database[FORM_SETTINGS_COLLECTION])

  // A request that sends only the address cannot say which places stand on the
  // page — so the kind of page is taken from the banner that was sold for that
  // address (see `inferPageType`). Nothing is guessed when no banner matches:
  // the page then simply has no advertising.
  if (!page.pageType) {
    const inferred = inferPageType(rows, page)
    if (inferred) page.pageType = inferred
  }

  const slotRows = listOf(database, AD_SLOTS_COLLECTION)
  const registry = buildAdSlotRegistry({ rows: slotRows })
  // ── «ВКАЗАНО РОЗМІР РЕКЛАМНОГО МІСЦЯ» — ASKED HERE TOO ─────────────────
  //
  // The registry always answers with a measured room (the layout's own), so a
  // place whose owner never set a creative size looks complete in it. Whether a
  // size was really SET is a fact about the stored rows, and part 7.5 §1 makes it
  // one of the conditions a strip must satisfy before it is drawn. The panel
  // already refuses to publish into such a place (server-banner-form.js →
  // `placesOf`); the public answer now refuses to draw there for the same
  // reason, read from the same rule (src/lib/bannerSize.js), so the panel and
  // the page cannot disagree about which places can hold an advert.
  const sized = storedSizedSlotKeys(slotRows)
  const slots = (Array.isArray(registry.slots) ? registry.slots : []).map((slot) => ({
    ...slot,
    sizeSet: sized.has(String(slot.key)),
  }))
  const slotByKey = new Map(slots.map((slot) => [slot.key, slot]))

  // The neighbours the readiness gate compares against, made readable once (see
  // `readableRow`): a damaged record must not refuse the banner beside it.
  const siblings = rows.map(readableRow).filter(Boolean)

  const refused = []
  const chosen = new Map()

  rows.forEach((row) => {
    if (!row || typeof row !== 'object') return
    // ONE DAMAGED ROW MUST NOT TAKE THE PAGE DOWN. A record somebody edited by
    // hand, a date that cannot be read, a picture field holding an object, a
    // place column holding something that cannot even be turned into text — all
    // of them are that banner's problem, not the visitor's: it is refused, the
    // page goes on, and the owner reads the reason in the panel. The place key is
    // read INSIDE the guard for exactly that reason: reading it was the one line
    // that could still throw past the refusal and blank the whole resolution.
    let key = ''
    let slot = null
    let verdict
    try {
      key = text(row.slotKey || row.slot)
      slot = slotByKey.get(key) || null
      verdict = publicBannerVerdict(row, {
        slot,
        target: page,
        now,
        orders,
        adOrders,
        slots,
        settings,
        siblings,
        imageExists,
        slotKey: key,
      })
    } catch (error) {
      verdict = {
        visible: false,
        reason: 'not-ready',
        label: `Банер не вдалося перевірити: ${text(error?.message) || 'невідома помилка'}`,
        payment: bannerPaymentVerdict(row, { orders, adOrders }),
        status: '',
      }
    }
    if (!verdict.visible) {
      refused.push({
        bannerId: text(row.id),
        slotKey: key,
        title: text(row.title),
        reason: verdict.reason,
        label: verdict.label,
        payment: verdict.payment.state,
        // The derivation's own word, so the owner (and the checks) can see WHICH
        // state the clock gave the row — not only that it was turned away.
        status: verdict.status,
      })
      return
    }
    const current = chosen.get(key)
    if (!current) {
      chosen.set(key, row)
      return
    }
    if (bannerOutranks(row, current)) {
      refused.push({
        bannerId: text(current.id),
        slotKey: key,
        title: text(current.title),
        reason: 'queued',
        label: PUBLIC_BANNER_REFUSALS.queued,
        payment: bannerPaymentVerdict(current, { orders, adOrders }).state,
        status: bannerLifecycle(current, { now, orders, adOrders }).status,
      })
      chosen.set(key, row)
    } else {
      refused.push({
        bannerId: text(row.id),
        slotKey: key,
        title: text(row.title),
        reason: 'queued',
        label: PUBLIC_BANNER_REFUSALS.queued,
        payment: verdict.payment.state,
        status: verdict.status,
      })
    }
  })

  // Only the places that really stand on this page: a place sold for the
  // catalogue is not part of the listing page's answer at all, so the visitor's
  // page is built from the registry, never from whatever the banners claim.
  const pageSlots = slots
    .filter((slot) => slotServesPage(slot, page))
    .map((slot) => {
      const open = slotIsOpen(slot)
      const row = open ? chosen.get(slot.key) || null : null
      const size = slotSizeOf(slot)
      return {
        slotKey: slot.key,
        slotId: slot.id || slot.key,
        name: text(slot.name),
        position: text(slot.position),
        positionLabel: text(slot.positionLabel),
        pageTypes: Array.isArray(slot.pageTypes) ? slot.pageTypes : [],
        size: { width: size.width, height: size.height },
        sizes: displaySizes(size),
        sizeSet: slotSizeIsSet(slot),
        deviceDesktop: slot.deviceDesktop !== false,
        deviceMobile: slot.deviceMobile !== false,
        banner: row ? publicSlotBanner(row, slot, { now, orders, adOrders }) : null,
        emptyReason: !open ? 'slot-closed' : row ? '' : 'no-banner',
      }
    })

  const banners = {}
  pageSlots.forEach((slot) => {
    if (slot.banner) banners[slot.slotKey] = slot.banner
  })

  return {
    page,
    // A stable handle for the page: the id the panel stored, or a slug of the
    // address when the request could not name one.
    pageKey: page.pageId || (page.path ? pageKey(page.path) : ''),
    slots: pageSlots,
    banners,
    refused,
    counts: {
      slots: pageSlots.length,
      filled: Object.keys(banners).length,
      refused: refused.length,
      paymentRequired: refused.filter((entry) => entry.reason === 'payment').length,
    },
  }
}

// ---------------------------------------------------------------------------
// The browser's own copy of the gate — and why it is deliberately narrower
// ---------------------------------------------------------------------------

/**
 * The same question, answered by a browser that could not reach the route.
 *
 * `useAdSlotBanners()` prefers the server's answer and falls back to this ONLY
 * when `/api/public/banners` could not be read at all (a server that predates
 * the route, a static render, a harness). It re-asks the facts a browser can
 * know — the owner's decision, the clock, the picture, the page, the place — and
 * ONE fact it must never skip, the money: a banner that names an order can only
 * be confirmed by the server, so it is refused here rather than drawn on trust.
 *
 * What it does NOT do is the half that needs the disk and the price list: the
 * readiness gate (part 7.1) is the server's, and a fallback that pretended to
 * run it would be a second, weaker opinion — exactly what this module exists to
 * prevent. The route is the only door a paid banner reaches a page through.
 */
export function browserPublicBannerVerdict(row = {}, options = {}) {
  const banner = row && typeof row === 'object' ? row : {}
  const { slot = null, target = null, now = Date.now() } = options || {}
  // No orders are passed: the paid window comes from the stamp the panel left on
  // the row (`lifecycle.paidWindow`), and a banner naming an order is refused by
  // `bannerPaymentVerdict` because the browser cannot confirm it.
  const lifecycle = bannerLifecycle(banner, { now })
  const refuse = (reason) => ({
    visible: false,
    reason,
    label: PUBLIC_BANNER_REFUSALS[reason] || 'Банер не показується.',
    payment: lifecycle.payment,
    status: lifecycle.status,
  })

  if (lifecycle.archived) return refuse('archived')
  if (lifecycle.status !== BANNER_STATUS.ACTIVE) {
    const paidEnded =
      lifecycle.status === BANNER_STATUS.EXPIRED && lifecycle.effective.clampedByPaid
    return refuse(paidEnded ? 'paid-window' : STATUS_REFUSAL[lifecycle.status] || 'draft')
  }
  if (!text(banner.imageUrl)) return refuse('no-image')
  // With no address to identify the page by (a static render, a harness that
  // cannot set one) the place alone decides — the same tolerance the storefront
  // has always had, and never a reason to hide a banner a visitor paid for.
  if (target && !bannerBelongsToPage(banner, target)) return refuse('other-page')

  // ── THE MONEY IS ASKED BEFORE THE PLACE, AND FOR A REASON ──────────────
  //
  // A banner that names an order can only be confirmed by the server, so a
  // browser must refuse it — and the sentence it prints has to be the money
  // one. Asking about the place first answered «немає такого місця» to a
  // storefront that simply could not reach the route, which sends the reader
  // looking for the wrong thing. The place questions below therefore come
  // after the payment verdict, exactly as they do on the server.
  if (lifecycle.payment.blocked) return refuse('payment')

  // A place key the layout does not mount is not a place: it is a row someone
  // wrote by hand, and drawing it would invent a strip on the page.
  const key = text(banner.slotKey || banner.slot)
  if (!key || !AD_SLOT_KEYS.includes(key)) return refuse('unknown-slot')

  // THE PLACE QUESTIONS ARE ASKED ONLY WHEN A PLACE WAS HANDED IN. A caller
  // that has no registry (a static render, a check of the rules alone) is not
  // lying about the place — it simply has nothing to look it up in, and
  // refusing on that basis would hide a paid banner for a formal reason. The
  // real fallback (`useAdSlotBanners`) always passes the place it found, so
  // «this place does not stand here» and «the owner switched it off» are still
  // answered there.
  if (slot) {
    if (target && !slotServesPage(slot, normalizeTarget(target))) return refuse('other-slot-page')
    if (!slotIsOpen(slot)) return refuse('slot-closed')
  }

  return { visible: true, reason: '', label: '', payment: lifecycle.payment, status: lifecycle.status }
}

export default resolvePublicBanners
