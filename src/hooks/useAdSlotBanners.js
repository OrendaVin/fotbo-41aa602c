// ── Which advert stands in each place of THIS page — one question, one answer ─
//
// The public pages ask two questions and this hook answers both, from ONE read
// per page:
//
//   slotFor(key)    is this place open? which screens show it, how wide is it?
//                   ← the places of THIS page, as the server listed them
//   bannerFor(key)  is anything RUNNING in it right now, HERE?
//                   ← the ONE banner the server approved for that place
//
// THE VERDICT IS THE SERVER'S, NOT THE BROWSER'S. `GET /api/public/banners`
// (server-public-banners.js) resolves a page through the rules in
// src/lib/bannerVisibility.js — published, inside the paid window, sold for this
// exact page, in a place that really stands on it, paid for, not archived — and
// returns at most one banner per place. This hook draws what came back and never
// re-decides whether a banner is allowed: the panel, the server and the page all
// ask the same module, so a draft cannot reach the shop through a stale module
// cache on a visitor's machine (the reason the resolution moved to the server in
// the first place).
//
// WHAT THE PAGE STILL DECIDES BY ITSELF IS THE CLOCK. A tab left open overnight
// would otherwise keep an advert that ended at midnight, so every server banner
// is re-checked against `isBannerLive()` (the same rule the panel prints) with a
// clock that ticks every minute, and at the exact instant the next window opens
// or closes the page ASKS THE SERVER AGAIN — the queued banner behind the one
// that just ended can then take its turn without a reload.
//
// ONE PLACE — ONE BANNER. The answer is a map of place → banner, so two banners
// can never be drawn in the same place: the server picked the winner by the
// owner's own order (`bannerOutranks`) and the loser is reported to the panel as
// «у черзі». This project has no rotation system, and none is invented here.
//
// A PLACE OF ANOTHER PAGE IS NOT IN THE ANSWER. The server lists only the places
// that stand on the page the visitor opened, so a mount for a place of another
// page finds no slot and draws nothing — the page cannot grow a strip it never
// had.
//
// WHY THE OLD BROWSER READ IS STILL HERE, IN ONE NARROW CASE — AND WHAT IT MAY NO
// LONGER DO. If the route cannot be read at all (a static render, a harness that
// stubs the API, a server that predates the route) this hook falls back to the
// two public collections it read before: `adBanners` + `adSlots`. Since part 7.5
// it reduces them with `browserPublicBannerVerdict()` — the browser's copy of the
// public rules — instead of the older `bannersForTarget()` that knew nothing about
// money. A banner that names an order, or whose payment word is anything but
// «confirmed», is therefore NOT drawn on trust; and because the collection itself
// requires the admin token, in production this path answers with nothing at all.
// It is a fallback for «the route is not there», never a second opinion: a real
// answer from the server is always preferred.
//
// ONE CACHE, ONE CLOCK — AND A CACHE THAT DOES NOT GO STALE IN SILENCE. The
// answer is cached for the address it was asked for, so the catalogue with its
// three places, the home page and the advertisement under the listings all wait
// on one request — and a second page opened from the side menu draws its strip
// immediately, without an empty frame in between. A cache that never expired
// would be the other half of that sentence: the owner publishes a banner, walks
// to the site in the same tab, and sees the shop as it was an hour ago. So the
// read is repeated, never guessed:
//
//   • the visitor moved to another page — that address has its own answer, and
//     if what we hold for it is older than NAVIGATION_STALE_MS it is read again;
//   • the tab came back into view after being put away and the answer is older
//     than STALE_AFTER_MS — read again;
//   • `refreshAdSlotBanners()` — the same thing on demand, for a screen that
//     knows it changed the shop.
//
// Every mount on the page hears one refresh through `listeners`, so the strips
// update together rather than one at a time.
//
// NOTHING TO SHOW IS A VALID ANSWER. A failed read, an empty answer and a banner
// whose window closed all end the same way: `bannerFor` returns null and the
// mount draws nothing. The visitor never sees a broken frame, and a page that
// could not reach the API still loads.

