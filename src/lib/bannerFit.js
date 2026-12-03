// ── ONE FIT ENGINE — how ONE uploaded file sits in ONE advertising place ─────
//
// Part 7.3 of the banner brief asks for one fact, in every place at once: the
// advertiser uploads a SINGLE picture, and the shop must draw it on a wide
// monitor, on a laptop, on a tablet and on a phone — scaled to the width the
// place really has, keeping the file's own proportion, never stretched, never
// cropped, never wider than its column, and never turning the page into a
// sideways-scrolling one. No second «mobile» file is ever asked for.
//
// The same question is asked by four different screens:
//
//   src/components/ads/AdSlotMount.jsx          every strip of a public page
//   src/features/home/AdSlot.jsx                the two paid places of the front page
//   src/components/ads/BannerSlot.jsx           the editorial rails and the bottom strip
//   src/features/admin/…/BannerFitPreview.jsx   the owner's Desktop / Tablet / Mobile preview
//
// So the answer lives HERE and nowhere else: the same call, the same numbers.
// That is what makes «попередній перегляд показує так само, як сайт» a fact
// rather than a promise — the panel and the storefront cannot drift apart,
// because there is only one geometry in the project.
//
// WHAT IS COMPUTED, AND WHY IT CANNOT FAIL
//
//   placeFit(slot)            the strip itself: its proportion (a strict
//                             `aspect-ratio` box), the three display caps
//                             (phone / tablet / computer) and the widest the
//                             frame may ever be drawn.
//   pictureFit(place, file)   what the uploaded file really covers INSIDE that
//                             box on each of the three screens: the picture's
//                             drawn pixels, the empty bands on either side, and
//                             the share of the strip it fills.
//   bannerFit({slot, banner}) both, plus the inline styles the components spread.
//
// The proportion is never a number somebody typed: it comes from the place's own
// resolved size model (src/lib/bannerSize.js), which is also what the server
// validates against and what the panel prints. `aspect-ratio` plus a capped
// width means the height is derived by the browser on a 320px phone exactly as
// on a 2560px monitor; `object-contain` plus a maximum (never a width) means the
// file can neither be squeezed nor push its column wider. There is no branch in
// this module that could produce a stretched or a cropped picture, which is why
// the three promises of the brief are arithmetic rather than good intentions.
//
// NO NUMBER IS EVER INVENTED. The natural-pixel ceiling is the advertiser's own
// file (`imageWidth` / `imageHeight`, echoed from the upload): a 200 × 25 file is
// shown at its own size in the middle of a 1240px strip instead of being blown
// up into a blurry smear, and a file whose pixels are unknown is simply not
// capped — never guessed.
//
// NOTHING HERE FETCHES, RENDERS OR DECIDES WHETHER A BANNER MAY BE SHOWN. That
// verdict belongs to src/lib/bannerVisibility.js and the server (see part 7.2).
// This module only answers «how big», so a check script can ask it the same
// question a phone would.

import {
  DEVICE_KEYS,
  containBox,
  displaySizes,
  proportionLabel,
  sizeLabel,
  slotSizeOf,
} from './bannerSize.js'

const text = (value) => (value == null ? '' : String(value).trim())
const int = (value) => Math.max(0, Math.round(Number(value) || 0))
const px = (value) => `${Math.max(1, Math.round(Number(value) || 0))}px`

// ── The two classes every strip is drawn with ──────────────────────────────
//
// They live here, next to the geometry they belong to, so the four surfaces
// above cannot grow a subtly different version of the same promise.

/**
 * The strip itself: always `w-full`, and three MAXIMUMS — never widths.
 *
 * A maximum cannot overflow its column, so this is the class that makes a
 * horizontal scrollbar impossible no matter how narrow the screen is. The three
 * numbers travel as CSS variables on the same element (see `placeFit().styles`),
 * and the browser picks the right one at its own breakpoint — no resize
 * listener, no re-render, no guessing.
 */
export const AD_CAP_CLASS =
  'w-full max-w-(--ad-w-mobile) md:max-w-(--ad-w-tablet) lg:max-w-(--ad-w-desktop)'

/** The frame that carries the picture, the hairline and the «Реклама» label. */
export const AD_FRAME_CLASS =
  'group relative mx-auto block max-w-full overflow-hidden rounded-xl border border-line bg-surface transition-colors duration-200 hover:border-gold/50'

/**
 * The picture inside a frame whose proportion is the place's own.
 *
 * `object-contain` is the promise — the whole creative is always visible, never
 * cropped and never stretched — and `max-w-full` is the belt to the braces: even
 * mounted without its wrapper, the file could not widen the column.
 */
