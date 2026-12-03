// Which paid placements a listing holds RIGHT NOW — VIP, ТОП, or neither.
//
// A listing is always published in the ordinary way first. VIP and ТОП are two
// SEPARATE paid placements bought on top of that, each with its own end date, so
// both what a card wears and where the listing may rank are read against the
// clock instead of trusting a stored flag: a placement that ended yesterday is
// an ordinary listing again, in the catalog and on the front page.
//
// WHERE EACH PLACEMENT LANDS — the shopping rules of the marketplace:
//
//   VIP  → the home page's paid row, and nowhere else. It gives NO boost in the
//          catalog or in «Рекомендовані»: the row it bought is the front door.
//   ТОП  → the top of the catalog and of «Рекомендовані», above the ordinary
//          listings. It never reaches the home page.
//
// The stored shape is `promotionTier` + `promotionExpiresAt`, with the older
// `promotedUntil` beside it. `vipUntil` / `topUntil` hold the window of the
// OTHER storey when a seller switches placements without losing the days
// already paid for, so one listing can honestly run both at once.

const DAY_MS = 24 * 60 * 60 * 1000

const TIER_ALIASES = { vip: 'vip', top: 'top', none: 'none' }

/** A stored date → milliseconds, 0 when there is none or it does not parse. */
const timeOf = (value) => {
  if (!value) return 0
  const time = new Date(value).getTime()
  return Number.isFinite(time) ? time : 0
}

/**
 * Both paid windows of a listing, read against `now`.
 *
 * One object every screen and every feed can trust:
 *
 *   { vip, top, tier, vipUntil, topUntil, endsAt, vipDaysLeft, topDaysLeft }
 *
 * `tier` is the HIGHEST running placement (VIP wins) — that is only what a card
 * prints. Ranking decisions read `vip` / `top` separately, because the two
 * placements rank in different places: a VIP listing is NOT a ТОП listing in
 * the catalog.
 */
export function promotionWindows(listing, now = Date.now()) {
  const row = listing || {}
  const raw = String(row.promotionTier ?? row.tier ?? '')
    .trim()
    .toLowerCase()
  const tier = TIER_ALIASES[raw] || 'none'

  // The date every writer stamps next to the tier (see placementFields below
  // and the paid routes): `promotionExpiresAt`, or `promotedUntil` on old rows.
  const shared = timeOf(row.promotionExpiresAt) || timeOf(row.promotedUntil)

  let vipEnd = timeOf(row.vipUntil)
  let topEnd = timeOf(row.topUntil)

  if (tier === 'vip') vipEnd = Math.max(vipEnd, shared)
  else if (tier === 'top') topEnd = Math.max(topEnd, shared)
  // No tier stored at all: a future `promotedUntil` is the original ТОП
  // placement, which is what the catalog has always read it as.
  else if (shared) topEnd = Math.max(topEnd, shared)

  // STRICT ABOUT DATES. A paid placement without an end date is not running:
  // «стоїть позначка VIP» is not a payment. Every route that sells a placement
  // writes its date, so this only hits a hand-edited row — and it fails closed.
  const vip = vipEnd > now
  const top = topEnd > now
  const endsAt = vip ? vipEnd : top ? topEnd : 0

  return {
    vip,
    top,
    tier: vip ? 'vip' : top ? 'top' : 'none',
    vipUntil: vip ? new Date(vipEnd).toISOString() : '',
    topUntil: top ? new Date(topEnd).toISOString() : '',
    endsAt: endsAt ? new Date(endsAt).toISOString() : '',
    vipDaysLeft: vip ? Math.ceil((vipEnd - now) / DAY_MS) : 0,
    topDaysLeft: top ? Math.ceil((topEnd - now) / DAY_MS) : 0,
  }
}

/** 'vip' | 'top' | 'none' — the tier this listing is showing right now. */
export function listingTier(listing, now = Date.now()) {
  return promotionWindows(listing, now).tier
}

export const isVipListing = (listing, now = Date.now()) => promotionWindows(listing, now).vip
export const isTopListing = (listing, now = Date.now()) => promotionWindows(listing, now).top
export const isPromotedListing = (listing, now = Date.now()) => {
  const windows = promotionWindows(listing, now)
  return windows.vip || windows.top
}

