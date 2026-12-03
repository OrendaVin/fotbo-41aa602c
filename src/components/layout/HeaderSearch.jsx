import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { CATALOG_SECTIONS } from '../../features/catalog/catalogSections.js'
import { useSiteTexts } from '../../store/siteTexts.jsx'

// ── The working search of the site header ─────────────────────────────────
// One search, two shapes:
//
//   variant="bar"  the desktop field inside the obsidian bar — the query and
//                  the gold «Знайти» key, on the width the two removed
//                  dropdowns («Усі розділи», «Усі міста») used to take;
//   variant="row"  the full-width field on a phone — the query and the same
//                  gold key. Nothing else competes with the field now, so it
//                  reaches the full width of the column at every phone size.
//
// THE SCOPE IS STILL HONEST. The pickers are gone from the bar, but the scope
// itself has not disappeared: a catalogue link (a category card, a city, a
// partner's shared address) still arrives as `?category=…&city=…`, and this
// field still carries it through a new search and shows it as a gold chip that
// removes it with one tap. A narrowed list therefore never has an invisible
// reason for being empty. Filing by section and city now lives on the
// catalogue page, where the filters have room to breathe.
//
// It is a REAL search: the submit builds `/catalog?q=…&category=…&city=…`,
// which is exactly what the catalog's filter engine already reads from the
// URL (src/features/catalog/useCatalogFilters.js). Nothing is filtered here —
// the header only writes the address, so a found list can be shared, survives
// a reload and the back button works.
//
// The field also mirrors the query back from the URL: type «iPhone» in the
// home page's hero, and the header shows the same word, because both of them
// drive the same parameter.
export default function HeaderSearch({ variant = 'bar', onSubmitted }) {
  const { t } = useSiteTexts()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('all')
  const [city, setCity] = useState('')
  const isBar = variant === 'bar'

  const urlQuery = searchParams.get('q') || ''
  const urlCategory = searchParams.get('category') || 'all'
  const urlCity = searchParams.get('city') || ''

  // Follow the address. Typing in the field never touches the URL, so this
  // effect cannot wipe what the visitor is writing — it only fires when the
  // query string itself changes (a submit, a shared link, the back button).
  useEffect(() => {
    setQuery(urlQuery)
    setCategory(urlCategory)
    setCity(urlCity)
  }, [urlQuery, urlCategory, urlCity])

  const submit = (event) => {
    event.preventDefault()
    const params = new URLSearchParams()
    const text = query.trim()
    if (text) params.set('q', text)
    if (category && category !== 'all') params.set('category', category)
    // A scope the visitor arrived with travels with the new word: a visitor on
    // «Київ» must not lose that city by typing into the bar.
    if (city) params.set('city', city)
    const qs = params.toString()
    navigate(qs ? `/catalog?${qs}` : '/catalog')
    if (onSubmitted) onSubmitted()
  }

  // Removes one half of the scope and keeps the rest — the only filter action
  // the bar still needs, because adding a scope is the catalogue's job now.
  const applyFilters = (nextCategory = category, nextCity = city) => {
    const params = new URLSearchParams()
    if (query.trim()) params.set('q', query.trim())
    if (nextCategory && nextCategory !== 'all') params.set('category', nextCategory)
    if (nextCity) params.set('city', nextCity)
    const qs = params.toString()
    navigate(qs ? `/catalog?${qs}` : '/catalog')
  }

  const label = t('header.searchLabel', 'Пошук оголошень')
  const placeholder = t('header.searchPlaceholder', 'Що шукаєте?')
  const submitLabel = t('header.searchSubmit', 'Знайти')

  const sectionLabel =
    category === 'all'
      ? ''
      : CATALOG_SECTIONS.find((section) => section.collection === category)?.label || ''

  const activeFilters = (sectionLabel ? 1 : 0) + (city ? 1 : 0)

  const chip =
    'inline-flex min-h-7 min-w-0 max-w-full items-center gap-1 overflow-hidden rounded-full border border-gold/40 px-2 py-0.5 font-sans text-[11.5px] font-bold text-gold transition-colors duration-200 hover:bg-gold/10'

  const chips = (extraClass = '') =>
    activeFilters > 0 ? (
      <div className={`flex min-w-0 items-center gap-1.5 ${extraClass}`}>
        {sectionLabel && (
          <button
            type="button"
            onClick={() => applyFilters('all', city)}
            aria-label={`${sectionLabel} — ${t('header.searchSectionClear', 'прибрати розділ')}`}
            className={chip}
          >
            <span className="truncate">{sectionLabel}</span>
            <span aria-hidden="true" className="text-[13px] leading-none">
              ×
            </span>
          </button>
        )}
        {city && (
          <button
            type="button"
            onClick={() => applyFilters(category, '')}
            aria-label={`${city} — ${t('header.searchCityClear', 'прибрати місто')}`}
            className={chip}
          >
            <span className="truncate">{city}</span>
            <span aria-hidden="true" className="text-[13px] leading-none">
              ×
            </span>
          </button>
        )}
      </div>
    ) : null

  // ── The phone field ──────────────────────────────────────────────────────
  if (!isBar) {
    return (
      <div className="min-w-0">
        <form
          role="search"
          onSubmit={submit}
          className="flex min-w-0 items-center gap-1 rounded-lg border border-line-dark bg-graphite p-1 transition-colors duration-200 focus-within:border-gold/60"
        >
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label={label}
            placeholder={placeholder}
            enterKeyHint="search"
            autoComplete="off"
            // 16px: iOS zooms the whole page into any field set smaller than that.
            className="min-w-0 flex-1 bg-transparent px-2 py-1.5 font-sans text-[16px] leading-tight text-white placeholder:text-pewter focus:outline-none"
          />
          <button
            type="submit"
            className="inline-flex h-9 shrink-0 items-center justify-center rounded-md bg-gold px-3 font-sans text-[12.5px] font-extrabold text-dark transition-all duration-200 hover:brightness-105 active:scale-[0.98]"
          >
            {submitLabel}
          </button>
        </form>

        {/* The scope the visitor arrived with stays visible and undoable — a
            filter they cannot see is a filter they cannot remove. */}
        {chips('mt-1 flex-wrap px-0.5')}
      </div>
    )
  }

  // ── The desktop field ────────────────────────────────────────────────────
  return (
    <form
      role="search"
      onSubmit={submit}
      className="flex min-w-0 items-center rounded-lg border border-line-dark bg-graphite pl-1 transition-colors duration-200 focus-within:border-gold/60"
    >
      {/* On a wide bar the scope may sit in front of the query as chips; below
          `lg` they would eat the field, so there the bar keeps the query alone
          and the catalogue's own filters carry the scope. */}
      {activeFilters > 0 && (
        <div className="hidden min-w-0 max-w-[12rem] shrink items-center gap-1.5 pl-1.5 lg:flex">
          {chips()}
        </div>
      )}

      <input
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        aria-label={label}
        placeholder={placeholder}
        enterKeyHint="search"
        autoComplete="off"
        className="min-w-0 flex-1 bg-transparent px-3 py-2 font-sans text-[13.5px] text-white placeholder:text-pewter focus:outline-none"
      />

      <button
        type="submit"
        aria-label={submitLabel}
        title={submitLabel}
        className="my-1 mr-1 inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md bg-gold px-3 font-sans text-[12px] font-extrabold text-dark transition-all duration-200 hover:brightness-105 active:scale-[0.98]"
      >
        {submitLabel}
      </button>
    </form>
  )
}