export const AD_IMAGE_CLASS = 'mx-auto block h-full w-full max-w-full object-contain'

/**
 * The same picture in an editorial card (a rail in the gutter, the strip above
 * the footer), where there is no fixed place proportion: the card takes the
 * file's own height and the engine only caps its width at the file's pixels.
 */
export const AD_CARD_IMAGE_CLASS = 'mx-auto block h-auto w-full max-w-full object-contain'

/** The wrapper the caps are written on; the CSS in src/index.css is its belt. */
export const AD_STRIP_CLASS = 'ad-strip'

// ── Does this record carry a size at all? ──────────────────────────────────
//
// A place defined only by its layout is still a real place (its room is known),
// but a mount handed an empty object must not start drawing an invented
// 1240 × 155 strip. So the presence of ANY size fact is asked first.
function carriesSize(source) {
  if (!source || typeof source !== 'object') return false
  const nested = source.size && typeof source.size === 'object' ? source.size : {}
  if (source.sizes) return true
  if (text(source.ratio || nested.ratio).includes('/')) return true
  return ['width', 'height', 'maxWidth'].some(
    (field) => Number(source[field] ?? nested[field]) > 0
  )
}

/** The boxes the registry already computed (kept so nothing is recomputed twice). */
function storedBoxes(source) {
  const sizes = source?.sizes
  if (!sizes) return null
  const complete = DEVICE_KEYS.every(
    (device) => int(sizes[device]?.width) > 0 && int(sizes[device]?.height) > 0
  )
  if (!complete) return null
  const boxes = {}
  DEVICE_KEYS.forEach((device) => {
    boxes[device] = { width: int(sizes[device].width), height: int(sizes[device].height) }
  })
  return boxes
}

/**
 * THE PLACE, AS GEOMETRY.
 *
 *   known         does this record describe a strip we can draw?
 *   intrinsic     the picture's own pixels the place sells («1240 × 155»)
 *   aspectRatio   the frame's CSS proportion — the picture's, not a rounded ratio
 *   boxes         what each screen is allowed to show (the three caps, in px)
 *   styles        ready-to-spread inline styles: `caps`, `frame`, `box`
 *
 * The three caps come from the same size model the server validates and the
 * panel prints (src/lib/bannerSize.js → `displaySizes`), so a number shown to
 * the owner and a number drawn on the site are the same number by construction.
 */
export function placeFit(slot) {
  const source = slot && typeof slot === 'object' ? slot : {}
  const known = carriesSize(source)

  if (!known) {
    return {
      known: false,
      size: null,
      label: '—',
      proportion: '—',
      aspectRatio: '',
      intrinsic: { width: 0, height: 0 },
      boxes: null,
      caps: { desktop: 0, tablet: 0, mobile: 0 },
      frameMaxWidth: 0,
      ceiling: 0,
      fitMode: 'contain',
      styles: {},
    }
  }

  const size = slotSizeOf(source)
  const width = int(size.width)
  const height = int(size.height)
  const boxes = storedBoxes(source) || displaySizes(size)

  const caps = { desktop: 0, tablet: 0, mobile: 0 }
  DEVICE_KEYS.forEach((device) => {
    caps[device] = int(boxes[device]?.width)
  })

  // The frame may never be drawn wider than the computer box it was sold in —
  // that ceiling is also the file's own width, so nothing is upscaled.
  const frameMaxWidth = caps.desktop || width

  return {
    known: width > 0 && height > 0,
    size,
    label: sizeLabel(size),
    proportion: proportionLabel(width, height),
    aspectRatio: `${width} / ${height}`,
    intrinsic: { width, height },
    boxes,
    caps,
    frameMaxWidth,
    ceiling: int(size.maxHeight),
    fitMode: text(size.fitMode) || 'contain',
    styles: {
      caps: {
        '--ad-w-mobile': px(caps.mobile),
        '--ad-w-tablet': px(caps.tablet),
        '--ad-w-desktop': px(caps.desktop),
      },
      frame: { maxWidth: px(frameMaxWidth) },
      box: { aspectRatio: `${width} / ${height}` },
    },
  }
}

