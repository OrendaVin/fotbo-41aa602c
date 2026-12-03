// ── The front page as ONE answer ────────────────────────────────────────────
//
// The home page needs six different things at once: the banner, the category
// tiles with their counters, the six quick actions, the VIP listings the front
// door is allowed to show, the paid banners and the numbers in the hero. Read
// one by one, that is a dozen requests before the first card is painted, and the
// visitor on a phone waits for the slowest of them.
//
// So the server composes ONE payload here, in a pure function of the database.
// `server-home.js` calls it for `GET /api/home`; nothing in this file fetches,
// renders or writes, which is why it can be reasoned about (and checked) on its
// own.
//
// THE RULES THIS FILE OWNS — and the reason a component must not re-decide them:
//
//   1. WHAT A VISITOR MAY SEE. Only listings that pass `isPublicListing()` and
//      only sellers the owner approved. A pending, rejected or hidden listing is
//      not "less promoted": it does not exist on the front door.
//   2. A PROMOTION IS READ AGAINST THE CLOCK. `promotionWindows()` turns the
//      stored placements + their dates into two live windows: VIP and ТОП.
//      An expired placement is an ordinary listing again, so «Рекомендовані»
//      can never show a paid badge nobody paid for. Nothing is added to that row
//      by hand — not by `featured`, not by seed data, not by the panel.
//   3. EACH PLACEMENT BUYS ONE ADDRESS. The home page's listing blocks hold
//      RUNNING VIP LISTINGS ONLY, and they are never backfilled with ordinary or
//      ТОП rows (see `feedRanking.js`). The catalog and «Рекомендовані» put the
//      running ТОП windows first and the ordinary listings under them — a VIP
//      badge does not lift a listing there, because that is not what it bought.
//   4. A COUNTER IS DERIVED, NEVER STORED. Tiles count the listings in the same
//      payload, so «Автомобілі 4» and the four cards behind it can never drift.
//   5. ONE BLOCK, ONE LIMIT. How many cards a block holds, whether it is shown
//      and where it sits come from `homepageBlocks` (`src/lib/homeBlocks.js`) —
//      the owner's numbers, with the built-in defaults under them.
//   6. A BANNER IS LIVE OR IT IS ABSENT — AND «LIVE» IS THE PUBLIC GATE'S WORD.
//      A slot switched off in the panel suppresses its banner here, before any
//      component sees it. A row that names a PAGE of the site belongs to the
//      banner programme (it was bought for a page, in a place of that page), so
//      this file asks `publicBannerVerdict()` — the very verdict every strip of
//      the site is drawn by — instead of re-deciding liveness from the clock
//      alone: a row whose money is unconfirmed, whose picture is gone, whose
//      place is not this page's or whose period has not opened is NOT in the
//      payload. Only the older home-dialog row, which carries no page at all
//      (it was never sold for one), keeps the clock-and-switch answer it has
//      always had — that row's place is the front page and nothing else.
//   7. NO CACHE. Every call reads the database it is given. The owner edits a
//      heading in the panel, reloads the site, and sees it — the same promise
//      every other public route on this server keeps.

import { CATALOG_SECTIONS } from '../features/catalog/catalogSections.js'
import HERO_DEFAULTS from '../features/home/heroDefaults.js'
import { ONLINE_WINDOW_MS } from './format.js'
import { isPublicListing } from './listingValidation.js'
import { promotionWindows } from './listingTiers.js'
import {
  dedupeListings,
  normalizeFeedScope,
  rankTopFirst,
  scopeRanksTopFirst,
  scopeRows,
} from './feedRanking.js'
import { normalizeHomeBlocks, homeBlock, splitList } from './homeBlocks.js'
import { chipHref, chipsWithHrefs, mergeHomeCategoryTree, tileHref, visibleCategoryTiles } from './homeCategoryTree.js'
import { countCategories } from '../data/homeCategories.js'
import { normalizeAdSlots } from '../data/adSlots.js'
import { adBannerDaysLeft, liveBannersForSlot } from './adBanners.js'
// The front page's paid places are sold through the banner programme, so the
// verdict on whether a row may stand there is the PROGRAMME'S — asked here, from
// the one module that answers it for every other page of the site, instead of
// deriving a second, weaker answer from the row's dates (part 7.5).
import { publicBannerVerdict } from './bannerVisibility.js'
import { formSettings } from './bannerSchedule.js'
import { buildAdSlotRegistry } from './adSlotRegistry.js'
import { storedSizedSlotKeys } from './bannerSize.js'
import { QUICK_ACTIONS, composerPathFor } from '../data/quickActions.js'
import { pickHomeHero } from './heroBanner.js'

