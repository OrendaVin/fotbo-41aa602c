import { useState } from 'react'
import { Link } from 'react-router-dom'
import Container from '../ui/Container.jsx'
import useAdSlotBanners from '../../hooks/useAdSlotBanners.js'
import { isExternalHref, safeHref } from '../../lib/adBanners.js'
import { AD_MOUNT_LABEL, bannerCaption, slotIsOpen, slotVisibilityClass } from '../../lib/adSlotMount.js'
import {
  AD_CAP_CLASS,
  AD_FRAME_CLASS,
  AD_IMAGE_CLASS,
  AD_STRIP_CLASS,
  bannerFit,
} from '../../lib/bannerFit.js'

// ── ONE ADVERTISING PLACE, MOUNTED ON A REAL PAGE ───────────────────────────
//
// Every strip of advertising on the site is drawn by this component, from the
// place's own record — never from numbers typed into the page it sits on:
//
//   <AdSlotMount slotKey="catalog" />                     above the catalogue grid
//   <AdSlotMount slotKey="catalog_grid" variant="grid" />  a row inside the grid
//   <AdSlotMount slotKey="listing_inline" variant="inline" />  inside a column
//
// A place exists in the panel the moment the layout mounts it, because the
// registry (src/lib/adSlotRegistry.js) is the definition of both. So the page
// and the panel can never disagree about what is sold where.
//
// WHICH BANNER IS DRAWN IS NOT THIS COMPONENT'S DECISION. It asks the page's own
// answer — `GET /api/public/banners?path=…` (server-public-banners.js), reduced
// by src/lib/bannerVisibility.js — and receives at most ONE banner per place:
// the one the owner published, that is inside its paid window, that was sold for
// THIS page and that stands in THIS place. A place of another page is not even in
// the answer, so a mount that is reached with the wrong key draws nothing. The
// component adds no rule of its own beyond the clock: a banner whose window
// closes while the tab is open leaves by itself.
//
// NOTHING PUBLISHED → NOTHING DRAWN. No frame, no border, no reserved height, no
// «тут може бути ваша реклама»: an empty strip would push the goods below the
// fold for no reason, and the panel is where the owner sees which places are
// free. The same is true of a place the owner switched off, of a place whose
// page no longer exists, and of a banner whose file went missing — the mount
// returns `null` and the page closes up as if it had never had a place there.
//
// ONE PICTURE, EVERY SCREEN — THE BOX IS THE OWNER'S. The place stores its
// picture's own width and height plus three display caps (computer, tablet,
// phone), and this component draws exactly that box:
//
//   • the frame's proportion comes from the picture (`aspect-ratio: 1240 / 155`),
//     so the height is never a number someone typed — it is the picture's shape;
//   • the width is capped three times, by CSS variables and three Tailwind
//     utilities (`max-w-(--ad-w-mobile) md:… lg:…`), so the browser picks the
//     right cap at its own breakpoint with no resize listener;
//   • the picture fills that frame with `object-contain`: scaled down, never
//     stretched, never cropped, and — because a cap is a maximum and not a
//     width — never wide enough to create a horizontal scrollbar.
//
// A 1200 × 600 creative in a 360px phone column is therefore 360 × 180, which is
// the example the brief gives, and the advertiser uploads ONE file for all three
// screens: a second mobile picture is never asked for.
//
// THE NUMBERS COME FROM ONE ENGINE. Since part 7.3 the whole geometry is
// `bannerFit()` (src/lib/bannerFit.js) — the same call the admin preview makes,
// so the three boxes the owner approves are the three boxes a visitor gets. This
// file says WHERE things go; it no longer says how big they are.
//
// THE TWO DEVICES ARE THE OWNER'S DECISION, NOT THE LAYOUT'S. `deviceDesktop` /
// `deviceMobile` become two Tailwind classes (`hidden md:block` / `md:hidden`),
// so a place switched off for phones leaves no gap on a phone and no work for a
// resize listener.
//
// THE WORD «РЕКЛАМА» STAYS. It is not decoration: an advertisement that cannot be
// told apart from the shop's own content is a misleading one, and the site is
// honest about what is paid for.

