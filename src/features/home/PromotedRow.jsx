import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useSiteTexts } from '../../store/siteTexts.jsx'
import { useAuth } from '../../store/authStore.jsx'
import { vipOnly } from '../../lib/feedRanking.js'
import { postListingPath } from '../../lib/listingEntry.js'
import Container from '../../components/ui/Container.jsx'
import ListingCard from '../../components/ui/ListingCard.jsx'
import { TierMark } from '../../components/ui/PromotedBadge.jsx'
import Reveal from './Reveal.jsx'
import { useHomeFeed } from './useHomeFeed.js'
import { cardListing, cardSeller, listingKey } from './homeListing.js'

// ── The VIP block of the front page ────────────────────────────────────────
// (The owner's panel calls this block «Рекомендовані оголошення»; the page
// itself no longer prints that name — see NO SECTION HEADING below.)
//
// ONE PLACEMENT LIVES HERE: VIP. A VIP purchase buys the front door, so the
// home page's paid block shows exactly the listings whose VIP window is running
// right now — and nothing else, ever:
//
//   VPN running   → the listing stands here (gold frame, VIP pill);
//   ТОП running   → NOT here. It bought the head of the catalogue and of the
//                   recommendations list, which is where it is shown first;
//   ordinary      → NOT here. The front page is never filled with free goods;
//   VIP ended     → gone from here by itself, back to the ordinary output.
//
// NO BACKFILL, ON PURPOSE. When no VIP window is running, the block keeps its
// place on the page and says so, instead of borrowing ordinary or ТОП listings
// to look full. Filling it would hand out for free the one thing that is sold —
// and it would also print a VIP badge on a listing that has not paid for one.
//
// The truth about «просунуто зараз» is never read from this file: the rows come
// from the feed (`feed.listings.promoted.vip`), and `vipOnly()` re-reads every
// card's paid window against the clock before it is drawn — so an expired row
// that a stale cache still carries cannot slip through.
//
// TWO CALLERS, ONE FILE:
//   <PromotedRow />                        the section (VIP row or the honest empty state)
//   <PromotedRow tier="vip" items={[…]}/>  one bare row — the catalog showcase
//                                          builds its own storeys with it
//
// NO SECTION HEADING. The block used to open with «VIP на головній» + the name
// + the sentence explaining what VIP is. All three said what the gold VIP pill
// on the row below already says, and together they pushed the first card a
// third of a screen down a phone. The row keeps its own one-line header (pill ·
// name · count · «Усі оголошення»), so the goods start immediately.
//
// Dense by contract: 2-up on a phone, 4-up from `xl`, `gap-2.5`, a one-line head
// per row and a 2px frame instead of a poster. It all sits in the 1240px column.

// ── The two paid frames ────────────────────────────────────────────────────
// The mark itself (the pill) is NOT drawn here: it is `<TierMark />`, the same
// component the cards and the catalogue legend wear, so one placement can never
// look like two things. This table only decides the FRAME a paid card stands in:
//
//   vip — a gold gradient hairline around the card (the loudest frame on the page,
//         because VIP is what was bought there);
//   top — the same 2px frame in graphite with one gold corner, quieter, because
//         ТОП bought the head of the catalogue and not the front door.
//
// No glow and no coloured shadow: the frame alone marks the placement, and the
// design system keeps exactly one shadow (for what floats above the page).
const TONES = {
  vip: {
    label: 'VIP',
    title: 'VIP-оголошення',
    hint: 'Платете — і ваше оголошення тут',
    frame: 'bg-gradient-to-br from-gold via-champagne/70 to-gold/25',
  },
  top: {
    label: 'ТОП',
    title: 'ТОП-оголошення',
    hint: 'Перші у видачі каталогу',
    frame: 'bg-gradient-to-br from-dark via-dark to-gold/45',
  },
}

/** One card of a paid row: the frame does the talking, the card stays the card. */
function PaidCard({ tier, row, index }) {
  const tone = TONES[tier]

  return (
    <Reveal delay={index * 40} className="h-full">
      <div className={`flex h-full rounded-xl p-[2px] ${tone.frame}`}>
        {/* h-full on both the frame and the inner sheet: the card stretches to
            the tallest one in the row, so the gold border never ends above the
            photo of a shorter neighbour. */}
        <div className="h-full w-full overflow-hidden rounded-lg bg-surface">
          <ListingCard listing={cardListing(row)} seller={cardSeller(row)} to={row.href || ''} />
        </div>
      </div>
    </Reveal>
  )
}

/** A single paid storey — header pill, count, and the framed cards. */
export function PromotedTierRow({ tier, items = [], action = null, className = '' }) {
  const tone = TONES[tier]
  if (!tone || items.length === 0) return null

  return (
    <section aria-label={tone.title} className={`border-t border-line pt-2 ${className}`}>
      <header className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
        <TierMark tier={tier} />

        <h3 className="font-display text-[12px] font-extrabold uppercase tracking-[-0.01em] text-text sm:text-[13px]">
          {tone.title}
        </h3>

        <p className="hidden font-sans text-[11px] text-text-muted sm:block">{tone.hint}</p>

        {/* The way out of the row: the whole catalogue. It lives IN the header
            line, so the block costs one line of text and no head of its own. */}
        {action ? <div className="ml-auto shrink-0">{action}</div> : null}

        <span
          className={`${action ? '' : 'ml-auto '}font-sans text-[11px] font-semibold tabular-nums text-text-muted`}
        >
          {items.length}
        </span>
      </header>

      <div className="mt-2 grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-3 xl:grid-cols-4">
        {items.map((row, index) => (
          <PaidCard key={`${tier}-${listingKey(row)}`} tier={tier} row={row} index={index} />
        ))}
      </div>
    </section>
  )
}

