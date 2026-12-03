// ── «СТОРІНКИ САЙТУ» — the first sub-view of «Місця розміщення» ─────────────
//
// Advertising is sold to a PAGE, so before a single strip can be offered the
// panel has to answer one question in full: which pages does this site have?
// This panel is that answer as a table — every public page with its name, its
// type, the address the site really opens, and whether a banner may stand there.
//
// WHERE THE ROWS COME FROM — and why this list cannot go stale
//
//   the ROUTES   src/lib/sitePages.js reads the very array the Router mounts
//                (handed over by router.jsx), so a public page added to the site
//                tomorrow is in this table by itself;
//   the CATALOG  a category is data, not code: the server derives the tree from
//                db.json and mergeInventory() folds both sources into ONE row
//                per address — so a category is never printed twice, and a
//                renamed category keeps its address instead of duplicating.
//
// Nothing on this screen is written down a second time, so nothing here can
// disagree with the site. Nothing here WRITES either: this step only connects
// the pages. Ad positions and their sizes are the next step, so the existing
// slots, banners, requests, orders and payments are untouched — and VIP/ТОП is
// a different system entirely and is not read here at all.
//
// THREE STATES, NONE OF THEM A LIE. The pages come from the bundle, so rows are
// on screen immediately; the catalog tree arrives a moment later. While it is on
// its way the strip says so. If the server does not answer, the list keeps
// working with the addresses the storefront itself links and offers «Спробувати
// ще» — an empty answer is never presented as «категорій немає».

import { useMemo, useState } from 'react'
import { AdminIcon, ICONS } from '../adminNav.js'
import useBannerInventory from './useBannerInventory.js'
import { filterSitePages, pagesCountLabel } from '../../../lib/sitePages.js'
import {
  TYPE_CHIP_CLASS,
  availabilityLabel,
  pageAvailability,
  pageTypeHint,
  pageTypeLabel,
  toneClass,
  typeFilterOptions,
} from './pageTypeLabels.js'

const INPUT_DARK =
  'w-full rounded-lg border border-line-dark bg-dark px-2.5 py-1.5 text-xs font-medium text-white placeholder:text-pewter/70 outline-none transition focus:border-gold/60 focus:ring-2 focus:ring-gold/20'

const TH =
  'whitespace-nowrap px-2.5 py-2 text-left text-[9.5px] font-extrabold uppercase tracking-[0.14em] text-pewter'

/** One place's standing: a dot, the word, and the sentence behind it. */
function StatusCell({ page }) {
  const id = pageAvailability(page)
  const tone = toneClass(id)
  return (
    <span className="inline-flex items-start gap-1.5">
      <span
        aria-hidden="true"
        className={`mt-1 h-1.5 w-1.5 shrink-0 rounded-full ring-2 ${tone.dot}`}
      />
      <span className="min-w-0">
        <span className={`block whitespace-nowrap text-[11px] font-semibold ${tone.word}`}>
          {availabilityLabel(id)}
        </span>
        {page.note ? (
          <span className="mt-0.5 block max-w-[19rem] text-[10px] leading-snug text-pewter">
            {page.note}
          </span>
        ) : null}
      </span>
    </span>
  )
}

