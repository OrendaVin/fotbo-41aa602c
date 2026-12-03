// ── Where a listing may appear, and in what order ───────────────────────────
//
// ONE pure module for the two questions every listing feed has to answer:
// «чи має це оголошення право стояти саме тут?» and «хто з них вище?».
//
// The marketplace sells two placements and each one buys ONE address:
//
//   VIP  → the home page's paid row. Everywhere else a VIP listing is an
//          ordinary listing: it gets no boost in the catalog, and it does not
//          sneak into «Рекомендовані» because of its badge.
//   ТОП  → the head of the catalog and of «Рекомендовані», above the ordinary
//          listings. A ТОП listing never reaches the home page.
//
// So the home feed asks `vipOnly()`, the catalog and the recommendations ask
// `rankTopFirst()`, and neither of them re-implements the rule in a component.
// Everything is read through `promotionWindows()` (src/lib/listingTiers.js) —
// the only place that knows what a stored date means — so an expired placement
// falls back into the ordinary output everywhere at once.
//
// `dedupeListings()` answers the third question: the collections are merged into
// one feed, and one listing must never be printed twice because two rows (or two
// sections) happened to point at it.
//
// Nothing here fetches, renders or writes: it is rules only.

import { promotionWindows } from './listingTiers.js'

/** The scopes `/api/home/listings` understands. */
export const FEED_SCOPES = ['all', 'catalog', 'recommended', 'vip', 'top', 'promoted', 'new']

/** An unknown or missing scope is the whole catalogue. */
export function normalizeFeedScope(value) {
  const scope = String(value ?? '').trim().toLowerCase()
  return FEED_SCOPES.includes(scope) ? scope : 'all'
}

/**
 * The identity of one listing inside a merged feed.
 *
 * The catalog is eleven collections merged into one list, and a row's id is only
 * unique INSIDE its own collection (`boxes` and `electronics` both start at 1).
 * The section therefore belongs to the key, or the feed would treat two
 * different listings as one and hide the second.
 */
export function listingKey(row = {}) {
  const section = String(row?.collection || row?.kind || '')
  const id = String(row?.id ?? '').trim()
  if (id) return `${section}:${id}`
  return String(row?.href || row?.slug || '')
}

/**
 * A content fingerprint of one listing: who sells what, at what price, since
 * when. Two rows that agree on all four describe the same goods — the case that
 * actually happens when a listing is copied into a second collection by mistake.
 */
export function listingFingerprint(row = {}) {
  const name = String(row?.name || row?.title || '').trim().toLowerCase()
  if (!name) return ''
  return [
    String(row?.sellerId || ''),
    name,
    Math.round(Number(row?.price) || 0),
    String(row?.createdAt || ''),
  ].join('|')
}

/**
 * One row per listing, first occurrence wins — the order of the input is the
 * order the caller already decided (newest, cheapest, ТОП-first…), so deduping
 * never reshuffles a feed.
 *
 * Three handles are checked: the section + id, the page address, and the content
 * fingerprint. A copy of a listing saved into a second collection has a
 * different key and a different address, and the visitor would still see the
 * same card twice.
 */
export function dedupeListings(rows = []) {
  const seenKeys = new Set()
  const seenHrefs = new Set()
  const seenFingerprints = new Set()
  const out = []

  for (const row of Array.isArray(rows) ? rows : []) {
    if (!row) continue
    const key = listingKey(row)
    const href = String(row.href || '')
    const fingerprint = listingFingerprint(row)

    if (key && seenKeys.has(key)) continue
    if (href && seenHrefs.has(href)) continue
    if (fingerprint && seenFingerprints.has(fingerprint)) continue

    if (key) seenKeys.add(key)
    if (href) seenHrefs.add(href)
    if (fingerprint) seenFingerprints.add(fingerprint)
    out.push(row)
  }

  return out
}

/** Is a VIP window running on this listing right now? */
export const isVipNow = (row, now = Date.now()) => promotionWindows(row, now).vip

/** Is a ТОП window running on this listing right now? */
export const isTopNow = (row, now = Date.now()) => promotionWindows(row, now).top

/**
 * The home page's only listing output: running VIP windows, nothing else.
 *
 * Deliberately NOT a fallback chain. If no VIP listing is running, the answer is
 * an empty list and the home page shows that honestly — filling the block with
 * ordinary or ТОП listings would hand out for free what VIP was sold for.
 */
export function vipOnly(rows = [], now = Date.now()) {
  return dedupeListings(rows).filter((row) => promotionWindows(row, now).vip)
}

/** Running ТОП windows only — the paid head of a feed, on its own. */
export function topOnly(rows = [], now = Date.now()) {
  return dedupeListings(rows).filter((row) => promotionWindows(row, now).top)
}

/** Any running paid window (VIP or ТОП) — the cabinet's «просунуті» view. */
export function promotedOnly(rows = [], now = Date.now()) {
  return dedupeListings(rows).filter((row) => {
    const windows = promotionWindows(row, now)
    return windows.vip || windows.top
  })
}

/**
 * ТОП first, then everything else — the order of the catalog and of
 * «Рекомендовані».
 *
 * A STABLE partition, not a comparator: the caller has already sorted the feed
 * (newest, cheapest, most expensive, by name), and that order is what decides
 * who comes first INSIDE each group. A VIP-only listing lands in the ordinary
 * group, because VIP buys the home page and not a place in the catalog.
 */
export function rankTopFirst(rows = [], now = Date.now()) {
  const paid = []
  const ordinary = []

  for (const row of Array.isArray(rows) ? rows : []) {
    if (!row) continue
    if (promotionWindows(row, now).top) paid.push(row)
    else ordinary.push(row)
  }

  return [...paid, ...ordinary]
}

/**
 * The rows one scope is allowed to return, already de-duplicated. Ordering is
 * the caller's business, except for the scopes that are about a placement
 * rather than about a list.
 */
export function scopeRows(rows = [], scope = 'all', now = Date.now()) {
  switch (normalizeFeedScope(scope)) {
    case 'vip':
      return vipOnly(rows, now)
    case 'top':
      return topOnly(rows, now)
    case 'promoted':
      return promotedOnly(rows, now)
    default:
      return dedupeListings(rows)
  }
}

/** Does this scope rank ТОП first, or is it about freshness / a single storey? */
export const scopeRanksTopFirst = (scope) => {
  const key = normalizeFeedScope(scope)
  return key === 'all' || key === 'catalog' || key === 'recommended' || key === 'promoted'
}
