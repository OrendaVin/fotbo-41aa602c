import useActiveBanners from '../../hooks/useActiveBanners.js'
import useAdSlotBanners from '../../hooks/useAdSlotBanners.js'
import BannerSlot from './BannerSlot.jsx'
import AdSlotMount from './AdSlotMount.jsx'

// The two narrow advertising rails that live in the page gutters.
//
// They are fixed to the viewport and sit OUTSIDE the content column, so they
// never cover the header, the navigation or the page itself. The site content
// is capped at the 1240px `.page-col`, so a 120px banner plus its 8px offset
// needs a gutter of at least 128px on each side — that only exists from
// 1560px up. Below that breakpoint the rails are not rendered at all rather
// than overlapping the content. The wrapper ignores pointer events; only the
// cards themselves are clickable, so the empty gutter stays transparent to the
// page underneath.
//
// Each banner hangs on a brass cord and swings very gently (see `.rail-hang`
// in src/index.css). The wrapper is 132px wide with 6px of horizontal padding
// and 22px above the first card: that is exactly the room the cord and the
// swing need inside a box that scrolls, while the banner itself keeps its own
// width and its place in the gutter.
//
// THE RAIL IS A CEILING, NOT A SHAPE. The card draws the uploaded file at the
// file's own proportion (see BannerSlot), so a square creative is a square and a
// 1:3 one is tall; the rail simply scrolls and the picture is never cropped to
// fit the gutter. `overflow-x-hidden` is the guard that keeps an over-wide file
// from ever pushing a scrollbar onto the page behind it.
//
// THE GUTTER IS ALSO A PLACE THE PANEL SELLS. «Банерна реклама» → «Місця
// розміщення» offers «Поля сторінки — вузька рейка» (`sidebar`): a vertical
// banner in the page's margin, desktop only. It is THIS rail — so a banner
// published into it is drawn here, by the very same component every other place
// on the site uses (`AdSlotMount`), from the same rules: the page it was sold
// for, its paid window, the owner's on/off switch. Drawn smaller than its own
// 240px because the gutter IS 120px wide, which is the whole point of the
// adaptive rule — the picture shrinks, it is never cropped and never widened
// past the margin. Until this existed the panel sold a place the site could not
// draw, which is a paid promise with nothing on screen.
//
// The two systems live side by side and never mix: the paid place is drawn at
// the top of the rail and the cards under it come from the old `banners`
// collection (the site-wide rails the owner already had). Both are honest about
// what they are — an advertisement, in a place the site declared.

/** The place the panel sells as the gutter rail (see src/lib/adSlotRegistry.js). */
const RAIL_SLOT = 'sidebar'

export default function SideBanners() {
  const { groups } = useActiveBanners()
  // The place is drawn only when something paid is running in it — the rail
  // itself appears for the old cards or for this strip, never for an empty box.
  const { bannerFor } = useAdSlotBanners()
  const railBanner = bannerFor(RAIL_SLOT)

  const left = groups.left
  const right = groups.right

  if (!left.length && !right.length && !railBanner) return null

  const rail = (banners, side) => {
    const place = side === 'right' && railBanner
    if (!banners.length && !place) return null
    return (
      <div
        className={`pointer-events-auto absolute top-1/2 w-[132px] -translate-y-1/2 ${
          side === 'left' ? 'left-0.5' : 'right-0.5'
        }`}
      >
        <div className="no-scrollbar max-h-[calc(100vh-5rem)] space-y-4 overflow-y-auto overflow-x-hidden px-1.5 pt-[22px]">
          {/* The paid gutter place — one picture, scaled to the margin. The key
              is written out so the mount can be found from the page it stands
              on, exactly like every other place in src/components/ads. */}
          {place ? <AdSlotMount slotKey="sidebar" variant="inline" className="mx-auto" /> : null}

          {banners.map((banner) => (
            <div
              key={banner.id}
              className={`rail-hang ${
                side === 'left' ? 'rail-hang--left' : 'rail-hang--right'
              }`}
            >
              <BannerSlot banner={banner} variant="rail" />
            </div>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="pointer-events-none fixed inset-0 z-30 hidden min-[1560px]:block">
      {rail(left, 'left')}
      {rail(right, 'right')}
    </div>
  )
}
