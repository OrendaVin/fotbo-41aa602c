import { Link } from 'react-router-dom'
import useProductBanner from '../../hooks/useProductBanner.js'
import {
  PRODUCT_BANNER_SIZES,
  isProductBannerLive,
  productBannerImages,
} from '../../lib/productBanner.js'
import { isExternalHref } from '../../lib/adBanners.js'
import Eyebrow from '../../components/ui/Eyebrow.jsx'

// «Тов-баннер» — рекламне місце на сторінці оголошення.
//
// Стоїть одним рядком перед блоком «Інші оголошення продавця та схожі товари»
// (тобто внизу сторінки оголошення, під усіма картками товару) і повторює
// оформлення реклами, яке вже має сайт: та сама волосяна рамка `border-line`,
// що й у смуг на головній (`AdSlot`), без тіні й без градієнта, і та сама
// тиха капс-підпис «Реклама» над рамкою — не мідним, а звичайним приглушеним
// чорнилом, як усі інші підписи на папері.
//
// ДВІ ФОРМИ, ОДНЕ МІСЦЕ. На компʼютері це смуга 1200 × 200, на телефоні —
// блок 600 × 300: смуга на телефоні нечитабельна, а блок на моніторі — дірка в
// сторінці. Тому банер несе по зображенню на кожну форму, і браузер бере
// потрібне через <picture> — друге зображення навіть не завантажується.
// Завантажене лише широке зображення показується в обох випадках.
//
// ПОРОЖНЄ МІСЦЕ НЕ МАЛЮЄТЬСЯ. Немає чинного банера (нічого не куплено, строк
// минув, власник вимкнув показ) — блок не рендериться взагалі, і на сторінці не
// лишається ні рамки, ні підпису, ні відступу.
export default function ProductBannerSlot({ className = '' }) {
  const { banner } = useProductBanner()
  return <ProductBanner banner={banner} className={className} />
}

/**
 * The place itself, drawn from ONE banner record (or nothing).
 *
 * Kept separate from the request on purpose: what the visitor sees must be a
 * pure answer to «which banner is live», so it can be rendered and checked
 * without a server — and the page never decides what to fetch.
 */
export function ProductBanner({ banner, className = '' }) {
  // The server already filters by the paid term; this is the same rule checked
  // once more against the visitor's clock, so a banner whose term ended a
  // minute ago cannot be printed by a stale answer.
  if (!banner || !isProductBannerLive(banner)) return null

  const images = productBannerImages(banner)
  // The WIDE picture is what this place is built on: the strip is 1200 × 200, and
  // a phone-sized picture blown up to that shape is a stretched photo, not an
  // advert. A record without one is not shown at all — «порожнє місце не
  // малюється» applies to a half-filled banner too.
  if (!String(banner.imageDesktopUrl || '').trim()) return null
  if (!images.desktop) return null

  const external = isExternalHref(banner.linkUrl) || banner.external === true
  const alt = banner.name ? `Реклама: ${banner.name}` : 'Рекламний банер'

  const picture = (
    <picture>
      {images.mobile && images.mobile !== images.desktop && (
        <source media="(max-width: 639px)" srcSet={images.mobile} />
      )}
      <img
        src={images.desktop}
        alt={alt}
        width={PRODUCT_BANNER_SIZES.desktop.width}
        height={PRODUCT_BANNER_SIZES.desktop.height}
        loading="lazy"
        decoding="async"
        // `object-contain` and not `object-cover`: a creative whose proportion is
        // not exactly the frame's is fitted INSIDE it instead of having its edges
        // trimmed. An advert that lost half of its headline to a crop is a paid
        // place that lied to its advertiser.
        className="block h-full w-full max-w-full object-contain"
      />
    </picture>
  )

  // The frame is the site's ad frame, byte for byte: `rounded-xl`, one hairline
  // from the token set, and the hairline turning gold on hover — the same words
  // `AdSlot` uses for the paid strips of the front page. A second ad frame with
  // its own gold border and its own copper label was the reason a visitor could
  // tell which screen a banner had been added on.
  const frame =
    'group mx-auto block w-full max-w-full overflow-hidden rounded-xl border border-line bg-surface transition-colors duration-200 hover:border-gold/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/45 focus-visible:ring-offset-2'

  // The declared creative is 1200 px wide on a computer, and the page column is
  // 1240 px: without this cap the file would be blown up by 3% and look soft.
  // Capping the FRAME (not the picture inside it) keeps the hairline border
  // hugging the advert instead of standing 20 px away from it.
  const frameStyle = { maxWidth: PRODUCT_BANNER_SIZES.desktop.width }

  const inner = (
    <div className="aspect-[2/1] w-full overflow-hidden sm:aspect-[6/1]">{picture}</div>
  )

  return (
    <aside aria-label="Реклама" className={`mt-6 sm:mt-8 ${className}`}>
      <Eyebrow tone="paper-muted" className="mb-2">
        Реклама
      </Eyebrow>

      {!banner.linkUrl ? (
        <div className={frame} style={frameStyle}>
          {inner}
        </div>
      ) : external ? (
        <a
          href={banner.linkUrl}
          target="_blank"
          rel="noopener noreferrer sponsored"
          className={frame}
          style={frameStyle}
          aria-label={alt}
        >
          {inner}
        </a>
      ) : (
        <Link to={banner.linkUrl} className={frame} style={frameStyle} aria-label={alt}>
          {inner}
        </Link>
      )}
    </aside>
  )
}
