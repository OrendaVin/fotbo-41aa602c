import { listingTier } from '../../lib/listingTiers.js'

// ── The paid-placement mark of Market ──────────────────────────────────────
// ONE mark, drawn once, worn everywhere a paid listing is printed: on a card, on
// the listing's own page, in the catalogue's legend above the first row, in the
// head of a paid row. Before this it was four near-identical spans (a badge, a
// legend chip, a row pill, a page badge) that had already drifted apart in size,
// tracking and ink — the same placement, looking like three different things.
//
// TWO PLACEMENTS, TWO SHAPES — and they say different things, because the two
// placements buy different places:
//
//   VIP — a FILLED antique-gold pill (obsidian ink on gold, 7.6:1). It is the
//         loudest mark on the site because VIP is the front page: a listing
//         wearing it stands in «Рекомендовані» and nowhere else by rank.
//   ТОП — an OUTLINED graphite pill with one thin gold rule on its left edge.
//         Quieter on purpose: ТОП is the head of the catalogue, not the front
//         door, and a bought lift must stay legible without shouting over the
//         goods. The gold rule is what makes it read as a paid mark rather than
//         as a category label.
//
// Both are read through `listingTier()` → `promotionWindows()`, i.e. against the
// clock: a placement whose paid date has passed prints NOTHING at all — no stale
// badge, no gap where one used to be, and no need for anything to clean the row
// up afterwards.
//
// Flat by contract: no drop shadow. The photograph under the pill is busy
// enough, and the design system separates things with a hairline, not with a
// glow (see src/design-system.md → Layout contract, rule 9).

const TIERS = {
  vip: {
    label: 'VIP',
    title: 'VIP-розміщення — блок «Рекомендовані» на головній',
    className: 'bg-gold text-dark',
    filled: true,
  },
  top: {
    label: 'ТОП',
    title: 'ТОП-розміщення — на початку каталогу та рекомендацій',
    className: 'border border-dark/20 border-l-2 border-l-gold bg-surface text-text',
    filled: false,
  },
}

// Two sizes and no more: `sm` sits on a card's photo, `md` on the listing page
// next to the price. Anything smaller stops being legible on a phone; anything
// bigger starts competing with the goods.
const SIZES = {
  sm: { wrap: 'gap-1 px-1.5 py-[3px] text-[9px]', glyph: 9 },
  md: { wrap: 'gap-1.5 px-2.5 py-1 text-[11px]', glyph: 11 },
}

/**
 * The mark itself, for a caller that already knows the tier — the catalogue
 * legend, the head of a paid row, a test. Draws nothing for `'none'`, so a
 * wrapper cannot accidentally leave an empty pill on the page.
 */
export function TierMark({ tier = 'none', size = 'sm', className = '' }) {
  const tone = TIERS[tier]
  if (!tone) return null

  const scale = SIZES[size] || SIZES.sm

  return (
    <span
      className={`inline-flex items-center rounded font-sans font-extrabold uppercase leading-none tracking-[0.1em] ${scale.wrap} ${tone.className} ${className}`}
      title={tone.title}
    >
      <svg
        width={scale.glyph}
        height={scale.glyph}
        viewBox="0 0 24 24"
        fill={tone.filled ? 'currentColor' : 'none'}
        stroke={tone.filled ? 'none' : 'currentColor'}
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        {tone.filled ? (
          <path d="M2.6 7.4l4.3 3.2L12 4l5.1 6.6 4.3-3.2-1.9 10.6H4.5L2.6 7.4z" />
        ) : (
          <>
            <path d="M12 19V5" />
            <path d="M5 12l7-7 7 7" />
          </>
        )}
      </svg>
      {tone.label}
    </span>
  )
}

/** The pill a listing wears, read from its paid window against the clock. */
export default function PromotedBadge({ listing, size = 'sm', className = '' }) {
  return <TierMark tier={listingTier(listing)} size={size} className={className} />
}
