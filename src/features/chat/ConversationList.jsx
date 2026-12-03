import { Link } from 'react-router-dom'
import PresenceAvatar, { PresenceLine } from '../../components/ui/PresenceAvatar.jsx'
import { listingLabel } from './listingRef.js'

// ── The left rail of the chat: every dialogue of one account ───────────────
//
// A buyer sees the shops they wrote to, a seller sees the buyers who wrote to
// them — the server marks each row with `viewerRole`, so the same list serves
// both sides and nobody needs two components. Unread counters come from the
// server too (it knows which side read what).
//
// Every row answers four questions in four tight lines, nothing more:
//   who · when · the ad this dialogue is about · the last line, unread first.
// The ad is on the row because a shop can be asked about three different items;
// without it the list is a column of identical shop names.

function formatStamp(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const now = new Date()
  const sameDay =
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear()
  if (sameDay) {
    return date.toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' })
  }
  return date.toLocaleDateString('uk-UA', { day: '2-digit', month: '2-digit' })
}

export default function ConversationList({ conversations, activeId, loading, onSelect }) {
  if (loading) {
    return (
      <div className="divide-y divide-line">
        {[0, 1, 2].map((row) => (
          <div key={row} className="animate-pulse p-3">
            <div className="h-3.5 w-2/3 rounded bg-bg" />
            <div className="mt-2 h-3 w-full rounded bg-bg" />
          </div>
        ))}
      </div>
    )
  }

  if (!conversations.length) {
    return (
      <div className="px-4 py-6 text-center">
        <p className="font-sans text-[12.5px] font-semibold text-text">Діалогів ще немає</p>
        <p className="mt-1 font-sans text-[11.5px] leading-snug text-text-muted">
          Відкрийте оголошення і натисніть «Написати продавцю» — листування
          з’явиться тут.
        </p>
        <Link
          to="/sellers"
          className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 font-sans text-[11.5px] font-semibold text-text transition-colors duration-200 hover:border-primary/50 hover:text-primary"
        >
          До магазинів
        </Link>
      </div>
    )
  }

  return (
    <ul className="divide-y divide-line">
      {conversations.map((row) => {
        const asSeller = row.viewerRole === 'seller'
        const title = asSeller ? row.buyerName || 'Покупець' : row.sellerName || 'Магазин'
        const counterpartAvatar = asSeller ? row.buyerAvatarUrl : row.sellerAvatarUrl
        const counterpartLastSeen = asSeller ? row.buyerLastSeenAt : row.sellerLastSeenAt
        const unread = Number(row.unread) || 0
        const active = String(row.id) === String(activeId)
        const ad = listingLabel(row.listing)

        const rowClass = `flex w-full items-start gap-2.5 px-3 py-2.5 text-left transition-colors duration-200 ${
          active ? 'bg-primary/[0.07]' : 'hover:bg-bg'
        }`

        const inner = (
          <>
            <PresenceAvatar
              name={title}
              avatarUrl={counterpartAvatar}
              lastSeenAt={counterpartLastSeen}
              size="sm"
            />

            <span className="min-w-0 flex-1">
              <span className="flex items-baseline justify-between gap-2">
                <span className="truncate font-sans text-[12.5px] font-semibold text-text">
                  {title}
                </span>
                <span className="shrink-0 font-sans text-[9.5px] tabular-nums text-text-muted">
                  {formatStamp(row.lastMessageAt || row.createdAt)}
                </span>
              </span>

              <PresenceLine lastSeenAt={counterpartLastSeen} className="text-[10px]" />

              {/* The ad this dialogue is about — one truncated line, no extra card. */}
              {ad && (
                <span className="mt-[1px] flex items-center gap-1 font-sans text-[10px] leading-snug text-text-muted">
                  <span aria-hidden="true" className="shrink-0 text-text-muted/60">
                    ▧
                  </span>
                  <span className="truncate">{ad}</span>
                </span>
              )}

              <span className="mt-0.5 flex items-center justify-between gap-2">
                <span className="truncate font-sans text-[11.5px] leading-snug text-text-muted">
                  {row.lastMessageText || 'Повідомлень ще немає'}
                </span>
                {unread > 0 && (
                  <span className="shrink-0 rounded-full bg-primary px-1.5 py-[1px] font-sans text-[9.5px] font-extrabold tabular-nums text-white">
                    {unread}
                  </span>
                )}
              </span>

              <span className="mt-0.5 block font-sans text-[9px] font-bold uppercase tracking-[0.12em] text-text-muted/70">
                {asSeller ? 'ви — продавець' : 'ви — покупець'}
              </span>
            </span>
          </>
        )

        return (
          <li key={row.id}>
            {onSelect ? (
              <button
                type="button"
                onClick={() => onSelect(row.id)}
                aria-current={active ? 'true' : undefined}
                className={rowClass}
              >
                {inner}
              </button>
            ) : (
              <Link
                to={`/messages/${row.id}`}
                aria-current={active ? 'true' : undefined}
                className={rowClass}
              >
                {inner}
              </Link>
            )}
          </li>
        )
      })}
    </ul>
  )
}
