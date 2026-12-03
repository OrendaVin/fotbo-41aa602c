import { Link } from 'react-router-dom'
import { cn } from '../../lib/cn.js'

// ── One tile of the home page category grid ─────────────────────────────────
// The grid under the banner is an INDEX, not a gallery: eighteen doors, one
// glance, no scrolling to find «Шини та диски». So a tile carries exactly four
// things — a glyph, the name, the live number of listings and (when the section
// has them) a chevron that opens its subcategories.
//
// WHY THE GLYPH SITS ON A PLATE, NOT IN THIN AIR. The marketplaces this one
// competes with all look the same: a grey outline icon floating on white. Market
// gives the glyph a pressed-metal badge instead — obsidian body, gold stroke, a
// hairline of light along the top edge — and on hover the badge flips to gold
// with obsidian ink, the same pair of tones as the primary button. Eighteen
// tiles made of those still read as one family: black · gold · white.
//
// THE TILE IS NOT A DECORATION. `tile.href` is a real catalogue address built by
// the data layer (`categoryHref()` / the server's `tileHref()`), and it is the
// address the filter engine actually understands, so a tap always lands on a
// filtered list and never on an empty room.
//
// THE CHEVRON IS A BUTTON, NOT A NESTED LINK. A card that is a link and holds
// another link is a trap for a thumb and for a screen reader — so the card is a
// link plus a sibling `<button>` with `aria-expanded` / `aria-controls`, and the
// panel it opens lives once, under the whole grid (PopularCategories.jsx).

