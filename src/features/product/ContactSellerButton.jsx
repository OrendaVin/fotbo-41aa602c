import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../store/authStore.jsx'
import { openListingConversation, openSellerConversation } from '../../services/chatApi.js'
import { chatPath } from '../../lib/sellerContact.js'
import { cn } from '../../lib/cn.js'

// ── «Написати продавцю» ────────────────────────────────────────────────────
//
// The ONE button that opens the site's internal chat, used by the product page,
// the seller card and the catalog cards. It calls the single door of the chat
// API and then lands the buyer INSIDE the thread — never back on the page they
// came from, which was the whole complaint: «нажимаю — и ничего не происходит».
//
// The thread is identified by the LISTING (`openListingConversation`), not by
// «this shop + this buyer». The server resolves the seller from the ad itself
// and returns the existing thread for (seller · buyer · listing) or creates
// exactly one — so pressing the button twice never makes a second conversation,
// and asking about a second ad of the same shop opens a second, correct thread.
//
// A guest is sent to the sign-in form first: a thread always belongs to an
// account, otherwise the seller would not know who they are talking to.
// `guestPath` lets a card send that guest to the ad itself (read it, then sign
// in from there) instead of straight to the form.

const VARIANT_CLASS = {
  // The green purchase-family action — «написати» is the main action on a listing.
  primary:
    'bg-buy text-white hover:bg-buy-dark focus-visible:ring-buy/40',
  // The quiet twin, for a card or a panel where «Купити» is already the green one.
  soft: 'border border-buy/40 bg-buy/10 text-buy hover:bg-buy/15 focus-visible:ring-buy/30',
  // A hairline button — used where the block already has its own primary action.
  quiet:
    'border border-line bg-surface text-text hover:border-primary/50 hover:text-primary focus-visible:ring-primary/30',
}

const SIZE_CLASS = {
  sm: 'px-3 py-2 font-sans text-[12px]',
  md: 'px-3.5 py-2.5 font-sans text-[13px]',
  lg: 'px-4 py-3 font-sans text-sm',
}

function ChatIcon({ size = 15 }) {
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
      <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
    </svg>
  )
}

export default function ContactSellerButton({
  listingId = '',
  sellerId = '',
  label = 'Написати продавцю',
  busyLabel = 'Відкриваємо чат…',
  variant = 'primary',
  size = 'md',
  className = '',
  guestPath = '',
  onOpened,
}) {
  const navigate = useNavigate()
  const location = useLocation()
  const { user } = useAuth()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const handleClick = async () => {
    setError('')
    // A guest signs in first; the account is what the thread is bound to.
    // `?next=` brings them straight BACK to this listing afterwards (LoginPage
    // accepts an internal path only), so the action they started is not lost.
    if (!user) {
      const back = `${location.pathname}${location.search || ''}`
      navigate(guestPath || `/login?next=${encodeURIComponent(back)}`)
      return
    }
    setBusy(true)
    try {
      // The listing decides the seller, the thread and the history. Only a
      // thread started from a shop's own page (no listing at all) goes through
      // the shop door — the two never mix, so an ad's thread is never relabelled.
      const conversation = listingId
        ? await openListingConversation({ listingId })
        : await openSellerConversation({ sellerId })
      onOpened?.(conversation)
      navigate(chatPath(conversation))
    } catch (err) {
      setError(err?.message || 'Не вдалося відкрити чат. Спробуйте ще раз.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className={cn('flex min-w-0 flex-col gap-1.5', className)}>
      <button
        type="button"
        onClick={handleClick}
        disabled={busy}
        aria-busy={busy || undefined}
        className={cn(
          'inline-flex w-full items-center justify-center gap-2 rounded-lg font-bold transition-all duration-200 focus:outline-none focus-visible:ring-2 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60',
          VARIANT_CLASS[variant] || VARIANT_CLASS.primary,
          SIZE_CLASS[size] || SIZE_CLASS.md
        )}
      >
        <ChatIcon size={size === 'lg' ? 17 : 15} />
        <span className="truncate">{busy ? busyLabel : label}</span>
      </button>

      {error && (
        <p
          role="alert"
          className="rounded-lg border border-danger/30 bg-danger/[0.06] px-2.5 py-1.5 font-sans text-[11.5px] font-medium leading-snug text-danger"
        >
          {error}
        </p>
      )}
    </div>
  )
}