/**
 * Bumped when the payload shape changes, so a stale cached client can tell.
 * 3 — the home page's listing blocks are VIP-only (no ordinary, no ТОП rows).
 */
export const HOME_FEED_VERSION = 3

/** Every db.json collection that holds listings, in catalogue order. */
export const LISTING_COLLECTIONS = CATALOG_SECTIONS.map((section) => section.collection)

/** The paid places the home page itself can hold (see src/data/adSlots.js). */
export const HOME_AD_SLOTS = ['home_top', 'home_mid']

/** The handles an owner may type into the quick-actions block. */
export const QUICK_ACTION_KEYS = QUICK_ACTIONS.map((action) => action.slug)

/** How many listings one page of `/api/home/listings` may return. */
export const MAX_LISTING_PAGE = 60

const str = (value, fallback = '') =>
  value == null ? fallback : String(value).trim() || fallback

const whole = (value, fallback = 0) => {
  const parsed = Math.round(Number(value))
  return Number.isFinite(parsed) ? parsed : fallback
}

/** One photo out of the three shapes an image field can hold. */
export function firstImage(value) {
  if (Array.isArray(value)) return firstImage(value.find(Boolean))
  if (value && typeof value === 'object') return String(value.url || '').trim()
  return typeof value === 'string' ? value.trim() : ''
}

const timeOf = (value) => {
  const time = value ? new Date(value).getTime() : NaN
  return Number.isFinite(time) ? time : 0
}

/** Was this person on the site within the presence window? */
export const isOnlineAt = (lastSeenAt, now = Date.now()) => {
  const time = timeOf(lastSeenAt)
  return Boolean(time) && now - time < ONLINE_WINDOW_MS
}

// ── Listings ────────────────────────────────────────────────────────────────

/**
 * Every published listing of the site, newest first, each carrying the section
 * it came from.
 *
 * `kind` is the COLLECTION name (not the cart's short kind), because that is
 * what the catalogue's filter engine and `countCategories()` compare against —
 * the home page has always labelled its rows this way and a second spelling
 * would silently zero every counter. The cart's own short kind travels beside it
 * as `cartKind` for the screens that add to the cart.
 *
 * ONE CARD PER LISTING. The eleven collections are merged here, so a row saved
 * twice (or copied into a second section) would otherwise be printed twice in
 * every feed built on top of this list — see `dedupeListings()`.
 */
export function collectCatalogListings(db = {}) {
  const rows = []

  CATALOG_SECTIONS.forEach((section) => {
    const collection = db?.[section.collection]
    if (!Array.isArray(collection)) return

    collection.forEach((row) => {
      if (!row || typeof row !== 'object') return
      if (!isPublicListing(row)) return
      rows.push({
        ...row,
        id: String(row.id ?? ''),
        collection: section.collection,
        kind: section.collection,
        cartKind: section.kind,
        basePath: section.basePath,
        sectionLabel: section.label,
      })
    })
  })

  return dedupeListings(
    rows.sort(
      (a, b) => timeOf(b.createdAt) - timeOf(a.createdAt) || String(b.id).localeCompare(String(a.id))
    )
  )
}

/** The approved shops, indexed by id — the name and presence behind a card. */
export function indexSellers(db = {}) {
  const map = new Map()
  ;(Array.isArray(db?.sellers) ? db.sellers : []).forEach((seller) => {
    if (!seller || typeof seller !== 'object') return
    if (seller.status !== 'approved') return
    map.set(String(seller.id), seller)
  })
  return map
}

