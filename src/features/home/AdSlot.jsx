import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { adBannerStatus, isExternalHref, safeHref } from '../../lib/adBanners.js'
import { adSlot } from '../../data/adSlots.js'
import useAdSlotBanners from '../../hooks/useAdSlotBanners.js'
import { slotIsOpen, slotVisibilityClass } from '../../lib/adSlotMount.js'
import {
  AD_CAP_CLASS,
  AD_FRAME_CLASS,
  AD_IMAGE_CLASS,
  AD_STRIP_CLASS,
  bannerFit,
} from '../../lib/bannerFit.js'
import Container from '../../components/ui/Container.jsx'

// ── One paid banner place on the front page ─────────────────────────────────
//
// A slot (`home_top` under the banner, `home_mid` inside the page) holds ONE
// banner at a time, and it shows only while the advertiser PAID for it:
// `startsAt` → `endsAt`, plus the owner's on/off switch. The verdict comes from
// the site's ONE public resolution (`GET /api/public/banners` →
// src/lib/bannerVisibility.js), the same one every other strip of the site asks,
// so the front page cannot show an advert the catalogue would refuse; the clock
// is re-read here every minute, so a page left open overnight drops an advert
// that expired at midnight instead of keeping it until the tab is reloaded.
//
// NOTHING TO SHOW → NOTHING RENDERED. No empty frame, no «тут може бути ваша
// реклама» reservation: a strip of nothing would push the listings below the
// fold for no reason, and the panel is where the owner sees which places are
// free. For the same reason a banner without a picture (or whose file went
// missing) is not drawn — the panel states that rule, and a paid place must
// never turn into a broken-image icon.
//
//   <AdSlot slotKey="home_top" />              reads the live banner itself
//   <AdSlot slotKey="home_mid" banner={row} /> uses the row the page already has
//   <AdSlot slotKey="home_mid" banner={null} /> the page says «nothing live here»
//
// The three cases are different on purpose: `undefined` means «nobody told me»,
// so the component asks the site's own resolution; `null` means the caller
// already answered, and asking again would be a second request for the same
// fact.
//
// THE SHAPE COMES FROM THE PLACE, NOT FROM THIS FILE. The picture's own size
// and the three display caps of the place (computer, tablet, phone) live in the
// registry and in the owner's row, and the box they produce is computed in ONE
// place — src/lib/bannerSize.js. So a 1240 × 207 strip is drawn 1240 × 207, the
// same file on a phone is 360 × 60, and nothing here can drift from what the
// panel promised the advertiser. The picture fills the frame with
// `object-contain`: scaled down, never cropped and never stretched.
//
// The component brings its own column (`Container`) and its own small vertical
// rhythm, because it is composed as a BLOCK of the home page — a block must not
// depend on its neighbour to get its edges right. Do not wrap it in another
// `Container`.
const LABEL = 'Реклама'

// How often a running advert re-reads the clock. Cheap (one state write a
// minute, and only while a banner is actually on screen) and it is what makes
// «автоматично вимикається після оплаченого строку» true on an open tab.
const TICK_MS = 60 * 1000

