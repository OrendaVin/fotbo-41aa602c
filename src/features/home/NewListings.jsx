import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { list } from '../../services/api.js'
import { listSellers } from '../../services/sellersApi.js'
import { isPublicListing } from '../../lib/listingValidation.js'
import { vipOnly } from '../../lib/feedRanking.js'
import { useSiteTexts } from '../../store/siteTexts.jsx'
import Container from '../../components/ui/Container.jsx'
import ListingCard from '../../components/ui/ListingCard.jsx'
import { CATALOG_SECTIONS, sectionByCollection } from '../catalog/catalogSections.js'
import Reveal from './Reveal.jsx'
import SectionHead from './SectionHead.jsx'
import { useHomeFeed } from './useHomeFeed.js'
import { cardListing, cardSeller, listingKey } from './homeListing.js'

// ── «Нові оголошення» — what was published last ─────────────────────────────
// One compact strip of the freshest REAL listings. Every card carries what a
// buyer decides on: a photo, the title, the price, the city, how long ago it
// went up, and who sells it — with the seller's green dot when that shop is on
// the site right now, and the VIP pill when the listing is promoted.
//
// THE STRIP IS VIP-ONLY, LIKE THE WHOLE FRONT PAGE. A VIP purchase buys the home
// page, so every listing block here may show running VIP windows and nothing
// else: no ordinary listing, no ТОП listing (ТОП is the head of the catalogue),
// and no backfill when the VIP pool runs dry. `vipOnly()` (src/lib/feedRanking.js)
// is applied to EVERY path below, so no source can quietly smuggle an unpaid card
// onto the front door.
//
// WHERE THE ROWS COME FROM, in order of preference:
//
//   1. `items` — the page already loaded the catalogue and narrowed it by the
//      address (`?q=`, `?category=`…). Then this strip shows THAT view, still
//      narrowed to VIP.
//   2. `feed.listings.new` — one `/api/home` answer, already filtered by the
//      server with the same visibility rules: the VIP pool's remainder, after
//      «Рекомендовані» took its head (so one card never prints twice).
//   3. The catalogue, read directly — only if the feed did not answer at all, so
//      a broken endpoint degrades to reading the shop instead of an empty box.
//
// NOTHING IS INVENTED: a listing the owner hid, or one still waiting for
// moderation, cannot appear here (rule 1 of `isPublicListing`, applied to every
// path above). With no VIP window running the strip draws NOTHING and leaves the
// page to «Рекомендовані», which carries the honest empty state — two empty
// panels under each other would only push the catalogue further down a phone.
const DEFAULT_LIMIT = 8

// «Нове» ordering: newest published first; a row without a date keeps its place
// at the end instead of jumping to the top with an empty timestamp.
function newestFirst(rows) {
  return rows
    .map((row, index) => ({ row, index }))
    .sort((a, b) => {
      const at = new Date(a.row.createdAt || 0).getTime() || 0
      const bt = new Date(b.row.createdAt || 0).getTime() || 0
      if (at !== bt) return bt - at
      return a.index - b.index
    })
    .map((entry) => entry.row)
}

// A listing from the API carries its collection but not the URL segment of its
// page, so the section name is filled in from the one list of sections.
function withSection(item, fallbackSection = null) {
  if (item.basePath && item.collection) return item
  const section = sectionByCollection(item.collection || item.kind) || fallbackSection || null
  return {
    ...item,
    collection: item.collection || section?.collection || item.kind || 'other',
    basePath: item.basePath || section?.basePath || '/other',
    kind: item.kind || section?.kind || 'other',
  }
}

