// «КАТегорії» — the catalog tree inside «Банерна реклама» → «Місця розміщення».
//
// The tab answers «де може стояти банер?» twice: once by PAGE (the route list)
// and once by CATEGORY — because a shop does not buy «the catalog», it buys
// «Автомобілі» or «Автомобілі — Седани». So this block is a real tree of the
// catalog: a parent row you press to unfold, its sub-categories indented under
// it on a gold rail, and for each place the type of page, the address a visitor
// opens and whether advertising may be sold there.
//
// NOTHING HERE IS TYPED IN. The nodes come from the one read the tab shares
// (useBannerInventory → GET /api/banner-inventory → src/lib/bannerInventory.js),
// which derives them from db.json on every request. A category added in the
// catalog shows up by itself; a renamed one keeps its handle and changes its
// name and address in place; a deleted one stays listed as «Видалена з
// каталогу», because the banners already sold to that place have a history the
// owner still has to be able to read. This screen WRITES NOTHING: no category,
// slot, banner, price or order is created, moved or deleted here, so connecting
// the catalog to advertising cannot break the catalog or the VIP/ТОП promotion.
//
// THE SCREEN IS A LEDGER, NOT A POSTER — graphite rows on black, hairlines
// instead of gaps, one gold accent on the active chip and the caret, tabular
// numbers in every count. On a phone the tree keeps its three essentials (name,
// address, status) and drops the two wide columns instead of scrolling sideways.

import { useMemo, useState, useId } from 'react'
import { AdminIcon, ICONS } from '../adminNav.js'
import { availabilityLabel, availabilityTone } from '../../../lib/pageTypes.js'
import { categoriesCountLabel, subcategoriesCountLabel } from '../../../lib/bannerInventory.js'
import useBannerInventory from './useBannerInventory.js'
import {
  categoryRowCounts,
  categoryTreeCounts,
  expandableIds,
  fallbackCategoryNodes,
  normalizeCategorySource,
  sourcesSentence,
  statusFilterOptions,
  typeFilterOptions,
  updatedLabel,
  visibleCategoryRows,
} from './categoryTree.js'

const INPUT_DARK =
  'w-full rounded-lg border border-line-dark bg-dark px-2.5 py-1.5 text-xs font-medium text-white placeholder:text-pewter/70 outline-none transition focus:border-gold/60 focus:ring-2 focus:ring-gold/20'

const TH =
  'whitespace-nowrap px-2.5 py-2 text-left text-[9.5px] font-extrabold uppercase tracking-[0.14em] text-pewter'

const CHIP =
  'inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-[3px] text-[10.5px] font-bold transition'

// The caret and the refresh mark are not in the shared icon set (it carries
// navigation marks, not row controls), so they are written here once.
const CARET = ['M9 6l6 6-6 6']
const REFRESH = ['M20.5 12a8.5 8.5 0 1 1-2.6-6.1', 'M20.5 4v5h-5']

const DOT_TONE = {
  open: 'bg-buy ring-buy/30',
  warn: 'bg-warn ring-warn/30',
  closed: 'bg-pewter ring-pewter/25',
}

const INK_TONE = {
  open: 'text-white',
  warn: 'text-champagne',
  closed: 'text-pewter',
}

/** A place as a status: a dot, the words the owner needs, and the reason. */
function StatusMark({ node }) {
  const tone = availabilityTone(node.availability)
  return (
    <span className="inline-flex items-start gap-1.5">
      <span
        aria-hidden="true"
        className={`mt-[5px] h-1.5 w-1.5 shrink-0 rounded-full ring-2 ${DOT_TONE[tone] || DOT_TONE.closed}`}
      />
      <span className="min-w-0">
        <span
          className={`block text-[11px] font-semibold md:whitespace-nowrap ${INK_TONE[tone] || INK_TONE.closed}`}
        >
          {availabilityLabel(node.availability)}
        </span>
        {node.note ? (
          <span className="mt-0.5 block max-w-[17rem] text-[10px] leading-snug text-pewter">
            {node.note}
          </span>
        ) : null}
      </span>
    </span>
  )
}

const TYPE_LABEL = { category: 'Категорія', subcategory: 'Підкатегорія' }

