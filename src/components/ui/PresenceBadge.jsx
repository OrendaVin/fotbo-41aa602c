import { useEffect, useState } from 'react'
import { formatDateTimeUk, isOnlineNow, relativeTimeUk } from '../../lib/format.js'

// «На сайті» / «Був(ла) 5 хв тому» — one badge, used everywhere the owner looks
// at a person: the buyers list, the buyer screen, the sellers queue and the
// seller screen. Same shape in all four places, so presence reads at a glance.
//
// The badge re-renders itself every 20 seconds and recomputes the state from
// `lastSeenAt`, so someone who closes the tab turns grey without a page reload.
// The exact moment is always in the tooltip, and optionally next to the label.

const TICK_MS = 20_000

export default function PresenceBadge({
  lastSeenAt,
  isOnline,
  size = 'sm',
  showExact = false,
  className = '',
}) {
  const [, setTick] = useState(0)

  useEffect(() => {
    const timer = setInterval(() => setTick((value) => value + 1), TICK_MS)
    return () => clearInterval(timer)
  }, [])

  const online = isOnlineNow({ lastSeenAt, isOnline })
  const seen = Boolean(lastSeenAt)
  const label = online ? 'На сайті' : seen ? `Був(ла) ${relativeTimeUk(lastSeenAt)}` : 'Ще не заходив(ла)'

  const sizing = size === 'md' ? 'px-3 py-1.5 text-xs' : 'px-2.5 py-1 text-[11px]'
  const tone = online
    ? 'border-buy/30 bg-buy/10 text-buy'
    : seen
      ? 'border-line bg-text-muted/5 text-text-muted'
      : 'border-line bg-transparent text-text-muted/70'

  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border font-semibold ${sizing} ${tone} ${className}`}
      title={seen ? `Останній раз на сайті: ${formatDateTimeUk(lastSeenAt)}` : 'Ще жодного разу не заходив(ла) на сайт'}
    >
      <span className="relative flex h-2 w-2 shrink-0">
        {online ? (
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-buy opacity-70" />
        ) : null}
        <span
          className={`relative inline-flex h-2 w-2 rounded-full ${online ? 'bg-buy' : seen ? 'bg-text-muted/50' : 'bg-text-muted/30'}`}
        />
      </span>
      {label}
      {showExact && seen ? (
        <span className="font-normal text-text-muted/80">· {formatDateTimeUk(lastSeenAt)}</span>
      ) : null}
    </span>
  )
}