export default function PageInventoryPanel({ inventory = null, className = '' }) {
  // The tab passes ONE read down to its sub-views; on its own the panel reads
  // the same inventory itself, so the component can stand anywhere unchanged.
  const own = useBannerInventory()
  const data = inventory || own

  const pages = useMemo(() => data.pages || [], [data.pages])
  const [query, setQuery] = useState('')
  const [type, setType] = useState('all')

  const options = useMemo(() => typeFilterOptions(pages), [pages])
  const shown = useMemo(() => filterSitePages(pages, { query, type }), [pages, query, type])

  const forAds = shown.filter((page) => pageAvailability(page) === 'open').length
  const filtering = Boolean(query.trim()) || type !== 'all'
  const activeType = options.find((option) => option.id === type) || null
  const loadingCategories = data.status === 'loading'
  const fallback = data.status === 'fallback'

  return (
    <section
      className={`overflow-hidden rounded-xl border border-line-dark bg-dark text-white ${className}`}
    >
      {/* ── The sub-view's own head: an eyebrow and two figures ───────────── */}
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-b border-line-dark bg-gradient-to-r from-graphite via-graphite/50 to-dark px-3.5 py-2 sm:px-4">
        <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-gold">
          Сторінки сайту
        </p>
        <p className="text-[10.5px] text-pewter">
          {loadingCategories
            ? 'Категорії каталогу завантажуються…'
            : 'список збирається з маршрутів сайту та каталогу автоматично'}
        </p>
      </div>

      {/* ── Search, type chips, counters ─────────────────────────────────── */}
      <div className="border-b border-line-dark px-3.5 py-2 sm:px-4">
        <div className="flex flex-wrap items-center gap-2">
          <label className="relative min-w-0 flex-1 basis-44">
            <span className="sr-only">Пошук сторінки за назвою або адресою</span>
            <AdminIcon
              paths={ICONS.search}
              className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-pewter"
            />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Пошук: назва сторінки або адреса…"
              className={`${INPUT_DARK} pl-8`}
            />
          </label>

          <div className="ml-auto flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] text-pewter">
            <span className="inline-flex items-baseline gap-1">
              <span className="text-xs font-extrabold tabular-nums text-gold">
                {shown.length}
              </span>
              {pagesCountLabel(shown.length)}
              {filtering ? ' у вибірці' : ' на сайті'}
            </span>
            <span className="inline-flex items-baseline gap-1">
              <span className="text-xs font-extrabold tabular-nums text-champagne">{forAds}</span>
              доступні для реклами
            </span>
            <span className="inline-flex items-baseline gap-1">
              <span className="text-xs font-extrabold tabular-nums text-pewter">
                {shown.length - forAds}
              </span>
              закриті
            </span>
          </div>
        </div>

        {/* Type chips — one row, scrolling inside its own window on a phone. */}
        <div className="table-scroll mt-2" role="group" aria-label="Фільтр за типом сторінки">
          <div className="flex w-max items-center gap-1 pb-0.5">
            {options.map((option) => {
              const active = option.id === type
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setType(option.id)}
                  aria-pressed={active}
                  title={option.hint || ''}
                  className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-[3px] text-[10.5px] font-bold transition ${
                    active
                      ? 'border-gold/60 bg-gold/15 text-gold'
                      : 'border-line-dark bg-graphite/60 text-pewter hover:border-gold/40 hover:text-champagne'
                  }`}
                >
                  {option.label}
                  <span className={`tabular-nums ${active ? 'text-gold' : 'text-pewter/80'}`}>
                    {option.count}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      </div>

      {fallback ? (
        <div className="flex flex-wrap items-center gap-2 border-b border-warn/30 bg-warn/10 px-3.5 py-2 sm:px-4">
          <p className="min-w-0 flex-1 text-[10.5px] leading-snug text-champagne">
            Каталог не відповів, тому категорії в списку показані за адресами, які будує сам сайт.
            Сторінки з маршрутів — повні.
          </p>
          <button
            type="button"
            onClick={() => data.reload?.()}
            className="shrink-0 rounded-lg border border-gold/40 px-2.5 py-1 text-[10.5px] font-bold text-gold transition hover:bg-gold/10"
          >
            Спробувати ще
          </button>
        </div>
      ) : null}

      <p className="border-b border-line-dark px-3.5 py-1.5 text-[10px] text-pewter md:hidden">
        Таблиця гортається вбік — колонки не стискаються.
      </p>

      {/* ── The table: name · type · address · availability ──────────────── */}
      <div className="table-scroll" role="region" aria-label="Сторінки сайту" tabIndex={0}>
        <table className="w-full min-w-[42rem] border-collapse">
          <caption className="sr-only">
            Публічні сторінки сайту: назва, тип, адреса й доступність для реклами
          </caption>
          <thead>
            <tr className="border-b border-line-dark bg-graphite/70">
              <th scope="col" className={TH}>
                Назва сторінки
              </th>
              <th scope="col" className={TH}>
                Тип сторінки
              </th>
              <th scope="col" className={TH}>
                Адреса
              </th>
              <th scope="col" className={TH}>
                Статус для реклами
              </th>
            </tr>
          </thead>
          <tbody>
            {shown.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-3.5 py-8 text-center">
                  <p className="text-xs font-semibold text-white">
                    {filtering
                      ? 'За цим запитом сторінок не знайдено.'
                      : 'Список сторінок порожній.'}
                  </p>
                  <p className="mt-1 text-[11px] text-pewter">
                    {filtering
                      ? 'Змініть назву в пошуку або оберіть інший тип сторінки.'
                      : 'Панель читає сторінки з маршрутів сайту — перевірте, чи маршрути завантажилися.'}
                  </p>
                  {filtering ? (
                    <button
                      type="button"
                      onClick={() => {
                        setQuery('')
                        setType('all')
                      }}
                      className="mt-2.5 rounded-lg border border-gold/40 px-2.5 py-1 text-[11px] font-bold text-gold transition hover:bg-gold/10"
                    >
                      Показати всі сторінки
                    </button>
                  ) : null}
                </td>
              </tr>
            ) : null}

            {shown.map((page) => (
              <tr
                key={page.key}
                className="border-b border-line-dark/70 align-top transition-colors hover:bg-graphite/40"
              >
                <td className="px-2.5 py-2 align-top">
                  <span className="block text-xs font-bold leading-snug text-white">
                    {page.name}
                  </span>
                  <span className="mt-0.5 inline-block rounded border border-line-dark bg-graphite px-1.5 py-[1px] font-mono text-[9.5px] text-pewter">
                    {page.key}
                  </span>
                </td>

                <td className="whitespace-nowrap px-2.5 py-2 align-top">
                  <span title={pageTypeHint(page.type)} className={TYPE_CHIP_CLASS}>
                    {pageTypeLabel(page.type)}
                  </span>
                </td>

                <td className="px-2.5 py-2 align-top">
                  <span className="block font-mono text-[11px] leading-snug text-white">
                    {page.path}
                  </span>
                  {page.params?.length ? (
                    <span className="mt-0.5 block text-[10px] text-pewter">
                      параметри: {page.params.join(', ')}
                    </span>
                  ) : null}
                </td>

                <td className="px-2.5 py-2 align-top">
                  <StatusCell page={page} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* ── The one footnote the owner needs to trust the list ───────────── */}
      <p className="flex items-start gap-2 border-t border-line-dark px-3.5 py-2 text-[10.5px] leading-relaxed text-pewter">
        <AdminIcon
          paths={ICONS.eye}
          className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${fallback ? 'text-warn' : 'text-gold'}`}
        />
        <span>
          Щойно на сайті з’являється нова публічна сторінка або нова категорія в каталозі, вона
          з’являється й тут — без ручного додавання
          {activeType && activeType.id !== 'all' ? `; зараз відкрито «${activeType.label}»` : ''}.
          Службові сторінки — кошик, оплата, кабінет — у списку є, але закриті для реклами: банер
          там заважав би покупцю.
        </span>
      </p>
    </section>
  )
}