/** Type + address, printed under the name on a phone (the wide cells are hidden). */
function MobileMeta({ node }) {
  return (
    <span className="mt-0.5 flex flex-wrap items-center gap-1 md:hidden">
      <span className="rounded border border-line-dark bg-graphite px-1.5 py-[1px] text-[9px] font-extrabold uppercase tracking-[0.1em] text-champagne">
        {TYPE_LABEL[node.type] || 'Розділ'}
      </span>
      {node.route ? (
        <span className="break-all font-mono text-[9.5px] leading-snug text-pewter">
          {node.route}
        </span>
      ) : null}
    </span>
  )
}

// ── The public component ───────────────────────────────────────────────────
//
// Three ways in, all honest:
//   <CategoryInventoryPanel />                  — reads the inventory itself;
//   <CategoryInventoryPanel inventory={hook} /> — one read for the whole tab;
//   <CategoryInventoryPanel nodes={rows} />     — a tree handed over as is.
//
// The wrapper calls no hooks, so the tree below is mounted with exactly ONE
// read: a caller that already has the inventory never causes a second request.
export default function CategoryInventoryPanel(props = {}) {
  const { inventory, categories, nodes, className = '' } = props
  const given = inventory || Array.isArray(categories) || Array.isArray(nodes)

  if (given) {
    return (
      <CategoryTreeView source={normalizeCategorySource(inventory || props)} className={className} />
    )
  }
  return <SelfLoadedCategoryTree className={className} />
}

function SelfLoadedCategoryTree({ className = '' }) {
  const inventory = useBannerInventory()
  return <CategoryTreeView source={normalizeCategorySource(inventory)} className={className} />
}

// ── The screen ─────────────────────────────────────────────────────────────

