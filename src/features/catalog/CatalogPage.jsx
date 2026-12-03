import { Fragment, useEffect, useState } from 'react'
import { list } from '../../services/api.js'
import { useSiteTexts } from '../../store/siteTexts.jsx'
import { isPublicListing } from '../../lib/listingValidation.js'
import { isTopListing } from '../../lib/listingTiers.js'
import ItemCard from './ItemCard.jsx'
import CatalogFilters from './CatalogFilters.jsx'
import CatalogInfo from './CatalogInfo.jsx'
import TopLegend from './TopLegend.jsx'
import useCatalogFilters from './useCatalogFilters.js'
import { CATALOG_SECTIONS, sectionByCollection } from './catalogSections.js'
import { DEAL_TYPES } from '../../data/dealTypes.js'
import ArticleList from '../articles/ArticleList.jsx'
import BenefitsBlock from '../../components/sections/BenefitsBlock.jsx'
import Container from '../../components/ui/Container.jsx'
import AdSlotMount from '../../components/ads/AdSlotMount.jsx'
import { PageHead } from '../../components/layout/PageShell.jsx'

// ── «Каталог» — one dense ledger page, not a landing ───────────────────────
// A compact head (kicker → title → one lead line → the count), the filter bar,
// then the grid — all on the same 1240px column as the header and the footer.
// There is no hero band, no display-size heading and no empty strip above the
// first row: the visitor came here to look at goods, so the goods start within
// the first screen.
//
// THE ADDRESS IS THE STATE. `?q=`, `?category=`, `?city=`, `?price=`, `?sort=`,
// `?stock=`, `?deal=` are read by useCatalogFilters, and the header's search
// writes the first three — so a link found in Telegram opens the same narrowed
// list, and the back button walks the visitor's choices back. Whatever is
// narrowing the list is shown under the head with a way to drop it: a filter
// the visitor cannot see is a filter they cannot undo.
//
// Each catalog section is its own collection in db.json; they are merged here
// (each item keeps its section, `kind` and detail-page path) so search, price
// and sorting work across the whole assortment.
export default function CatalogPage() {
  const { t } = useSiteTexts()
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let alive = true

    // Only positions the owner has approved reach the storefront: a seller's
    // fresh submission stays invisible until moderation passes. The server
    // already hides them — the filter here keeps the rule explicit.
    // `isPublicListing` also accepts `auto_approved`, the status the automatic
    // screening gives a listing it found nothing wrong with.
    const approved = (rows) =>
      (Array.isArray(rows) ? rows : []).filter((item) => isPublicListing(item))

    // Every section of the catalog, in display order. The list lives in
    // catalogSections.js so a section can never be silently left out of the
    // storefront («Електроніка» used to be).
    Promise.all(CATALOG_SECTIONS.map((section) => list(section.collection).catch(() => [])))
      .then((results) => {
        if (!alive) return
        const allItems = results.flatMap((rows, index) =>
          approved(rows).map((item) => ({
            ...item,
            kind: CATALOG_SECTIONS[index].collection,
            category: CATALOG_SECTIONS[index].collection,
            basePath: CATALOG_SECTIONS[index].basePath,
          }))
        )
        setItems(allItems)
        setLoading(false)
      })
      .catch(() => {
        if (alive) setLoading(false)
      })

    return () => {
      alive = false
    }
  }, [])

  const filters = useCatalogFilters(items)
  const {
    filtered,
    category,
    city,
    query,
    deal,
    setCity,
    setQuery,
    reset,
    hasActiveFilters,
  } = filters

  // The heading names the open section; inside «Нерухомість» it also names the
  // chosen deal type, so a shared link reads «Нерухомість · Оренда».
  const dealLabel = DEAL_TYPES.find((item) => item.value === deal)?.label || ''
  const activeSection = sectionByCollection(category)
  const baseHeading =
    category === 'boxes'
      ? t('catalog.boxesTitle')
      : category === 'pallets'
        ? t('catalog.palletsTitle')
        : category === 'realestate'
          ? t('catalog.realestateTitle', 'Нерухомість')
          : activeSection
            ? activeSection.label
            : t('catalog.title')
  const heading = dealLabel ? `${baseHeading} · ${dealLabel}` : baseHeading

  const searchWords = query.trim()
  const narrowed = searchWords !== '' || city !== ''

  // The paid head of the grid: listings whose ТОП window is running right now.
  // Read against the clock (`isTopListing` → `promotionWindows`), so a ТОП that
  // has ended is simply an ordinary card and this line stops being printed.
  const topCount = loading ? 0 : filtered.filter((item) => isTopListing(item)).length

  // The count block in the head: a figure, not a sentence.
  const aside = (
    <>
      <p className="text-right">
        <span className="block font-sans text-lg font-extrabold leading-none tabular-nums text-price">
          {loading ? '—' : filtered.length}
        </span>
        <span className="mt-1 block font-sans text-[9.5px] font-semibold uppercase leading-none tracking-[0.1em] text-text-muted">
          {t('catalog.countLabel', 'позицій у каталозі')}
        </span>
      </p>
      {hasActiveFilters && (
        <button
          type="button"
          onClick={reset}
          className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line bg-surface px-2.5 font-sans text-[10.5px] font-bold uppercase tracking-[0.08em] text-text-muted transition-colors duration-200 hover:border-primary/40 hover:text-primary"
        >
          <span aria-hidden className="text-sm leading-none">
            ×
          </span>
          {t('catalog.filters.reset', 'Скинути')}
        </button>
      )}
    </>
  )

  return (
    <>
      <section className="bg-bg pb-10 pt-4 sm:pt-5">
        {/* ── The head: one tight block, no hero band ── */}
        <Container>
          <PageHead
            kicker={t('catalog.badge')}
            title={heading}
            lead={t('catalog.subtitle')}
            titleClassName="uppercase"
            aside={aside}
          />

          {/* What is narrowing the list — and the one tap that drops it. */}
          {narrowed && (
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {searchWords && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-2 py-1 font-sans text-[11px] font-semibold text-text transition-colors duration-200 hover:border-primary/40 hover:text-primary"
                >
                  <span className="text-text-muted">
                    {t('catalog.chipQuery', 'Запит')}:
                  </span>
                  <span className="max-w-[12rem] truncate">«{searchWords}»</span>
                  <span aria-hidden className="text-sm leading-none text-text-muted">
                    ×
                  </span>
                </button>
              )}
              {city && (
                <button
                  type="button"
                  onClick={() => setCity('')}
                  className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-2 py-1 font-sans text-[11px] font-semibold text-text transition-colors duration-200 hover:border-primary/40 hover:text-primary"
                >
                  <span className="text-text-muted">{t('catalog.filters.city', 'Місто')}:</span>
                  <span className="max-w-[10rem] truncate">{city}</span>
                  <span aria-hidden className="text-sm leading-none text-text-muted">
                    ×
                  </span>
                </button>
              )}
            </div>
          )}
        </Container>

        {/* ── The filter bar — the same column as the head ── */}
        <div className="mt-3">
          <CatalogFilters filters={filters} resultCount={filtered.length} />
        </div>

        {/* The first place of the catalogue (registry key `catalog`): a strip
            between the filters and the first row of goods. It is drawn only
            while a banner here is paid and running — otherwise the page closes
            up and the grid starts where it always started. */}
        <AdSlotMount slotKey="catalog" className="mt-4" />

        <Container className="pt-4 sm:pt-5">
          {/* The paid head of the grid, named once above the first row. The grid
              itself is ordered ТОП-first by orderCatalogRows(); this line makes
              that order legible and says where VIP really shows up. */}
          {!loading && <TopLegend count={topCount} />}

          {loading ? (
            <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-3 xl:grid-cols-4">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
                <div key={i} className="overflow-hidden rounded-xl border border-line bg-surface">
                  <div className="aspect-[4/5] animate-pulse bg-black/5" />
                  <div className="space-y-2 p-3">
                    <div className="h-3.5 w-3/4 animate-pulse rounded bg-black/5" />
                    <div className="h-3 w-full animate-pulse rounded bg-black/5" />
                    <div className="h-5 w-1/2 animate-pulse rounded bg-black/5" />
                  </div>
                </div>
              ))}
            </div>
          ) : items.length === 0 ? (
            /* The whole catalog is empty — the most likely reason is the owner's
               «hide every visitor listing» switch, so the page says what is going
               on and where to ask, instead of a bare «нічого не знайдено». */
            <div className="ledger-panel px-4 py-9 text-center sm:px-6">
              <h2 className="font-serif text-base font-extrabold text-text sm:text-lg">
                {t('catalog.emptyTitle', 'Каталог тимчасово порожній')}
              </h2>
              <p className="mx-auto mt-1.5 max-w-md font-sans text-[12.5px] leading-snug text-text-muted">
                {t(
                  'catalog.emptyText',
                  'Власник сайту оновлює асортимент — частину оголошень ненадовго знято з показу. Загляньте трохи згодом, усе повернеться на свої місця.'
                )}
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={reset}
                    className="inline-flex items-center gap-2 rounded-lg bg-primary px-3.5 py-2 font-sans text-[12px] font-bold text-white transition-all duration-200 hover:brightness-110 active:scale-[0.99]"
                  >
                    {t('catalog.resetFilters')}
                  </button>
                )}
                <a
                  href={t('site.telegramUrl', 'https://t.me/Box_Pallet')}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-3.5 py-2 font-sans text-[12px] font-bold text-text transition-colors hover:border-primary/50 hover:text-primary"
                >
                  {t('catalog.emptyContact', 'Запитати в Telegram')}
                </a>
              </div>
            </div>
          ) : filtered.length === 0 ? (
            <div className="ledger-panel px-4 py-9 text-center sm:px-6">
              <h2 className="font-serif text-base font-extrabold text-text sm:text-lg">
                {t('catalog.nothingFoundTitle')}
              </h2>
              <p className="mx-auto mt-1.5 max-w-md font-sans text-[12.5px] leading-snug text-text-muted">
                {searchWords
                  ? t(
                      'catalog.queryEmpty',
                      'За запитом «{query}» нічого не знайшлося. Спробуйте інший запит або скиньте фільтри.'
                    ).replace('{query}', searchWords)
                  : t('catalog.nothingFoundText')}
              </p>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={reset}
                  className="mt-4 inline-flex items-center gap-2 rounded-lg bg-primary px-3.5 py-2 font-sans text-[12px] font-bold text-white transition-all duration-200 hover:brightness-110 active:scale-[0.99]"
                >
                  {t('catalog.resetFilters')}
                </button>
              )}
              {!searchWords && (
                <p className="mx-auto mt-3 max-w-md font-sans text-[11.5px] leading-snug text-text-muted/80">
                  {t(
                    'catalog.mayBeHidden',
                    'Частину оголошень власник сайту міг тимчасово зняти з показу — вони повернуться в каталог найближчим часом.'
                  )}
                </p>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-3 xl:grid-cols-4">
              {filtered.map((item, index) => (
                <Fragment key={`${item.kind}-${item.id}`}>
                  <ItemCard item={item} basePath={item.basePath} />
                  {/* The place inside the grid (registry key `catalog_grid`):
                      one full row after the first four cards, so the strip never
                      squeezes into a card's cell and no column is left empty. */}
                  {index === 3 && filtered.length > 4 && (
                    <AdSlotMount slotKey="catalog_grid" variant="grid" />
                  )}
                </Fragment>
              ))}
            </div>
          )}
        </Container>

        {/* THE PLACE INSIDE THE GRID, WHEN THERE IS NO ROW TO HOLD IT.
            Above, `catalog_grid` is drawn after the fourth card — which needs at
            least five results. A search that found two things, a section that is
            empty this week, and the place would still be sold in the panel while
            the page could never show it. So when the grid cannot carry the
            strip, it stands directly under the list (or under the «нічого не
            знайдено» panel) and a paid banner is seen all the same. Nothing
            paid → nothing drawn, exactly as everywhere else. */}
        {!loading && filtered.length <= 4 && (
          <AdSlotMount slotKey="catalog_grid" className="mt-3" />
        )}

        {/* Reading sections and the answers strip — below the goods, never above */}
        <Container className="mt-7 space-y-6">
          <ArticleList section="boxes" />
          <ArticleList section="pallets" />
          <CatalogInfo />
        </Container>

        {/* The last place of the catalogue (registry key `catalog_bottom`): the
            strip under the final row of goods. Empty → nothing is drawn. */}
        <AdSlotMount slotKey="catalog_bottom" className="mt-6" />
      </section>

      {/* «Чому купувати в нас» — the benefits strip above the footer */}
      <BenefitsBlock />
    </>
  )
}