export default function AdSlot({ slotKey = 'home_top', banner, slotConfig = null, className = '' }) {
  const provided = banner !== undefined

  // The owner's own record of this place (db.json `adSlots`): its on/off switch
  // and its two device switches. The page keeps the shape from `src/data/adSlots.js`
  // — those numbers belong to the layout — but whether the place is OPEN is the
  // owner's decision, and «вимкнене» in the panel has to mean «немає на сайті».
  //
  // THE BANNER ITSELF COMES FROM THE SAME PLACE EVERY OTHER STRIP DOES. Asking
  // `/api/home/ads` here would be a second answer to «may this be on the page?»
  // — and the front page's two places obey the same rule as the catalogue's: the
  // ONE resolution of `GET /api/public/banners` (src/lib/bannerVisibility.js),
  // which also applies the paid window, the payment fact and the owner's order.
  // The page may still hand in the row it holds (`banner` prop, used by the
  // checks and by a page that already read it); otherwise the shared answer
  // decides, and a place with nothing live draws nothing.
  const { slotFor, bannerFor } = useAdSlotBanners()
  const liveSlot = slotFor(slotKey)
  const open = liveSlot ? slotIsOpen(liveSlot) : true

  const [broken, setBroken] = useState(false)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    setBroken(false)
  }, [slotKey])

  const live = provided ? banner : bannerFor(slotKey)
  const image = String(live?.imageUrl || '').trim()
  const usable = Boolean(live) && Boolean(image) && !broken
  const active = usable && adBannerStatus(live, now) === 'active'

  // The clock runs for any advert the page holds — not only for the one already
  // on screen. That way a banner scheduled for 09:00 appears at 09:00 on a tab
  // opened at 08:40, and the one that ends at midnight leaves at midnight.
  // An empty place costs nothing: no banner, no timer.
  useEffect(() => {
    if (!usable) return undefined
    const id = setInterval(() => setNow(Date.now()), TICK_MS)
    return () => clearInterval(id)
  }, [usable])

  // Proportion, caps and intrinsic size from the place's own settings. The page
  // may hand in the row it read (`slotConfig`); otherwise the owner's live row
  // (`liveSlot`, already fetched for the switch) answers, and the built-in
  // definition of the place in `src/data/adSlots.js` is the last resort — never
  // a number typed into this file.
  //
  // The arithmetic is ONE call into src/lib/bannerFit.js — the same call the
  // catalogue strip, the rails and the owner's Desktop/Tablet/Mobile preview
  // make, so the front page cannot draw a box the panel never promised.
  const place = slotConfig || liveSlot || adSlot(slotKey)
  const fit = bannerFit({ slot: place, banner: live })

  // Two refusals, one rule: an advert is drawn only while it is paid for and
  // only when it actually has a picture to show — and only into a place whose
  // record carries a real size (an invented band is worse than no advert).
  if (!open) return null
  if (!active) return null
  if (!fit.known) return null

  // `safeHref` and not the raw column: an advertiser who typed «example.com»
  // without a scheme must leave the site, not become an internal route that
  // lands the visitor on «сторінку не знайдено».
  const href = safeHref(live.href)
  const external = isExternalHref(href)
  const title = String(live.title || '').trim()

  const body = (
    <>
      {/* The box is the place's own proportion and ceiling (src/lib/bannerFit.js);
          the picture is drawn inside it with `object-contain` and can never be
          enlarged past the pixels the advertiser uploaded. */}
      <div className="w-full overflow-hidden bg-bg" style={fit.styles.box}>
        <img
          src={image}
          alt={title || 'Рекламний банер'}
          width={fit.intrinsic.width}
          height={fit.intrinsic.height}
          loading="lazy"
          decoding="async"
          onError={() => setBroken(true)}
          style={fit.styles.image}
          className={AD_IMAGE_CLASS}
        />
      </div>

      <span className="pointer-events-none absolute left-1.5 top-1.5 rounded bg-dark/70 px-1.5 py-0.5 font-sans text-[9px] font-bold uppercase tracking-[0.16em] text-white/85">
        {LABEL}
      </span>
    </>
  )

  const frame = AD_FRAME_CLASS
  const frameStyle = fit.styles.frame

  // The owner's three caps surround the frame instead of being written into it,
  // so the frame keeps its own `max-width` (the box it was sold in) while the
  // wrapper narrows it further on a tablet or a phone — two elements, and a
  // class therefore never has to win a fight with an inline style.
  const strip = (
    <div className={`${AD_STRIP_CLASS} mx-auto ${AD_CAP_CLASS}`} style={fit.styles.caps}>
      {href && external ? (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer sponsored"
          className={frame}
          style={frameStyle}
          aria-label={title || 'Рекламне посилання'}
        >
          {body}
        </a>
      ) : href ? (
        <Link to={href} className={frame} style={frameStyle} aria-label={title || 'Рекламне посилання'}>
          {body}
        </Link>
      ) : (
        <div className={frame} style={frameStyle}>
          {body}
        </div>
      )}
    </div>
  )

  return (
    <section
      aria-label={LABEL}
      className={['bg-bg pb-5 pt-1 sm:pb-6', liveSlot ? slotVisibilityClass(liveSlot) : '', className]
        .filter(Boolean)
        .join(' ')}
    >
      <Container>{strip}</Container>
    </section>
  )
}
