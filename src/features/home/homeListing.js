// ── Two rows of the home payload → the props a listing card wants ───────────
//
// The home page is fed by `/api/home`, whose listing rows are COMPACT: they name
// the paid tier as `tier` + `tierEndsAt` and the shop as `sellerName` /
// `sellerSlug` / `sellerLastSeenAt` / `sellerOnline`, because that is the shape
// one shared feed can carry for every section.
//
// The card component, on the other hand, reads a listing the way the catalogue
// stores it (`promotionTier` + `promotionExpiresAt`) and expects a shop object
// (`{ name, slug, lastSeenAt }`). Translating is two lines — but it must be the
// SAME two lines everywhere, or the VIP pill appears in «Рекомендовані» and not
// in «Нові оголошення» for the very same listing.
//
// So it lives here, once, for every home section. A row that has no `tier`
// column (a catalogue row passed straight through) is returned untouched: the
// card already understands the stored shape.

/**
 * A feed row (or a catalogue row) → the object the card prints.
 * Adds nothing to a row that already speaks the stored language.
 */
export function cardListing(row) {
  if (!row || typeof row !== 'object') return row
  if (!row.tier) return row

  return {
    ...row,
    promotionTier: row.tier,
    promotionExpiresAt: row.tierEndsAt || '',
  }
}

/**
 * The shop behind a listing: the approved seller row when the page has it,
 * otherwise a light object built from the fields the feed copied onto the
 * listing — enough for the name, the link to the shop and the green presence
 * dot. `null` when nothing is known, so the card prints its own fallback.
 */
export function cardSeller(row, shop = null) {
  if (shop) return shop
  if (!row || (!row.sellerName && !row.sellerSlug)) return null

  return {
    name: row.sellerName || '',
    slug: row.sellerSlug || '',
    lastSeenAt: row.sellerLastSeenAt || '',
    isOnline: row.sellerOnline === true,
  }
}

/** The stable React key of a listing row, whatever shape it arrived in. */
export const listingKey = (row) =>
  `${row?.collection || row?.kind || 'item'}-${row?.id ?? row?.slug ?? row?.name ?? 'row'}`

export default cardListing