/** Where a listing opens. `/electronika/samsung-galaxy` like the catalogue. */
export const listingHref = (row) =>
  row?.basePath ? `${row.basePath}/${row.slug || row.id}` : `/product/${row?.slug || row?.id || ''}`

/**
 * One stored listing → the compact card row the front page renders.
 *
 * Only what a card actually prints is kept, plus what the card needs to make a
 * decision (the tier and the days left, the seller's presence). A field nobody
 * prints is dead weight multiplied by every card on the page, so it stays in the
 * database instead of the payload.
 */
export function feedListing(row, { sellersById = new Map(), now = Date.now() } = {}) {
  if (!row) return null

  const seller = sellersById.get(String(row.sellerId || '')) || null
  const windows = promotionWindows(row, now)
  const tier = windows.tier
  const cover = firstImage(row.images) || firstImage(row.imageUrl)
  const lastSeenAt = seller?.lastSeenAt || row?.sellerLastSeenAt || row?.lastSeenAt || ''

  return {
    id: String(row.id ?? ''),
    collection: row.collection,
    kind: row.kind,
    cartKind: row.cartKind,
    basePath: row.basePath,
    sectionLabel: row.sectionLabel || '',
    slug: str(row.slug),
    href: listingHref(row),

    name: str(row.name),
    price: Math.max(0, whole(row.price)),
    currency: str(row.currency, 'UAH'),
    city: str(row.city),
    createdAt: row.createdAt || '',
    inStock: row.inStock !== false,
    condition: str(row.condition),
    dealType: str(row.attr_dealType || row.dealType),

    imageUrl: cover,
    imageWidth: whole(row.imageWidth) || 0,
    imageHeight: whole(row.imageHeight) || 0,
    avgColor: str(row.avgColor),
    images: Array.isArray(row.images) ? row.images.slice(0, 6) : [],
    video: Array.isArray(row.video) ? row.video.slice(0, 2) : [],

    tier,
    // The two placements travel separately: `tier` is only what the card
    // prints, while the feeds rank by these two flags — VIP buys the home page,
    // ТОП buys the head of the catalog.
    vip: windows.vip,
    top: windows.top,
    tierEndsAt: windows.endsAt,
    tierDaysLeft: tier === 'none' ? 0 : windows.vip ? windows.vipDaysLeft : windows.topDaysLeft,
    vipUntil: windows.vipUntil,
    topUntil: windows.topUntil,

    sellerId: str(row.sellerId),
    sellerName: str(seller?.name || row.sellerName),
    sellerSlug: str(seller?.slug),
    sellerAvatarUrl: str(seller?.avatarUrl),
    sellerCity: str(seller?.city || row.city),
    sellerOnline: isOnlineAt(lastSeenAt, now),
    sellerLastSeenAt: str(lastSeenAt),
  }
}

/** Everything a search word is matched against — the same idea as the catalogue. */
export function listingHaystack(row) {
  const attributes = Object.entries(row || {})
    .filter(([key]) => key.startsWith('attr_'))
    .map(([, value]) => (typeof value === 'string' || typeof value === 'number' ? String(value) : ''))

  return [
    row?.name,
    row?.title,
    row?.description,
    row?.city,
    row?.sectionLabel,
    Array.isArray(row?.specs) ? row.specs.join(' ') : row?.specs,
    Array.isArray(row?.keywords) ? row.keywords.join(' ') : row?.keywords,
    ...attributes,
  ]
    .filter((value) => value != null && value !== '')
    .join(' ')
    .toLowerCase()
}

/**
 * The list one visitor asked for: section, city, search words, deal type.
 * Returns a NEW array; the caller's rows are never mutated.
 */
export function filterListings(listings = [], { category = '', city = '', q = '', deal = '', tier = '' } = {}) {
  const section = str(category)
  const town = str(city).toLowerCase()
  const words = str(q)
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 8)
  const dealType = str(deal)
  const wantedTier = str(tier)

  return (Array.isArray(listings) ? listings : []).filter((row) => {
    if (section && section !== 'all' && row.collection !== section && row.kind !== section) return false
    if (town && town !== 'all' && String(row.city || '').toLowerCase() !== town) return false
    if (dealType && String(row.dealType || '') !== dealType) return false
    if (wantedTier && row.tier !== wantedTier) return false
    if (words.length) {
      const haystack = listingHaystack(row)
      if (!words.every((word) => haystack.includes(word))) return false
    }
    return true
  })
}

