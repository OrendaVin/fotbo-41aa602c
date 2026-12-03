// ── The home page banner, normalized ────────────────────────────────────────
// One row of db.json `homeHero` decides what the first screen says: the
// headline (in two lines), the subtitle, the two buttons and the photo. The
// owner edits that row in the panel; the site reads it here.
//
// Why a normalizer at all: a record saved half-finished must never break the
// front door. Every text falls back to its default, a link is checked before it
// is rendered, and an image field may arrive as a string, an array of uploads
// or `{ url }` — all three mean "one photo".
import { normalizeLink, isExternalLink } from '../services/bannersApi.js'

export const HERO_COLLECTION = 'homeHero'
export const HERO_PLACEMENT = 'home-hero'

const text = (value, fallback) => {
  const raw = typeof value === 'string' ? value.trim() : ''
  return raw || fallback || ''
}

// A field the owner is allowed to DELETE. An empty string is a decision ("no
// eyebrow, no second line, no subtitle"), so it must survive; only a missing
// key falls back to the default. Essential fields (the headline, the buttons)
// use `text()` above and can never end up empty on the front door.
const optionalText = (value, fallback) => {
  if (value === undefined || value === null) return fallback || ''
  return typeof value === 'string' ? value.trim() : fallback || ''
}

/** One photo out of the three shapes an image field can hold. */
function firstImage(value) {
  if (Array.isArray(value)) {
    const found = value.find(Boolean)
    return firstImage(found)
  }
  if (value && typeof value === 'object') return String(value.url || '').trim()
  return typeof value === 'string' ? value.trim() : ''
}

/**
 * A hero record with every field guaranteed: `normalizeHero(row, HERO_DEFAULTS)`.
 * Unknown keys from the record are kept, so the admin form can round-trip them.
 */
export function normalizeHero(record, defaults) {
  const base = defaults || {}
  const row = record && typeof record === 'object' ? record : {}

  return {
    ...base,
    ...row,
    id: row.id != null && row.id !== '' ? String(row.id) : base.id,
    placement: text(row.placement, base.placement || HERO_PLACEMENT),
    order: Number(row.order) || Number(base.order) || 1,
    // Anything other than an explicit `false` keeps the banner on.
    active: row.active !== false,
    eyebrow: optionalText(row.eyebrow, base.eyebrow),
    title: text(row.title, base.title),
    titleAccent: optionalText(row.titleAccent, base.titleAccent),
    subtitle: optionalText(row.subtitle, base.subtitle),
    primaryCtaLabel: text(row.primaryCtaLabel, base.primaryCtaLabel),
    primaryCtaHref: normalizeLink(text(row.primaryCtaHref, base.primaryCtaHref)),
    secondaryCtaLabel: text(row.secondaryCtaLabel, base.secondaryCtaLabel),
    secondaryCtaHref: normalizeLink(text(row.secondaryCtaHref, base.secondaryCtaHref)),
    imageUrl: firstImage(row.imageUrl) || firstImage(base.imageUrl),
  }
}

/** The banner for the home page out of the whole collection (lowest order wins). */
export function pickHomeHero(rows, defaults) {
  const base = defaults || {}
  const candidates = (Array.isArray(rows) ? rows : [])
    .filter((row) => row && typeof row === 'object')
    .filter((row) => !row.placement || row.placement === (base.placement || HERO_PLACEMENT))
    .sort((a, b) => (Number(a.order) || 1) - (Number(b.order) || 1))

  return normalizeHero(candidates[0], base)
}

/** A CTA link as the renderer needs it: where it goes and whether it leaves the site. */
export function heroHref(href) {
  const value = normalizeLink(href)
  return { href: value, external: isExternalLink(value) }
}

export default normalizeHero
