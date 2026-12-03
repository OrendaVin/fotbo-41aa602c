// ── useBannerInventory — the one read both sub-views of the tab share ────────
//
// «Місця розміщення» shows two lists over ONE question («де може стояти
// банер?»), so there is one read, not two:
//
//   PAGES       read in the browser from the Router itself (getSitePages() —
//               a route is code, only the bundle can see it);
//   CATEGORIES  read from the server (db.json — only the server can see it),
//               through fetchBannerInventory();
//   AD PLACES   the canonical slot registry: templates from
//               src/lib/adSlotRegistry.js overlaid by the owner's rows, which
//               the server already merged. The browser adds one thing the server
//               cannot know — the real addresses each place covers.
//
// mergeInventory() puts them in one shape and keeps ONE ROW PER ADDRESS, so the
// tab never prints a category twice (once from the route registry, once from
// the catalog) and never invents an address neither source has.
//
// THREE STATES, AND NONE OF THEM IS A LIE:
//
//   'loading'   the tree is on its way; the pages are already there, so the
//               screen can show the site's pages while it waits;
//   'ready'     the server answered — the categories are the catalog's own rows;
//   'fallback'  the server could not answer. The tab keeps working with the
//               addresses the storefront itself links (the built-in taxonomy),
//               shows the reason, and offers «Спробувати ще» — it does not
//               pretend the empty answer means «категорій немає».
//
// Nothing here writes: the hook is a read, and the reload below is a second
// read, never a save.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { getSitePages } from '../../../lib/sitePages.js'
import { mergeInventory } from '../../../lib/bannerInventory.js'
import { buildAdSlotRegistry } from '../../../lib/adSlotRegistry.js'
import { fetchBannerInventory } from '../../../services/bannerInventoryApi.js'

const INITIAL = {
  status: 'loading',
  categories: [],
  slots: [],
  slotSummary: null,
  slotSizes: null,
  sources: {},
  generatedAt: '',
  error: '',
}

export default function useBannerInventory() {
  const [state, setState] = useState(INITIAL)
  const alive = useRef(true)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    alive.current = true
    let cancelled = false

    setState((prev) => (prev.status === 'loading' ? prev : { ...prev, status: 'loading' }))

    fetchBannerInventory()
      .then((data) => {
        if (cancelled || !alive.current) return
        setState({
          status: 'ready',
          categories: data.categories,
          slots: data.slots,
          slotSummary: data.slotSummary,
          slotSizes: data.slotSizes,
          sources: data.sources,
          generatedAt: data.generatedAt,
          error: '',
        })
      })
      .catch((error) => {
        if (cancelled || !alive.current) return
        setState({
          status: 'fallback',
          categories: [],
          // No places are invented when the read fails: the tab's own table
          // reads the `adSlots` collection itself and says what it could not get.
          slots: [],
          slotSummary: null,
          slotSizes: null,
          sources: {},
          generatedAt: '',
          error: String(error?.message || ''),
        })
      })

    return () => {
      cancelled = true
      alive.current = false
    }
  }, [attempt])

  const reload = useCallback(() => setAttempt((value) => value + 1), [])

  // The site's real pages. Computed once per session: the Router cannot grow a
  // route while the panel is open.
  const routePages = useMemo(() => getSitePages(), [])

  // One list of places, one row per address.
  const inventory = useMemo(
    () => mergeInventory({ pages: routePages, nodes: state.categories }),
    [routePages, state.categories]
  )

  // The places, with the real addresses the server could not know. A place that
  // no template mounts any more comes back marked as history, never dropped.
  const slots = useMemo(() => {
    if (!state.slots.length) return []
    return buildAdSlotRegistry({ rows: state.slots, pages: routePages }).slots
  }, [state.slots, routePages])

  return {
    status: state.status,
    error: state.error,
    sources: state.sources,
    generatedAt: state.generatedAt,
    slots,
    slotSummary: state.slotSummary,
    // «12 місць, у 12 заданий розмір» — read from the same answer as the rows.
    slotSizes: state.slotSizes,
    reload,
    ...inventory,
  }
}
