import { Link } from 'react-router-dom'
import Container from '../../components/ui/Container.jsx'
import Eyebrow from '../../components/ui/Eyebrow.jsx'
import { useAuth } from '../../store/authStore.jsx'
import { heroHref } from '../../lib/heroBanner.js'
import { LISTING_COMPOSER_PATH, postListingPath } from '../../lib/listingEntry.js'
import HeroAdCard from './HeroAdCard.jsx'

// ── The first screen: the graphite-and-gold shop window ─────────────────────
// One dark band that continues the header instead of interrupting it. Left:
// the eyebrow, the headline in two lines (the second in champagne), one line
// of explanation and two actions. Right: the AD PLACE — «Розмістити рекламу»
// (see HeroAdCard.jsx).
//
// THE WORDS ARE DATA. Everything readable here comes from the `homeHero` row in
// db.json (see src/features/home/heroDefaults.js and /admin/home-hero), so the
// owner can rewrite the banner — or switch it off — without a developer. The
// renderer only guarantees the shape: a missing field falls back to its default
// and a link is checked before it is drawn.
//
// COMPACT BY CONTRACT. The band is ~200px on a phone and ~260px on a desk
// screen: no poster headline, no empty theatre above the categories. The ad
// place is drawn at every width — on a phone under the two buttons, from `lg`
// beside them — because it is content the shop sells, not ornament. It is
// clipped by its own frame, so nothing can ever widen the page.
//
// THE OLD FIGURE STRIP IS GONE. The three counters (listings · sections · free)
// used to sit under the buttons; they took the height of a whole card on a phone
// and told a visitor nothing they could act on. The figures are still live where
// they matter — the category tiles count their own listings, and the catalogue
// prints its own total.

/** A CTA that stays a router link for our own pages and a plain link for the world. */
function HeroCta({ href, external = false, className, children }) {
  if (!href) return null
  if (external) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
        {children}
      </a>
    )
  }
  return (
    <Link to={href} className={className}>
      {children}
    </Link>
  )
}

/** The banner with its switch off: one ruled line, heading and one way in. */
function SlimHero({ hero, primary, className }) {
  return (
    <section className="border-b border-line-dark bg-dark text-white">
      <Container className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
        <h1 className="min-w-0 font-display text-[1rem] font-extrabold uppercase leading-tight tracking-[-0.015em] text-white sm:text-[1.15rem]">
          {hero.title}{' '}
          {hero.titleAccent ? <span className="text-champagne">{hero.titleAccent}</span> : null}
        </h1>

        <HeroCta href={primary.href} external={primary.external} className={className}>
          {hero.primaryCtaLabel}
          <span aria-hidden className="text-sm leading-none">
            →
          </span>
        </HeroCta>
      </Container>
    </section>
  )
}

const CTA_PRIMARY =
  'group inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-gold px-2.5 py-2 font-sans text-[11px] font-extrabold text-dark transition-all duration-200 hover:brightness-105 active:scale-[0.98] sm:px-3.5 sm:text-xs'

const CTA_SECONDARY =
  'inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-line-dark px-2.5 py-2 font-sans text-[11px] font-extrabold text-white transition-colors duration-200 hover:border-gold/50 hover:text-gold sm:px-3.5 sm:text-xs'

export default function HeroPanel({ hero }) {
  const { user, seller } = useAuth()

  if (!hero) return null

  const primary = heroHref(hero.primaryCtaHref)

  // The second button is the listing composer by default — and the composer is
  // reached through whichever door fits this visitor (sign in → shop → form,
  // the same rule as the header). An address the owner typed in the panel wins.
  const storedSecondary = heroHref(hero.secondaryCtaHref)
  const secondaryIsComposer =
    !hero.secondaryCtaHref || storedSecondary.href === LISTING_COMPOSER_PATH
  const secondary = {
    href: secondaryIsComposer ? postListingPath({ user, seller }) : storedSecondary.href,
    external: secondaryIsComposer ? false : storedSecondary.external,
  }

  if (hero.active === false) {
    return <SlimHero hero={hero} primary={primary} className={CTA_PRIMARY} />
  }

  return (
    <section className="relative overflow-hidden border-b border-line-dark bg-dark text-white">
      {/* Two slow pools of light — one warm gold, one graphite haze. They cost no
          height, they are clipped by the band (`contain: paint` inside
          `.light-bloom`) and they are the only ornament the first screen gets. */}
      <div
        aria-hidden="true"
        className="light-bloom light-bloom--warm animate-light-drift pointer-events-none -right-28 -top-28 h-64 w-64"
      />
      <div
        aria-hidden="true"
        className="light-bloom light-bloom--cool pointer-events-none -left-32 bottom-0 h-56 w-56"
      />

      <Container className="relative pb-3.5 pt-3 sm:pb-5 sm:pt-4">
        <div className="grid gap-3 sm:gap-4 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)] lg:items-stretch lg:gap-6">
          {/* ── The words and the two buttons ── */}
          <div className="min-w-0">
            {hero.eyebrow ? (
              <Eyebrow tone="dark" rule>
                {hero.eyebrow}
              </Eyebrow>
            ) : null}

            <h1 className="mt-2 text-balance font-display text-[1.4rem] font-extrabold uppercase leading-[1.14] tracking-[-0.02em] text-white min-[400px]:text-[1.55rem] sm:text-[1.85rem] lg:text-[2.05rem]">
              {hero.title}
              {hero.titleAccent ? (
                <span className="block text-champagne">{hero.titleAccent}</span>
              ) : null}
            </h1>

            {hero.subtitle ? (
              <p className="mt-2 max-w-xl text-pretty font-sans text-[12.5px] leading-relaxed text-pewter sm:text-[13px]">
                {hero.subtitle}
              </p>
            ) : null}

            {/* Two actions on one row even at 320px: the grid splits them evenly
                and each keeps a 40px tap target. */}
            <div className="mt-3 grid max-w-md grid-cols-2 gap-2 sm:flex sm:items-center">
              <HeroCta href={primary.href} external={primary.external} className={CTA_PRIMARY}>
                <span className="min-w-0 text-center leading-tight">{hero.primaryCtaLabel}</span>
                <span
                  aria-hidden
                  className="hidden text-sm leading-none transition-transform duration-200 group-hover:translate-x-0.5 sm:inline"
                >
                  →
                </span>
              </HeroCta>

              <HeroCta
                href={secondary.href}
                external={secondary.external}
                className={CTA_SECONDARY}
              >
                <span className="min-w-0 text-center leading-tight">{hero.secondaryCtaLabel}</span>
              </HeroCta>
            </div>
          </div>

          {/* ── The ad place ──
              A sellable slot, not ornament: on a phone it stacks full-width
              under the two buttons, from `lg` it fills the height of the words
              beside it. `min-w-0` on the grid columns and `w-full` inside the
              card are what keep a 320px screen from ever scrolling sideways. */}
          <HeroAdCard className="w-full lg:min-h-[12.5rem]" />
        </div>

        {/* The closing hairline of the dark band: a short gold tick — the same
            motif that fences every block of the page. */}
        <div aria-hidden="true" className="mt-3 flex items-center gap-0 sm:mt-4">
          <span className="h-[2px] w-12 shrink-0 rounded-full bg-gold" />
          <span className="h-px flex-1 bg-line-dark" />
        </div>
      </Container>
    </section>
  )
}