/**
 * The honest empty state of the VIP block.
 *
 * Compact on purpose — it is a sentence and one action, not a poster: the page
 * still has categories, quick actions and the catalogue above and below it.
 */
function VipEmptyState({ t }) {
  const { user, seller } = useAuth()

  return (
    <div className="ledger-panel flex flex-col items-start gap-2.5 px-4 py-4 sm:flex-row sm:items-center sm:gap-4 sm:px-5">
      <TierMark tier="vip" />

      <div className="min-w-0 flex-1">
        <h3 className="font-display text-[13px] font-extrabold text-text sm:text-sm">
          {t('home.promoted.empty.title', 'Зараз немає активних VIP-оголошень')}
        </h3>
        <p className="mt-1 max-w-xl font-sans text-[11.5px] leading-snug text-text-muted">
          {t(
            'home.promoted.empty.text',
            'VIP — це платне розміщення на головній. Щойно продавець оплатить підняття, його оголошення з’явиться тут. Звичайними чи ТОП-оголошеннями цей блок не заповнюється.'
          )}
        </p>
      </div>

      <Link
        to={postListingPath({ user, seller })}
        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-dark px-3 py-2 font-sans text-[11px] font-bold uppercase tracking-[0.08em] text-gold transition-all duration-200 hover:brightness-125 active:scale-[0.99]"
      >
        {t('home.promoted.empty.cta', 'Подати оголошення')}
        <span aria-hidden="true" className="text-sm leading-none">
          →
        </span>
      </Link>
    </div>
  )
}

/**
 * The recommended block.
 *
 * `tier` is the single-row mode used by the catalog showcase; without it the
 * component is the section the owner switches on in the panel («Рекомендовані
 * оголошення»), and it reads the VIP row from the one feed.
 */
export default function PromotedRow({
  tier = '',
  items = [],
  promoted = null,
  vip,
  feed: feedProp = null,
  limit,
  block = null,
  className = '',
}) {
  const { t } = useSiteTexts()

  // No request when someone already gave us the rows (or asked for one row):
  // the page's single read of the feed stays single.
  const hasRows =
    Boolean(tier) || Boolean(promoted) || vip !== undefined || items.length > 0
  const { feed: loadedFeed, loading } = useHomeFeed({}, { enabled: !hasRows && !feedProp })

  if (tier) return <PromotedTierRow tier={tier} items={items} className={className} />

  return (
    <RecommendedSection
      promoted={promoted}
      vip={vip}
      items={items}
      feed={feedProp || loadedFeed}
      loading={!hasRows && !feedProp && loading}
      limit={limit}
      block={block}
      className={className}
      t={t}
    />
  )
}

function RecommendedSection({ promoted, vip, items, feed, loading, limit, block, className, t }) {
  const max = Math.max(
    1,
    Number(limit) || Number(block?.itemsLimit) || Number(feed?.meta?.limits?.promoted) || 6
  )

  const rows = useMemo(() => {
    // 1. The feed — the only source that knows a VIP window is really running.
    //    `vipOnly()` keeps the paid window, the order and the clock in one place:
    //    it drops ТОП and ordinary rows, drops anything whose VIP has ended, and
    //    prints one card per listing even if the payload carried it twice.
    const fromFeed = promoted || feed?.listings?.promoted
    if (fromFeed && Array.isArray(fromFeed.vip)) return vipOnly(fromFeed.vip).slice(0, max)

    // 2. Rows handed in directly (the panel's preview, a test).
    if (Array.isArray(vip)) return vipOnly(vip).slice(0, max)

    // 3. Raw catalogue rows: `vipOnly()` reads each one's window against the
    //    clock, so an expired VIP falls out here exactly as it does in the feed.
    if (Array.isArray(items) && items.length) return vipOnly(items).slice(0, max)

    return []
  }, [promoted, feed, vip, items, max])

  return (
    <section id="recommended" className={`bg-bg pb-6 pt-3.5 sm:pb-7 sm:pt-4 ${className}`}>
      <Container>
        {rows.length > 0 ? (
          <PromotedTierRow
            tier="vip"
            items={rows}
            action={
              <Link
                to="/catalog"
                className="group inline-flex items-center gap-1.5 font-sans text-[11px] font-bold uppercase tracking-[0.1em] text-primary transition-colors duration-200 hover:text-text"
              >
                {t('home.promoted.all', 'Усі оголошення')}
                <span
                  aria-hidden="true"
                  className="text-sm leading-none transition-transform duration-200 group-hover:translate-x-0.5"
                >
                  →
                </span>
              </Link>
            }
          />
        ) : loading ? (
          /* The feed is still on its way: two quiet placeholders instead of a
             sentence that might be wrong a moment later. */
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-3 xl:grid-cols-4">
            {[1, 2].map((i) => (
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
          <VipEmptyState t={t} />
        )}
      </Container>
    </section>
  )
}
