import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import BrandLogo from '../ui/BrandLogo.jsx'
import HeaderSearch from './HeaderSearch.jsx'
import HeaderActions from './HeaderActions.jsx'
import { useSiteTexts } from '../../store/siteTexts.jsx'

// ── The header: one obsidian bar, three zones, no wasted pixels ───────────
//
//   LEFT    the full MARKET lockup (mark + wordmark) — never an initials chip
//   CENTRE  the working search: «Що шукаєте?» + the gold «Знайти» key; it
//           writes /catalog?q=… and the catalog's own filter engine renders
//           the result
//   RIGHT   post a listing · messages · cart · account
//
// THE BAR WAS SIMPLIFIED ON THE OWNER'S INSTRUCTION. The two scope dropdowns
// («Усі розділи», «Усі міста») and the ☰ sitemap trigger are gone from it: the
// search now owns the room they took, and the four actions sit together on the
// right with no hole between them. Browsing by section, and the site map
// itself, live where they already existed — the catalogue's own filters, the
// home page's category grid and the footer's link columns. Nothing was
// duplicated to replace them; MobileMenu.jsx stays in the repository, only its
// trigger is no longer mounted here.
//
// THREE RULES THIS BAR STILL KEEPS
//
// 1. It is IN THE FLOW, and it is sticky. Every page therefore starts right
//    under it — no page has to guess the header's height, and no heading can
//    end up hidden behind an opaque black strip. It also stays on screen while
//    the visitor scrolls, so the search is never more than one tap away.
// 2. It is COMPACT: 56px on a phone, 64px from `sm`. On a phone the bar carries
//    the logo and the three thumb-sized controls, and the search takes a second
//    row of 44px — a field squeezed into the same row at 320px would cut every
//    label it holds.
// 3. Nothing here is decoration. Every glyph opens a real page.
//
// On a phone the five most-reached destinations (home · catalogue · post ·
// messages · profile) are also under the thumb in the fixed tab bar
// (MobileTabBar.jsx).
//
// The bar sits on the same 1240px `.page-col` as the page sections and the
// footer, so the logo above a page lines up with the first card of that page
// at every width. The class is written out (as in Footer.jsx) instead of going
// through `<Container>` because the shell IS the definition of that column.
export default function Header() {
  const { t } = useSiteTexts()
  const [scrolled, setScrolled] = useState(false)

  // Once the page has moved, the bar lifts off it with a shadow — the only
  // change the bar ever makes to itself.
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <header
      className={`sticky top-0 z-50 w-full border-b border-line-dark bg-dark text-white transition-shadow duration-300 ${
        scrolled ? 'shadow-lg shadow-black/35' : ''
      }`}
    >
      {/* The gold hairline on the very top edge — the one mark that makes an
          obsidian strip read as printed rather than as a template navbar. */}
      <div
        aria-hidden="true"
        className="h-[2px] bg-gradient-to-r from-transparent via-gold/65 to-transparent"
      />

      <div className="page-col flex h-14 items-center gap-2 sm:h-16 sm:gap-3">
        {/* ── Zone 1: the brand ── */}
        <Link
          to="/"
          aria-label={t('brand.name', 'Market')}
          className="flex min-w-0 shrink items-center"
        >
          <BrandLogo variant="dark" size="md" showTagline={false} />
        </Link>

        {/* ── Zone 2: the search (from `md`, where the bar has room) ──
            It takes every pixel the removed pickers used to hold: the field is
            the widest thing in the bar, which is what a marketplace wants. */}
        <div className="hidden min-w-0 flex-1 md:block md:max-w-[42rem]">
          <HeaderSearch variant="bar" />
        </div>

        {/* ── Zone 3: the actions ── */}
        <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-2">
          <HeaderActions />
        </div>
      </div>

      {/* The phone's own row for the search: the full width of the column, so
          the field is the largest thing in the header — which is where a
          marketplace wants the visitor's thumb. */}
      <div className="page-col pb-1.5 md:hidden">
        <HeaderSearch variant="row" />
      </div>
    </header>
  )
}
