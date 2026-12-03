// The one price mark used across the shop: a deep-navy amount followed by a
// matching navy ₴ sign (see .price-mark in src/index.css).
// Sizes: sm (cart lines), md (product cards), lg (product page headline).
const SIZES = {
  sm: 'text-base',
  md: 'text-lg sm:text-xl',
  lg: 'text-3xl sm:text-4xl',
}

export default function PriceTag({ value, size = 'md', className = '' }) {
  const amount = Number(value) || 0

  return (
    <span
      className={`inline-flex items-baseline gap-1.5 font-sans font-extrabold leading-none tabular-nums text-price ${
        SIZES[size] || SIZES.md
      } ${className}`}
    >
      {amount.toLocaleString('uk-UA')}
      <span className="price-mark" aria-hidden="true">
        <span>₴</span>
      </span>
      <span className="sr-only">₴</span>
    </span>
  )
}
