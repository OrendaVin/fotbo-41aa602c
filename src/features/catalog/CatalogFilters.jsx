import { useEffect, useRef, useState } from 'react'
import { useSiteTexts } from '../../store/siteTexts.jsx'
import Container from '../../components/ui/Container.jsx'
import Eyebrow from '../../components/ui/Eyebrow.jsx'
import {
  CATEGORY_OPTIONS,
  DEAL_FILTER_CATEGORIES,
  DEAL_FILTER_OPTIONS,
  PRICE_RANGES,
  SORT_OPTIONS,
} from './useCatalogFilters.js'

// The control bar of the catalog: search, category, price, availability
// and sorting. On a wide screen everything is visible in two tight rows; on a
// phone the search stays in the bar and the rest opens in a bottom sheet, so the
// product grid is never pushed off the first screen.
//
// Every visible word comes from the siteTexts collection, so the owner can
// rename "Фільтри", the price ranges or the sorting options in the admin panel.

function Chevron({ open = false }) {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-text-muted transition-transform duration-200 ${
        open ? 'rotate-180' : ''
      }`}
    >
      <polyline points="6 9 12 15 18 9" />
    </svg>
  )
}

// A native <select> is replaced by a real dropdown panel: the closed control
// shows the current choice, a click opens the full list with the counts, and the
// panel closes on a pick, on Escape or on a click outside.
function Dropdown({
  value,
  onChange,
  options,
  label,
  counts,
  className = '',
  align = 'left',
}) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef(null)

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event) => {
      if (rootRef.current && !rootRef.current.contains(event.target)) setOpen(false)
    }
    const onKey = (event) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('touchstart', onPointerDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('touchstart', onPointerDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const current = options.find((option) => option.value === value) || options[0]

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={label}
        className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg border bg-surface py-2.5 pl-3 pr-9 text-left font-sans text-sm font-medium text-text outline-none transition-colors duration-200 hover:border-primary/40 focus:border-primary focus:ring-2 focus:ring-primary/15 ${
          open ? 'border-primary ring-2 ring-primary/15' : 'border-line'
        }`}
      >
        <span className="truncate">{current?.label}</span>
      </button>
      <Chevron open={open} />

      {open && (
        <ul
          role="listbox"
          aria-label={label}
          className={`absolute z-[60] mt-1.5 max-h-72 w-full min-w-[13rem] overflow-y-auto rounded-xl border border-line bg-surface p-1.5 shadow-lift ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
        >
          {options.map((option) => {
            const active = option.value === value
            return (
              <li key={option.value}>
                <button
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => {
                    onChange(option.value)
                    setOpen(false)
                  }}
                  className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left font-sans text-sm transition-colors duration-150 ${
                    active
                      ? 'bg-primary/10 font-bold text-primary'
                      : 'font-medium text-text hover:bg-bg'
                  }`}
                >
                  <span className="truncate">{option.label}</span>
                  <span className="flex flex-shrink-0 items-center gap-2">
                    {counts && counts[option.value] != null && (
                      <span className="text-[11px] font-bold tabular-nums text-text-muted/70">
                        {counts[option.value]}
                      </span>
                    )}
                    {active && (
                      <svg
                        width="14"
                        height="14"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    )}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

// The sub-sections of «Нерухомість» — продаж, оренда, купівля. They sit under
// the category row and only while that section is open, so the catalog of boxes
// and pallets keeps its single row of filters.
function DealPills({ deal, counts, onChange, options }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((option) => {
        const active = deal === option.value
        return (
          <button
            key={option.value}
            type="button"
            onClick={() => onChange(option.value)}
            aria-pressed={active}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 font-sans text-sm font-semibold transition-all duration-200 active:scale-[0.98] ${
              active
                ? 'border-buy bg-buy text-white shadow-sm shadow-buy/25'
                : 'border-line bg-surface text-text-muted hover:border-buy/40 hover:text-buy'
            }`}
          >
            {option.label}
            <span
              className={`text-[11px] font-bold tabular-nums ${
                active ? 'text-white/70' : 'text-text-muted/70'
              }`}
            >
              {counts[option.value] ?? 0}
            </span>
          </button>
        )
      })}
    </div>
  )
}

function StockToggle({ checked, onChange, label }) {
  return (
    <label className="inline-flex cursor-pointer select-none items-center gap-2 rounded-lg border border-line bg-surface px-3 py-2 font-sans text-sm font-medium text-text transition-colors duration-200 hover:border-primary/40">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="h-4 w-4 cursor-pointer rounded border-line accent-buy"
      />
      {label}
    </label>
  )
}

// The bar scrolls away with the page, like everything else on the site: only
// the site name stays on screen (see Header). A pinned panel used to cover the
// product grid while scrolling, so it is deliberately NOT sticky any more.
export default function CatalogFilters({ filters, resultCount, hideSearch = false }) {
  const { t } = useSiteTexts()
  const {
    category,
    query,
    city = '',
    cities = [],
    price,
    sort,
    inStockOnly,
    deal,
    dealCounts,
    setQuery,
    setCity,
    setCategory,
    setPrice,
    setSort,
    setInStockOnly,
    setDeal,
    reset,
    counts,
    hasActiveFilters,
  } = filters

  const [open, setOpen] = useState(false)
  const activeCount = [
    category !== 'all',
    city !== '',
    price !== 'all',
    inStockOnly,
    deal !== 'all',
  ].filter(Boolean).length

  // The deal-type row belongs to «Нерухомість» only.
  const showDeals = DEAL_FILTER_CATEGORIES.includes(category)

  // Option labels are editable texts: resolve each one through t().
  const withLabels = (options) =>
    options.map((option) => ({
      ...option,
      label: t(option.labelKey, option.label),
    }))

  const categoryOptions = withLabels(CATEGORY_OPTIONS)
  const priceOptions = withLabels(PRICE_RANGES)
  const sortOptions = withLabels(SORT_OPTIONS)
  // The city list is built from the listings themselves (see
  // useCatalogFilters → `cities`), so it never offers a city the shop has
  // nothing in. It exists because the header writes `?city=` — without a
  // control here the visitor would land on a narrowed list with no visible
  // reason for it, and no way back except clearing the address.
  const cityCounts = cities.reduce((acc, entry) => {
    acc[entry.value] = entry.count
    return acc
  }, {})
  const cityOptions = [
    { value: '', label: t('catalog.filters.allCities', 'Усі міста') },
    ...cities.map((entry) => ({ value: entry.value, label: entry.label })),
  ]
  const showCities = cities.length > 1
  // The deal types are plain Ukrainian words, not editable site texts — they are
  // the same three values the seller picks in the form and the admin panel shows.
  const dealOptions = DEAL_FILTER_OPTIONS

  // The bottom sheet locks the page behind it and closes on Escape.
  useEffect(() => {
    if (!open) return
    const onKey = (event) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = previous
    }
  }, [open])

  return (
    <>
      <div className="relative z-30 border-y border-line bg-surface/95 backdrop-blur-md">
        <Container>
          {/* Row 1 — search, mobile filter button, desktop sorting */}
          <div className="flex items-center gap-2 py-3 sm:gap-3">
            {!hideSearch && (
              <div className="relative min-w-0 flex-1">
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-muted"
                >
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
                <input
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={t(
                    'catalog.filters.searchPlaceholder',
                    'Пошук за назвою, країною або описом'
                  )}
                  aria-label={t('catalog.filters.searchAria', 'Пошук товарів')}
                  className="w-full rounded-lg border border-line bg-bg/70 py-2.5 pl-10 pr-9 font-sans text-sm text-text outline-none transition-colors duration-200 placeholder:text-text-muted/80 focus:border-primary focus:bg-surface focus:ring-2 focus:ring-primary/15"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    aria-label={t('catalog.filters.clearSearch', 'Очистити пошук')}
                    className="absolute right-2 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded-full text-text-muted transition-colors hover:bg-bg hover:text-text"
                  >
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                    >
                      <line x1="18" y1="6" x2="6" y2="18" />
                      <line x1="6" y1="6" x2="18" y2="18" />
                    </svg>
                  </button>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={() => setOpen(true)}
              aria-label={t('catalog.filters.button', 'Фільтри')}
              className={`inline-flex items-center justify-center gap-2 rounded-lg border border-line bg-surface px-2.5 py-2.5 font-sans text-sm font-semibold text-text transition-colors duration-200 hover:border-primary/40 hover:text-primary sm:px-3 lg:hidden ${
                hideSearch ? 'flex-1' : 'flex-shrink-0'
              }`}
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <line x1="4" y1="6" x2="20" y2="6" />
                <line x1="7" y1="12" x2="17" y2="12" />
                <line x1="10" y1="18" x2="14" y2="18" />
              </svg>
              <span className="hidden sm:inline">{t('catalog.filters.button', 'Фільтри')}</span>
              {activeCount > 0 && (
                <span className="grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1 text-[11px] font-bold text-white">
                  {activeCount}
                </span>
              )}
            </button>

            <Dropdown
              value={sort}
              onChange={setSort}
              options={sortOptions}
              label={t('catalog.filters.sort', 'Сортування')}
              className="hidden w-56 flex-shrink-0 lg:block"
              align="right"
            />
          </div>

          {/* Row 2 — desktop filters and the result count */}
          <div className="hidden items-center justify-between gap-4 border-t border-line py-3 lg:flex">
            <div className="flex flex-wrap items-center gap-3">
              <Dropdown
                value={category}
                onChange={setCategory}
                options={categoryOptions}
                counts={counts}
                label={t('catalog.filters.category', 'Категорія')}
                className="w-56"
              />
              <span aria-hidden="true" className="h-6 w-px bg-line" />
              <Dropdown
                value={price}
                onChange={setPrice}
                options={priceOptions}
                label={t('catalog.filters.price', 'Ціна')}
                className="w-48"
              />
              {showCities && (
                <Dropdown
                  value={city}
                  onChange={setCity}
                  options={cityOptions}
                  counts={cityCounts}
                  label={t('catalog.filters.city', 'Місто')}
                  className="w-44"
                />
              )}
              <StockToggle
                checked={inStockOnly}
                onChange={setInStockOnly}
                label={t('catalog.filters.inStockOnly', 'Лише в наявності')}
              />
            </div>

            <div className="flex flex-shrink-0 items-center gap-3">
              <span className="font-sans text-sm text-text-muted">
                {t('catalog.filters.found', 'Знайдено')}{' '}
                <b className="tabular-nums text-text">{resultCount}</b>
              </span>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={reset}
                  className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-sans text-sm font-semibold text-text-muted transition-colors duration-200 hover:bg-bg hover:text-primary"
                >
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  >
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                  {t('catalog.filters.reset', 'Скинути')}
                </button>
              )}
            </div>
          </div>

          {/* Row 3 — the deal types of «Нерухомість»: продаж, оренда, купівля */}
          {showDeals && (
            <div className="hidden items-center gap-3 border-t border-line py-3 lg:flex">
              <Eyebrow tone="paper-muted">{t('catalog.filters.deal', 'Тип угоди')}</Eyebrow>
              <DealPills
                deal={deal}
                counts={dealCounts}
                onChange={setDeal}
                options={dealOptions}
              />
            </div>
          )}
        </Container>
      </div>

      {/* Mobile bottom sheet */}
      {open && (
        <div className="fixed inset-0 z-[70] lg:hidden">
          <button
            type="button"
            aria-label={t('catalog.filters.closeAria', 'Закрити фільтри')}
            onClick={() => setOpen(false)}
            className="absolute inset-0 h-full w-full cursor-default bg-dark/50 backdrop-blur-sm"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t('catalog.filters.dialogAria', 'Фільтри каталогу')}
            className="absolute inset-x-0 bottom-0 max-h-[88vh] overflow-y-auto rounded-t-xl border-t border-line bg-surface p-4 pb-5 shadow-lift sm:p-5 sm:pb-6"
          >
            <div className="mb-5 flex items-center justify-between">
              <h2 className="font-serif text-xl font-bold text-text">
                {t('catalog.filters.title', 'Фільтри')}
              </h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={t('catalog.filters.close', 'Закрити')}
                className="grid h-9 w-9 place-items-center rounded-full border border-line text-text-muted transition-colors hover:bg-bg hover:text-text"
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                >
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>

            <div className="space-y-5">
              <div>
                <Eyebrow tone="paper-muted" className="mb-2">
                  {t('catalog.filters.category', 'Категорія')}
                </Eyebrow>
                <Dropdown
                  value={category}
                  onChange={setCategory}
                  options={categoryOptions}
                  counts={counts}
                  label={t('catalog.filters.category', 'Категорія')}
                />
              </div>

              {showDeals && (
                <div>
                  <Eyebrow tone="paper-muted" className="mb-2">
                    {t('catalog.filters.deal', 'Тип угоди')}
                  </Eyebrow>
                  <DealPills
                    deal={deal}
                    counts={dealCounts}
                    onChange={setDeal}
                    options={dealOptions}
                  />
                </div>
              )}

              <div>
                <Eyebrow tone="paper-muted" className="mb-2">
                  {t('catalog.filters.price', 'Ціна')}
                </Eyebrow>
                <Dropdown
                  value={price}
                  onChange={setPrice}
                  options={priceOptions}
                  label={t('catalog.filters.price', 'Ціна')}
                />
              </div>

              {showCities && (
                <div>
                  <Eyebrow tone="paper-muted" className="mb-2">
                    {t('catalog.filters.city', 'Місто')}
                  </Eyebrow>
                  <Dropdown
                    value={city}
                    onChange={setCity}
                    options={cityOptions}
                    counts={cityCounts}
                    label={t('catalog.filters.city', 'Місто')}
                  />
                </div>
              )}

              <div>
                <Eyebrow tone="paper-muted" className="mb-2">
                  {t('catalog.filters.stock', 'Наявність')}
                </Eyebrow>
                <StockToggle
                  checked={inStockOnly}
                  onChange={setInStockOnly}
                  label={t('catalog.filters.inStockOnly', 'Лише в наявності')}
                />
              </div>

              <div>
                <Eyebrow tone="paper-muted" className="mb-2">
                  {t('catalog.filters.sort', 'Сортування')}
                </Eyebrow>
                <Dropdown
                  value={sort}
                  onChange={setSort}
                  options={sortOptions}
                  label={t('catalog.filters.sort', 'Сортування')}
                />
              </div>
            </div>

            <div className="mt-6 flex items-center gap-3">
              <button
                type="button"
                onClick={reset}
                disabled={!hasActiveFilters}
                className="rounded-lg border border-line px-4 py-3 font-sans text-sm font-semibold text-text transition-colors duration-200 hover:border-primary/40 hover:text-primary disabled:cursor-not-allowed disabled:opacity-40"
              >
                {t('catalog.filters.reset', 'Скинути')}
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="flex-1 rounded-lg bg-primary px-4 py-3 font-sans text-sm font-bold text-white transition-all duration-200 hover:brightness-110 active:scale-[0.99]"
              >
                {t('catalog.filters.show', 'Показати {count}').replace('{count}', resultCount)}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
