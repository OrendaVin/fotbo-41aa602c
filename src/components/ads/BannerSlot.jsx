import { Link } from 'react-router-dom'
import { isExternalLink } from '../../services/bannersApi.js'
import { isBannerLive } from '../../lib/bannerSchedule.js'
import { AD_CAP_CLASS, AD_CARD_IMAGE_CLASS, AD_STRIP_CLASS, bannerFit } from '../../lib/bannerFit.js'

// One advertising banner, rendered as a quiet editorial "classified" card:
// hairline border, generous negative space, the accent hue used only for the
// small-caps «Реклама» label and the hover underline.
//
// variant="rail"  — narrow vertical card in the page gutter (left / right)
// variant="strip" — wide horizontal card spanning the content column (bottom)
//
// THE PICTURE KEEPS ITS OWN SHAPE. A banner record carries the pixels of the file
// the advertiser uploaded (`imageWidth` / `imageHeight`), so the card does not
// invent a frame for it: the <img> is drawn at its own proportion
// (`h-auto`, `max-w-full`, `object-contain`), which means
//
//   • nothing is CROPPED — a square creative in the gutter is a square, not the
//     middle of a square; a tall one is shown whole, the rail simply scrolls;
//   • nothing is STRETCHED — the width attribute and `max-width` stop a small
//     file from being blown up past its own pixels;
//   • nothing OVERFLOWS — the card is `overflow-hidden`, the file is
//     `max-w-full`, so an oversized banner shrinks instead of pushing the page
//     sideways.
//
// A height ceiling (`max-h-…`) only bounds how much of the page a very tall
// creative may claim; `object-contain` then fits the file INSIDE that box, so a
// cap can never become a crop either.
//
// The hover treatment is light and brightness, never a zoom: scaling a picture
// inside an `overflow-hidden` frame cuts its edges, and cutting an advert is the
// one thing a paid place may not do.
//
// THE CLOCK AND THE OWNER'S DECISION ARE ASKED HERE TOO. The card is drawn only
// while the banner is live by the same rule the panel and the server use
// (src/lib/bannerSchedule.js → `isBannerLive`): published, inside its paid
// window, with a picture. A rail banner taken down, paused or run out therefore
// leaves the page on its own, without this component being edited or the page
// reloaded.
//
// ONE LAST TRUTH ABOUT THE LINK. A banner written by the banner form carries
// `href`; the older rows carry `linkUrl`. Reading only one of them silently
// turns a paid advert into a picture nobody can click, so both are read.
//
// THE NUMBERS ARE THE PROJECT'S, NOT THIS CARD'S. The width ceiling and the
// device caps come from `bannerFit()` (src/lib/bannerFit.js) — the one engine the
// strips of the catalogue, the front page and the owner's Desktop/Tablet/Mobile
// preview all read. A card has no fixed place proportion of its own, so the place
// it is fitted into is either the record the page handed in (`slot`) or the
// file's own pixels: either way nothing here is typed by hand, and a small
// creative is never blown up into a blur.
export default function BannerSlot({ banner, variant = 'rail', slot = null }) {
  if (!banner) return null
  if (!isBannerLive(banner)) return null

  const isRail = variant === 'rail'
  const linkUrl = String(banner.href || banner.linkUrl || '').trim()
  const external = isExternalLink(linkUrl)
  const hasLink = Boolean(linkUrl)
  // A record with no file is not an advertisement: it would be a card holding a
  // label and nothing to look at. Nothing is drawn, exactly as for a place the
  // owner switched off — the page closes up and never shows an empty frame.
  if (!String(banner.imageUrl || '').trim()) return null

  // The file's own size, when the record knows it (echoed from the upload).
  const naturalWidth = Math.round(Number(banner.imageWidth) || 0)
  const naturalHeight = Math.round(Number(banner.imageHeight) || 0)

  // The place this card is fitted into: the one the page handed in, or the file
  // itself. Without either there is nothing to compute — and nothing is invented.
  const place =
    slot && typeof slot === 'object'
      ? slot
      : naturalWidth > 0 && naturalHeight > 0
        ? { width: naturalWidth, height: naturalHeight }
        : null
  const fit = place ? bannerFit({ slot: place, banner }) : null

  const image = (
    <img
      src={banner.imageUrl}
      alt={banner.title || 'Рекламний банер'}
      width={naturalWidth || undefined}
      height={naturalHeight || undefined}
      loading="lazy"
      decoding="async"
      style={fit?.styles.image || (banner.avgColor ? { backgroundColor: banner.avgColor } : undefined)}
      className={`${AD_CARD_IMAGE_CLASS} transition-[filter,opacity] duration-300 group-hover:brightness-[1.03] ${
        isRail ? 'max-h-96' : 'max-h-56'
      }`}
    />
  )

  const body = (
    <>
      <span className="inline-block text-[10px] font-bold uppercase tracking-[0.22em] text-accent">
        Реклама
      </span>

      {isRail ? (
        <>
          <div className="mt-2 overflow-hidden rounded-xl border border-black/10 bg-white">
            {image}
          </div>
          {banner.title && (
            <p className="mt-3 text-sm leading-snug text-text group-hover:text-primary transition-colors duration-200">
              <span className="bg-gradient-to-r from-accent to-accent bg-[length:0%_1px] bg-left-bottom bg-no-repeat transition-[background-size] duration-300 group-hover:bg-[length:100%_1px]">
                {banner.title}
              </span>
            </p>
          )}
        </>
      ) : (
        <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="w-full shrink-0 overflow-hidden rounded-xl border border-black/10 bg-white sm:w-64 md:w-80">
            {image}
          </div>
          <div className="min-w-0 flex-1">
            {banner.title && (
              <p className="font-serif text-lg md:text-2xl font-semibold leading-snug text-text group-hover:text-primary transition-colors duration-200">
                {banner.title}
              </p>
            )}
            {hasLink && (
              <span className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-accent">
                Перейти
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="transition-transform duration-200 group-hover:translate-x-1"
                  aria-hidden="true"
                >
                  <line x1="5" y1="12" x2="19" y2="12" />
                  <polyline points="12 5 19 12 12 19" />
                </svg>
              </span>
            )}
          </div>
        </div>
      )}
    </>
  )

  const frame = `group block max-w-full rounded-2xl border border-black/10 bg-surface/80 transition-all duration-300 hover:border-primary/40 hover:shadow-lg hover:shadow-primary/10 ${
    isRail ? 'p-3' : 'p-4 md:p-5'
  }`

  // When the page hands in the PLACE this card stands in, the owner's three caps
  // are applied around the card (phone / tablet / computer) — the same variables
  // and the same utilities the page strips use. A card mounted without a place
  // (the gutter rail, which is not sold by the registry) keeps its own width and
  // only the file's pixel ceiling applies.
  const capStyle = fit?.styles?.caps
  const wrapped = (card) =>
    capStyle ? (
      <div className={`${AD_STRIP_CLASS} mx-auto ${AD_CAP_CLASS}`} style={capStyle}>
        {card}
      </div>
    ) : (
      card
    )

  if (!hasLink) {
    return wrapped(<div className={frame}>{body}</div>)
  }

  if (external) {
    return wrapped(
      <a
        href={linkUrl}
        target="_blank"
        rel="noopener noreferrer sponsored"
        className={frame}
        aria-label={banner.title || 'Рекламне посилання'}
      >
        {body}
      </a>
    )
  }

  return wrapped(
    <Link to={linkUrl} className={frame} aria-label={banner.title || 'Рекламне посилання'}>
      {body}
    </Link>
  )
}
