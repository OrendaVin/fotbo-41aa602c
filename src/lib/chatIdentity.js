// Who a buyer ↔ seller thread is BETWEEN — decided here, once.
//
// A thread used to be identified by «seller + buyer» only. That one line was the
// reason a buyer who messaged the same shop about two different ads kept landing
// in the FIRST thread: the second ad reused the first conversation, so the open
// thread showed the wrong listing and the seller answered about the wrong item.
//
// A thread is now identified by THREE values:
//
//     sellerId  +  buyerId  +  listingId
//
// and this module is the only place that rule is written down. It is imported by
// server.js (identity, snapshots, access) and by the browser (which thread to
// open, whose phone may be revealed), so the two sides can never disagree about
// whether a thread already exists.
//
// Legacy rows in db.json carry the listing as `productId` — read through
// `listingIdOf()`, which accepts either field, so no existing conversation is
// lost or duplicated.
//
// Pure functions only: no React, no DOM, no fetch, no db writes.

/**
 * The name a platform-owned listing talks under.
 *
 * Listings published by the site itself (the Amazon boxes and pallets added from
 * the admin panel) have no shop behind them. Their seller of record IS the
 * marketplace, so the thread is labelled with the marketplace, not with the name
 * of whichever account happens to own that shop record.
 */
export const PLATFORM_CHAT_NAME = 'Market'

/** The listing id of a thread — `listingId`, or the legacy `productId`. */
export function listingIdOf(row) {
  if (!row) return ''
  return String(row.listingId || row.productId || '')
}

/** The ids of every shop this account owns (a person may own more than one). */
export function shopIdsOf(db, user) {
  if (!user) return []
  const ids = new Set()
  if (user.sellerId) ids.add(String(user.sellerId))
  for (const shop of db?.sellers || []) {
    if (String(shop.userId) === String(user.id)) ids.add(String(shop.id))
  }
  return [...ids]
}

/**
 * Does this thread exist for this buyer, this seller and this listing?
 *
 * With a `listingId` the match is exact: that ad's thread and no other.
 * Without one — a thread started from the shop's own page — only a thread that
 * is about the shop itself matches, so opening the shop never silently reuses
 * (and relabels) a conversation the buyer had about one particular ad.
 */
export function threadMatches(row, { sellerId, buyerId, listingId } = {}) {
  if (!row) return false
  if (sellerId && String(row.sellerId) !== String(sellerId)) return false
  if (buyerId && String(row.buyerId) !== String(buyerId)) return false
  if (listingId) return listingIdOf(row) === String(listingId)
  return listingIdOf(row) === ''
}

/**
 * The existing thread for that identity, or null.
 *
 * Sorted by creation time so that if a database ever holds two rows for the same
 * identity (an old write racing another), both sides keep resolving to the SAME
 * one — the oldest — instead of bouncing between two threads.
 */
export function findThread(rows, key) {
  const matches = (rows || [])
    .filter((row) => threadMatches(row, key))
    .sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')))
  return matches[0] || null
}

/** The fields of a listing a thread keeps a copy of, so history survives deletion. */
export function listingSnapshot(listing) {
  if (!listing) return {}
  const images = Array.isArray(listing.images) ? listing.images : []
  const first = images[0]
  const imageUrl = typeof first === 'string' ? first : first?.url || ''
  return {
    listingTitle: String(listing.name || listing.title || '').slice(0, 160),
    listingImageUrl: imageUrl || '',
    listingPrice: Number(listing.price) || 0,
    listingCollection: String(listing.collection || ''),
    listingSlug: String(listing.slug || ''),
  }
}

/** The listing block of a thread: the live row when it still exists, else the copy. */
export function threadListing(row) {
  if (!row) return null
  const id = listingIdOf(row)
  if (!id && !row.listingTitle) return null
  return {
    id,
    title: String(row.listingTitle || ''),
    imageUrl: String(row.listingImageUrl || ''),
    price: Number(row.listingPrice) || 0,
    collection: String(row.listingCollection || ''),
    slug: String(row.listingSlug || ''),
  }
}

/** A new thread row. The caller supplies the id and the clock. */
export function buildThread({ id, sellerId, buyerId, buyerName, listing, platform, now }) {
  const listingId = listing ? String(listing.id || '') : ''
  return {
    id,
    sellerId: String(sellerId || ''),
    buyerId: String(buyerId || ''),
    buyerName: String(buyerName || 'Покупець').slice(0, 120),
    // Both spellings on purpose: `listingId` is the rule, `productId` is what
    // the owner's chat viewer and the older rows already read.
    listingId,
    productId: listingId,
    ...listingSnapshot(listing),
    platform: Boolean(platform),
    lastMessageText: '',
    lastMessageAt: '',
    buyerUnread: 0,
    sellerUnread: 0,
    createdAt: now,
  }
}

/**
 * The one-line preview of a message in the thread list — text, or a photo/clip
 * when the message carries only a file.
 */
export function messagePreview({ text, media } = {}) {
  const clean = String(text || '').trim()
  if (clean) return clean.slice(0, 160)
  const rows = Array.isArray(media) ? media : []
  if (rows.some((item) => item?.type === 'video')) return '🎬 Відео'
  if (rows.length) return '📷 Фото'
  return ''
}

/**
 * The number a buyer may reveal, if the seller allowed it.
 *
 * Per listing first (the sell form stores `attr_contactPhone` and
 * `attr_showPhone`), then the shop's own phone. `attr_showPhone === 'false'`
 * means the seller hid it for this listing; a shop-level `showPhone === false`
 * hides it everywhere.
 */
export function phoneOf({ listing, seller } = {}) {
  const own = String(listing?.attr_contactPhone || '').trim()
  const shop = String(seller?.phone || '').trim()
  return own || shop
}

/** May this number be shown? A hidden or missing number is simply not offered. */
export function canRevealPhone({ listing, seller } = {}) {
  if (!phoneOf({ listing, seller })) return false
  if (String(listing?.attr_showPhone) === 'false') return false
  if (seller && seller.showPhone === false) return false
  return true
}

/**
 * May the site's internal chat be used for this listing at all?
 *
 * The seller can switch messages off for one listing (`attr_allowSiteMessages`),
 * but a seller who left the number hidden AND messages off would be unreachable,
 * so the switch only ever removes the chat when a phone can be revealed instead.
 */
export function siteMessagesAllowed({ listing, seller } = {}) {
  if (String(listing?.attr_allowSiteMessages) === 'false') {
    return canRevealPhone({ listing, seller })
  }
  return true
}

/**
 * How the seller side of a thread is named for the buyer: the shop's name, or
 * the marketplace for a listing the site itself published.
 */
export function sellerDisplayName(row, shop) {
  if (row?.platform) return PLATFORM_CHAT_NAME
  return String(shop?.name || PLATFORM_CHAT_NAME)
}

export default {
  PLATFORM_CHAT_NAME,
  listingIdOf,
  shopIdsOf,
  threadMatches,
  findThread,
  listingSnapshot,
  threadListing,
  buildThread,
  messagePreview,
  phoneOf,
  canRevealPhone,
  siteMessagesAllowed,
  sellerDisplayName,
}
