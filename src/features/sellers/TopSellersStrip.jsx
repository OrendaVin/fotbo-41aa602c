import { Link } from 'react-router-dom'
import RatingStars from '../../components/ui/RatingStars.jsx'
import PresenceAvatar, { PresenceLine } from '../../components/ui/PresenceAvatar.jsx'
import { useAuthSettings } from '../../store/authSettings.jsx'

// «Топ продавців» — the short leaderboard above the sellers directory.
//
// Ranking is honest and simple: the highest rating first, and when two shops
// share a rating the one with more reviews wins (a 5.0 from twelve buyers means
// more than a 5.0 from one). Shops without a single review are left out — there
// is nothing to rank them by yet.
//
// The strip scrolls sideways on a phone and lays out as a row of compact panels
// on a desktop, so it never pushes the directory itself below the fold.
export default function TopSellersStrip({ sellers = [], limit = 5, title = '' }) {
  // Shops, ratings and reviews are part of the marketplace. When the owner
  // switches it off, the leaderboard disappears with it — wherever it is used.
  const { sellerFeaturesEnabled } = useAuthSettings()

  const ranked = [...sellers]
    .filter((seller) => (Number(seller.rating) || 0) > 0)
    .sort(
      (a, b) =>
        (Number(b.rating) || 0) - (Number(a.rating) || 0) ||
        (Number(b.reviewsCount) || 0) - (Number(a.reviewsCount) || 0)
    )
    .slice(0, limit)

  if (!sellerFeaturesEnabled || ranked.length === 0) return null

  return (
    <section className="border-b border-line bg-surface/60">
      <div className="page-col py-5">
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1.5">
          <div className="min-w-0">
            <p className="font-sans text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
              Рейтинг покупців
            </p>
            <h2 className="mt-1 font-display text-[1rem] font-extrabold uppercase leading-tight tracking-[-0.015em] text-text sm:text-[1.12rem]">
              {title || 'Топ продавців'}
            </h2>
          </div>
          <div className="flex min-w-0 flex-col items-end gap-1">
            <Link
              to="/sellers"
              className="inline-flex items-center gap-1 pb-0.5 font-sans text-[11px] font-bold uppercase tracking-[0.1em] text-primary transition-colors duration-200 hover:text-text"
            >
              Усі продавці
              <svg
                width="13"
                height="13"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M5 12h14" />
                <path d="M13 6l6 6-6 6" />
              </svg>
            </Link>
            <p className="hidden max-w-xs text-right font-sans text-[11.5px] leading-snug text-text-muted sm:block">
              Місце в рейтингу визначають оцінки та кількість відгуків покупців
            </p>
          </div>
        </div>

        <ol className="no-scrollbar -mx-4 mt-3 flex snap-x snap-mandatory gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-5">
          {ranked.map((seller, index) => (
            <li
              key={seller.id}
              className="w-[84%] max-w-[260px] flex-shrink-0 snap-start sm:w-auto sm:max-w-none"
            >
              <Link
                to={`/seller/${seller.slug}`}
                className="group flex h-full items-center gap-2.5 rounded-xl border border-line bg-surface p-2.5 transition-all duration-200 hover:border-primary/40 hover:shadow-sm hover:shadow-primary/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
              >
                <span className="relative shrink-0">
                  <PresenceAvatar
                    name={seller.name}
                    avatarUrl={seller.avatarUrl}
                    lastSeenAt={seller.lastSeenAt}
                    isOnline={seller.isOnline}
                    size="sm"
                  />
                  <span className="absolute -left-1 -top-1 grid h-5 w-5 place-items-center rounded-full bg-primary font-sans text-[10px] font-extrabold text-white shadow-sm">
                    {index + 1}
                  </span>
                </span>

                <span className="min-w-0 flex-1">
                  <span className="block truncate font-sans text-[13px] font-bold text-text transition-colors duration-200 group-hover:text-primary">
                    {seller.name}
                  </span>
                  <span className="mt-1 flex items-center gap-1.5">
                    <RatingStars rating={seller.rating} size="xs" />
                    <span className="font-sans text-[11px] font-extrabold tabular-nums text-buy">
                      {(Number(seller.rating) || 0).toFixed(1)}
                    </span>
                  </span>
                  <PresenceLine
                    lastSeenAt={seller.lastSeenAt}
                    isOnline={seller.isOnline}
                    className="mt-1 text-[11px]"
                  />
                  <span className="mt-0.5 block truncate font-sans text-[11px] text-text-muted">
                    {seller.city ? `${seller.city} · ` : ''}
                    {Number(seller.reviewsCount) || 0} відгук
                    {(Number(seller.reviewsCount) || 0) === 1
                      ? ''
                      : (Number(seller.reviewsCount) || 0) < 5
                        ? 'и'
                        : 'ів'}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