import { useCallback, useEffect, useMemo, useState } from 'react'
import { list } from '../services/api.js'
import { fetchPublicBanners } from '../services/publicBannersApi.js'
import { AD_BANNERS_COLLECTION } from '../lib/adBanners.js'
import {
  browserPublicBannerVerdict,
  publicSlotBanner,
} from '../lib/bannerVisibility.js'
import { isBannerLive, parseMoment } from '../lib/bannerSchedule.js'
import { AD_SLOTS_COLLECTION } from '../data/adSlots.js'
import { buildAdSlotRegistry } from '../lib/adSlotRegistry.js'
import { pageTargetOf } from '../lib/sitePages.js'

/** How often a running advert re-reads its own clock. */
const TICK_MS = 60 * 1000

/** The tab was put away and came back: an answer older than this is re-read. */
const STALE_AFTER_MS = 60 * 1000

/** The visitor moved to another page: an answer older than this is re-read. */
const NAVIGATION_STALE_MS = 20 * 1000

const text = (value) => (value == null ? '' : String(value).trim())

/** The shape a page draws, whichever source answered. */
const emptyValue = (address = '') => ({
  source: 'none',
  address,
  page: null,
  slots: [],
  banners: {},
  rows: [],
})

/** The answer every mount on the site shares, once it has been read. */
let cache = null // { address, at, value }
let pending = null // { address, promise }
/** Every mounted screen, so one refresh reaches all of them at once. */
const listeners = new Set()

/** The address the visitor is on, as one string — '' when there is no browser. */
function addressNow() {
  if (typeof window === 'undefined' || !window?.location) return ''
  const { pathname = '/', search = '' } = window.location
  return `${pathname}${search}`
}

/** The registry's own page record for an address (src/lib/sitePages.js). */
function targetOf(address) {
  if (!address) return null
  return pageTargetOf(address) || null
}

/**
 * The places and their banners, from the route — or, when the route cannot be
 * read, from the two public collections the storefront used before it existed.
 *
 * THE FALLBACK IS NOT A SECOND OPINION, AND SINCE PART 7.5 IT IS NOT A WAY
 * ROUND THE GATE EITHER. It used to reduce the raw rows with `bannersForTarget`
 * — the two dates and the owner's switch, and nothing about money — so a banner
 * the shop's own gate refused could still be drawn here. It now asks
 * `browserPublicBannerVerdict()`, the browser's copy of the same rules, which
 * refuses anything carrying an order or an unconfirmed payment (a browser cannot
 * confirm money — only the server can, and it is the only door a paid banner
 * reaches a page through). The collection itself needs the admin token, so in
 * production this path answers with nothing at all: it exists for a server that
 * predates the route, and for the check scripts.
 */
function fallbackAnswer(rows, slotRows, target, address) {
  const slots = buildAdSlotRegistry({ rows: Array.isArray(slotRows) ? slotRows : [] }).slots
  const now = Date.now()
  const banners = {}
  const ordered = (Array.isArray(rows) ? rows : [])
    .filter((row) => row && typeof row === 'object')
    .sort(
      (a, b) =>
        (Number(a.sortOrder) || 0) - (Number(b.sortOrder) || 0) ||
        String(a.id || '').localeCompare(String(b.id || ''))
    )
  ordered.forEach((row) => {
    const key = text(row.slotKey || row.slot)
    if (!key || banners[key]) return
    const slot = slots.find((candidate) => candidate.key === key) || null
    const verdict = browserPublicBannerVerdict(row, { slot, target, now })
    if (!verdict.visible) return
    banners[key] = publicSlotBanner(row, slot, { now })
  })
  return {
    source: 'browser',
    address,
    page: target,
    slots,
    banners,
    rows: [],
  }
}

async function readAddress(address) {
  const target = targetOf(address)
  const answer = await fetchPublicBanners({
    path: address,
    pageId: target?.pageId || '',
    pageType: target?.pageType || '',
  })

  if (answer) {
    return {
      source: 'server',
      address,
      page: answer.page,
      slots: answer.slots,
      banners: answer.banners,
      rows: [],
    }
  }

  const [rows, slotRows] = await Promise.all([
    list(AD_BANNERS_COLLECTION).catch(() => []),
    list(AD_SLOTS_COLLECTION).catch(() => []),
  ])
  return fallbackAnswer(rows, slotRows, target, address)
}

