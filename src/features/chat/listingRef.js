// ── The ad a thread is about, as the chat draws it ────────────────────────
//
// Every conversation of the marketplace is bound to ONE listing: the server
// resolves the seller from the ad itself and keeps a copy of its title, photo
// and price on the thread (see src/lib/chatIdentity.js → listingSnapshot), so a
// dialogue never turns into «про щось» after the ad is edited or deleted.
//
// The two screens that show a thread — the list row and the open thread — both
// need the same two answers:
//
//   1. where does the ad open?  → `listingPathOf` (a real route, or '' when the
//      ad is gone, so nothing becomes a dead link);
//   2. is it still on sale?     → `isListingLive` (the server sets `available`;
//      a deleted row simply has no path).
//
// Pure functions only: no React, no DOM, no fetch.

import { CATALOG_SECTIONS } from '../catalog/catalogSections.js'

/**
 * The product page of a chat's listing.
 *
 * The thread keeps the section (`collection`) and the slug, which are exactly
 * the two values the catalogue routes are built from — `/electronics/iphone-15`
 * for a section listing, `/product/<slug>` when the section is unknown.
 */
export function listingPathOf(listing) {
  if (!listing) return ''
  const slug = String(listing.slug || listing.id || '')
  if (!slug) return ''
  const section = CATALOG_SECTIONS.find(
    (item) => item.collection === String(listing.collection || '')
  )
  return section ? `${section.basePath}/${slug}` : `/product/${slug}`
}

/** Is the ad behind this thread still in the catalogue? */
export function isListingLive(listing) {
  if (!listing) return false
  if (listing.available === false) return false
  return Boolean(String(listing.title || '').trim() || String(listing.id || '').trim())
}

/** One line for the list row: the ad's title, or an honest «видалене». */
export function listingLabel(listing) {
  const title = String(listing?.title || '').trim()
  if (title) return title
  return listing?.id ? 'Оголошення видалене' : ''
}

export default { listingPathOf, isListingLive, listingLabel }