/** The framed strip itself — the picture, the word, and the advertiser's link. */
function SlotFrame({ banner, fit, caption, onBroken }) {
  const href = safeHref(banner.href)
  const external = isExternalHref(href)

  const body = (
    <>
      {/* The proportion and the ceiling of this box are the PLACE's, computed by
          src/lib/bannerFit.js — never a number typed here. The picture fills it
          with `object-contain`, and its own `max-width` stops a small file from
          being blown up past the pixels the advertiser uploaded. */}
      <div className="w-full overflow-hidden bg-bg" style={fit.styles.box}>
        <img
          src={banner.imageUrl}
          alt={caption || 'Рекламний банер'}
          width={fit.intrinsic.width}
          height={fit.intrinsic.height}
          loading="lazy"
          decoding="async"
          onError={onBroken}
          style={fit.styles.image}
          className={AD_IMAGE_CLASS}
        />
      </div>

      {/* The label sits ON the picture in the corner: it costs the page no
          height, and it is readable on any artwork because of its own backing. */}
      <span className="pointer-events-none absolute left-1.5 top-1.5 rounded bg-dark/70 px-1.5 py-0.5 font-sans text-[9px] font-bold uppercase tracking-[0.16em] text-white/85">
        {AD_MOUNT_LABEL}
      </span>
    </>
  )

  const frame = AD_FRAME_CLASS
  const style = fit.styles.frame

  if (!href) {
    return (
      <div className={frame} style={style}>
        {body}
      </div>
    )
  }

  if (external) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer sponsored"
        className={frame}
        style={style}
        aria-label={caption || 'Рекламне посилання'}
      >
        {body}
      </a>
    )
  }

  return (
    <Link
      to={href}
      className={frame}
      style={style}
      aria-label={caption || 'Рекламне посилання'}
    >
      {body}
    </Link>
  )
}

/**
 * A place, drawn or not drawn.
 *
 *   variant="page"    its own band on the shared column (bottom of a page)
 *   variant="inline"  the strip only — for a place inside an existing column
 *   variant="grid"    a full-width row inside a grid of cards
 */
export default function AdSlotMount({ slotKey, variant = 'page', className = '' }) {
  const { slotFor, bannerFor } = useAdSlotBanners()
  const [broken, setBroken] = useState(false)

  const slot = slotFor(slotKey)
  const banner = bannerFor(slotKey)

  // Closed place, no running banner, or a file that failed to load — the page
  // must not notice that a place was ever reserved here.
  if (!slotIsOpen(slot)) return null
  if (!banner || broken) return null
  // A banner stands in ONE place, the one it was sold into. The answer is
  // already a map of place → banner, so this can only catch a malformed one —
  // and a picture in somebody else's place is the one thing a paid place may
  // never do.
  const soldInto = String(banner.slotKey || '').trim()
  if (soldInto && soldInto !== String(slotKey || '').trim()) return null

  const caption = bannerCaption(banner)
  const visibility = slotVisibilityClass(slot)

  // ONE CALL, THREE SCREENS. `bannerFit` is the project's only fit geometry: the
  // place's proportion, the three caps, the widest the frame may be drawn and —
  // because the answer is public — the picture's own pixels, so a small file is
  // never blown up. The admin preview calls the same function (part 7.3 → the
  // panel's step 05), which is what makes «preview shows what the site shows»
  // true rather than likely.
  const fit = bannerFit({ slot, banner })
  // A place whose record carries no usable size draws nothing: an invented
  // 1240 × 155 band is exactly the mock-up the panel refuses to promise.
  if (!fit.known) return null

  // The owner's three caps, wrapped AROUND the frame rather than written into
  // it: the frame keeps its own inline `max-width` (the box it was sold in) and
  // the wrapper narrows it further on a tablet or a phone. Two elements, so a
  // class can never lose to an inline style.
  const strip = (
    <div className={`${AD_STRIP_CLASS} mx-auto ${AD_CAP_CLASS}`} style={fit.styles.caps}>
      <SlotFrame banner={banner} fit={fit} caption={caption} onBroken={() => setBroken(true)} />
    </div>
  )

  if (variant === 'grid') {
    // `col-span-full` is what keeps the grid intact: the strip takes a row of
    // its own instead of being squeezed into a card's slot, so the cards after
    // it start on a fresh line and no column is left half-empty. `min-w-0` lets
    // a grid track narrower than the strip's cap shrink it instead of widening
    // the page.
    return (
      <div className={`col-span-full min-w-0 ${visibility} ${className}`.trim()}>{strip}</div>
    )
  }

  if (variant === 'inline') {
    // A place mounted inside somebody else's column: `min-w-0` is the belt that
    // stops a flex or grid parent from being widened by the strip's own pixels.
    return <div className={`min-w-0 ${visibility} ${className}`.trim()}>{strip}</div>
  }

  return (
    <section
      aria-label={AD_MOUNT_LABEL}
      className={`bg-bg pb-5 pt-1 sm:pb-6 ${visibility} ${className}`.trim()}
    >
      <Container>{strip}</Container>
    </section>
  )
}
