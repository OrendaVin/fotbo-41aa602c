// Advertising banners — the data layer for the three ad slots on the site
// (left rail, right rail, bottom strip) and for the admin resource «Реклама».
//
// Everything goes through src/services/api.js, so the same code works in dev,
// preview and production. A banner record looks like:
//   { id, slot: 'left' | 'right' | 'bottom', title, imageUrl, linkUrl,
//     enabled: boolean, order: number, createdAt }
//
// Only banners with enabled !== false are rendered on the public site.

import { list, create, update, patch, remove } from './api.js'

export const BANNERS_COLLECTION = 'banners'

/** The three places a banner can live. `value` is what is stored in db.json. */
export const BANNER_SLOTS = [
  { value: 'left', label: 'Зліва — вузький банер у полі сторінки' },
  { value: 'right', label: 'Справа — вузький банер у полі сторінки' },
  { value: 'bottom', label: 'Внизу — широкий банер над підвалом' },
]

export const SLOT_LABELS = {
  left: 'Зліва',
  right: 'Справа',
  bottom: 'Внизу',
}

export const SLOT_VALUES = BANNER_SLOTS.map((s) => s.value)

/** An image field may hold a plain URL or an array of uploads — accept both. */
function firstImage(value) {
  if (Array.isArray(value)) {
    const found = value.find(Boolean)
    if (!found) return ''
    return typeof found === 'string' ? found : found.url || ''
  }
  if (value && typeof value === 'object') return value.url || ''
  return typeof value === 'string' ? value : ''
}

/** A link is only usable when it has a scheme or is a path on this site. */
export function normalizeLink(value) {
  const raw = String(value || '').trim()
  if (!raw) return ''
  // `javascript:` and friends are never a link (see the same rule in
  // src/lib/adBanners.js): a paid advert may not run code on the visitor.
  if (/^\s*(javascript|data|vbscript|blob|file)\s*:/i.test(raw)) return ''
  if (/^(https?:)?\/\//i.test(raw) || raw.startsWith('/') || raw.startsWith('mailto:') || raw.startsWith('tel:')) {
    return raw
  }
  // "t.me/shop" typed without a scheme still has to open somewhere.
  return `https://${raw}`
}

/** True for links that leave the site (opened in a new tab). */
export function isExternalLink(url) {
  return /^(https?:)?\/\//i.test(String(url || ''))
}

/** Fill in the defaults the renderer relies on, so a half-filled record never breaks a page. */
export function normalizeBanner(raw) {
  const record = raw || {}
  const slot = SLOT_VALUES.includes(record.slot) ? record.slot : 'bottom'
  return {
    ...record,
    id: record.id != null ? String(record.id) : '',
    slot,
    title: String(record.title || '').trim(),
    imageUrl: firstImage(record.imageUrl),
    linkUrl: normalizeLink(record.linkUrl),
    enabled: record.enabled !== false,
    order: Number(record.order) || 0,
  }
}

const byOrder = (a, b) => a.order - b.order || String(a.id).localeCompare(String(b.id))

/** Every banner, ordered — used by the admin panel. */
export async function listBanners() {
  const items = await list(BANNERS_COLLECTION)
  return (Array.isArray(items) ? items : []).map(normalizeBanner).sort(byOrder)
}

/** Only the banners the owner has switched on — used by the public site. */
export async function listActiveBanners() {
  const items = await listBanners()
  return items.filter((banner) => banner.enabled)
}

/** Group a flat banner list into the three slots the layout renders. */
export function groupBySlot(banners) {
  const groups = { left: [], right: [], bottom: [] }
  for (const banner of banners || []) {
    if (groups[banner.slot]) groups[banner.slot].push(banner)
  }
  return groups
}

export const createBanner = (data) => create(BANNERS_COLLECTION, data)

export const updateBanner = (id, data) => update(BANNERS_COLLECTION, id, data)

/** Switch a banner on or off without touching the rest of the record. */
export const setBannerEnabled = (id, enabled) => patch(BANNERS_COLLECTION, id, { enabled })

export const removeBanner = (id) => remove(BANNERS_COLLECTION, id)
