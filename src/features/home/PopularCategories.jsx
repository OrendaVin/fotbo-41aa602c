import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useSiteTexts } from '../../store/siteTexts.jsx'
import Container from '../../components/ui/Container.jsx'
import Reveal from './Reveal.jsx'
import SectionHead from './SectionHead.jsx'
import CategoryCard from './CategoryCard.jsx'
import { countCategories } from '../../data/homeCategories.js'
import { chipsWithHrefs, tileHref, visibleCategoryTiles } from '../../lib/homeCategoryTree.js'

// ── Popular categories — the index a buyer starts from ──────────────────────
// A tight grid of doors under the banner: eighteen sections of the shop, each
// with the LIVE number of listings behind it, and each with its subcategories
// one tap away. Nothing here is a picture: a tile opens a real catalogue
// address, and a chip opens a real filter inside it («Седани», «Оренда»,
// «Кросівки»). The taxonomy and the addresses are written once in
// src/data/homeCategories.js and seeded into `homeCategories` in db.json, where
// the owner renames, re-orders and hides tiles in the panel; this file only
// draws what the page is given.
//
// WHERE THE TILES COME FROM
//   1. `tiles` — the home feed's own list (`GET /api/home` → categories.tiles):
//      already ordered by the owner, already counted over the WHOLE shop,
//      already carrying `href` and `chips[].href`. This is the normal path.
//   2. The built-in taxonomy, when the page has no feed (a static render, a
//      failed request): the front door never loses its categories because one
//      request did not answer.
//
// DENSITY, WHICH IS THE POINT
// Two tiles per row on a phone (140px each at 320px — glyph, two lines of text
// and a subcategory toggle fit, and nothing is ever wider than the column, so
// no tile can push the page sideways), three from `sm`, four from `md`, five
// from `lg`, six from `xl`. A tile costs ~50px, so the whole index is scanned in
// one look instead of scrolled through like a gallery.
//
// WHERE THE CHIPS OPEN — the whole reason this file measures the grid.
// The subcategories are collapsed by default: eighteen tiles with five chips
// each would be a screen of taxonomy before a single product. One tap opens
// exactly one panel. The panel is placed INSIDE the grid as a full-width item,
// right after the row of the tile that was tapped (`col-span-full`), so the
// chips appear under the thumb instead of a screen lower — and because the
// column count changes with the window (2 → 6), the row is measured here, from
// the same breakpoints the grid classes use. A second tap, Escape or the ×
// closes it again.

const PANEL_ID = 'home-category-subcategories'

// The grid's own breakpoints, in one place. They must mirror the `sm / md / lg /
// xl` classes on the grid below — a panel placed by a different number of
// columns would open under the wrong row.
const COLUMN_STEPS = [
  { minWidth: 1280, columns: 6 },
  { minWidth: 1024, columns: 5 },
  { minWidth: 768, columns: 4 },
  { minWidth: 640, columns: 3 },
]
const BASE_COLUMNS = 2

const columnsAt = (width) => {
  const step = COLUMN_STEPS.find((entry) => width >= entry.minWidth)
  return step ? step.columns : BASE_COLUMNS
}

/** How many tiles sit on one row right now — 2 on a phone, 6 on a wide screen. */
function useGridColumns() {
  const [columns, setColumns] = useState(() =>
    typeof window === 'undefined' ? BASE_COLUMNS : columnsAt(window.innerWidth)
  )

  useEffect(() => {
    if (typeof window === 'undefined') return undefined

    let frame = 0
    const measure = () => {
      // One measurement per frame: a phone that rotates fires a burst of
      // `resize` events and every one of them would re-render the grid.
      if (frame) return
      frame = window.requestAnimationFrame(() => {
        frame = 0
        setColumns(columnsAt(window.innerWidth))
      })
    }

    measure()
    window.addEventListener('resize', measure)
    window.addEventListener('orientationchange', measure)

    return () => {
      window.removeEventListener('resize', measure)
      window.removeEventListener('orientationchange', measure)
      if (frame) window.cancelAnimationFrame(frame)
    }
  }, [])

  return columns
}