export const LISTING_SORTS = ['new', 'price_asc', 'price_desc', 'old']

/** A copy of the list in the requested order. Unknown sorts fall back to 'new'. */
export function sortListings(listings = [], sort = 'new') {
  const rows = [...(Array.isArray(listings) ? listings : [])]

  if (sort === 'price_asc') return rows.sort((a, b) => (a.price || 0) - (b.price || 0))
  if (sort === 'price_desc') return rows.sort((a, b) => (b.price || 0) - (a.price || 0))
  if (sort === 'old') return rows.sort((a, b) => timeOf(a.createdAt) - timeOf(b.createdAt))
  return rows.sort((a, b) => timeOf(b.createdAt) - timeOf(a.createdAt))
}

/** One page of a list + the numbers a «показати ще» button needs. */
export function paginate(listings = [], { limit = 24, offset = 0 } = {}) {
  const rows = Array.isArray(listings) ? listings : []
  const size = Math.min(MAX_LISTING_PAGE, Math.max(1, whole(limit, 24)))
  const from = Math.min(rows.length, Math.max(0, whole(offset)))
  const items = rows.slice(from, from + size)
  return {
    items,
    total: rows.length,
    hasMore: from + items.length < rows.length,
    nextOffset: from + items.length,
  }
}

/** «VIP» first, «ТОП» second — the two paid rows, each in its own list. */
export function splitByTier(listings = []) {
  const vip = []
  const top = []
  const ordinary = []

  ;(Array.isArray(listings) ? listings : []).forEach((row) => {
    if (row.tier === 'vip') vip.push(row)
    else if (row.tier === 'top') top.push(row)
    else ordinary.push(row)
  })

  return { vip, top, ordinary }
}

/**
 * How many cards of one paid storey a block may draw.
 *
 * Kept as the panel's preview helper: a block of six is two rows of three, so
 * one storey never fills more than its half of the grid on its own. The home
 * page itself no longer shares a budget between the storeys — it shows VIP only
 * (see `buildHomeFeed`).
 */
export function sharePromotedBudget(vip = [], top = [], limit = 6) {
  const total = Math.max(0, whole(limit, 6))
  const wantVip = Math.min(vip.length, Math.ceil(total / 2))
  const wantTop = Math.min(top.length, total - wantVip)
  const spare = total - wantVip - wantTop

  const vipExtra = Math.min(vip.length - wantVip, spare)
  const topExtra = Math.min(top.length - wantTop, spare - vipExtra)

  return {
    vip: vip.slice(0, wantVip + vipExtra),
    top: top.slice(0, wantTop + topExtra),
  }
}

// ── Categories ──────────────────────────────────────────────────────────────

/**
 * The tiles a visitor may see, with their counters, in the owner's order.
 *
 * Hidden tiles are dropped entirely: a tile the owner switched off is not
 * "0 listings", it is not there at all. The panel reads `categoryTreeForAdmin()`
 * below, which keeps them.
 *
 * `pageCounts` covers the one or two tiles that leave the catalogue: «Робота»
 * opens `/jobs`, which holds vacancies rather than listings, so counting the
 * listing tables would print a confident «0» on a page full of jobs.
 */
export function categoryTiles(rows = [], catalog = [], pageCounts = {}) {
  const list = visibleCategoryTiles(rows)
  const counts = countCategories(catalog, list)

  return list.map((tile) => ({
    slug: tile.slug,
    name: tile.name,
    hint: tile.hint || '',
    icon: tile.icon || 'grid',
    imageUrl: tile.imageUrl || '',
    note: tile.note || '',
    path: tile.path || '',
    params: tile.params || {},
    href: tileHref(tile),
    visible: tile.visible !== false,
    count:
      Number(counts?.[tile.slug]?.total) ||
      Number(pageCounts?.[tile.path]) ||
      0,
    chips: chipsWithHrefs(tile).map((chip) => ({
      slug: chip.slug,
      label: chip.label,
      href: chip.href,
      count: Number(counts?.[tile.slug]?.subs?.[chip.slug]) || 0,
    })),
  }))
}