/** The date the highest running placement ends — '' when none is running. */
export const listingTierEndsAt = (listing, now = Date.now()) =>
  promotionWindows(listing, now).endsAt

/**
 * Three storeys of one screen: VIP first, ТОП second, everything else below.
 *
 * The order inside each group is kept exactly as it arrived, so the caller's
 * own sorting still decides who comes first within a row.
 */
export function splitByTier(items = [], now = Date.now()) {
  const vip = []
  const top = []
  const rest = []

  for (const item of items) {
    const windows = promotionWindows(item, now)
    if (windows.vip) vip.push(item)
    else if (windows.top) top.push(item)
    else rest.push(item)
  }

  return { vip, top, rest }
}

// --- FEED ORDER: the one comparator every client-side list uses -------------
//
// The catalog page sorts the collections in the browser — it has to, because
// search, price and city narrow the list without a round trip — and a section
// may be handed rows directly by its page. Both must obey exactly the rule the
// server's feeds obey (`rankTopFirst()` in src/lib/feedRanking.js):
//
//   running ТОП window  → the head of the list
//   everything else     → below them, in the caller's own order
//
// VIP is NOT in that order: it bought the front page, not a head start in the
// catalog, so a VIP-only listing sits exactly where its own sort puts it. An
// expired window of either storey is an ordinary listing again, because
// `promotionWindows()` compares the stored date with `now`.
//
// A COMPARATOR, not a partition, so a screen can keep its own sort keys and
// still never let a badge push a listing up:
//
//   rows.sort((a, b) => compareFeedOrder(a, b) || priceOf(a) - priceOf(b))
//
// `Array.prototype.sort` is stable, so the two returns of `feedRank()` behave as
// two groups and the caller's order survives inside each of them.

/** 0 — a running ТОП window; 1 — everything else (VIP included). */
export const feedRank = (listing, now = Date.now()) => (promotionWindows(listing, now).top ? 0 : 1)

/** ТОП above everything, the caller's order kept inside both groups. */
export function compareFeedOrder(a, b, now = Date.now()) {
  return feedRank(a, now) - feedRank(b, now)
}

/** Whole days left of the highest running placement — 0 when it has ended. */
export function tierDaysLeft(listing, now = Date.now()) {
  const windows = promotionWindows(listing, now)
  if (windows.vip) return windows.vipDaysLeft
  if (windows.top) return windows.topDaysLeft
  return 0
}

// --- The names and colours the screens print --------------------------------
// VIP and ТОП are the two paid storeys of the marketplace; the accounting of a
// package (how many of each are left) is done on the subscription rows, while
// the badge on a card is decided by listingTier() above. These are only the
// words and the classes, kept next to the rule so a new screen cannot invent its
// own «VIP-размещение» spelling.

export const TIER_LABELS = { vip: 'VIP', top: 'ТОП', none: 'Звичайне' }

/** «VIP» / «ТОП» / «Звичайне» — one word for a tier id. */
export const tierLabel = (tier) => TIER_LABELS[String(tier || 'none')] || TIER_LABELS.none

/** The pill a promoted listing wears: brass for VIP, steel for ТОП. */
export function tierBadgeClass(tier) {
  const key = String(tier || 'none')
  if (key === 'vip') return 'border-primary/30 bg-primary/10 text-primary'
  if (key === 'top') return 'border-secondary/30 bg-secondary/10 text-secondary'
  return 'border-line bg-bg text-text-muted'
}

/** The two placement types a package can grant, in the order the panel lists them. */
export const PROMOTION_TYPES = [
  { id: 'vip', label: 'VIP-розміщення', hint: 'Перший ряд головної сторінки' },
  { id: 'top', label: 'ТОП-розміщення', hint: 'Другий ряд головної, під VIP' },
]

/** «VIP · до 26 лист. 2026» — a promotion row in the seller's cabinet. */
export function promotionWindowLabel(promotion) {
  const tier = tierLabel(promotion?.tier || promotion?.placement)
  const end = promotion?.endAt || promotion?.promotionExpiresAt || ''
  if (!end) return `${tier} · без строку`
  return `${tier} · до ${new Date(end).toLocaleDateString('uk-UA', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })}`
}

