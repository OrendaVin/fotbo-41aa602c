import { useEffect, useState } from 'react'
import { initialsOf, lastSeenLabel, lastSeenTitle, presenceState } from '../../lib/lastSeen.js'

// The face of a person, with their presence on it.
//
// A round avatar with a paper-coloured ring and a status dot in the bottom-right
// corner: GREEN with a soft pulsing glow while the person is on the site, RED
// when they are not, and a quiet grey dot for someone who has never signed in.
// The same component is used for buyers and for shops, on the site and in the
// owner's panel, so presence reads identically everywhere.
//
// It re-renders itself every 20 seconds and recomputes the state from
// `lastSeenAt`, so a closed tab turns red without a page reload.

const TICK_MS = 20_000

const SIZES = {
  xs: { box: 'h-8 w-8', text: 'text-[11px]', dot: 'h-2.5 w-2.5', ring: 'ring-2' },
  sm: { box: 'h-10 w-10', text: 'text-xs', dot: 'h-3 w-3', ring: 'ring-2' },
  md: { box: 'h-12 w-12', text: 'text-sm', dot: 'h-3.5 w-3.5', ring: 'ring-2' },
  lg: { box: 'h-16 w-16', text: 'text-lg', dot: 'h-4 w-4', ring: 'ring-[3px]' },
  xl: { box: 'h-24 w-24', text: 'text-2xl', dot: 'h-5 w-5', ring: 'ring-4' },
}

export default function PresenceAvatar({
  name,
  avatarUrl,
  lastSeenAt,
  isOnline,
  size = 'md',
  className = '',
  ringClassName = 'ring-surface',
  title,
}) {
  const [, setTick] = useState(0)

  useEffect(() => {
    const timer = setInterval(() => setTick((value) => value + 1), TICK_MS)
    return () => clearInterval(timer)
  }, [])

  const person = { name, lastSeenAt, isOnline }
  const state = presenceState(person)
  const sizing = SIZES[size] || SIZES.md

  const dotTone =
    state === 'online'
      ? 'bg-buy shadow-[0_0_0_2px_rgba(27,107,74,0.25),0_0_10px_2px_rgba(27,107,74,0.55)]'
      : state === 'offline'
        ? 'bg-sold shadow-[0_0_0_2px_rgba(198,40,40,0.18)]'
        : 'bg-text-muted/40'

  return (
    <span
      className={`relative inline-flex shrink-0 ${sizing.box} ${className}`}
      title={title || `${name || 'Користувач'} · ${lastSeenLabel(person)}`}
    >
      <span
        className={`grid h-full w-full place-items-center overflow-hidden rounded-full bg-bg ${sizing.ring} ${ringClassName}`}
      >
        {avatarUrl ? (
          <img
            src={avatarUrl}
            alt={name ? `Фото: ${name}` : 'Аватар'}
            loading="lazy"
            className="h-full w-full object-cover"
          />
        ) : (
          <span className={`font-serif font-extrabold text-text-muted ${sizing.text}`}>{initialsOf(name)}</span>
        )}
      </span>

      <span
        className={`absolute -bottom-0.5 -right-0.5 flex items-center justify-center rounded-full ${sizing.dot}`}
        aria-hidden="true"
      >
        {state === 'online' ? (
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-buy opacity-60" />
        ) : null}
        <span className={`relative inline-flex h-full w-full rounded-full border-2 border-surface ${dotTone}`} />
      </span>

      <span className="sr-only">{lastSeenLabel(person)}</span>
    </span>
  )
}

/** «На сайті» / «Був(ла) 5 хв тому» — the line that sits under a name. */
export function PresenceLine({ lastSeenAt, isOnline, className = '', withDot = true }) {
  const [, setTick] = useState(0)

  useEffect(() => {
    const timer = setInterval(() => setTick((value) => value + 1), TICK_MS)
    return () => clearInterval(timer)
  }, [])

  const person = { lastSeenAt, isOnline }
  const state = presenceState(person)
  const tone =
    state === 'online' ? 'text-buy' : state === 'offline' ? 'text-text-muted' : 'text-text-muted/70'

  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-semibold ${tone} ${className}`}
      title={lastSeenTitle(person)}
    >
      {withDot ? (
        <span
          className={`inline-block h-1.5 w-1.5 shrink-0 rounded-full ${
            state === 'online' ? 'bg-buy' : state === 'offline' ? 'bg-sold' : 'bg-text-muted/40'
          }`}
        />
      ) : null}
      {lastSeenLabel(person)}
    </span>
  )
}