// One glyph set for the whole grid: 1.6px strokes in `currentColor`, 24×24 — so
// a plate can turn its glyph from gold to obsidian on hover without a second
// asset. Exported, because a screen that lists the same sections should not
// invent an eighteenth private icon set.
const GLYPHS = {
  boxes: ['M20.5 7.8 12 3.3 3.5 7.8v8.4L12 20.7l8.5-4.5z', 'M3.5 7.8 12 12.3l8.5-4.5M12 12.3v8.4'],
  pallets: ['M3 5.6h18M3 11h18M3 16.4h18', 'M4.6 19.8h4.2M15.2 19.8h4.2'],
  car: [
    'M4.6 16.4h-1a1 1 0 0 1-1-1v-2.2l2.1-.6 1.6-3.7A2 2 0 0 1 8.1 7.8h7.8a2 2 0 0 1 1.8 1.1l1.6 3.7 2.1.6v2.2a1 1 0 0 1-1 1h-1',
    'M6.6 16.4h10.8',
  ],
  home: ['M3.4 10.7 12 3.4l8.6 7.3', 'M5.8 9.7v10.9h12.4V9.7', 'M10 20.6v-5.7h4v5.7'],
  briefcase: [
    'M2.8 7.2h18.4v12.6H2.8z',
    'M8.7 7.2V5.7a1.9 1.9 0 0 1 1.9-1.9h2.8a1.9 1.9 0 0 1 1.9 1.9v1.5',
    'M2.8 12.5h18.4',
  ],
  chip: [
    'M7 7h10v10H7z',
    'M10.2 3.2v3.8M13.8 3.2v3.8M10.2 17v3.8M13.8 17v3.8M3.2 10.2h3.8M3.2 13.8h3.8M17 10.2h3.8M17 13.8h3.8',
  ],
  phone: ['M6.6 2.5h10.8v19H6.6z', 'M10.6 5.4h2.8', 'M11.1 18.3h1.8'],
  laptop: ['M4.2 5.2h15.6v10.4H4.2z', 'M2.4 18.7h19.2'],
  toy: [
    'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17z',
    'M12 3.5v17M4.1 8.1c4.7 1.9 11.1 1.9 15.8 0M4.1 15.9c4.7-1.9 11.1-1.9 15.8 0',
  ],
  hanger: [
    'M12 3.3a2.4 2.4 0 0 1 2.4 2.4c0 1.4-1 2-1.9 2.6-.5.3-.5.9-.5 1.4',
    'M12 9.7 3.7 15a1.5 1.5 0 0 0 .8 2.8h15a1.5 1.5 0 0 0 .8-2.8z',
  ],
  sofa: [
    'M4.5 11.4V8.2a2.2 2.2 0 0 1 2.2-2.2h10.6a2.2 2.2 0 0 1 2.2 2.2v3.2',
    'M2.7 12.4h18.6v4.5a2 2 0 0 1-2 2H4.7a2 2 0 0 1-2-2z',
    'M6.7 18.9v1.7M17.3 18.9v1.7',
  ],
  tools: [
    'M15.2 3.5a5 5 0 0 0-4.3 7.8l-7.1 7.1a1.95 1.95 0 0 0 2.8 2.8l7.1-7.1a5 5 0 0 0 6.3-6.9l-2.9 2.9-2.4-2.4z',
  ],
  wheel: [
    'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17z',
    'M12 8.9a3.1 3.1 0 1 0 0 6.2 3.1 3.1 0 0 0 0-6.2z',
    'M12 3.5v5.4M12 15.1v5.4M3.5 12h5.4M15.1 12h5.4',
  ],
  gear: [
    'M12 8.6a3.4 3.4 0 1 0 0 6.8 3.4 3.4 0 0 0 0-6.8z',
    'M12 2.6v2.7M12 18.7v2.7M4.5 12H1.8M22.2 12h-2.7M6.3 6.3 4.4 4.4M19.6 19.6l-1.9-1.9M17.7 6.3l1.9-1.9M4.4 19.6l1.9-1.9',
  ],
  paw: [
    'M6.6 7.3a1.9 1.9 0 1 0 0 3.8 1.9 1.9 0 0 0 0-3.8z',
    'M12 5.2a1.9 1.9 0 1 0 0 3.8 1.9 1.9 0 0 0 0-3.8z',
    'M17.4 7.3a1.9 1.9 0 1 0 0 3.8 1.9 1.9 0 0 0 0-3.8z',
    'M12 11.4c2.9 0 5.5 2.2 5.5 4.7 0 1.9-1.5 3.1-3.4 3.1-1 0-1.4-.4-2.1-.4s-1.1.4-2.1.4c-1.9 0-3.4-1.2-3.4-3.1 0-2.5 2.6-4.7 5.5-4.7z',
  ],
  dumbbell: ['M4.7 9.4v5.2M7.7 7.9v8.2M16.3 7.9v8.2M19.3 9.4v5.2M7.7 12h8.6'],
  bag: [
    'M4.8 7.8h14.4l-1.2 12.1a1.7 1.7 0 0 1-1.7 1.5H7.7a1.7 1.7 0 0 1-1.7-1.5z',
    'M8.9 7.8V6a3.1 3.1 0 0 1 6.2 0v1.8',
  ],
  grid: [
    'M3.4 5.2h7v7h-7z',
    'M13.6 5.2h7v7h-7z',
    'M3.4 13.6h7v7h-7z',
    'M13.6 13.6h7v7h-7z',
  ],
}

export function CategoryGlyph({ name, size = 15 }) {
  const paths = GLYPHS[name] || GLYPHS.grid

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="cat-glyph"
    >
      {paths.map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  )
}

/** «1 оголошення / 3 оголошення / 16 оголошень» — the number and the word agree. */
export function pluralListings(count) {
  const n = Math.abs(Math.round(Number(count) || 0))
  const mod10 = n % 10
  const mod100 = n % 100
  if (mod10 === 1 && mod100 !== 11) return 'оголошення'
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'оголошення'
  return 'оголошень'
}

