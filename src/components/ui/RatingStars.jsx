// RatingStars — a five-star row with a fractional fill.
//
// Used wherever a shop's rating is shown: the sellers directory, the top-sellers
// strip, the seller profile header and every review. The stars are drawn twice —
// a muted base row and a green row clipped to the rating width — so 4.7 reads as
// four full stars and most of the fifth, without half-star artwork.
//
// Presentational only: it never changes a rating. The review form draws its own
// clickable stars.
const SIZES = { xs: 11, sm: 13, md: 16, lg: 20 }

export default function RatingStars({
  rating = 0,
  size = 'md',
  showValue = false,
  count = null,
  className = '',
  label,
}) {
  const value = Math.max(0, Math.min(5, Number(rating) || 0))
  const percent = (value / 5) * 100
  const px = SIZES[size] || SIZES.md

  const star = (filled) => (
    <svg
      width={px}
      height={px}
      viewBox="0 0 24 24"
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="shrink-0"
    >
      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
    </svg>
  )

  const ariaLabel = label || `Рейтинг ${value.toFixed(1)} з 5`

  return (
    <span className={`inline-flex items-center gap-1.5 ${className}`}>
      <span className="relative inline-flex" role="img" aria-label={ariaLabel} title={ariaLabel}>
        <span className="inline-flex gap-0.5 text-line">
          {[0, 1, 2, 3, 4].map((i) => (
            <span key={i}>{star(false)}</span>
          ))}
        </span>
        <span
          className="absolute inset-0 inline-flex gap-0.5 overflow-hidden text-buy"
          style={{ width: `${percent}%` }}
          aria-hidden="true"
        >
          {[0, 1, 2, 3, 4].map((i) => (
            <span key={i} className="shrink-0">
              {star(true)}
            </span>
          ))}
        </span>
      </span>

      {showValue && (
        <span className="font-sans text-xs font-bold tabular-nums text-text">
          {value.toFixed(1)}
        </span>
      )}

      {count != null && (
        <span className="font-sans text-xs text-text-muted">
          {count === 0 ? 'без відгуків' : `(${count})`}
        </span>
      )}
    </span>
  )
}