/** A fresh answer: kept for its address and handed to every mounted screen. */
function publish(value) {
  cache = { address: value.address, at: Date.now(), value }
  listeners.forEach((notify) => {
    try {
      notify(value)
    } catch {
      // One unmounted screen must not stop the others from updating.
    }
  })
}

/** Runs `readAddress()` once per address at a time, and publishes the result. */
function startRead(address) {
  pending = {
    address,
    promise: readAddress(address)
      .then((value) => {
        publish(value)
        pending = null
        return value
      })
      .catch((error) => {
        pending = null
        throw error
      }),
  }
  return pending.promise
}

/** The answer for an address — from the cache, the request in flight, or the server. */
function load(address = addressNow()) {
  if (cache && cache.address === address) return Promise.resolve(cache.value)
  if (pending && pending.address === address) return pending.promise
  return startRead(address)
}

/**
 * Reads the page again, whether or not an answer is already in hand.
 *
 * The one entry point for «something changed»: a screen that has just published
 * a banner calls it, so do the two freshness checks below and the timer that
 * waits for the next paid window to open or close. It shares the in-flight
 * request, so five mounts calling it at once still cost one round trip.
 */
export function refreshAdSlotBanners() {
  const address = addressNow()
  if (pending && pending.address === address) return pending.promise
  return startRead(address)
}

// ── One clock for every mount on the page ─────────────────────────────────

const ticks = new Set()
let ticker = null

function subscribeToClock(callback) {
  ticks.add(callback)
  if (!ticker) {
    ticker = setInterval(() => {
      const now = Date.now()
      ticks.forEach((fn) => fn(now))
    }, TICK_MS)
  }
  return () => {
    ticks.delete(callback)
    if (!ticks.size && ticker) {
      clearInterval(ticker)
      ticker = null
    }
  }
}

/**
 * The exact moment the next paid window opens or closes — 0 when nothing is
 * scheduled.
 *
 * `isBannerLive()` calls a banner expired only AFTER its end, so the boundary
 * that ends one is the end plus that last millisecond; a start counts from its
 * own instant. Both are read with the same `parseMoment()` the panel and the
 * server use, so «09:00» means 09:00 everywhere.
 */
export function nextWindowBoundary(rows = [], now = Date.now()) {
  let best = 0
  ;(Array.isArray(rows) ? rows : []).forEach((row) => {
    const start = parseMoment(row?.startsAt)
    const end = parseMoment(row?.endsAt, { end: true })
    ;[start, end + 1].forEach((ms) => {
      if (!Number.isFinite(ms) || ms <= now) return
      if (!best || ms < best) best = ms
    })
  })
  return best
}

/**
 * The places and their live banners.
 *
 * Returns `{ slotFor, bannerFor, slots, page, target, loading }` — every
 * function stays stable while the data, the address or the clock has not
 * changed, so a mount that re-renders for its own reasons (an image failing, a
 * hover) does not re-read anything.
 */
