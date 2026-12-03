// ── THE GEOMETRY OF A MOUNTED SLOT — one place, two devices ─────────────────
//
// A place on a page (`catalog`, `listing_inline`, `shop_bottom`…) is drawn from
// three facts the registry already holds: whether the place is OPEN, which
// screens show it, and how much room the layout reserved for it. Those three
// questions are answered here, once, because they are asked in several files:
//
//   src/components/ads/AdSlotMount.jsx   every public page that carries a strip
//   src/features/home/AdSlot.jsx         the two paid places of the front page
//
// WHY THE ANSWERS ARE PURE
//
//   Nothing here fetches, nothing here renders and nothing here decides WHAT is
//   advertised — a place is open or closed, a strip is 8:1 or 1:3, and that is
//   all. Keeping it side-effect-free is what lets a check script answer «would a
//   banner of this place be drawn on a phone?» without a browser.
//
// A CLOSED PLACE DRAWS NOTHING — not an empty frame, not a reservation, not a
// «тут може бути ваша реклама» line. That is the whole point of the rule: an
// unfilled strip would push the goods below the fold for no reason, and the
// panel is where the owner sees which places are free.
//
// THE PHONE IS NOT A SECOND BANNER. The registry states the proportion once
// (`ratio`), so a phone shows the same picture inside the same frame and the
// computer shows it inside the 1240px column. The only thing a device switch
// changes is whether the strip exists at all — the gutter rail, for instance, is
// desktop-only because the gutter itself only exists from 1560px.
//
// AND THE BOX IS THE OWNER'S, NOT THIS FILE'S. Since the size layer landed, a
// place carries its picture's own width and height plus three display caps
// (computer, tablet, phone). `slotBoxStyle` turns them into the frame's
// proportion, `slotCapStyle` into the three widths the browser picks between,
// and `slotFrameStyle` into the hard ceiling. One uploaded picture, one
// proportion, three boxes — computed by src/lib/bannerSize.js, which is also
// what the panel and the server read, so the number the owner types is the
// number the visitor gets.
//
// THE ARITHMETIC ITSELF HAS MOVED, AND ONLY MOVED. Part 7.3 put the whole of it
// into ONE engine — src/lib/bannerFit.js — because the admin preview has to draw
// the same three boxes the storefront draws, and two copies of the same sums are
// exactly how a preview starts lying. The functions below stay as the shapes
// their callers already import (the home page, both mount components and five
// check scripts), but each one is now a read of that single engine: no formula
// lives here any more, so there is nothing left to drift.

import { AD_CAP_CLASS, placeFit } from './bannerFit.js'

const text = (value) => (value == null ? '' : String(value).trim())

/** The tiny word every advertising strip carries on the page. */
export const AD_MOUNT_LABEL = 'Реклама'

/**
 * May this place be drawn at all?
 *
 * No slot → no. A place whose page was removed (`orphan`) → no: its banners
 * have a history the panel must keep, but the site has nowhere to put them.
 * A place the owner switched off → no. A place switched off on BOTH devices →
 * no, because there is nothing left to show it on.
 */
export function slotIsOpen(slot) {
  if (!slot) return false
  if (slot.orphan) return false
  if (text(slot.status) !== 'active') return false
  if (slot.deviceDesktop === false && slot.deviceMobile === false) return false
  return true
}

/**
 * The two device switches → Tailwind classes.
 *
 * Expressed as CSS and not as a resize listener on purpose: the browser already
 * knows how wide it is, so a phone that rotates does not re-render the page and
 * a stripped-down tablet at 767px cannot end up showing a rail it has no room
 * for. `md` is the site's own breakpoint between «телефон» and «комп’ютер».
 */
export function slotVisibilityClass(slot) {
  const desktop = slot?.deviceDesktop !== false
  const mobile = slot?.deviceMobile !== false
  if (desktop && mobile) return ''
  if (desktop) return 'hidden md:block'
  if (mobile) return 'md:hidden'
  return 'hidden'
}

// ── One picture, three screens — the caps the CSS applies ───────────────────
//
// The three boxes are MAXIMUMS, never widths: the strip stays `w-full`, so a
// 320px phone shows a 320px strip instead of being pushed sideways by a 1240px
// one. A maximum cannot overflow its column, which is why this can never create
// a horizontal scrollbar — the browser shrinks the picture instead.
//
// The numbers are DATA (the owner types them in the panel), so they travel as
// CSS variables on the strip's own wrapper; the three utilities that read them
// are Tailwind's, so the breakpoints are the ones the rest of the site already
// uses:
//
//   below 768px   → --ad-w-mobile    the phone column
//   768–1023px    → --ad-w-tablet    a tablet held upright
//   from 1024px   → --ad-w-desktop   the site column
//
// No resize listener, no second render, no guessing: the browser already knows
// how wide it is, and a phone that rotates does not have to tell React.
//
// The class is DEFINED in src/lib/bannerFit.js (with the geometry it belongs to)
// and re-exported under its old name, so every caller that already imports it —
// and the check that compiles it through Tailwind — keeps working.
export const AD_STRIP_CAP_CLASS = AD_CAP_CLASS

/**
 * The box each screen gets, in px — straight from the resolved size model.
 *
 * A registry slot already carries `sizes` (computed once, in
 * src/lib/adSlotRegistry.js); anything else — a bare db.json row handed to a
 * check script — is resolved by the same engine with the same arithmetic.
 */
export function slotDisplayBoxes(slot) {
  return placeFit(slot).boxes || {}
}

/** The three caps as the CSS variables `AD_STRIP_CAP_CLASS` reads. */
export function slotCapStyle(slot) {
  return placeFit(slot).styles.caps || {}
}

/**
 * The frame the picture fills: exactly the picture's own proportion.
 *
 * `aspect-ratio` and not a height, because a height would have to be one number
 * for every screen. With the proportion fixed and the width capped, the height
 * follows by itself on a 320px phone and on a 2560px monitor — the same file,
 * scaled, never squeezed into a shape it was not drawn in.
 *
 * There is deliberately NO `min-height`: a floor taller than the proportion
 * implies would leave empty bands inside the advert on a narrow screen. The
 * picture keeps its shape; the strip may be short.
 */
export function slotBoxStyle(slot) {
  return placeFit(slot).styles.box || {}
}

/**
 * How wide the strip may grow — the box its place sells on a computer.
 *
 * This is the ceiling the picture is never scaled past: a 1200px creative in a
 * 1240px column stays 1200px wide (no upscaling, no soft edges), and a strip
 * narrowed in the panel stops where the owner said.
 */
export function slotFrameStyle(slot) {
  return placeFit(slot).styles.frame
}

/**
 * The intrinsic size handed to `<img width height>`: the picture's OWN pixels
 * (1240 × 155 for the catalog strip). The browser reserves the band before the
 * file arrives, so the listings under the advert never jump while it loads, and
 * the height it reserves is the real proportional one — not a rounded guess.
 *
 * A record that carries no size at all answers `0 × 0`: the mount draws nothing
 * in that case, and this function must not invent a band for it.
 */
export function slotImageSize(slot) {
  const place = placeFit(slot)
  return place.known ? { width: place.intrinsic.width, height: place.intrinsic.height } : { width: 0, height: 0 }
}

/** The advertiser's own words, safe to print as a caption or an aria-label. */
export function bannerCaption(banner) {
  return text(banner?.title)
}

export default slotIsOpen
