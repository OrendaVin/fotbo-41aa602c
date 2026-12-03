import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { listSellerReviews } from '../../services/sellersApi.js'
import { useAuth } from '../../store/authStore.jsx'
import RatingStars from '../../components/ui/RatingStars.jsx'

// «Відгуки та рейтинг» — репутація акаунта і реальні відгуки покупців про магазин.

function formatDate(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('uk-UA', { day: 'numeric', month: 'long', year: 'numeric' })
}

export default function AccountReviewsPanel() {
  const { user, seller, sellerStatus } = useAuth()
  const [reviews, setReviews] = useState([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!seller?.id) {
      setReviews([])
      return
    }
    let active = true
    setLoading(true)
    listSellerReviews(seller.id)
      .then((rows) => {
        if (active) setReviews(Array.isArray(rows) ? rows : [])
      })
      .catch(() => {
        if (active) setReviews([])
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [seller?.id])

  const hasSellerRating = Boolean(seller && Number(seller.rating) > 0)
  const displayRating = hasSellerRating
    ? Number(seller.rating)
    : Number(user?.rating) || 0
  const reviewCount = seller ? reviews.length || Number(seller.reviewsCount) || 0 : 0
  const positiveCount = reviews.filter((r) => Number(r.rating) >= 4).length
  const positiveShare =
    reviews.length > 0
      ? Math.round((positiveCount / reviews.length) * 100)
      : displayRating > 0
        ? Math.min(100, Math.round((displayRating / 5) * 100))
        : 0

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-serif text-2xl font-extrabold tracking-tight text-text">
          Відгуки та рейтинг
        </h2>
        <p className="mt-1 font-sans text-sm text-text-muted">
          Репутація допомагає іншим користувачам довіряти вам під час угод.
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Rating summary */}
        <div className="rounded-2xl border border-line bg-surface p-6 shadow-sm">
          <p className="font-sans text-[11px] font-bold uppercase tracking-[0.14em] text-text-muted">
            {seller ? 'Рейтинг магазину' : 'Мій рейтинг'}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <span className="font-serif text-4xl font-extrabold tabular-nums text-text">
              {displayRating > 0 ? displayRating.toFixed(1).replace('.', ',') : '—'}
            </span>
            <RatingStars value={displayRating} size={20} />
          </div>
          <p className="mt-2 font-sans text-sm text-text-muted">
            {seller
              ? `${reviewCount} ${reviewCount === 1 ? 'відгук' : reviewCount >= 2 && reviewCount <= 4 ? 'відгуки' : 'відгуків'} від покупців`
              : displayRating > 0
                ? 'Оцінка покупця за успішними замовленнями'
                : 'Оцінка з’явиться після першого виконаного замовлення або відкриття магазину.'}
          </p>

          <div className="mt-5">
            <div className="flex items-center justify-between font-sans text-xs font-semibold text-text-muted">
              <span>Позитивні оцінки</span>
              <span className="tabular-nums text-text">{positiveShare}%</span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-bg">
              <div
                className="h-full rounded-full bg-buy transition-all duration-500"
                style={{ width: `${positiveShare}%` }}
              />
            </div>
          </div>

          {seller?.slug && sellerStatus === 'approved' && (
            <div className="mt-5 border-t border-line pt-4">
              <Link
                to={`/seller/${seller.slug}`}
                className="inline-flex items-center gap-2 rounded-xl border border-line bg-bg px-4 py-2 font-sans text-xs font-semibold text-text transition-colors hover:border-primary/50 hover:text-primary"
              >
                Публічна сторінка магазину →
              </Link>
            </div>
          )}
        </div>

        {/* Latest review or buyer info */}
        <div className="rounded-2xl border border-line bg-surface p-6 shadow-sm">
          <p className="font-sans text-[11px] font-bold uppercase tracking-[0.14em] text-text-muted">
            Останній відгук
          </p>

          {loading ? (
            <div className="mt-4 h-28 animate-pulse rounded-xl bg-bg" />
          ) : reviews.length > 0 ? (
            <div className="mt-4">
              <div className="flex items-center justify-between gap-2">
                <p className="font-sans text-base font-bold text-text">
                  {reviews[0].buyerName || 'Покупець'}
                </p>
                <span className="font-sans text-xs text-text-muted">
                  {formatDate(reviews[0].createdAt)}
                </span>
              </div>
              <div className="mt-1">
                <RatingStars value={Number(reviews[0].rating) || 5} size={15} />
              </div>
              <p className="mt-3 rounded-xl border border-line bg-bg/60 p-4 font-sans text-sm leading-relaxed text-text">
                «{reviews[0].text}»
              </p>
            </div>
          ) : (
            <div className="mt-4 rounded-xl border border-dashed border-line bg-bg/50 p-5">
              <p className="font-sans text-sm font-semibold text-text">Відгуків ще немає</p>
              <p className="mt-1 font-sans text-[13px] leading-relaxed text-text-muted">
                {seller
                  ? 'Після замовлення покупці можуть оцінити роботу вашого магазину та залишити відгук.'
                  : 'Відкрийте магазин, щоб продавати товари та збирати відгуки від покупців.'}
              </p>
              {!seller && (
                <Link
                  to="/seller/register"
                  className="mt-4 inline-flex items-center gap-2 rounded-xl bg-buy px-4 py-2 font-sans text-xs font-bold text-white transition-all hover:bg-buy-dark"
                >
                  Стати продавцем
                </Link>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Full list of reviews */}
      {reviews.length > 1 && (
        <div className="rounded-2xl border border-line bg-surface p-5 shadow-sm sm:p-6">
          <h3 className="font-serif text-lg font-extrabold text-text">
            Усі відгуки ({reviews.length})
          </h3>
          <ul className="mt-4 divide-y divide-line">
            {reviews.map((review) => (
              <li key={review.id} className="py-4 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <span className="font-sans text-sm font-bold text-text">
                      {review.buyerName || 'Покупець'}
                    </span>
                    <RatingStars value={Number(review.rating) || 5} size={14} />
                  </div>
                  <span className="font-sans text-xs text-text-muted">
                    {formatDate(review.createdAt)}
                  </span>
                </div>
                {review.text && (
                  <p className="mt-2 font-sans text-sm leading-relaxed text-text-muted">
                    {review.text}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
