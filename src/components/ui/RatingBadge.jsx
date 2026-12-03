// Rating badge — the visitor's rating (0–5) as stars plus the numeric value.
// Used on the personal account page and anywhere a rating needs to be shown.
// The stars are drawn twice: a muted base row and an accent row clipped to the
// rating width, so half stars render correctly without extra markup.
export default function RatingBadge({ rating = 0, size = 'md', showValue = true, label }) {
  const value = Math.max(0, Math.min(5, Number(rating) || 0))
  const percent = (value / 5) * 100

  const sizes = {
    sm: { star: 14, text: 'text-xs', gap: 'gap-1', pad: 'px-2.5 py-1' },
    md: { star: 18, text: 'text-sm', gap: 'gap-1.5', pad: 'px-3 py-1.5' },
    lg: { star: 24, text: 'text-base', gap: 'gap-2', pad: 'px-4 py-2' },
  }
  const s = sizes[size] || sizes.md

  const star = (filled) => (
    <svg
      width={s.star}
      height={s.star}
      viewBox="0 0 24 24"
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
    </svg>
  )

  return (
    <span
      className={`inline-flex items-center ${s.gap} ${s.pad} rounded-full bg-accent/10 border border-accent/30`}
      title={label || `${value.toFixed(1)} з 5`}
    >
      <span className="relative inline-flex" role="img" aria-label={label || `Рейтинг ${value.toFixed(1)} з 5`}>
        {/* Base (empty) stars */}
        <span className={`inline-flex ${s.gap} text-accent/25`}>
          {[0, 1, 2, 3, 4].map((i) => (
            <span key={i}>{star(false)}</span>
          ))}
        </span>
        {/* Filled overlay, clipped to the rating width */}
        <span
          className={`absolute inset-0 inline-flex ${s.gap} text-accent overflow-hidden`}
          style={{ width: `${percent}%` }}
        >
          {[0, 1, 2, 3, 4].map((i) => (
            <span key={i} className="shrink-0">
              {star(true)}
            </span>
          ))}
        </span>
      </span>
      {showValue && (
        <span className={`${s.text} font-bold text-accent tabular-nums`}>{value.toFixed(1)}</span>
      )}
    </span>
  )
}