/**
 * The whole tree for the panel: HIDDEN tiles and chips included, each with its
 * counter, its order and its real address.
 *
 * The public grid and the panel must agree about everything except visibility —
 * the owner has to see the tile he switched off, with the number it would show,
 * or «чому тут порожньо?» has no answer.
 */
export function categoryTreeForAdmin(rows = [], catalog = []) {
  const list = mergeHomeCategoryTree(rows)
  const counts = countCategories(catalog, list)

  return list.map((tile) => ({
    slug: tile.slug,
    name: tile.name,
    hint: tile.hint || '',
    icon: tile.icon || 'grid',
    imageUrl: tile.imageUrl || '',
    path: tile.path || '',
    note: tile.note || '',
    params: tile.params || {},
    href: tileHref(tile),
    sortOrder: Number(tile.sortOrder) || 0,
    visible: tile.visible !== false,
    count: Number(counts?.[tile.slug]?.total) || 0,
    chips: (tile.subcategories || []).map((chip) => ({
      slug: chip.slug,
      label: chip.label || chip.name || chip.slug,
      sortOrder: Number(chip.sortOrder) || 0,
      visible: chip.visible !== false,
      href: chipHref(tile, chip),
      count: Number(counts?.[tile.slug]?.subs?.[chip.slug]) || 0,
    })),
  }))
}

// ── Quick actions ───────────────────────────────────────────────────────────

/**
 * The strip under the banner: six things a visitor can DO, each with a real
 * address. `composerPathFor()` opens the listing form with the deal type already
 * chosen, so «Оренда» does not land on an empty form the visitor has to solve.
 */
export function quickActionLinks(block) {
  const wanted = splitList(block?.settings?.actions || [])
  const keys = wanted.length ? wanted : QUICK_ACTION_KEYS

  return keys
    .map((key) => QUICK_ACTIONS.find((action) => action.slug === key))
    .filter(Boolean)
    .map((action) => ({
      slug: action.slug,
      label: action.label,
      hint: action.hint || '',
      icon: action.icon || 'tag',
      href: action.to || composerPathFor(action),
      external: false,
    }))
}

// ── Paid banners ────────────────────────────────────────────────────────────

/**
 * The banner record the page renders.
 *
 * Deliberately NOT the whole row: `orderId` says which paid order bought the
 * place and belongs to the panel, not to every visitor who loads the front page.
 * A public payload should carry what the page draws and nothing else.
 */
const bannerCard = (banner, now) =>
  banner
    ? {
        id: banner.id,
        slotKey: banner.slotKey,
        title: banner.title,
        imageUrl: banner.imageUrl,
        href: banner.href,
        daysLeft: adBannerDaysLeft(banner, now),
      }
    : null

/**
 * The front page, as the page registry names it (`pageKey('/')` → `home`,
 * `pageType` `home`, address `/`) — the page every paid place of this file
 * stands on, so the gate below can be asked the same question the catalogue's
 * strips are asked.
 */
export const HOME_PAGE_TARGET = { pageId: 'home', pageType: 'home', path: '/' }

/** How many rows of one place are looked at before the answer is «nothing». */
const HOME_BANNER_CANDIDATES = 50

/** Does this row name a PAGE of the site? Then the banner programme owns it. */
const namesPage = (row) =>
  Boolean(str(row?.pageId) || str(row?.pageType) || str(row?.pagePath))

/**
 * Everything the public gate needs, read once per payload.
 *
 * The places come from the registry (the layout's own list, with the owner's
 * rows merged over it) — not from the raw collection, because «which places does
 * the front page have» is a fact about the layout. A place whose OWN SIZE was
 * never set is marked here (`sizeSet`), exactly as the public route marks it, so
 * a banner cannot be drawn into a strip whose numbers nobody decided.
 */