// The plate: 28px on a phone, 36px from `sm`. Small enough that eighteen tiles
// stay a compact index, big enough that the glyph is legible — and small enough
// on a 320px screen that «Будівництво і ремонт» still wraps between words
// instead of breaking mid-word. Obsidian body with
// a hairline of light along its top edge — a pressed-metal badge, not a coloured
// sticker: eighteen of these in one grid must still read as black · gold · white.
// On hover the badge flips to gold with obsidian ink (7.6:1), which is the same
// pair of tones the «Подати оголошення» button uses.
const PLATE =
  'grid h-7 w-7 shrink-0 place-items-center overflow-hidden rounded-md border border-graphite bg-gradient-to-b from-graphite to-dark text-gold shadow-[inset_0_1px_0_rgba(255,255,255,0.15)] transition-colors duration-200 group-hover:border-gold/60 group-hover:from-gold group-hover:to-primary group-hover:text-dark sm:h-9 sm:w-9 sm:rounded-lg'

/**
 * <CategoryCard tile={tile} count={12} active={false} open={false} onToggle={fn} />
 *
 * `tile` is a row from the feed (`{ slug, name, hint, icon, imageUrl, href, chips }`)
 * or from the built-in taxonomy — the two shapes are normalized in
 * PopularCategories.jsx, so this component only draws.
 */
export default function CategoryCard({
  tile,
  count = 0,
  active = false,
  open = false,
  onToggle = null,
  panelId = '',
  className = '',
}) {
  if (!tile) return null

  const hasChips = Array.isArray(tile.chips) && tile.chips.length > 0
  const countLabel = count > 0 ? `${count} ${pluralListings(count)}` : tile.hint || 'Незабаром'

  return (
    <article
      data-category-tile={tile.slug || ''}
      className={cn(
        'group relative flex h-full items-stretch overflow-hidden rounded-lg border bg-surface transition-colors duration-200',
        open
          ? 'border-gold/60'
          : active
            ? 'border-gold/50'
            : 'border-line hover:border-gold/45 hover:bg-bg',
        className
      )}
    >
      <Link
        to={tile.href || '/catalog'}
        aria-current={active ? 'page' : undefined}
        className="flex min-w-0 flex-1 items-center gap-1 px-1 py-1.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/40 sm:gap-2 sm:px-2 sm:py-2"
      >
        <span aria-hidden="true" className={PLATE}>
          {tile.imageUrl ? (
            <img
              src={tile.imageUrl}
              alt=""
              width={36}
              height={36}
              loading="lazy"
              className="h-full w-full object-cover"
            />
          ) : (
            <CategoryGlyph name={tile.icon} />
          )}
        </span>

        <span className="min-w-0 flex-1">
          {/* Two lines, not one: «Будівництво і ремонт» wraps on a 320px phone
              instead of turning into «Будівни…». */}
          <span className="line-clamp-2 block font-sans text-[11.5px] font-bold leading-[1.15] text-text transition-colors duration-200 group-hover:text-primary sm:text-[12px]">
            {tile.name}
          </span>

          <span
            className={cn(
              'mt-0.5 block truncate font-sans text-[10px] leading-tight tabular-nums',
              count > 0 ? 'font-semibold text-primary' : 'text-text-muted'
            )}
          >
            {countLabel}
          </span>
        </span>
      </Link>

      {hasChips && onToggle ? (
        <button
          type="button"
          onClick={() => onToggle(tile.slug)}
          aria-expanded={open}
          aria-controls={panelId || undefined}
          aria-label={`Підкатегорії: ${tile.name}`}
          className={cn(
            // 28px on a phone, 32px from `sm` — a full-height strip that a thumb
            // can hit without stealing the two lines of the tile's own name.
            'grid w-7 shrink-0 place-items-center border-l transition-colors duration-200 sm:w-8',
            open
              ? 'border-gold/40 bg-dark text-gold'
              : 'border-line text-text-muted hover:bg-bg hover:text-primary'
          )}
        >
          <svg
            width="12"
            height="12"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className={cn('transition-transform duration-200', open && 'rotate-180')}
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        </button>
      ) : null}
    </article>
  )
}
