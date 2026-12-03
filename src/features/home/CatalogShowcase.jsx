import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useSiteTexts } from '../../store/siteTexts.jsx'
import { splitByTier } from '../../lib/listingTiers.js'
import ItemCard from '../catalog/ItemCard.jsx'
import Container from '../../components/ui/Container.jsx'
import SectionHead from './SectionHead.jsx'
import PromotedRow from './PromotedRow.jsx'

// ── The goods, straight after the categories ────────────────────────────────
// The real assortment, in three storeys: VIP first, ТОП under it, then
// everything else. The cards are the same ItemCard the catalog page uses, so a
// listing can never look different here and there.
//
// The data and the filter engine are owned by HomePage and passed in: the hero
// search writes `?q=`, a category tile writes `?category=`, and this section
// simply shows the result — one load, one state, no second copy of the
// assortment to keep in sync.
//
// Dense by contract: a 2-up grid on a phone, 4-up from `xl`, `gap-2.5`, and a
// head of three short lines. Nothing is stretched edge to edge — it all sits in
// the 1240px column.
export default function CatalogShowcase({
  items = [],
  filters = null,
  loading = false,
  // The paid rows the front page's feed already worked out (`{ vip, top }`).
  // When the page passes them, the two storeys below use exactly those cards —
  // the same listing, the same frame, the same budget as «Рекомендовані». When
  // it does not, they are split out of `items` as before, so the section keeps
  // working on its own.
  promoted = null,
  limit = 0,
}) {
  const { t } = useSiteTexts()

  const query = String(filters?.query || '').trim()
  const filtered = filters?.filtered || items
  const empty = filtered.length === 0
  const reset = filters?.reset || (() => {})
  // A search, a category tile or a price range is on — so the way back is shown.
  const filtersActive = Boolean(filters?.hasActiveFilters)

  const tiers = useMemo(() => splitByTier(filtered), [filtered])
  const paidVip = Array.isArray(promoted?.vip) && promoted.vip.length ? promoted.vip : tiers.vip
  const paidTop = Array.isArray(promoted?.top) && promoted.top.length ? promoted.top : tiers.top
  const cap = Number(limit) > 0 ? Number(limit) : 0
  const vipRows = cap ? paidVip.slice(0, cap) : paidVip
  const topRows = cap ? paidTop.slice(0, cap) : paidTop
  // A card can only stand in one storey: if the page handed in the paid rows
  // from the feed, the same listing must not appear again in «Решта».
  const paidIds = new Set([...vipRows, ...topRows].map((row) => String(row.id)))
  const restRows = paidIds.size ? tiers.rest.filter((row) => !paidIds.has(String(row.id))) : tiers.rest
  const hasPromoted = vipRows.length > 0 || topRows.length > 0

  const title = query
    ? t('home.catalog.searchTitle', 'Результати пошуку')
    : t('home.catalog.title', 'Усі товари та оголошення')

  const subtitle = query
    ? t('home.catalog.searchResults', 'Знайдено за запитом «{query}»').replace('{query}', query)
    : t(
        'home.catalog.subtitle',
        'Усі розділи в одному місці: шукайте за назвою, обирайте категорію та фільтруйте за ціною.'
      )

  return (
    <section
      id="catalog"
      /* The sticky bar is 56px + the phone's own search row ≈ 104px, so an
         anchor jump has to stop BELOW it — otherwise «Дивитися оголошень»
         scrolls the section head under the black strip and the visitor lands
         on a photo with no title. From `md` the search moves into the bar and
         80px is enough. */
      className="scroll-mt-[7rem] bg-bg pb-7 pt-5 sm:pb-8 sm:pt-6 md:scroll-mt-20"
    >
      <Container>
        <SectionHead
          kicker={t('home.catalog.badge', 'Каталог')}
          title={title}
          subtitle={subtitle}
          action={
            <div className="flex items-center gap-3 pb-0.5">
              {/* The size of the assortment — a figure, not a sentence. */}
              <p className="text-right">
                <span className="block font-sans text-lg font-extrabold leading-none tabular-nums text-price">
                  {loading ? '—' : filtered.length}
                </span>
                <span className="mt-1 block font-sans text-[9.5px] font-semibold uppercase leading-none tracking-[0.1em] text-text-muted">
                  {t('home.catalog.countLabel', 'позицій у каталозі')}
                </span>
              </p>

              <Link
                to="/catalog"
                className="group inline-flex items-center gap-1.5 border-l border-line pl-3 font-sans text-[11px] font-bold uppercase tracking-[0.1em] text-primary transition-colors duration-200 hover:text-text"
              >
                {t('home.catalog.all', 'Усі')}
                <span
                  aria-hidden
                  className="text-sm leading-none transition-transform duration-200 group-hover:translate-x-0.5"
                >
                  →
                </span>
              </Link>
            </div>
          }
        />

        {/* A search or a category tile is on: one quiet way back. */}
        {filtersActive && (
          <button
            type="button"
            onClick={reset}
            className="mt-2.5 inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-2 py-1 font-sans text-[10.5px] font-bold uppercase tracking-[0.08em] text-text-muted transition-colors duration-200 hover:border-primary/40 hover:text-primary"
          >
            <span aria-hidden className="text-sm leading-none">
              ×
            </span>
            {t('home.catalog.reset', 'Скинути фільтри')}
          </button>
        )}

        <div className="mt-3.5">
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
          ) : empty ? (
            <div className="ledger-panel px-4 py-9 text-center sm:px-6">
              <h3 className="font-display text-[13px] font-extrabold uppercase tracking-[-0.01em] text-text">
                {t('home.catalog.empty', 'Нічого не знайдено')}
              </h3>
              <p className="mx-auto mt-1.5 max-w-md font-sans text-[12.5px] leading-snug text-text-muted">
                {query
                  ? t(
                      'home.catalog.queryEmpty',
                      'За запитом «{query}» нічого не знайшлося. Спробуйте інший запит або скиньте фільтри.'
                    ).replace('{query}', query)
                  : t(
                      'home.catalog.emptyText',
                      'У цьому розділі поки що немає оголошень. Загляньте пізніше або оберіть інший розділ.'
                    )}
              </p>
              <button
                type="button"
                onClick={reset}
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 font-sans text-[12px] font-bold text-white transition-all duration-200 hover:brightness-110 active:scale-[0.99]"
              >
                {t('home.catalog.reset', 'Скинути фільтри')}
              </button>
            </div>
          ) : (
            <div className="space-y-5">
              {/* First storey — VIP */}
              <PromotedRow tier="vip" items={vipRows} />

              {/* Second storey — ТОП */}
              <PromotedRow tier="top" items={topRows} />

              {/* Third storey — everything else */}
              {restRows.length > 0 && (
                <section aria-label={t('home.catalog.allTitle', 'Усі оголошення')}>
                  {hasPromoted && (
                    <header className="flex flex-wrap items-center gap-x-2.5 gap-y-1 border-t border-line pt-3">
                      <h3 className="font-display text-[12px] font-extrabold uppercase tracking-[-0.01em] text-text sm:text-[13px]">
                        {t('home.catalog.restTitle', 'Решта оголошень')}
                      </h3>
                      <p className="hidden font-sans text-[11px] text-text-muted sm:block">
                        {t('home.catalog.allHint', 'Без VIP і ТОП — у звичайному порядку')}
                      </p>
                      <span className="ml-auto font-sans text-[11px] font-semibold tabular-nums text-text-muted">
                        {restRows.length}
                      </span>
                    </header>
                  )}

                  <div
                    className={`grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-3 xl:grid-cols-4 ${
                      hasPromoted ? 'mt-2.5' : ''
                    }`}
                  >
                    {restRows.map((item) => (
                      <ItemCard key={`${item.kind}-${item.id}`} item={item} basePath={item.basePath} />
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}
        </div>
      </Container>
    </section>
  )
}