function homeGateFacts(db, options = {}) {
  const slotRows = Array.isArray(db?.adSlots) ? db.adSlots : []
  const sized = storedSizedSlotKeys(slotRows)
  const slots = buildAdSlotRegistry({ rows: slotRows }).slots.map((slot) => ({
    ...slot,
    sizeSet: sized.has(String(slot.key)),
  }))
  return {
    slots,
    settings: formSettings(db?.bannerFormSettings),
    rows: Array.isArray(db?.adBanners) ? db.adBanners : [],
    orders: Array.isArray(db?.bannerOrders) ? db.bannerOrders : [],
    adOrders: Array.isArray(db?.adOrders) ? db.adOrders : [],
    imageExists: typeof options.imageExists === 'function' ? options.imageExists : null,
  }
}

/**
 * May this row be drawn in this place of the front page, right now?
 *
 * ONE question, ONE answer:
 *
 *   • a row that names a page is judged by `publicBannerVerdict()` — the gate the
 *     catalogue, the rails and the listing pages are drawn by: the owner's
 *     decision, the clock over the paid window, the picture (and the file on
 *     disk, when the caller can prove it), the page, the place, the money and
 *     the readiness checklist of part 7.1. An unpaid, unready, foreign or
 *     expired row is NOT in the payload — the same words the page would use.
 *   • a row with no page at all is the older home dialog's banner: it was never
 *     sold for a page, its place IS the front page, and its own switch and dates
 *     are the whole contract. It is answered by the clock, as it always was.
 *
 * A damaged row is refused by itself and never takes the place's answer down
 * with it: one hand-edited record must not blank the strip.
 */
function mayStandOnHome(row, key, slot, now, facts) {
  if (!namesPage(row)) return true
  const verdict = publicBannerVerdict(row, {
    slot,
    target: HOME_PAGE_TARGET,
    now,
    orders: facts.orders,
    adOrders: facts.adOrders,
    slots: facts.slots,
    settings: facts.settings,
    siblings: facts.rows,
    imageExists: facts.imageExists,
    slotKey: key,
  })
  return Boolean(verdict && verdict.visible)
}

/**
 * The ONE banner a paid place draws — the first candidate (in the owner's own
 * order) that the gate really allows.
 *
 * THE QUEUE MATTERS HERE. Taking the first row by `sortOrder` and then refusing
 * it would let an unpaid or expired banner hide a paid one behind it: the place
 * would be empty while a live campaign waited its turn. So the candidates are
 * walked in order and the FIRST ONE THAT MAY BE DRAWN wins — at most one banner
 * per place, which is the rule the whole banner programme keeps.
 */
function homeBannerFor(db, key, now, facts) {
  const candidates = liveBannersForSlot(db?.adBanners, key, now, HOME_BANNER_CANDIDATES)
  if (!candidates.length) return null
  const slot = facts.slots.find((entry) => entry.key === key) || null
  for (const row of candidates) {
    try {
      if (mayStandOnHome(row, key, slot, now, facts)) return row
    } catch {
      // That row's problem, not the page's: the next candidate is asked.
    }
  }
  return null
}

/**
 * What is live in each paid place right now.
 *
 * A slot the owner switched off in the panel shows nothing, even when a paid and
 * still-running banner is attached to it — the switch is the last word, and this
 * is the only place it is applied.
 *
 * `options.imageExists` is handed to the gate by the server (the disk is a fact
 * only it can check, see server-public-banners.js); a caller that has none gets
 * that half skipped rather than guessed.
 */
export function liveAdBanners(db = {}, now = Date.now(), slotKeys = HOME_AD_SLOTS, options = {}) {
  const slots = normalizeAdSlots(db?.adSlots)
  const facts = homeGateFacts(db, options)
  const byKey = {}

  slotKeys.forEach((key) => {
    const slot = slots.find((row) => row.key === key)
    if (!slot || slot.visible === false) {
      byKey[key] = null
      return
    }
    byKey[key] = bannerCard(homeBannerFor(db, key, now, facts), now)
  })

  return byKey
}

// ── The payload ─────────────────────────────────────────────────────────────

/**
 * The whole front page in one object.
 *
 * `query` only narrows the LISTS (`city`, `q`, `category`), never the layout:
 * the blocks, their order and their limits come from the panel, so a city filter
 * cannot accidentally hide a section the owner asked for.
 */
