// The free-delivery promise of the site's OWN listings.
//
// Positions the owner publishes from the admin panel (they carry no `sellerId`)
// in «Бокси» and «Палети» ship free from two pallets in the order. The checkout
// already honours exactly that (see PALLETS_FOR_FREE_DELIVERY in
// src/features/checkout/checkoutOptions.js), so the catalog may promise it.
//
// A car, a flat or a service cannot be shipped as two pallets, so the note is
// limited to the two wholesale sections — everywhere else the listing keeps its
// own `delivery` line.

/** Pallets in the order from which the carrier is on us. */
export const FREE_DELIVERY_PALLETS = 2

/** Sections where the promise makes sense. */
const WHOLESALE_COLLECTIONS = ['boxes', 'pallets']

/** True for a position published by the site itself (no shop behind it). */
export const isSiteListing = (item) => Boolean(item) && !item.sellerId

/**
 * Should this listing advertise «Доставка від 2 палет — безкоштовно»?
 * `collection` is the API collection name when the caller knows it; without it
 * the listing's own `kind` ('box' | 'pallet') decides.
 */
export function showsFreeDelivery(item, collection) {
  if (!isSiteListing(item)) return false
  if (collection) return WHOLESALE_COLLECTIONS.includes(collection)
  return ['box', 'boxes', 'pallet', 'pallets'].includes(item.kind)
}