export default function NewListings({
  items,
  sellers,
  limit,
  block = null,
  feed: feedProp = null,
  className = '',
}) {
  const { t } = useSiteTexts()
  const [ownItems, setOwnItems] = useState(null)
  const [ownSellers, setOwnSellers] = useState([])

  // One shared read of the front page — and none at all when the page already
  // handed this strip its rows.
  const { feed: loadedFeed, loading: feedLoading } = useHomeFeed(
    {},
    { enabled: items === undefined && !feedProp }
  )
  const feed = feedProp || loadedFeed
  const feedRows = Array.isArray(feed?.listings?.new) ? feed.listings.new : null

  // Last resort: the catalogue itself, read section by section.
  useEffect(() => {
    if (items !== undefined || feedRows || feedLoading || ownItems !== null) return undefined

    let alive = true
    Promise.all(CATALOG_SECTIONS.map((section) => list(section.collection).catch(() => [])))
      .then((results) => {
        if (!alive) return
        const rows = results.flatMap((collectionRows, index) =>
          (Array.isArray(collectionRows) ? collectionRows : [])
            .filter((item) => isPublicListing(item))
            .map((item) => withSection(item, CATALOG_SECTIONS[index]))
        )
        setOwnItems(rows)
      })
      .catch(() => {
        if (alive) setOwnItems([])
      })

    return () => {
      alive = false
    }
  }, [items, feedRows, feedLoading, ownItems])

  // Shop rows carry `lastSeenAt`, which is what turns a seller's green dot on.
  useEffect(() => {
    if (sellers !== undefined) return undefined
    let alive = true
    listSellers()
      .then((rows) => {
        if (alive) setOwnSellers(Array.isArray(rows) ? rows : [])
      })
      .catch(() => {
        if (alive) setOwnSellers([])
      })
    return () => {
      alive = false
    }
  }, [sellers])

  const loading = items === undefined && !feedRows && ownItems === null

  const source = useMemo(() => {
    const rows =
      items !== undefined
        ? (Array.isArray(items) ? items : [])
            .filter((item) => isPublicListing(item))
            .map((item) => withSection(item))
        : feedRows || ownItems || []

    // The one filter this strip may never skip: the front page holds running
    // VIP windows only. `vipOnly()` re-reads each row's paid window against the
    // clock and de-duplicates, so an expired or unpaid row cannot ride along.
    return vipOnly(rows)
  }, [items, feedRows, ownItems])

  const shops = useMemo(() => {
    const rows = Array.isArray(sellers) ? sellers : ownSellers
    return new Map(rows.map((seller) => [String(seller.id), seller]))
  }, [sellers, ownSellers])

  // How many cards the owner asked for (panel → «Нові оголошення»), then the
  // limit the feed itself applied, then the built-in eight.
  const max = Math.max(
    1,
    Number(limit) || Number(block?.itemsLimit) || Number(feed?.meta?.limits?.newListings) || DEFAULT_LIMIT
  )

  const shown = useMemo(() => newestFirst(source).slice(0, max), [source, max])

  // Nothing paid is running: the strip disappears (see the note at the top of
  // this file). «Рекомендовані» below says the honest sentence; a second empty
  // panel would only cost a phone screen of height.
  if (!loading && shown.length === 0) return null

  return (
    <section id="new-listings" className={`bg-bg pb-7 pt-5 sm:pb-8 sm:pt-6 ${className}`}>
      <Container>
        <SectionHead
          kicker={t('home.newListings.kicker', 'Щойно на Market')}
          title={block?.title || t('home.newListings.title', 'Нові оголошення')}
          subtitle={t(
            'home.newListings.subtitle',
            'Свіжі VIP-оголошення — з фото, ціною, містом і датою публікації'
          )}
          action={
            <Link
              to="/catalog"
              className="group inline-flex items-center gap-1.5 pb-0.5 font-sans text-[11px] font-bold uppercase tracking-[0.1em] text-primary transition-colors duration-200 hover:text-text"
            >
              {t('home.newListings.all', 'Усі оголошення')}
              <span
                aria-hidden="true"
                className="text-sm leading-none transition-transform duration-200 group-hover:translate-x-0.5"
              >
                →
              </span>
            </Link>
          }
        />

        {loading ? (
          <div className="mt-3.5 grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-3 xl:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="overflow-hidden rounded-xl border border-line bg-surface">
                <div className="aspect-[4/3] animate-pulse bg-black/5" />
                <div className="space-y-1.5 p-2.5 sm:p-3">
                  <div className="h-3 w-4/5 animate-pulse rounded bg-black/5" />
                  <div className="h-3 w-2/3 animate-pulse rounded bg-black/5" />
                  <div className="h-4 w-1/2 animate-pulse rounded bg-black/5" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="mt-3.5 grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-3 xl:grid-cols-4">
            {shown.map((row, index) => (
              <Reveal key={listingKey(row)} delay={index * 40} className="h-full">
                <ListingCard
                  listing={cardListing(row)}
                  seller={cardSeller(row, shops.get(String(row.sellerId)) || null)}
                  to={row.href || ''}
                />
              </Reveal>
            ))}
          </div>
        )}
      </Container>
    </section>
  )
}