export function buildHomeFeed({ db = {}, now = Date.now(), query = {}, imageExists = null } = {}) {
  const blocks = normalizeHomeBlocks(db?.homepageBlocks)
  const blockFor = (key) => blocks.find((row) => row.key === key) || homeBlock([], key)

  const catalog = collectCatalogListings(db)
  const sellersById = indexSellers(db)

  // The counters always count the WHOLE shop, not the filtered view: «Київ,
  // 4 оголошення» would be a misleading number under a tile that opens all of
  // them. The lists below are filtered; the tiles are not.
  const pageCounts = {
    // «Робота» opens /jobs, which holds vacancies — published ones only.
    '/jobs': (Array.isArray(db?.jobs) ? db.jobs : []).filter(
      (row) => row && (!row.moderationStatus || row.moderationStatus === 'approved')
    ).length,
  }
  const tiles = categoryTiles(db?.homeCategories, catalog, pageCounts)
  const listings = catalog.map((row) => feedListing(row, { sellersById, now }))

  const narrowed = dedupeListings(filterListings(listings, query))

  const newLimit = Math.max(1, whole(blockFor('newListings').itemsLimit, 8))
  const promotedLimit = Math.max(1, whole(blockFor('promoted').itemsLimit, 6))
  const categoryLimit = Math.max(1, whole(blockFor('categories').itemsLimit, 16))
  const sellersLimit = Math.max(1, whole(blockFor('sellers').itemsLimit, 6))
  const faqLimit = Math.max(1, whole(blockFor('faq').itemsLimit, 6))

  // ── THE HOME PAGE HOLDS VIP, AND NOTHING ELSE ────────────────────────────
  // The front door is what a VIP placement buys: every listing block of this
  // page is filled from the running VIP windows only. An ordinary listing and a
  // ТОП listing are NOT shown here, and a missing VIP is NEVER covered up with
  // them — an empty row is the honest answer, because «безкоштовно те, що
  // продається» would break the one promise the paid placements make.
  //
  // The two blocks share the same VIP pool in the order the feed already has
  // (freshest first, de-duplicated): «Рекомендовані» takes the head of it and
  // «Нові оголошення» continues below, so one card is never printed twice on
  // one screen.
  const homeVip = narrowed.filter((row) => row.vip)
  const promotedVip = homeVip.slice(0, promotedLimit)
  const promotedIds = new Set(promotedVip.map((row) => String(row.id)))
  const freshVip = homeVip.filter((row) => !promotedIds.has(String(row.id))).slice(0, newLimit)

  // Counters for the payload: what the shop holds in total, and how much of it
  // the home page may show. ТОП is counted too — it simply never lands here.
  const totalVip = listings.filter((row) => row.vip).length
  const totalTop = listings.filter((row) => row.top).length

  const sellers = [...sellersById.values()]
    .sort(
      (a, b) =>
        (Number(b.rating) || 0) - (Number(a.rating) || 0) ||
        (Number(b.reviewsCount) || 0) - (Number(a.reviewsCount) || 0) ||
        String(a.name || '').localeCompare(String(b.name || ''))
    )
    .slice(0, sellersLimit)
    .map((seller) => ({
      id: String(seller.id),
      name: str(seller.name),
      slug: str(seller.slug),
      city: str(seller.city),
      description: str(seller.description),
      avatarUrl: str(seller.avatarUrl),
      rating: Number(seller.rating) || 0,
      reviewsCount: Number(seller.reviewsCount) || 0,
      productsCount: Number(seller.productsCount) || 0,
      online: isOnlineAt(seller.lastSeenAt, now),
      lastSeenAt: str(seller.lastSeenAt),
      href: seller.slug ? `/seller/${seller.slug}` : '',
    }))

  const faq = (Array.isArray(db?.faq) ? db.faq : [])
    .filter((row) => row && row.published !== false && str(row.question))
    .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0))
    .slice(0, faqLimit)
    .map((row) => ({
      id: String(row.id ?? ''),
      question: str(row.question),
      answer: str(row.answer),
      category: str(row.category),
    }))

  const citySet = new Set(listings.map((row) => str(row.city)).filter(Boolean))

  return {
    version: HOME_FEED_VERSION,
    generatedAt: new Date(now).toISOString(),
    now,

    hero: {
      // As stored: the renderer lays its own defaults under the row, so an owner
      // who cleared the eyebrow keeps it clear instead of getting the built-in
      // text back.
      main: pickHomeHero(db?.homeHero, HERO_DEFAULTS),
      slides: (Array.isArray(db?.homeHero) ? db.homeHero : []).filter(
        (row) => row && (!row.placement || row.placement === HERO_DEFAULTS.placement)
      ),
    },

    blocks: blocks.map((block) => ({
      key: block.key,
      label: block.label,
      hint: block.hint,
      tone: block.tone,
      visible: block.visible,
      sortOrder: block.sortOrder,
      itemsLimit: block.itemsLimit,
      title: block.title,
      settings: block.settings,
    })),

    categories: {
      tiles: tiles.slice(0, categoryLimit),
      total: tiles.length,
      withListings: tiles.filter((tile) => tile.count > 0).length,
    },

    quickActions: quickActionLinks(blockFor('quickActions')),

    listings: {
      // Both blocks are VIP-only and share one pool: the home page never falls
      // back to an ordinary or ТОП listing (see the comment above).
      new: sortListings(freshVip, 'new'),
      promoted: {
        vip: promotedVip,
        // ТОП lives in the catalog, not on the front door — always an empty row.
        top: [],
        counts: { vip: homeVip.length, top: 0, topActive: narrowed.filter((row) => row.top).length },
      },
      total: narrowed.length,
      vipTotal: homeVip.length,
    },

    ads: {
      slots: normalizeAdSlots(db?.adSlots),
      // `imageExists` is the server's proof that a paid picture is still on the
      // disk; without it the gate skips that one fact rather than guessing.
      banners: liveAdBanners(db, now, HOME_AD_SLOTS, { imageExists }),
    },

    sellers,
    faq,

    stats: {
      listings: listings.length,
      sellers: sellersById.size,
      cities: citySet.size,
      categories: tiles.filter((tile) => tile.count > 0).length,
      promoted: totalVip + totalTop,
      vip: totalVip,
      top: totalTop,
    },

    meta: {
      city: str(query.city),
      q: str(query.q),
      category: str(query.category),
      limits: {
        newListings: newLimit,
        promoted: promotedLimit,
        categories: categoryLimit,
        sellers: sellersLimit,
        faq: faqLimit,
      },
    },
  }
}