/** Feed tile → the one shape CategoryCard draws. */
function fromFeed(tile) {
  return {
    slug: String(tile?.slug || tile?.id || ''),
    name: String(tile?.name || ''),
    hint: String(tile?.hint || ''),
    icon: String(tile?.icon || 'grid'),
    imageUrl: String(tile?.imageUrl || ''),
    href: String(tile?.href || '/catalog'),
    count: Number(tile?.count) || 0,
    chips: (Array.isArray(tile?.chips) ? tile.chips : []).map((chip) => ({
      slug: String(chip?.slug || ''),
      label: String(chip?.label || chip?.name || ''),
      href: String(chip?.href || '/catalog'),
      count: Number(chip?.count) || 0,
    })),
  }
}

/** The one open tile's chips — a ruled strip inside the grid, never a modal. */
function SubcategoriesPanel({ tile, chips, panelRef, onClose }) {
  const { t } = useSiteTexts()

  return (
    <div
      id={PANEL_ID}
      ref={panelRef}
      role="region"
      aria-label={`${t('home.popular.subs', 'Підкатегорії')}: ${tile.name}`}
      className="col-span-full scroll-mt-28 rounded-lg border border-gold/40 bg-surface px-2.5 py-2 sm:px-3 sm:py-2.5"
    >
      <div className="flex items-center justify-between gap-3">
        <p className="min-w-0 truncate font-sans text-[10.5px] font-semibold uppercase leading-none tracking-[0.1em] text-primary">
          {tile.name}
          <span className="text-text-muted">{` · ${t('home.popular.subs', 'Підкатегорії')}`}</span>
        </p>

        <div className="flex shrink-0 items-center gap-2.5">
          <Link
            to={tile.href}
            className="font-sans text-[11px] font-semibold text-text-muted transition-colors duration-200 hover:text-primary"
          >
            {t('home.popular.whole', 'Уся категорія')} →
          </Link>

          <button
            type="button"
            onClick={onClose}
            aria-label={t('home.popular.close', 'Закрити підкатегорії')}
            className="grid h-7 w-7 place-items-center rounded-md border border-line text-text-muted transition-colors duration-200 hover:border-gold/50 hover:text-primary"
          >
            <svg
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
      </div>

      {chips.length > 0 ? (
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {chips.map((chip) => (
            <Link
              key={chip.slug}
              to={chip.href}
              className="inline-flex items-center gap-1.5 rounded-full border border-line bg-bg px-2.5 py-1 font-sans text-[11.5px] leading-none text-text transition-colors duration-200 hover:border-gold/60 hover:text-primary"
            >
              {chip.label}
              {chip.count > 0 && (
                <span className="font-sans text-[10px] tabular-nums text-text-muted">
                  {chip.count}
                </span>
              )}
            </Link>
          ))}
        </div>
      ) : (
        <p className="mt-1.5 font-sans text-[11.5px] leading-snug text-text-muted">
          {tile.hint || t('home.popular.noSubs', 'У цьому розділі підкатегорій немає.')}
        </p>
      )}
    </div>
  )
}

