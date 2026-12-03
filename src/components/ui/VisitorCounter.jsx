import { useEffect, useState } from 'react'
import { pingVisit } from '../../services/visitsApi.js'

// «Сьогодні на сайті: N» — the visitor counter in the footer.
//
// The number is the server's, not a decoration: every page load registers the
// visit and the answer is how many distinct people have been here since
// midnight. A repeat visitor counts once, so refreshing the page does not
// inflate it. While the answer is on its way the widget shows a dash instead of
// a made-up figure.

export default function VisitorCounter({ label = 'Сьогодні на сайті' }) {
  const [count, setCount] = useState(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let alive = true
    pingVisit()
      .then((data) => {
        if (alive && Number.isFinite(Number(data?.count))) setCount(Number(data.count))
      })
      .catch(() => {
        if (alive) setFailed(true)
      })
    return () => {
      alive = false
    }
  }, [])

  // A counter that cannot be read is worse than no counter — the footer simply
  // keeps its other rows.
  if (failed) return null

  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5">
      <span className="relative flex h-2 w-2" aria-hidden="true">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-buy/70" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-buy" />
      </span>
      <span className="font-sans text-xs text-white/60">{label}</span>
      <span className="font-sans text-xs font-bold tabular-nums text-white">
        {count === null ? '—' : count}
      </span>
    </span>
  )
}
