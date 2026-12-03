// ── The words and the colours of the inventory, written ONCE ────────────────
//
// Both sub-views of «Місця розміщення» print the same two facts beside a place:
// WHAT it is (a type chip) and HOW it stands today (a status dot with a short
// word). The page list and the category tree must never disagree about either,
// so the labels, the tones and the Tailwind classes that paint them live here —
// a dictionary and two class maps, no React, no state.
//
// The vocabulary itself is not repeated: page types and availabilities come from
// src/lib/pageTypes.js, the module the SERVER types its category rows with. This
// file only decides how each one looks on a graphite surface, and how the filter
// rows count them.

import {
  AD_AVAILABILITY,
  PAGE_TYPES,
  availabilityTone,
  pageAvailability,
  pageTypeHint,
  pageTypeLabel,
} from '../../../lib/pageTypes.js'

// The vocabulary, re-exported so a screen imports one file, not three.
export {
  AD_AVAILABILITY,
  PAGE_TYPES,
  availabilityLabel,
  availabilityTone,
  pageAvailability,
  pageTypeHint,
  pageTypeLabel,
} from '../../../lib/pageTypes.js'

// ── Paint ──────────────────────────────────────────────────────────────────

/** The type chip: graphite plate, champagne letters, hairline border. */
export const TYPE_CHIP_CLASS =
  'inline-block rounded border border-line-dark bg-graphite px-1.5 py-[2px] text-[9.5px] font-extrabold uppercase tracking-[0.1em] text-champagne'

/**
 * A status tone → the classes that paint it. Tones come from pageTypes.js, so a
 * new availability never needs a new colour invented in a screen:
 *
 *   open    a green dot — the place sells advertising today;
 *   warn    burnt ochre — the owner switched the tile off: history only;
 *   closed  pewter — a service page, or a category removed from the catalog.
 */
const TONE_CLASS = {
  open: {
    dot: 'bg-buy ring-buy/30',
    word: 'text-white',
    chip: 'border-buy/40 bg-buy/10 text-champagne',
  },
  warn: {
    dot: 'bg-warn ring-warn/30',
    word: 'text-champagne',
    chip: 'border-warn/40 bg-warn/10 text-champagne',
  },
  closed: {
    dot: 'bg-pewter ring-pewter/25',
    word: 'text-pewter',
    chip: 'border-line-dark bg-graphite text-pewter',
  },
}

/** The three class sets for an availability id — never undefined. */
export function toneClass(availability) {
  return TONE_CLASS[availabilityTone(availability)] || TONE_CLASS.closed
}

// ── Filter rows ────────────────────────────────────────────────────────────

/**
 * The type chips with the REAL number of rows behind each one.
 *
 * Order is the panel's own (PAGE_TYPES: front page, catalog, categories …), and
 * a type with no row is skipped instead of printed as a chip that filters
 * everything away. 'all' is always first and always counts the whole list.
 */
export function typeFilterOptions(rows = [], { all = 'Усі типи' } = {}) {
  const list = Array.isArray(rows) ? rows : []
  return [
    { id: 'all', label: all, hint: 'Кожна сторінка сайту', count: list.length },
    ...PAGE_TYPES.map((type) => ({
      id: type.id,
      label: type.label,
      hint: type.hint,
      count: list.filter((row) => row?.type === type.id).length,
    })).filter((type) => type.count > 0),
  ]
}

/**
 * The status chips, counted the same way. `all` counts the list; the rest count
 * by the availability the row really has (`adEnabled` stays the truth for pages
 * that carry no explicit availability).
 */
export function statusFilterOptions(rows = [], { all = 'Усі статуси' } = {}) {
  const list = Array.isArray(rows) ? rows : []
  const counted = (id) => list.filter((row) => pageAvailability(row) === id).length
  return [
    { id: 'all', label: all, count: list.length, tone: 'open' },
    ...AD_AVAILABILITY.map((item) => ({
      id: item.id,
      label: item.short,
      hint: item.label,
      tone: item.tone,
      count: counted(item.id),
    })).filter((item) => item.count > 0),
  ]
}