export default function PopularCategories({
  // The feed's tiles. Given them, every number is the shop's own and every
  // address is the one the server built.
  tiles = null,
  // The listings the page already loaded — the fallback's source of numbers.
  items = null,
  // The catalogue filter engine's counters, when a page has those instead.
  counts = {},
  activeCategory = 'all',
  // 0 = draw every tile the owner left switched on.
  limit = 0,
  className = '',
  title,
  subtitle,
}) {
  const { t } = useSiteTexts()
  const [openSlug, setOpenSlug] = useState('')
  const panelRef = useRef(null)
  const columns = useGridColumns()

  const rows = useMemo(() => {
    const feed = (Array.isArray(tiles) ? tiles : []).map(fromFeed).filter((tile) => tile.slug && tile.name)
    if (feed.length) return feed

    // ── The built-in taxonomy, with counters derived from the listings ──
    const derived = Array.isArray(items) ? countCategories(items) : null

    return visibleCategoryTiles([]).map((category) => {
      const bucket = derived?.[category.slug]
      const fromEngine = Number(counts[category.slug]) || 0

      return {
        slug: category.slug,
        name: category.name,
        hint: category.hint || '',
        icon: category.icon || 'grid',
        imageUrl: category.imageUrl || '',
        href: tileHref(category),
        count: bucket ? bucket.total : fromEngine,
        chips: chipsWithHrefs(category).map((chip) => ({
          slug: chip.slug,
          label: chip.label,
          href: chip.href,
          count: Number(bucket?.subs?.[chip.slug]) || 0,
        })),
      }
    })
  }, [tiles, items, counts])

  const shown = limit > 0 ? rows.slice(0, limit) : rows
  const openTile = shown.find((tile) => tile.slug === openSlug) || null

  // The tile that closes the open row: the panel is rendered right after it, as
  // a full-width grid item, so the chips land under the tapped row.
  const openIndex = openTile ? shown.findIndex((tile) => tile.slug === openTile.slug) : -1
  const openRowEnd =
    openIndex < 0 ? -1 : Math.min(shown.length, (Math.floor(openIndex / columns) + 1) * columns) - 1

  // Escape closes the panel — the keyboard's way out of a popover that just
  // appeared under the grid.
  useEffect(() => {
    if (!openSlug) return undefined

    const onKey = (event) => {
      if (event.key === 'Escape') setOpenSlug('')
    }

    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [openSlug])

  // A tapped row near the bottom of the screen gets its panel scrolled into
  // view — `block: 'nearest'`, so a panel that is already visible never moves
  // the page, and reduced-motion visitors get the jump without the animation.
  useEffect(() => {
    const node = panelRef.current
    if (!openSlug || !node || typeof node.scrollIntoView !== 'function') return

    const reduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches

    node.scrollIntoView({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' })
  }, [openSlug, openRowEnd])

  if (!shown.length) return null

  // Chips that currently hold nothing in a SHORT list are dead ends; but the
  // taxonomy stays whole when there is nothing to hide, because the shape of the
  // section is information the buyer is looking for.
  const chipsOf = (tile) => {
    const live = tile.chips.filter((chip) => chip.count > 0)
    return live.length >= 3 ? live : tile.chips
  }

  return (
    <section className={`bg-bg pb-5 pt-3.5 sm:pb-6 sm:pt-4 ${className}`} id="categories">
      <Container>
        {/* No micro-caps kicker over the name: «КАТАЛОГ» sat on top of
            «Популярні категорії» and said the same thing twice, one line
            taller. The section keeps its name, its one lead line and the way
            into the whole catalogue. */}
        <SectionHead
          title={title || t('home.popular.title', 'Популярні категорії')}
          subtitle={
            subtitle ||
            t(
              'home.popular.subtitle',
              'Усі розділи в одному місці — оберіть свій, і оголошення вже відфільтровані'
            )
          }
          action={
            <Link
              to="/catalog"
              className="group inline-flex items-center gap-1.5 pb-0.5 font-sans text-[11px] font-bold uppercase tracking-[0.1em] text-primary transition-colors duration-200 hover:text-text"
            >
              {t('home.categories.all', 'Усі категорії')}
              <span
                aria-hidden="true"
                className="text-sm leading-none transition-transform duration-200 group-hover:translate-x-0.5"
              >
                →
              </span>
            </Link>
          }
        />

        {/* One Reveal for the whole grid: eighteen observers to fade in eighteen
            tiles would cost more than the motion is worth. */}
        <Reveal className="mt-2.5 sm:mt-3">
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 sm:gap-2 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
            {shown.map((tile, index) => (
              <Fragment key={tile.slug}>
                <CategoryCard
                  tile={tile}
                  count={tile.count}
                  active={activeCategory === tile.slug}
                  open={openSlug === tile.slug}
                  onToggle={(slug) => setOpenSlug((current) => (current === slug ? '' : slug))}
                  panelId={PANEL_ID}
                />

                {openTile && index === openRowEnd && (
                  <SubcategoriesPanel
                    tile={openTile}
                    chips={chipsOf(openTile)}
                    panelRef={panelRef}
                    onClose={() => setOpenSlug('')}
                  />
                )}
              </Fragment>
            ))}
          </div>
        </Reveal>
      </Container>
    </section>
  )
}
