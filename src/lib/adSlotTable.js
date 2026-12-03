// ── The «Місця розміщення» table: what each cell prints ─────────────────────
//
// The tab shows one dense table of the places a banner can stand in. Every cell
// of that table is DERIVED from the one canonical registry
// (src/lib/adSlotRegistry.js), which is also what the site mounts and what the
// server answers. Nothing here invents a page, a size or a status: if a value
// cannot be derived from real data, the cell says so in words instead of
// printing a made-up number.
//
//   Сторінка сайту         ← slot.placement (home / catalog / listing / shop /
//                            content / rails) — the legacy column the tab filters by
//   Назва рекламного місця ← slot.name      (+ slot.key as a monospace handle)
//   Розташування           ← slot.positionLabel and slot.description
//   Розмір Desktop         ← slot.maxWidth + slot.ratio, turned into pixels
//   Розмір Mobile          ← what the layout really does on a phone
//   Статус                 ← slot.status, plus what is live in the place now
//
// THE MOBILE SIZE IS NOT A SECOND RECORD. The site does not store a separate
// phone banner: a wide strip is shown full-width with the same proportion, and
// the vertical rail only exists from 1560px, so a phone never shows it at all.
// `mobileSizeLabel()` states exactly that, which is why the column can be
// trusted before anyone has wired new sizes up.
//
// This file keeps its own names because screens already import them; the rules
// themselves live in the registry, so a size printed here and a size the page
// reserves can never disagree.

import {
  SLOT_PLACEMENTS,
  desktopSize as registryDesktopSize,
  desktopSizeLabel as registryDesktopSizeLabel,
  filterAdSlots,
  mobileSizeHint as registryMobileSizeHint,
  mobileSizeLabel as registryMobileSizeLabel,
  parseRatio,
  ratioLabel,
  slotPageLabel as registrySlotPageLabel,
  slotPlacementOptions,
  slotsCountLabel,
} from '../lib/adSlotRegistry.js'

/** The pages a place can belong to, in the order the panel lists them. */
export const SLOT_PAGES = SLOT_PLACEMENTS

/** A placement key → the page name printed in the first column. */
export const slotPageLabel = registrySlotPageLabel

/** «6/1» → { width: 6, height: 1 } — null when the ratio is not readable. */
export { parseRatio }

/** «6:1» — the ratio as it is spoken in the offer. */
export { ratioLabel }

/** The pixels the desktop strip really reserves. */
export function desktopSize(slot) {
  return registryDesktopSize(slot?.maxWidth, slot?.ratio)
}

/** «1240 × 207 px» — the first line of the desktop cell. */
export const desktopSizeLabel = registryDesktopSizeLabel

/** The desktop cell's second line: how tall the strip is allowed to shrink. */
export function minHeightLabel(slot) {
  const min = Number(slot?.minHeight) || 0
  return min ? `мін. ${min} px` : ''
}

/** What a phone gets — full width with the same picture, or nothing. */
export const mobileSizeLabel = registryMobileSizeLabel

/** A one-sentence hint under the mobile cell. */
export const mobileSizeHint = registryMobileSizeHint

/**
 * The rows the table shows. `page` is a placement key or `'all'`, `pageType` is
 * a page kind of the canonical registry («Головна», «Каталог», «Оголошення»…) or
 * `'all'`, `status` is active/disabled, and `query` is what the owner typed. All
 * of them apply at once and nothing else is filtered out — a place that matches
 * none of them is simply not drawn.
 */
export function filterSlots(
  slots,
  { query = '', page = 'all', pageType = 'all', status = 'all' } = {}
) {
  return filterAdSlots(slots, { query, placement: page, pageType, status })
}

/** The page filter's options, with the current rows counted. */
export function pageOptions(slots) {
  return slotPlacementOptions(slots)
}

/** «3 місця» — the counter above the table. */
export const countLabel = slotsCountLabel

export { slotsCountLabel }

export default filterSlots