function CategoryTreeView({ source, className = '' }) {
  const uid = useId()
  const [query, setQuery] = useState('')
  const [type, setType] = useState('all')
  const [status, setStatus] = useState('all')
  const [expanded, setExpanded] = useState(() => new Set())

  const loading = source.status === 'loading' && source.nodes.length === 0
  const seedTree = useMemo(() => fallbackCategoryNodes(), [])
  const fromSeed = !source.nodes.length && source.status === 'fallback'
  const tree = source.nodes.length ? source.nodes : fromSeed ? seedTree : []

  const totals = useMemo(() => categoryTreeCounts(tree), [tree])
  const types = useMemo(() => typeFilterOptions(tree), [tree])
  const states = useMemo(() => statusFilterOptions(tree), [tree])
  const rows = useMemo(
    () => visibleCategoryRows(tree, { expanded, query, type, status }),
    [tree, expanded, query, type, status]
  )
  const shown = useMemo(() => categoryRowCounts(rows), [rows])
  const unfoldable = useMemo(() => expandableIds(tree), [tree])

  const filtering = Boolean(query.trim()) || type !== 'all' || status !== 'all'
  const allOpen = unfoldable.length > 0 && unfoldable.every((id) => expanded.has(id))
  const updated = updatedLabel(source.generatedAt)

  const toggle = (id) =>
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  const toggleAll = () => setExpanded(allOpen ? new Set() : new Set(unfoldable))
  const reset = () => {
    setQuery('')
    setType('all')
    setStatus('all')
  }

  return (
    <section
      className={`overflow-hidden rounded-xl border border-line-dark bg-dark text-white ${className}`}
      aria-labelledby={`${uid}-title`}
    >
      {/* ── Head: a thin band — what this list is, and the two controls ──── */}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 border-b border-line-dark bg-gradient-to-r from-graphite via-graphite/50 to-dark px-3.5 py-2 sm:px-4">
        <div className="min-w-0">
          <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-gold">
            Категорії каталогу
          </p>
          <h3 id={`${uid}-title`} className="mt-0.5 text-[11.5px] font-semibold text-white">
            Категорії та підкатегорії сайту
            <span className="font-normal text-pewter">
              {' '}
              — натисніть на категорію, щоб розкрити вкладені розділи
            </span>
          </h3>
        </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={source.reload || undefined}
              disabled={!source.reload || source.status === 'loading'}
              className="inline-flex items-center gap-1.5 rounded-lg border border-line-dark bg-graphite px-2.5 py-1.5 text-[11px] font-bold text-champagne transition hover:border-gold/50 hover:text-gold disabled:cursor-not-allowed disabled:opacity-50"
            >
              <AdminIcon
                paths={REFRESH}
                className={`h-3 w-3 ${source.status === 'loading' ? 'animate-spin' : ''}`}
              />
              {source.status === 'loading' ? 'Оновлюємо…' : 'Оновити'}
            </button>

            {unfoldable.length > 0 ? (
              <button
                type="button"
                onClick={toggleAll}
                aria-pressed={allOpen}
                className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-b from-gold to-primary px-2.5 py-1.5 text-[11px] font-bold text-dark shadow-sm shadow-dark/40 transition hover:brightness-110 active:scale-[.98]"
              >
                <AdminIcon
                  paths={CARET}
                  className={`h-3 w-3 transition-transform ${allOpen ? 'rotate-90' : ''}`}
                />
                {allOpen ? 'Згорнути все' : 'Розгорнути все'}
              </button>
            ) : null}
          </div>
        </div>

      <div className="px-3.5 pb-2 pt-2 sm:px-4">
        {/* ── Search, then the counters it changes ─────────────────────────── */}
        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          <label className="relative min-w-0 flex-1 basis-44">
            <span className="sr-only">Пошук категорії за назвою або адресою</span>
            <AdminIcon
              paths={ICONS.search}
              className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-pewter"
            />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Пошук: назва категорії або адреса…"
              className={`${INPUT_DARK} pl-8 pr-8`}
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded border border-line-dark px-1 text-[10px] font-bold text-pewter transition hover:border-gold/40 hover:text-gold"
              >
                Очистити
              </button>
            ) : null}
          </label>

          <div className="ml-auto flex flex-wrap items-baseline gap-x-3 gap-y-1 text-[10.5px] text-pewter">
            <span className="inline-flex items-baseline gap-1">
              <span className="text-xs font-extrabold tabular-nums text-gold">
                {totals.categories}
              </span>
              {categoriesCountLabel(totals.categories)}
            </span>
            <span className="inline-flex items-baseline gap-1">
              <span className="text-xs font-extrabold tabular-nums text-champagne">
                {totals.subcategories}
              </span>
              {subcategoriesCountLabel(totals.subcategories)}
            </span>
            <span className="inline-flex items-baseline gap-1">
              <span className="text-xs font-extrabold tabular-nums text-white">
                {shown.subcategories}
              </span>
              {filtering ? 'у вибірці' : 'розкрито'}
            </span>
          </div>
        </div>

        {/* ── One chip row: type, then status. Scrolls in its own window. ──── */}
        <div className="table-scroll mt-2" role="group" aria-label="Фільтр категорій">
          <div className="flex w-max items-center gap-1 pb-0.5">
            {types.map((option) => {
              const active = option.id === type
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setType(option.id)}
                  aria-pressed={active}
                  title={option.hint}
                  className={`${CHIP} ${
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

            <span aria-hidden="true" className="mx-1 h-3.5 w-px shrink-0 bg-line-dark" />

            {states.map((option) => {
              const active = option.id === status
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setStatus(option.id)}
                  aria-pressed={active}
                  className={`${CHIP} ${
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

        {/* ── Where the tree came from, and why it keeps itself up to date ── */}
        <p className="mt-1.5 text-[10px] leading-snug text-pewter">
          {fromSeed
            ? 'Сервер не відповів — показано вбудований перелік категорій сайту, тому щойно додані розділи тут ще не видні.'
            : sourcesSentence(source.sources)}
          {updated && !fromSeed ? ` · ${updated}` : ''} Дерево будується з каталогу при кожному
          відкритті: нова категорія з’явиться сама, перейменована оновить назву й адресу без
          дубля, видалена лишиться зі статусом «Видалена з каталогу», щоб історія банерів
          збереглася.
        </p>

        {source.status === 'fallback' ? (
          <div className="mt-2 flex flex-wrap items-start justify-between gap-2 rounded-lg border border-warn/40 bg-warn/10 px-2.5 py-2">
            <p className="max-w-2xl text-[11px] leading-relaxed text-champagne">
              {source.error || 'Не вдалося прочитати каталог із сервера.'}
            </p>
            {source.reload ? (
              <button
                type="button"
                onClick={source.reload}
                className="shrink-0 rounded-lg border border-gold/50 px-2.5 py-1 text-[11px] font-bold text-gold transition hover:bg-gold/10"
              >
                Спробувати ще
              </button>
            ) : null}
          </div>
        ) : null}
      </div>

      {/* ── The tree: category · subcategories · type · address · status ─── */}
      <div role="region" aria-label="Дерево категорій каталогу">
        <table className="w-full border-collapse">
          <caption className="sr-only">
            Категорії та підкатегорії каталогу: назва, кількість вкладених розділів, тип сторінки,
            адреса й доступність для реклами
          </caption>
          <thead>
            <tr className="border-y border-line-dark bg-graphite/70">
              <th scope="col" className={TH}>
                Категорія
              </th>
              <th scope="col" className={`${TH} hidden md:table-cell`}>
                Підкатегорії
              </th>
              <th scope="col" className={`${TH} hidden lg:table-cell`}>
                Тип сторінки
              </th>
              <th scope="col" className={`${TH} hidden md:table-cell`}>
                Адреса
              </th>
              <th scope="col" className={TH}>
                Статус
              </th>
            </tr>
          </thead>

          {loading ? (
            <tbody>
              <tr>
                <td colSpan={5} className="px-3.5 py-4">
                  <div className="space-y-1.5" aria-hidden="true">
                    {[0, 1, 2, 3, 4].map((index) => (
                      <div key={index} className="h-4 animate-pulse rounded bg-graphite/80" />
                    ))}
                  </div>
                  <p className="mt-2 text-[11px] text-pewter">Читаємо категорії з каталогу…</p>
                </td>
              </tr>
            </tbody>
          ) : rows.length === 0 ? (
            <tbody>
              <tr>
                <td colSpan={5} className="px-3.5 py-8 text-center">
                  <p className="text-xs font-semibold text-white">
                    {tree.length === 0
                      ? 'Категорій у каталозі немає.'
                      : 'За цим запитом категорій не знайдено.'}
                  </p>
                  <p className="mx-auto mt-1 max-w-md text-[11px] leading-relaxed text-pewter">
                    {tree.length === 0
                      ? 'Дерево будується з каталогу сайту — перевірте, чи категорії збережені в базі, і оновіть список.'
                      : 'Змініть назву в пошуку або зніміть фільтри — категорії, приховані чи видалені з каталогу, мають власний статус.'}
                  </p>
                  {filtering ? (
                    <button
                      type="button"
                      onClick={reset}
                      className="mt-2.5 rounded-lg border border-gold/40 px-2.5 py-1 text-[11px] font-bold text-gold transition hover:bg-gold/10"
                    >
                      Показати всі категорії
                    </button>
                  ) : null}
                </td>
              </tr>
            </tbody>
          ) : (
            rows.map((group) => {
              const node = group.node
              const panelId = `${uid}-node-${group.id.replace(/[^A-Za-z0-9_-]+/g, '-')}`
              return (
                <tbody key={group.id} id={panelId}>
                  <tr className="border-b border-line-dark/70 align-top transition-colors hover:bg-graphite/40">
                    <td className="px-2.5 py-2">
                      <div className="flex items-start gap-1.5">
                        {group.hasChildren ? (
                          <button
                            type="button"
                            onClick={() => toggle(group.id)}
                            aria-expanded={group.expanded}
                            aria-controls={panelId}
                            className="mt-[1px] inline-flex h-5 w-5 shrink-0 items-center justify-center rounded border border-line-dark bg-graphite text-pewter transition hover:border-gold/50 hover:text-gold"
                          >
                            <AdminIcon
                              paths={CARET}
                              className={`h-3 w-3 transition-transform ${group.expanded ? 'rotate-90' : ''}`}
                            />
                            <span className="sr-only">
                              {group.expanded ? 'Згорнути підкатегорії' : 'Розкрити підкатегорії'}
                              {`: ${node.name}`}
                            </span>
                          </button>
                        ) : (
                          <span
                            aria-hidden="true"
                            className="mt-2 h-1 w-1 shrink-0 rounded-full bg-pewter/60"
                          />
                        )}

                        <div className="min-w-0">
                          {group.hasChildren ? (
                            <button
                              type="button"
                              onClick={() => toggle(group.id)}
                              aria-expanded={group.expanded}
                              aria-controls={panelId}
                              className="block max-w-full text-left text-xs font-bold leading-snug text-white transition hover:text-gold"
                            >
                              {node.name}
                              <span className="sr-only">
                                {group.expanded
                                  ? ' — згорнути підкатегорії'
                                  : ' — розкрити підкатегорії'}
                              </span>
                            </button>
                          ) : (
                            <span className="block text-xs font-bold leading-snug text-white">
                              {node.name}
                            </span>
                          )}

                          <span className="mt-0.5 flex flex-wrap items-center gap-1">
                            <span className="rounded border border-line-dark bg-graphite px-1.5 py-[1px] font-mono text-[9.5px] text-pewter">
                              {node.slug || node.id}
                            </span>
                            {node.catalogName && node.catalogName !== node.name ? (
                              <span className="text-[9.5px] text-pewter">
                                у каталозі: {node.catalogName}
                              </span>
                            ) : null}
                            {group.hasChildren ? (
                              <span className="text-[9.5px] text-pewter md:hidden">
                                {group.childCount} {subcategoriesCountLabel(group.childCount)}
                              </span>
                            ) : null}
                          </span>

                          <MobileMeta node={node} />
                        </div>
                      </div>
                    </td>

                    <td className="hidden whitespace-nowrap px-2.5 py-2 align-top md:table-cell">
                      {group.hasChildren ? (
                        <span className="tabular-nums text-[11px] font-semibold text-white">
                          {group.filtered
                            ? `${group.shownChildren} із ${group.childCount}`
                            : group.childCount}
                        </span>
                      ) : (
                        <span className="text-[11px] text-pewter">—</span>
                      )}
                    </td>

                    <td className="hidden px-2.5 py-2 align-top lg:table-cell">
                      <span className="inline-block rounded border border-line-dark bg-graphite px-1.5 py-[2px] text-[9.5px] font-extrabold uppercase tracking-[0.1em] text-champagne">
                        {TYPE_LABEL[node.type] || 'Розділ'}
                      </span>
                    </td>

                    <td className="hidden px-2.5 py-2 align-top md:table-cell">
                      <span className="block max-w-[19rem] break-all font-mono text-[11px] leading-snug text-white">
                        {node.route || '—'}
                      </span>
                    </td>

                    <td className="px-2.5 py-2 align-top">
                      <StatusMark node={node} />
                    </td>
                  </tr>

                  {group.expanded
                    ? group.children.map((childRow) => (
                        <tr
                          key={childRow.id}
                          className="border-b border-line-dark/50 bg-graphite/25 align-top transition-colors hover:bg-graphite/45"
                        >
                        <td className="py-1.5 pl-4 pr-2.5 sm:pl-5">
                          <div className="flex items-start gap-1.5">
                            <span
                              aria-hidden="true"
                              className="mt-[3px] h-3.5 w-2.5 shrink-0 rounded-bl border-b border-l border-gold/40"
                            />
                            <div className="min-w-0">
                              <span className="block text-[11.5px] font-semibold leading-snug text-white">
                                {childRow.node.name}
                              </span>
                              <MobileMeta node={childRow.node} />
                            </div>
                          </div>
                        </td>

                        <td className="hidden px-2.5 py-1.5 align-top md:table-cell">
                          <span className="text-[11px] text-pewter">—</span>
                        </td>

                        <td className="hidden px-2.5 py-1.5 align-top lg:table-cell">
                          <span className="inline-block rounded border border-line-dark bg-graphite px-1.5 py-[2px] text-[9px] font-extrabold uppercase tracking-[0.1em] text-pewter">
                            Підкатегорія
                          </span>
                        </td>

                        <td className="hidden px-2.5 py-1.5 align-top md:table-cell">
                          <span className="block max-w-[19rem] break-all font-mono text-[10.5px] leading-snug text-pewter">
                            {childRow.node.route || '—'}
                          </span>
                        </td>

                        <td className="px-2.5 py-1.5 align-top">
                          <StatusMark node={childRow.node} />
                        </td>
                      </tr>
                        ))
                    : null}
                </tbody>
              )
            })
          )}

          {shown.folded > 0 && !filtering ? (
            <tfoot>
              <tr>
                <td colSpan={5} className="px-3.5 py-1.5">
                  <p className="text-[10px] text-pewter">
                    {shown.folded} {categoriesCountLabel(shown.folded)} із вкладеними розділами
                    згорнуто — натисніть на назву, щоб побачити підкатегорії.
                  </p>
                </td>
              </tr>
            </tfoot>
          ) : null}
        </table>
      </div>
    </section>
  )
}