/** A promotion is running only while its end date is ahead of the clock. */
export const promotionIsLive = (promotion) => {
  if (String(promotion?.status || 'active') !== 'active') return false
  const end = promotion?.endAt || ''
  if (!end) return true
  return new Date(end).getTime() > Date.now()
}

// --- Placement windows: where one VIP/ТОП placement lands on a listing ------
//
// A package does not switch a banner on: it hands the seller a placement, and
// the seller spends it on the listing he chooses. The dates of that spend are
// computed HERE and nowhere else, so the route that spends a placement, the
// cabinet that previews «до 26 лист.», and the row a confirmed order credits
// can never disagree about when the placement starts and ends.

/** How long one placement runs when the package does not say. */
export const DEFAULT_PLACEMENT_DAYS = 7

/** 'vip' | 'top' — anything else falls back to ТОП, the ordinary upgrade. */
export const normalizePlacementKind = (value) =>
  String(value || '').trim().toLowerCase() === 'vip' ? 'vip' : 'top'

/** «VIP» / «ТОП» — one word for a placement kind. */
export const placementKindLabel = (kind) => TIER_LABELS[normalizePlacementKind(kind)]

/**
 * The window a placement bought NOW would cover.
 *
 * A live placement is extended, not restarted: the new days are added to what
 * is left, which is what a seller expects when he buys seven more days of a
 * listing that is still on the front row. «What is left» is the LATEST of the
 * two storeys — a seller holding a running VIP window does not lose it by
 * buying ТОП, and the new days queue up behind it.
 */
export function placementWindow(listing, days, now = Date.now()) {
  const span = Math.max(1, Math.round(Number(days) || 0)) || DEFAULT_PLACEMENT_DAYS
  const windows = promotionWindows(listing, now)
  const until = Math.max(timeOf(windows.vipUntil), timeOf(windows.topUntil))
  const extended = until > now
  const startMs = extended ? until : now
  return {
    days: span,
    extended,
    startsAt: new Date(startMs).toISOString(),
    expiresAt: new Date(startMs + span * DAY_MS).toISOString(),
  }
}

/**
 * The fields a paid placement stamps on a listing — ONE shape, written by every
 * route that sells a placement (the wallet route, the card confirmation, the
 * package allocation) and by `applyPlacement()` below.
 *
 * Both stored field shapes are written (`promotionTier` + `promotionExpiresAt`
 * for the feeds, the old `promotedUntil` for the screens that still read it).
 * The window of the OTHER storey is kept in its own `vipUntil` / `topUntil`
 * field: switching from VIP to ТОП must not silently cancel days the seller has
 * already paid for, and the two placements rank in two different places.
 */
export function placementFields(listing, { kind, expiresAt, now = Date.now() } = {}) {
  const tier = normalizePlacementKind(kind)
  const endIso = expiresAt ? new Date(expiresAt).toISOString() : ''
  const windows = promotionWindows(listing, now)

  const fields = {
    promotionTier: tier,
    promotionExpiresAt: endIso,
    promotedUntil: endIso,
    promotedAt: new Date(now).toISOString(),
  }

  if (tier === 'vip' && windows.top) fields.topUntil = windows.topUntil
  if (tier === 'top' && windows.vip) fields.vipUntil = windows.vipUntil

  return fields
}

/**
 * The listing row as it looks after one placement is spent on it.
 *
 * Pure: it returns a new object and touches nothing. The fields themselves come
 * from `placementFields()`, so a package purchase and a wallet purchase leave
 * exactly the same row behind.
 */
export function applyPlacement(
  listing,
  { kind, days, now = Date.now(), source = 'subscription', subscriptionId = '', allocationId = '' } = {}
) {
  const tier = normalizePlacementKind(kind)
  const { expiresAt } = placementWindow(listing, days, now)
  return {
    ...listing,
    ...placementFields(listing, { kind: tier, expiresAt, now }),
    promotionSource: source,
    promotionSubscriptionId: subscriptionId || '',
    promotionAllocationId: allocationId || '',
  }
}