/**
 * The listings endpoint's own answer: filtered, sorted, one page.
 * Shares every rule with the feed above — a card shown there and a card shown
 * here are the same object.
 *
 * THE ORDER OF A LISTING FEED (the catalog, «Рекомендовані», the similar rows):
 *
 *   1. running ТОП windows, above everything;
 *   2. the ordinary listings;
 *   3. VIP gets no lift here. It bought the front page, not a head start in the
 *      catalog, so a VIP-only listing stands where its own sort puts it.
 *
 * The sort the visitor chose still decides the order INSIDE both groups, because
 * `rankTopFirst()` is a stable partition of an already sorted list. Expiry is
 * read by `promotionWindows()`, so a placement that has ended drops out of the
 * paid group by itself — no flags are rewritten anywhere.
 */
export function buildListingsPage({ db = {}, now = Date.now(), query = {} } = {}) {
  const catalog = dedupeListings(collectCatalogListings(db))
  const sellersById = indexSellers(db)
  const listings = catalog.map((row) => feedListing(row, { sellersById, now }))

  const scope = normalizeFeedScope(query.scope)
  const sort = str(query.sort, 'new')
  const filtered = dedupeListings(filterListings(listings, query))
  const scoped = scopeRows(filtered, scope, now)
  const sorted = sortListings(scoped, sort)
  // A scope that asks for one storey («vip», «top») is already answered; every
  // list-like scope is ordered ТОП-first.
  const ordered = scopeRanksTopFirst(scope) ? rankTopFirst(sorted, now) : sorted
  const page = paginate(ordered, { limit: query.limit, offset: query.offset })

  return { ...page, scope, sort }
}

export default buildHomeFeed
