// ── What is on the site's three old advertising places — and for how long ───
//
// The layout wraps every page in two advertising areas: the narrow rails in the
// page gutters (`SideBanners`) and the wide strip above the footer
// (`BottomBanner`). Both read their banners here, and the request is cached at
// module level, so the two areas share ONE fetch per page load instead of
// hitting the API twice.
//
// TWO THINGS THIS HOOK NOW GETS RIGHT, BOTH OF THEM «ЧАС»:
//
//   1. THE PAID WINDOW IS RE-READ, NOT REMEMBERED. A banner that ended at
//      midnight used to stay in the answer until the visitor reloaded the page:
//      the list was read once, and only the card checked the clock — on a
//      re-render that might never come. Here the clock ticks once a minute while
//      anything is stored, and the shown list is derived from it, so a page left
//      open overnight drops the advert by itself and one scheduled for 09:00
//      appears at 09:00. With nothing stored there is no timer at all.
//
//   2. THE OWNER'S DECISION IS THE ONE THE PANEL USES. `isBannerLive` comes from
//      src/lib/bannerSchedule.js — the same rule the banner form, the list and
//      the server ask — so a draft, a paused or a withdrawn banner is never
//      drawn here either, and an unpaid row can no longer sneak onto the page.
//
// AND THE PAGE IT WAS SOLD FOR IS RESPECTED. These rows have always been
// site-wide (no page column at all), and a row with no page still runs
// everywhere — that is what the owners bought. But a row that DOES name a page
// or a kind of page is matched against the address in the bar by the same
// `bannerMatchesPage` the slot system uses, so the two advertising paths cannot
// disagree about which page a banner belongs to.
//
// NOTHING LIVE IS A VALID ANSWER: the rails and the strip then render nothing at
// all — no empty frame, no reserved height, no gap above the footer.

import { useEffect, useMemo, useState } from 'react'
import { listActiveBanners, groupBySlot } from '../services/bannersApi.js'
import { bannerMatchesPage, isBannerLive } from '../lib/bannerSchedule.js'
import { bannerPaymentVerdict } from '../lib/bannerPayment.js'
import { pageTargetOf } from '../lib/sitePages.js'

const EMPTY = { left: [], right: [], bottom: [] }

/** How often the paid windows of the stored banners are re-read. */
const TICK_MS = 60 * 1000

let pending = null

function load() {
  if (!pending) {
    pending = listActiveBanners().catch((error) => {
      // A failed request must not be cached forever — the next page load retries.
      pending = null
      throw error
    })
  }
  return pending
}

/** The address the visitor is on, as one string — '' when there is no browser. */
function addressNow() {
  if (typeof window === 'undefined' || !window?.location) return ''
  const { pathname = '/', search = '' } = window.location
  return `${pathname}${search}`
}

export default function useActiveBanners() {
  const [banners, setBanners] = useState([])
  const [loading, setLoading] = useState(true)
  const [now, setNow] = useState(() => Date.now())

  // Read during render, so a change of query on the same page (a catalogue
  // filter, a search) is noticed without a reload.
  const address = addressNow()
  const target = useMemo(() => (address ? pageTargetOf(address) : null), [address])

  useEffect(() => {
    let alive = true
    load()
      .then((rows) => {
        if (!alive) return
        setBanners(Array.isArray(rows) ? rows : [])
        setLoading(false)
      })
      .catch(() => {
        // No banners is a perfectly valid state — the slots simply stay empty.
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [])

  // The clock runs only while the shop actually holds advertising, so a site
  // with no banners pays nothing for this feature.
  useEffect(() => {
    if (!banners.length) return undefined
    const id = setInterval(() => setNow(Date.now()), TICK_MS)
    return () => clearInterval(id)
  }, [banners.length])

  const groups = useMemo(() => {
    const live = banners
      .filter((banner) => isBannerLive(banner, now))
      // Money is not assumed (part 7.5). These rows are the site's own rails, and
      // most of them know nothing about an order — which is reported as
      // «no-record» and does not block. But a row that NAMES an order, or carries
      // a payment word that is not «confirmed», is refused here: a browser cannot
      // confirm a payment, and drawing the advert anyway would be the very bypass
      // the public gate exists to close.
      .filter((banner) => !bannerPaymentVerdict(banner).blocked)
      // No address to match against (a static render, a check) → the place alone
      // decides, exactly as it always did: nothing is hidden for a formal reason.
      .filter((banner) => !target || bannerMatchesPage(banner, target))
    return { ...EMPTY, ...groupBySlot(live) }
  }, [banners, now, target])

  return { groups, loading }
}
