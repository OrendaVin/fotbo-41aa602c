import { Link } from 'react-router-dom'
import { useSiteTexts } from '../../store/siteTexts.jsx'
import { useAuthSettings } from '../../store/authSettings.jsx'
import { useBuyNow } from '../../hooks/useBuyNow.js'
import { hasVideoMedia, normalizeMedia } from '../../lib/media.js'
import { showsFreeDelivery } from '../../lib/delivery.js'
import PriceTag from './PriceTag.jsx'
import FavoriteButton from './FavoriteButton.jsx'
import RatingStars from './RatingStars.jsx'
import PromotedBadge from './PromotedBadge.jsx'

// ── The generic listing tile ────────────────────────────────────────────────
// The canonical tile of the storefront is `src/features/catalog/ItemCard.jsx`
// (it knows the section, its characteristics and the seller rules). This is the
// same anatomy kept for a listing rendered OUTSIDE the catalog — same white
// sheet on the warm paper, same hairline, same gold hover, same bronze price ink
// through <PriceTag>. Keeping the two in one visual language is the point: a
// card must not change its clothes depending on which page shows it.
export default function ProductCard({ product }) {
  const { t } = useSiteTexts()
  const buyNow = useBuyNow()
  const { sellerFeaturesEnabled } = useAuthSettings()

  const price = Number(product.price) || 0
  const inStock = product.inStock !== false
  const quantity = product.quantity || 1
  const condition = product.condition || 'new'
  const delivery = product.delivery || ''
  // Власні позиції сайту (бокси та палети) — безкоштовна доставка від 2 палет.
  const freeDelivery = showsFreeDelivery(product)
  // A listing with a clip gets a «Відео» mark on the cover, so a buyer knows
  // there is something to watch before opening the page.
  const hasVideo = hasVideoMedia(product)

  // The tile always shows the COVER — the first photo of the listing, whatever
  // shape the record was saved in (an `images` array from the seller form, a
  // plain `imageUrl` from the old admin, or a single `image` string). The rest
  // of the photo set lives on the listing page, not here.
  const cover = normalizeMedia(product.images, product.video)[0] || null
  const coverUrl = cover?.url || product.imageUrl || product.image || ''
  const coverIsVideo = cover?.type === 'video'

  const conditionLabels = {
    new: 'Новий',
    used: 'Вживаний',
    refurbished: 'Відновлений',
    openbox: 'Відкрита упаковка',
    damaged: 'З дефектом',
  }

  const conditionColors = {
    new: 'bg-buy/10 text-buy border-buy/20',
    used: 'bg-secondary/10 text-secondary border-secondary/20',
    refurbished: 'bg-primary/10 text-primary border-primary/20',
    openbox: 'bg-accent/10 text-accent border-accent/20',
    damaged: 'bg-sold/10 text-sold border-sold/20',
  }

  const handleAdd = () => {
    buyNow({
      productId: product.id,
      title: product.name,
      price,
      image: coverUrl,
      kind: product.kind || 'box',
      slug: product.slug,
    })
  }

  return (
    <article className="group card-lit relative flex h-full flex-col overflow-hidden rounded-xl border border-line bg-surface transition-all duration-200 hover:border-gold/40">
      <Link
        to={`/product/${product.slug}`}
        className="relative block overflow-hidden bg-bg focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
        aria-label={product.name}
      >
        <div className="aspect-[4/5] overflow-hidden">
          {coverIsVideo ? (
            <video
              src={coverUrl}
              muted
              playsInline
              preload="metadata"
              style={{ backgroundColor: cover?.avgColor || '#EFEDE8' }}
              className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
            />
          ) : (
            <img
              src={coverUrl}
              alt={product.name}
              width={cover?.width || product.imageWidth || 600}
              height={cover?.height || product.imageHeight || 750}
              loading="lazy"
              style={{ backgroundColor: cover?.avgColor || product.avgColor || '#EFEDE8' }}
              className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
            />
          )}
        </div>

        {/* Badges */}
        <div className="absolute top-2 left-2 right-2 flex flex-wrap gap-1.5 pr-11">
          <PromotedBadge listing={product} />
          {product.featured && (
            <span className="rounded bg-primary px-2 py-0.5 font-sans text-[10px] font-bold uppercase tracking-[0.12em] text-white">
              {t('itemCard.hit', 'Хіт')}
            </span>
          )}
          <span className={`rounded px-2 py-0.5 font-sans text-[9px] font-bold uppercase tracking-[0.08em] ${conditionColors[condition] || conditionColors.new}`}>
            {conditionLabels[condition] || conditionLabels.new}
          </span>
        </div>

        {hasVideo && (
          <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-full bg-dark/75 px-2 py-1 font-sans text-[10px] font-bold uppercase tracking-[0.08em] text-white backdrop-blur-sm">
            <svg width="9" height="9" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <polygon points="6,4 20,12 6,20" />
            </svg>
            {t('itemCard.video', 'Відео')}
          </span>
        )}

        {!inStock && (
          <span className="absolute inset-0 grid place-items-center bg-white/70">
            <span className="sold-badge-blink rounded-full border border-sold/40 bg-surface px-4 py-1.5 font-sans text-[12px] font-extrabold uppercase tracking-[0.14em] text-sold">
              {t('itemCard.outOfStock', 'Продано')}
            </span>
          </span>
        )}
      </Link>

      {/* Обране — серце на самому фото, у верхньому правому куті: його видно
          одразу, не треба доскролювати картку до ціни. */}
      <div className="absolute right-2 top-2 z-20 rounded-lg bg-surface/95 shadow-sm backdrop-blur-sm">
        <FavoriteButton
          productId={product.id}
          kind={product.kind || 'box'}
          product={product}
          size="sm"
        />
      </div>

      <div className="flex flex-1 flex-col p-3 sm:p-4">
        <Link to={`/product/${product.slug}`} className="focus:outline-none">
          <h3 className="line-clamp-2 font-sans text-sm font-semibold leading-snug text-text transition-colors duration-200 group-hover:text-primary sm:text-[15px]">
            {product.name}
          </h3>
        </Link>

        {sellerFeaturesEnabled && product.sellerName && (
          <Link
            to={product.sellerSlug ? `/seller/${product.sellerSlug}` : '/sellers'}
            className="mt-1 inline-flex max-w-full items-center gap-1 font-sans text-[11px] font-semibold text-text-muted transition-colors hover:text-primary"
          >
            <svg
              width="11"
              height="11"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className="shrink-0"
            >
              <path d="M3 9l1.5-5h15L21 9" />
              <path d="M4 9v11h16V9" />
              <path d="M9 20v-6h6v6" />
            </svg>
            <span className="truncate">{product.sellerName}</span>
          </Link>
        )}

        <p className="mt-1.5 flex items-center gap-1.5 font-sans text-[11px] font-medium uppercase tracking-[0.08em] text-text-muted">
          {product.country && <span className="truncate">{product.country}</span>}
          {product.country && <span className="text-line">•</span>}
          {inStock ? (
            <span className="stock-dot" aria-label={t('itemCard.inStock', 'В наявності')} />
          ) : (
            <span className="sold-blink sold-pill font-bold text-sold">
              {t('itemCard.preorder', 'Продано')}
            </span>
          )}
          {inStock && quantity > 1 && (
            <>
              <span className="text-line">•</span>
              <span className="text-text-muted">{quantity} шт.</span>
            </>
          )}
        </p>

        {/* Seller rating */}
        {product.sellerRating > 0 && (
          <div className="mt-1.5">
            <RatingStars rating={product.sellerRating} size="xs" showValue />
          </div>
        )}

        {freeDelivery ? (
          <p className="mt-1 flex w-full items-center gap-1 rounded-md bg-buy/5 px-1.5 py-1 font-sans text-[10px] font-semibold text-buy">
            <svg
              width="11"
              height="11"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className="shrink-0"
            >
              <rect x="1" y="3" width="15" height="13" rx="1" />
              <path d="M16 8h4l3 3v5h-7z" />
              <circle cx="5.5" cy="18.5" r="2.5" />
              <circle cx="18.5" cy="18.5" r="2.5" />
            </svg>
            <span className="truncate">
              {t('delivery.freeFromPalletsShort', 'Від 2 палет — безкоштовно')}
            </span>
          </p>
        ) : (
          delivery && (
            <p className="mt-1 flex items-start gap-1 font-sans text-[10px] leading-snug text-text-muted/70">
              <svg
                width="11"
                height="11"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className="mt-px shrink-0"
              >
                <rect x="1" y="3" width="15" height="13" rx="1" />
                <path d="M16 8h4l3 3v5h-7z" />
                <circle cx="5.5" cy="18.5" r="2.5" />
                <circle cx="18.5" cy="18.5" r="2.5" />
              </svg>
              <span className="line-clamp-2">{delivery}</span>
            </p>
          )
        )}

        <div className="mt-auto pt-3">
          <div>
            <PriceTag value={price} />
          </div>

          <button
            type="button"
            onClick={handleAdd}
            disabled={!inStock}
            className="mt-2.5 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-buy px-3 py-2.5 font-sans text-sm font-bold text-white transition-all duration-200 hover:bg-buy-dark active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-sold/10 disabled:text-sold"
          >
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="9" cy="21" r="1" />
              <circle cx="20" cy="21" r="1" />
              <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
            </svg>
            {inStock ? t('itemCard.buy', 'Купити') : t('itemCard.outOfStock', 'Продано')}
          </button>
        </div>
      </div>
    </article>
  )
}