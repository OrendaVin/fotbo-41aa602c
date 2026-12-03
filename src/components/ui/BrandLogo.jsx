import { useSiteTexts } from '../../store/siteTexts.jsx'

// The site's logo lockup — a printed mark, not a placeholder.
//
// Anatomy: a brass mark tile (the initial of the name, drifting slowly through
// the brass ramp — see .animate-monogram in index.css), the full wordmark with
// its brass full stop («Market.») and, on wider screens, a letterspaced tagline
// separated by a hairline.
//
// The name and the tagline come from the admin panel
// ("Тексти сайту" → brand.name / brand.tagline / brand.initials), so the owner
// can rename the shop without a single line of code. The lockup is drawn in
// CSS and type — never an image — so it stays razor-sharp on every screen and
// can never fail to load on a slow phone connection.
//
// variant="dark"  — on the graphite header and footer (white wordmark)
// variant="light" — on paper/white surfaces
// size="sm" | "md" | "lg" — the pill, the header, the footer
export default function BrandLogo({
  variant = 'light',
  size = 'md',
  showTagline = true,
  showName = true,
}) {
  const { t } = useSiteTexts()

  const name = String(t('brand.name', 'Market') || '').trim() || 'Market'
  const tagline = t('brand.tagline', '')

  // The letter on the tile: the owner can pin it in the panel, otherwise it is
  // the first letter of the name — «Market» → «M». Never the whole word in
  // miniature, which reads as a squashed copy of the wordmark.
  const override = String(t('brand.initials', '') || '').trim()
  const letter = (override || name.slice(0, 1)).toUpperCase().slice(0, 2)

  const isDark = variant === 'dark'

  const SIZES = {
    sm: {
      tile: 'h-8 w-8 rounded-lg',
      letter: 'text-[14px]',
      name: 'text-[17px] sm:text-lg',
    },
    md: {
      tile: 'h-9 w-9 sm:h-10 sm:w-10 rounded-xl sm:rounded-xl',
      letter: 'text-[15px] sm:text-base',
      name: 'text-[17px] sm:text-xl lg:text-[22px]',
    },
    lg: {
      tile: 'h-11 w-11 sm:h-12 sm:w-12 rounded-xl sm:rounded-2xl',
      letter: 'text-lg sm:text-xl',
      name: 'text-2xl sm:text-3xl',
    },
  }
  const dims = SIZES[size] || SIZES.md

  const nameColor = isDark ? 'text-white' : 'text-text'
  const dotColor = isDark ? 'text-brass-light' : 'text-primary'
  const taglineColor = isDark ? 'text-white/60' : 'text-text-muted'
  const ruleColor = isDark ? 'bg-brass-light/70' : 'bg-primary/50'

  return (
    <span className={`group inline-flex min-w-0 items-center ${showName ? 'gap-2 sm:gap-2.5' : ''}`}>
      {/* ── The mark ── */}
      <span
        aria-hidden="true"
        className={`animate-monogram relative grid shrink-0 place-items-center ${dims.tile} shadow-lg shadow-primary/30 transition-transform duration-300 group-hover:scale-[1.04]`}
      >
        {/* Inner hairline — the crisp edge of a printed mark */}
        <span className="pointer-events-none absolute inset-0 rounded-[inherit] border border-white/25" />
        {/* Top-left sheen, so the tile reads as brass, not as flat orange */}
        <span className="pointer-events-none absolute inset-0 rounded-[inherit] bg-gradient-to-tr from-white/0 via-white/20 to-white/0" />
        <span className="pointer-events-none absolute inset-x-1 top-0 h-px rounded-full bg-white/50" />
        <span
          className={`relative font-serif ${dims.letter} font-extrabold leading-none tracking-[-0.02em] text-white`}
        >
          {letter}
        </span>
      </span>

      {/* ── Wordmark + tagline ── */}
      {showName && (
        <span className="flex min-w-0 flex-col justify-center">
          <span
            className={`relative inline-block truncate font-display ${dims.name} font-extrabold uppercase leading-none tracking-[-0.01em] ${nameColor}`}
          >
            {name}
            {/* The full stop — the one dot that makes the wordmark a logo */}
            <span className={`${dotColor} transition-opacity duration-300 group-hover:opacity-60`}>
              .
            </span>
            {/* Brass rule that grows under the name on hover */}
            <span
              aria-hidden="true"
              className={`absolute -bottom-1 left-0 h-[2px] w-0 rounded-full ${ruleColor} transition-all duration-300 group-hover:w-full`}
            />
          </span>

          {showTagline && tagline && (
            <span className="mt-1.5 hidden items-center gap-1.5 sm:flex">
              <span aria-hidden="true" className={`h-px w-3 ${ruleColor}`} />
              <span
                className={`font-sans text-[9px] font-semibold uppercase leading-none tracking-[0.26em] ${taglineColor}`}
              >
                {tagline}
              </span>
            </span>
          )}
        </span>
      )}
    </span>
  )
}
