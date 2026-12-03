// ── Paid advertising places on the site ─────────────────────────────────────
//
// An ad slot is a NAMED PLACE a banner can be bought into — not a component.
// The owner manages them in the panel (Банерна реклама › Місця розміщення), a
// banner is attached to one slot (Банерна реклама › Усі банери), and the page
// asks «what is live in `home_top` right now?». That indirection is what keeps
// the front page calm: a slot holds ONE banner at a time, so the shop can never
// be papered with leftovers.
//
// THIS FILE NO LONGER KEEPS ITS OWN LIST. The places themselves — which page
// each one belongs to, exactly where it sits, the room the layout reserved and
// which screens show it — live in ONE canonical registry,
// src/lib/adSlotRegistry.js. It used to be a second short list here, and a
// second list is how a place ends up on the site but not in the panel (or the
// other way round). What stays here is the small surface the storefront and the
// older panels already import: the collection name, the defaults, one slot by
// key, and the merge of the owner's stored rows over those defaults.
//
// MEASUREMENTS ARE PART OF THE OFFER. `maxWidth` and `ratio` describe how much
// room the banner gets: the same layout column as the rest of the page (1240px),
// a wide-but-short strip (6:1) rather than a poster. Since the size layer landed
// a stored row also carries the SEVEN numbers of its size — the picture's own
// width and height plus the display caps of a computer, a tablet and a phone —
// and src/lib/bannerSize.js turns them into the pixel box each screen gets. One
// uploaded image is enough: the same file is scaled down, never cropped. The
// room the LAYOUT reserves stays the ceiling, so a place can be narrowed in the
// panel but never widened over its neighbours.
//
// The rows live in db.json `adSlots` (seeded from the registry by
// `scripts/seed-ad-slots-pages.mjs`). A place with no stored row still works —
// the registry holds its built-in definition — and a stored row the registry no
// longer mounts is kept, marked as history, so a banner sold there can still be
// accounted for.

import {
  AD_SLOT_KEYS as REGISTRY_SLOT_KEYS,
  SLOT_TEMPLATES,
  adSlotByKey,
  buildAdSlotRegistry,
  defaultSlotRegistry,
} from '../lib/adSlotRegistry.js'

export const AD_SLOTS_COLLECTION = 'adSlots'
export const AD_BANNERS_COLLECTION = 'adBanners'

/** The built-in definition of every place, in the shape the panels read. */
export const AD_SLOTS = defaultSlotRegistry().slots

/** Every place the site can mount. */
export const AD_SLOT_KEYS = REGISTRY_SLOT_KEYS

const str = (value, fallback = '') =>
  value == null ? fallback : String(value).trim() || fallback

const bool = (value, fallback) => {
  if (value === true || value === 'true' || value === 1 || value === '1') return true
  if (value === false || value === 'false' || value === 0 || value === '0') return false
  return fallback
}

/**
 * One stored row (or one built-in definition) → the slot the renderer reads.
 *
 * Kept for the screens that hold a single row rather than a collection. An
 * unknown key resolves to a hidden stub instead of null, because a banner with
 * a stale slot must never be able to crash a page.
 */
export function normalizeAdSlot(raw = {}, fallback = {}) {
  const record = raw || {}
  const key = str(record.key, str(fallback.key))
  if (!key) return null

  const base =
    (fallback.key === key ? fallback : null) ||
    adSlotByKey(AD_SLOTS, key) ||
    SLOT_TEMPLATES.find((slot) => slot.key === key) ||
    {}
  const status = str(record.status)
  const visible =
    record.visible !== undefined && record.visible !== null && record.visible !== ''
      ? bool(record.visible, true)
      : status
        ? status !== 'disabled'
        : bool(base.visible, true)
  const order = Number(record.sortOrder)

  return {
    ...base,
    key,
    id: record.id != null && record.id !== '' ? String(record.id) : str(base.id, key),
    name: str(record.name, str(record.label, str(base.name, key))),
    label: str(record.label, str(base.label, key)),
    description: str(record.description, str(base.description)),
    placement: str(record.placement, str(base.placement, 'home')),
    maxWidth: Number(base.maxWidth) || 1240,
    ratio: str(base.ratio, '6/1'),
    minHeight: Number(base.minHeight) || 64,
    visible,
    status: visible ? 'active' : 'disabled',
    sortOrder: Number.isFinite(order) ? order : Number(base.sortOrder) || 0,
  }
}

/**
 * Every place, the built-in definitions overlaid by the stored rows, in display
 * order. `pages` is optional: pass the Router's real pages and each slot also
 * reports the addresses it covers (see src/lib/adSlotRegistry.js).
 */
export function normalizeAdSlots(rows = [], { pages = [] } = {}) {
  return buildAdSlotRegistry({ rows, pages }).slots
}

/** One slot's config. Never null — an unknown key resolves to a hidden stub. */
export function adSlot(key) {
  return (
    adSlotByKey(AD_SLOTS, key) ||
    normalizeAdSlot({ key, visible: false, sortOrder: 999 }) || {
      key,
      visible: false,
      maxWidth: 1240,
      ratio: '6/1',
      minHeight: 64,
      sortOrder: 999,
    }
  )
}

/** Is this place open for sale right now? Reads the owner's rows, not defaults. */
export const isAdSlotVisible = (rows, key) =>
  normalizeAdSlots(rows).find((slot) => slot.key === key)?.visible === true

/** The defaults as storable rows — what the seed script writes. */
export const AD_SLOT_DEFAULTS = SLOT_TEMPLATES.map((template) => {
  const slot = adSlotByKey(AD_SLOTS, template.key)
  return slot || normalizeAdSlot({ ...template, key: template.key })
})

export default AD_SLOTS
