import { Link } from 'react-router-dom'
import RatingStars from '../../components/ui/RatingStars.jsx'
import PresenceAvatar, { PresenceLine } from '../../components/ui/PresenceAvatar.jsx'

// One shop in the sellers directory — a flat white panel with a hairline border,
// exactly like a product tile, so the marketplace reads as the same shop.
//
// Shape (db.json → sellers):
// { id, name, slug, phone, city, description, avatarUrl, rating, reviewsCount, productsCount }
// `rank` is passed by the top-sellers strip to print a 1–3 position number.
export default function SellerCard({ seller, rank = null }) {
  const rating = Number(seller.rating) || 0
  const reviews = Number(seller.reviewsCount) || 0
  const products = Number(seller.productsCount) || 0

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-xl border border-line bg-surface transition-all duration-200 hover:border-primary/40 hover:shadow-lg hover:shadow-primary/5">
      <div className="flex items-start gap-3 p-4">
        {/* Shop mark — the avatar with a green dot while the shop is on the site */}
        <Link
          to={`/seller/${seller.slug}`}
          className="shrink-0 rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
          aria-label={seller.name}
        >
          <PresenceAvatar
            name={seller.name}
            avatarUrl={seller.avatarUrl}
            lastSeenAt={seller.lastSeenAt}
            isOnline={seller.isOnline}
            size="lg"
          />
        </Link>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <Link to={`/seller/${seller.slug}`} className="min-w-0 focus:outline-none">
              <h3 className="truncate font-sans text-[15px] font-bold leading-snug text-text transition-colors duration-200 group-hover:text-primary">
                {seller.name}
              </h3>
            </Link>
            {rank != null && (
              <span className="flex-shrink-0 rounded bg-primary/10 px-1.5 py-0.5 font-sans text-[10px] font-extrabold uppercase tracking-[0.1em] text-primary">
                №{rank}
              </span>
            )}
          </div>

          <PresenceLine
            lastSeenAt={seller.lastSeenAt}
            isOnline={seller.isOnline}
            className="mt-1"
          />

          <p className="mt-1 flex items-center gap-1.5 font-sans text-[11px] font-medium uppercase tracking-[0.08em] text-text-muted">
            {seller.city && <span className="truncate">{seller.city}</span>}
            {seller.city && <span className="text-line">•</span>}
            <span className="flex-shrink-0">
              {products} {products === 1 ? 'товар' : products < 5 ? 'товари' : 'товарів'}
            </span>
          </p>

          <div className="mt-2 flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-buy/25 bg-buy/8 px-2 py-0.5">
              <RatingStars rating={rating} size="xs" />
              <span className="font-sans text-[11px] font-extrabold tabular-nums text-buy">
                {rating > 0 ? rating.toFixed(1) : '—'}
              </span>
            </span>
            <span className="font-sans text-[11px] text-text-muted">
              {reviews === 0 ? 'ще без відгуків' : `${reviews} відгук${reviews === 1 ? '' : reviews < 5 ? 'и' : 'ів'}`}
            </span>
          </div>
        </div>
      </div>

      {seller.description && (
        <p className="line-clamp-2 px-4 font-sans text-[13px] leading-relaxed text-text-muted">
          {seller.description}
        </p>
      )}

      <div className="mt-auto flex items-center justify-between gap-2 border-t border-line px-4 py-3">
        {seller.phone ? (
          <a
            href={`tel:${String(seller.phone).replace(/[^\d+]/g, '')}`}
            className="font-mono text-[12px] font-semibold tracking-tight text-text transition-colors duration-200 hover:text-primary"
            title="Зателефонувати продавцю"
          >
            {seller.phone}
          </a>
        ) : (
          <span className="font-sans text-[12px] text-text-muted">Телефон у профілі</span>
        )}

        <Link
          to={`/seller/${seller.slug}`}
          className="inline-flex flex-shrink-0 items-center gap-1 rounded-lg border border-line px-2.5 py-1.5 font-sans text-[12px] font-bold text-text transition-all duration-200 hover:border-primary/50 hover:text-primary active:scale-[0.98]"
        >
          Магазин
          <svg
            width="12"
            height="12"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </Link>
      </div>
    </article>
  )
}