/**
 * WHAT THE FILE REALLY COVERS, per screen.
 *
 * `file` is either the uploaded file's own pixels (`{ width, height }`) or a
 * banner record that echoes them (`imageWidth` / `imageHeight`). A file whose
 * pixels nobody recorded is not guessed: `pictureKnown` stays false and the
 * frame is reported as-is.
 *
 * A picture is drawn by the browser with `object-contain` inside the box, so it
 * is scaled DOWN until it fits, never up. The case worth stating in numbers is a
 * creative whose proportion differs from the place's: a 2:1 file in a 6:1 strip
 * is shown whole, filling a third of the width, with an empty band on either
 * side. That is `bandWidth` — the number the owner reads in the panel, and the
 * reason a hairline frame exists around a letterboxed advert.
 *
 * THE BANDS ARE MEASURED AGAINST THE PLACE, NOT AGAINST THE PICTURE. A small
 * file (200 × 100 in a 1240 × 155 strip) is drawn at its own pixels in the
 * middle of the strip: its `frame` is 200 px wide, but what a visitor SEES is
 * 200 px of advert and 520 px of air on each side. Those 520 px are the number
 * the panel prints — measuring them inside the shrunken frame would have told
 * the owner «без полів» about a strip that is mostly empty.
 */
export function pictureFit(place, file = null) {
  const naturalWidth = int(file?.width ?? file?.imageWidth)
  const naturalHeight = int(file?.height ?? file?.imageHeight)
  const known = naturalWidth > 0 && naturalHeight > 0
  const natural = { width: naturalWidth, height: naturalHeight, known }

  const frames = {}
  DEVICE_KEYS.forEach((device) => {
    const box = place?.boxes?.[device]
    if (!box) {
      frames[device] = null
      return
    }
    const boxWidth = int(box.width)
    const boxHeight = int(box.height)
    // The ceiling of the drawn width: the box, but never more than the file's
    // own pixels. A 200px-wide file stays 200px wide in a 1240px strip.
    const ceiling = known ? Math.min(boxWidth, naturalWidth) : boxWidth
    const frame = { width: ceiling, height: boxHeight }
    const inside = containBox(frame, natural)
    // The air left by the natural-pixel ceiling: the picture element is centred
    // in the box, so half of that gap belongs to the band on either side.
    const centring = Math.max(0, Math.round((boxWidth - ceiling) / 2))
    const pictureWidth = inside?.width || ceiling
    const pictureHeight = inside?.height || boxHeight

    frames[device] = {
      device,
      box: { width: boxWidth, height: boxHeight },
      frame,
      picture: { width: pictureWidth, height: pictureHeight },
      bandWidth: (inside?.bandWidth || 0) + centring,
      bandHeight: inside?.bandHeight || 0,
      share: boxWidth ? Math.min(1, pictureWidth / boxWidth) : 1,
      pictureKnown: Boolean(inside?.known),
      maxWidth: ceiling,
      // Never true for a sane record: the ceiling above already stops the
      // browser from enlarging a file past its own pixels.
      upscaled: known ? pictureWidth > naturalWidth + 1 : false,
    }
  })

  return { natural, known, frames }
}

/**
 * THE WHOLE ANSWER, for one banner in one place.
 *
 * Returns the place's geometry, the picture's geometry on each screen and the
 * inline styles a component spreads — nothing else, so a caller never has to
 * repeat the arithmetic.
 */
export function bannerFit({ slot = null, banner = null, image = null } = {}) {
  const place = placeFit(slot)
  const file =
    image ||
    (banner
      ? { width: banner.imageWidth ?? banner.width, height: banner.imageHeight ?? banner.height }
      : null)
  const picture = pictureFit(place, file)
  const background = text(banner?.avgColor)

  // The placeholder colour is the file's dominant tone while it loads; the
  // natural-pixel ceiling is only written when the pixels are actually known.
  const imageStyle = picture.known
    ? { maxWidth: `${picture.natural.width}px`, backgroundColor: background || undefined }
    : background
      ? { backgroundColor: background }
      : undefined

  return {
    known: place.known,
    place,
    picture,
    size: place.size,
    label: place.label,
    proportion: place.proportion,
    aspectRatio: place.aspectRatio,
    intrinsic: place.intrinsic,
    boxes: place.boxes,
    caps: place.caps,
    styles: { ...place.styles, image: imageStyle },
  }
}

/** One screen's geometry, or null when the place has no such box. */
export function deviceFit(fit, device = 'desktop') {
  return fit?.picture?.frames?.[device] || null
}

/**
 * The three rows a panel prints, and a check script reads: the box of each
 * screen, the picture inside it, the empty bands and the share of the width the
 * advert fills. Pure data — the words belong to the screen that shows them.
 */
export function fitRows(fit) {
  return DEVICE_KEYS.map((device) => {
    const row = deviceFit(fit, device)
    return {
      device,
      box: row ? row.box : null,
      frame: row ? row.frame : null,
      picture: row ? row.picture : null,
      bandWidth: row ? row.bandWidth : 0,
      bandHeight: row ? row.bandHeight : 0,
      share: row ? row.share : 0,
      pictureKnown: Boolean(row?.pictureKnown),
      upscaled: Boolean(row?.upscaled),
    }
  })
}
