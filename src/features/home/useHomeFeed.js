import { useEffect, useMemo, useState } from 'react'
import { fetchHomeFeed, fetchHomeListings } from '../../services/homepageApi.js'
import { promotionWindows } from '../../lib/listingTiers.js'
import { dedupeListings, listingKey } from '../../lib/feedRanking.js'
import { homeBlock } from '../../lib/homeBlocks.js'

// ── The front page's data, read ONCE per visit ──────────────────────────────
//
// Five sections of the home page need the same answer: the newest listings, the
// recommended (VIP) rows, the paid banners, the category counters and the quick
// actions. If each of them called `/api/home` on mount, a visitor on a phone
// would wait for five identical round trips before the second card appears.
//
// So the request is memoised HERE, at module level: the first component that
// asks starts it, every later one — and any section re-mounted by React — gets
// the same promise. It is dropped from the map only when the server did not
// answer, so a flaky moment never pins an empty front page for the whole visit.
//
//   const { feed, loading } = useHomeFeed()          // the whole page
//   const { feed } = useHomeFeed({ q: 'iphone' })    // narrowed LISTS only
//   const { promoted, fresh } = useHomeListingBlocks()   // the two listing strips
//
// `enabled: false` is for a section that was handed its rows by the page: it
// then makes no request at all, which is what keeps the home page's single
// fetch truly single.
//
// WHAT THIS LAYER OWNS — the rules a component must not re-decide:
//
//   1. THE FRONT PAGE HOLDS VIP AND NOTHING ELSE. `sanitizeHomeFeed()` filters
//      every listing block of the payload against a RUNNING VIP window. An
//      ordinary listing, a ТОП listing, a VIP whose paid days ended yesterday —
//      none of them can reach a card on the home page, whichever section draws
//      it. The server already builds the feed that way; this is the second lock
//      on the same door, because a stale cached payload or an older endpoint
//      must not be able to fill the front door with free listings.
//   2. NO FALLBACK TO ORDINARY ROWS. When `/api/home` cannot answer, the strips
//      do not reach for the catalogue — that would print exactly what VIP was
//      sold to replace. They ask `/api/home/listings?scope=vip` instead, which
//      is the same VIP-only rule with the same expiry check, and if that also
//      fails the block stays empty and says so.
//   3. ONE CARD, ONE PLACE. A listing shown in «Рекомендовані» is removed from
//      «Нові оголошення» below it, so the two strips of one screen can never
//      print the same card twice.
//   4. A DATE IS THE TRUTH. Every decision above goes through
//      `promotionWindows()`, which compares the stored window with the clock —
//      no `vip: true` flag is trusted, and nothing is rewritten when it ends.

const inFlight = new Map()

// How long one answer is reused. Long enough that the five sections of the home
// page share a single request, short enough that a seller who publishes a
// listing and walks back to the front page sees it without reloading the tab.
const FEED_TTL_MS = 20 * 1000

/** How many VIP rows the fallback read asks for — the two strips' budget. */
const FALLBACK_LIMIT = 30

const keyOf = (params) => JSON.stringify(params || {})

const rowKeyOf = (row) => listingKey(row)

/**
 * The rows of a list that hold a RUNNING VIP window right now, de-duplicated.
 *
 * Accepts both shapes the site uses: a raw collection row (`promotionTier` +
 * `promotionExpiresAt`) and a row the server already shaped for a feed
 * (`vipUntil` / `topUntil`). `promotionWindows()` understands both, so the same
 * filter works before and after the feed's own pass.
 */
export function homeVipRows(rows = [], now = Date.now()) {
  return dedupeListings(
    (Array.isArray(rows) ? rows : []).filter((row) => row && promotionWindows(row, now).vip)
  )
}

const EMPTY_PROMOTED = { vip: [], top: [], counts: { vip: 0, top: 0 } }

/**
 * The payload with its listing blocks made VIP-ONLY.
 *
 * Returns a NEW feed; the source object is left alone. Everything that is not a
 * listing list (banner, blocks, tiles, banners, shops, questions) is passed
 * through untouched, so this guard can sit in front of every section without
 * changing what any of them prints.
 *
 * `promoted.top` is always emptied and never recomputed: ТОП is not shown on the
 * home page at all — it buys the head of the catalogue. If no VIP listing is
 * running, both lists are simply empty and the sections say so; they are never
 * topped up with ordinary or ТОП rows.
 */
export function sanitizeHomeFeed(feed, now = Date.now()) {
  if (!feed || typeof feed !== 'object') return null

  const listings = feed.listings && typeof feed.listings === 'object' ? feed.listings : {}
  const promoted = listings.promoted && typeof listings.promoted === 'object' ? listings.promoted : {}

  const promotedVip = homeVipRows(promoted.vip, now)
  const promotedIds = new Set(promotedVip.map(rowKeyOf))
  const fresh = homeVipRows(listings.new, now).filter((row) => !promotedIds.has(rowKeyOf(row)))

  return {
    ...feed,
    listings: {
      ...listings,
      promoted: {
        ...promoted,
        vip: promotedVip,
        top: [],
        counts: {
          ...(promoted.counts || {}),
          vip: promotedVip.length,
          // ТОП never lands on this page, so its live row count is always zero —
          // what the shop holds is the statistics below, not a block here.
          top: 0,
        },
      },
      new: fresh,
      vipTotal: Math.max(Number(listings.vipTotal) || 0, promotedVip.length + fresh.length),
    },
  }
}