export default function useAdSlotBanners() {
  const address = addressNow()
  const [data, setData] = useState(() =>
    cache && cache.address === addressNow() ? cache.value : null
  )
  const [now, setNow] = useState(() => Date.now())

  const target = useMemo(() => targetOf(address), [address])
  // An answer belongs to the address it was asked for: while the visitor walks
  // from the catalogue to the home page, the catalogue's places are not the
  // home page's.
  const value = data && data.address === address ? data : null

  // Read once for this address — and again when the visitor moved and nothing
  // is held for the new one.
  useEffect(() => {
    if (!address) return undefined
    const held = cache && cache.address === address ? cache.value : null
    if (held) {
      if (data !== held) setData(held)
      return undefined
    }
    let alive = true
    load(address)
      .then((next) => {
        if (alive) setData(next)
      })
      .catch(() => {
        if (alive) setData(emptyValue(address))
      })
    return () => {
      alive = false
    }
    // `data` is deliberately not a dependency: what changes here is the address.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [address])

  // Every mounted strip hears the shared refresh — one read, one answer, all
  // the places on the page updated together.
  useEffect(() => {
    listeners.add(setData)
    return () => {
      listeners.delete(setData)
    }
  }, [])

  // The visitor walked to another page of the site. If what we hold for it was
  // read a while ago (the panel → site walk, or a long read of the catalogue),
  // ask again — the strips must not show last hour's shop.
  useEffect(() => {
    if (!address || !cache || cache.address !== address) return
    if (Date.now() - cache.at < NAVIGATION_STALE_MS) return
    refreshAdSlotBanners().catch(() => {})
  }, [address])

  // The tab was in the background (another tab, a locked phone) and is back:
  // the paid windows are known to have moved on, so the clock is re-read at once
  // and the page itself is asked again if the answer is old.
  useEffect(() => {
    if (typeof document === 'undefined') return undefined
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return
      setNow(Date.now())
      if (!cache || !address || cache.address !== address) return
      if (Date.now() - cache.at < STALE_AFTER_MS) return
      refreshAdSlotBanners().catch(() => {})
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [address])

  // The rows whose windows the timer has to watch — whatever the answer says is
  // standing in a place right now, from the server or from the fallback.
  const watched = useMemo(() => {
    if (!value) return []
    return Object.values(value.banners)
  }, [value])

  // The clock runs only while the page actually holds advertising: a site with
  // no banners pays nothing for this feature.
  const hasBanners = watched.length > 0
  useEffect(() => {
    if (!hasBanners) return undefined
    return subscribeToClock(setNow)
  }, [hasBanners])

  // …and one timer on the exact second the next window opens or closes, so a
  // banner sold for 09:00 appears at 09:00 rather than at the next minute tick —
  // and the one that ends at 09:00 asks the server who stands in the place now.
  const boundary = useMemo(() => nextWindowBoundary(watched, now), [watched, now])
  useEffect(() => {
    if (!boundary) return undefined
    const delay = Math.max(200, Math.min(boundary - Date.now() + 100, TICK_MS))
    const id = setTimeout(() => {
      setNow(Date.now())
      if (value?.source === 'server') refreshAdSlotBanners().catch(() => {})
    }, delay)
    return () => clearTimeout(id)
  }, [boundary, value])

  // One banner per place, whichever source answered. The verdict is not re-made
  // here — the server already refused everything that may not be drawn, and the
  // fallback asked the browser's copy of the same rules — so this file keeps only
  // the one thing a page can decide by itself: the clock.
  const liveBySlot = useMemo(() => {
    if (!value) return {}
    const byKey = {}
    Object.entries(value.banners).forEach(([key, banner]) => {
      if (!banner) return
      // A banner may only stand in the place it was sold into.
      if (text(banner.slotKey) && text(banner.slotKey) !== text(key)) return
      if (!text(banner.imageUrl)) return
      // The window is the one thing the page re-checks on its own clock.
      if (!isBannerLive(banner, now)) return
      byKey[key] = banner
    })
    return byKey
  }, [value, now])

  const slotFor = useCallback(
    (key) => {
      const wanted = text(key)
      if (!wanted || !value) return null
      return value.slots.find((slot) => slot.key === wanted) || null
    },
    [value]
  )

  const bannerFor = useCallback(
    (key) => {
      const wanted = text(key)
      if (!wanted || !value) return null
      const banner = liveBySlot[wanted] || null
      // A place sold without a picture has nothing to draw — an advertiser's
      // missing file must never become a broken-image icon on the page.
      return banner && text(banner.imageUrl) ? banner : null
    },
    [liveBySlot]
  )

  const slots = useMemo(() => (value ? value.slots : []), [value])

  return {
    slotFor,
    bannerFor,
    slots,
    page: value?.page || target,
    target,
    loading: !value,
  }
}

/**
 * Fills the shared cache ahead of a render.
 *
 * Used by the check scripts (`scripts/ad-slots-mount-check.mjs`) and by any
 * screen that wants the strip drawn on its very first paint. Returns the same
 * value the hook holds.
 */
export function preloadAdSlotBanners(address = addressNow()) {
  return load(address)
}

/** Puts the shared read back to «not asked yet» — used by the check scripts. */
export function resetAdSlotBannerCache() {
  cache = null
  pending = null
}
