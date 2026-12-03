import { useEffect, useState } from 'react'
import { cn } from '../../lib/cn.js'

// ── «Показати телефон» ─────────────────────────────────────────────────────
//
// The number is never printed on the page by itself: the listing can be read by
// anyone, an open number is collected by parsers within hours. One tap opens it,
// a second one hides it again — and the number is only offered at all when the
// seller allowed it (`contactOf` → `canRevealPhone` in src/lib/chatIdentity.js).
//
// A seller with no number, or one who hid it, still gets the chat: this button
// renders NOTHING in that case, and the contact block keeps its «Написати
// продавцю» action instead of a disabled phone button.
//
// Sizes follow the two button heights of the system: `lg` (py-3, the height of
// the primary action on a product page) and `md` (py-2.5, the height used in
// cards and panels). Hairline border, no shadow, no new hue.

const SIZE_CLASS = {
  md: 'px-3.5 py-2.5 text-[13px]',
  lg: 'px-4 py-3 text-sm',
}

function PhoneIcon({ size = 15 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="shrink-0"
    >
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.9.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z" />
    </svg>
  )
}

export default function PhoneReveal({
  phone = '',
  telHref = '',
  size = 'lg',
  className = '',
  label = 'Показати телефон',
}) {
  const [shown, setShown] = useState(false)

  // A different listing (or a different seller) closes the number again — the
  // page component is reused between listings, and an old number must not stay
  // on screen under a new ad.
  useEffect(() => {
    setShown(false)
  }, [phone])

  // Hidden or absent → no button at all. The chat is the channel that remains.
  if (!phone) return null

  const sizeClass = SIZE_CLASS[size] || SIZE_CLASS.lg

  if (shown) {
    return (
      <div className={cn('flex min-w-0 items-stretch gap-2', className)}>
        <a
          href={telHref || undefined}
          className={cn(
            'inline-flex min-w-0 flex-1 items-center justify-center gap-2 rounded-lg border border-primary/40 bg-primary/[0.07] font-sans font-bold tabular-nums text-primary transition-colors duration-200 hover:bg-primary/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 active:scale-[0.98]',
            sizeClass
          )}
        >
          <PhoneIcon />
          <span className="truncate">{phone}</span>
        </a>
        <button
          type="button"
          onClick={() => setShown(false)}
          aria-expanded="true"
          className={cn(
            'shrink-0 rounded-lg border border-line bg-surface font-sans font-semibold text-text-muted transition-colors duration-200 hover:border-primary/40 hover:text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40',
            size === 'md' ? 'px-3 py-2.5 text-[12px]' : 'px-3 py-3 text-[12px]'
          )}
        >
          Сховати
        </button>
      </div>
    )
  }

  return (
    <button
      type="button"
      onClick={() => setShown(true)}
      aria-expanded="false"
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-lg border border-line bg-surface font-sans font-bold text-text transition-colors duration-200 hover:border-primary/50 hover:text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 active:scale-[0.98]',
        sizeClass,
        className
      )}
    >
      <PhoneIcon />
      {label}
    </button>
  )
}