/**
 * The memoised promise of one feed query. Never throws — the service resolves
 * `null` when the server could not answer, and a `null` is not kept. A payload
 * that does answer is sanitised before it is cached, so every consumer of this
 * cache reads the VIP-only version.
 */
export function loadHomeFeed(params = {}) {
  const key = keyOf(params)
  const hit = inFlight.get(key)

  if (hit && Date.now() - hit.at < FEED_TTL_MS) return hit.promise

  const promise = fetchHomeFeed(params).then((feed) => {
    const clean = sanitizeHomeFeed(feed)
    if (!clean) inFlight.delete(key)
    return clean
  })
  inFlight.set(key, { at: Date.now(), promise })

  return promise
}

/** Forget what was read — called after the owner saves a home-page setting. */
export function resetHomeFeedCache() {
  inFlight.clear()
}

/**
 * `{ feed, loading }` for one section. `feed` is `null` until the server answers
 * (or for ever, on a failed read) — callers fall back to their own defaults, so
 * a section is never blank because a request was slow.
 */
export function useHomeFeed(params = {}, { enabled = true } = {}) {
  const key = keyOf(params)
  const [state, setState] = useState(() => ({ feed: null, loading: Boolean(enabled) }))

  useEffect(() => {
    if (!enabled) {
      setState({ feed: null, loading: false })
      return undefined
    }

    let alive = true
    setState({ feed: null, loading: true })

    loadHomeFeed(JSON.parse(key)).then((feed) => {
      if (alive) setState({ feed, loading: false })
    })

    return () => {
      alive = false
    }
  }, [key, enabled])

  return state
}

/**
 * The two listing strips of the front page — «Рекомендовані» and «Нові
 * оголошення» — as one answer, in the shape of `feed.listings`:
 *
 *   { promoted: { vip, top: [], counts }, fresh, loading, source }
 *
 * `source` says where the rows came from, which is what a section prints in its
 * empty state: `'feed'` (the whole page), `'listings'` (the VIP-only fallback
 * read), `'pending'` (still loading) or `'none'` (nothing paid is running — the
 * honest empty answer, never an ordinary listing in disguise).
 *
 * The split between the two strips follows the owner's block sizes
 * (`homepageBlocks`), so the fallback read fills the blocks exactly as the feed
 * would have.
 */
export function useHomeListingBlocks(params = {}, { enabled = true } = {}) {
  const { feed, loading } = useHomeFeed(params, { enabled })
  const key = keyOf(params)
  const [fallback, setFallback] = useState(null)

  // The server could not answer (or answered nothing): ask the listings endpoint
  // for the VIP scope only. Deliberately NOT the catalogue — an ordinary listing
  // must not be able to reach the front page even when the feed is down.
  const needsFallback = Boolean(enabled) && !loading && !feed

  useEffect(() => {
    if (!needsFallback) {
      setFallback(null)
      return undefined
    }

    let alive = true
    fetchHomeListings({ ...JSON.parse(key), scope: 'vip', limit: FALLBACK_LIMIT }).then((page) => {
      if (alive) setFallback(homeVipRows(page?.items || []))
    })

    return () => {
      alive = false
    }
  }, [needsFallback, key])

  return useMemo(() => {
    const promotedLimit = Math.max(1, Number(homeBlock([], 'promoted').itemsLimit) || 6)
    const freshLimit = Math.max(1, Number(homeBlock([], 'newListings').itemsLimit) || 8)

    if (feed) {
      const listings = feed.listings || {}
      return {
        promoted: listings.promoted || EMPTY_PROMOTED,
        fresh: Array.isArray(listings.new) ? listings.new : [],
        loading: false,
        source: 'feed',
      }
    }

    if (Array.isArray(fallback)) {
      const vip = fallback.slice(0, promotedLimit)
      const shown = new Set(vip.map(rowKeyOf))
      const fresh = fallback.filter((row) => !shown.has(rowKeyOf(row))).slice(0, freshLimit)
      return {
        promoted: { vip, top: [], counts: { vip: fallback.length, top: 0 } },
        fresh,
        loading: false,
        source: vip.length || fresh.length ? 'listings' : 'none',
      }
    }

    return {
      promoted: EMPTY_PROMOTED,
      fresh: [],
      loading: Boolean(enabled) && (loading || needsFallback),
      source: enabled ? 'pending' : 'none',
    }
  }, [feed, fallback, loading, needsFallback, enabled])
}

export default useHomeFeed
