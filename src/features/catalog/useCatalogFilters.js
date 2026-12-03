import { useCallback, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { compareFeedOrder } from '../../lib/listingTiers.js'
import { DEAL_TYPES, dealTypeOf } from '../../data/dealTypes.js'

// The catalog's filter/sort engine. Every choice lives in the URL query string,
// so a filtered view can be shared, survives a reload and the browser's back button
// works as expected. Nothing here is stored locally — the list is always derived
// from the loaded items plus these values.
//
// THE PARAMETERS ARE A CONTRACT with the site header. `HeaderSearch` writes
// `/catalog?q=…&category=…&city=…`, and the three keys below are exactly the
// ones it writes — plus `price`, `sort`, `stock` and `deal`, which only the
// catalog's own bar sets. A key the header writes and this file ignores is an
// invisible filter: the visitor picks «Київ», the address says `?city=Київ`,
// and the list does not move. That is why the city is read and applied here.
//
// All 11 sections are supported: boxes, pallets, electronics, clothing, shoes,
// furniture, cars, realestate, services, kids, other.

export const CATEGORY_OPTIONS = [
  { value: 'all', labelKey: 'catalog.filters.option.all', label: 'Усі товари' },
  { value: 'boxes', labelKey: 'catalog.filters.option.boxes', label: 'Бокси' },
  { value: 'pallets', labelKey: 'catalog.filters.option.pallets', label: 'Палети' },
  { value: 'electronics', labelKey: 'catalog.filters.option.electronics', label: 'Електроніка' },
  { value: 'clothing', labelKey: 'catalog.filters.option.clothing', label: 'Одяг' },
  { value: 'shoes', labelKey: 'catalog.filters.option.shoes', label: 'Взуття' },
  { value: 'furniture', labelKey: 'catalog.filters.option.furniture', label: 'Меблі' },
  { value: 'cars', labelKey: 'catalog.filters.option.cars', label: 'Автомобілі' },
  { value: 'realestate', labelKey: 'catalog.filters.option.realestate', label: 'Нерухомість' },
  { value: 'services', labelKey: 'catalog.filters.option.services', label: 'Послуги' },
  { value: 'kids', labelKey: 'catalog.filters.option.kids', label: 'Дитяче' },
  { value: 'other', labelKey: 'catalog.filters.option.other', label: 'Інше' },
]

export const PRICE_RANGES = [
  { value: 'all', labelKey: 'catalog.filters.price.all', label: 'Будь-яка ціна', min: 0, max: Infinity },
  { value: 'to-2000', labelKey: 'catalog.filters.price.to2000', label: 'до 2 000 ₴', min: 0, max: 2000 },
  {
    value: '2000-5000',
    labelKey: 'catalog.filters.price.2000to5000',
    label: '2 000 – 5 000 ₴',
    min: 2000,
    max: 5000,
  },
  {
    value: '5000-20000',
    labelKey: 'catalog.filters.price.5000to20000',
    label: '5 000 – 20 000 ₴',
    min: 5000,
    max: 20000,
  },
  {
    value: 'from-20000',
    labelKey: 'catalog.filters.price.from20000',
    label: 'понад 20 000 ₴',
    min: 20000,
    max: Infinity,
  },
]

export const SORT_OPTIONS = [
  { value: 'popular', labelKey: 'catalog.filters.sort.popular', label: 'За популярністю' },
  { value: 'price-asc', labelKey: 'catalog.filters.sort.priceAsc', label: 'Спочатку дешевші' },
  { value: 'price-desc', labelKey: 'catalog.filters.sort.priceDesc', label: 'Спочатку дорожчі' },
  { value: 'name', labelKey: 'catalog.filters.sort.name', label: 'За назвою' },
]

// The sub-sections of «Нерухомість»: продаж, оренда, купівля. They are the
// deal types of src/data/dealTypes.js, so the filter, the seller's form and the
// product page all speak about the same three words.
export const DEAL_FILTER_OPTIONS = [
  { value: 'all', label: 'Усі угоди' },
  ...DEAL_TYPES.map((deal) => ({ value: deal.value, label: deal.label })),
]

// The sections that carry the deal-type sub-filter. Only real estate has one:
// a box or a car is simply for sale, and an extra row of buttons there would be
// noise rather than a choice.
export const DEAL_FILTER_CATEGORIES = ['realestate']

const priceOf = (item) => Number(item.price) || 0

/** The city of a listing, in the one spelling the filter compares against. */
const cityOf = (item) => String(item.city || item.cityLabel || '').trim()

/**
 * Everything a query is matched against, as ONE lowercase string.
 *
 * A buyer types what they see: the title («Бокс електроніки»), a brand, the
 * city («Львів»), or a word the seller put in the keywords. All of it has to be
 * searchable — a search that only reads `name` finds nothing on a listing whose
 * details live in `keywords` or in the section's own attributes (`attr_brand`,
 * `attr_model`). Fields that are not plain text are skipped instead of being
 * stringified into «[object Object]».
 */
const haystackOf = (item) => {
  const parts = [
    item.name,
    item.title,
    item.description,
    item.country,
    item.city,
    item.cityLabel,
    Array.isArray(item.keywords) ? item.keywords.join(' ') : item.keywords,
    Array.isArray(item.specs) ? item.specs.join(' ') : item.specs,
  ]

  Object.entries(item).forEach(([key, value]) => {
    if (!key.startsWith('attr_')) return
    if (typeof value === 'string' || typeof value === 'number') parts.push(value)
  })

  return parts
    .filter((value) => value != null && value !== '')
    .join(' ')
    .toLowerCase()
}

/**
 * The identity of one card inside the merged catalogue.
 *
 * The catalogue is eleven collections put in one list, and an id is unique only
 * inside its own section (`boxes` and `electronics` both start at 1) — so the
 * section belongs to the key. Two rows that share it are one listing: the page
 * must print it once, never twice (a copy saved into a second collection, or a
 * row read twice by a slow network).
 */
const identityOf = (item) => {
  const id = String(item?.id ?? '').trim()
  const section = String(item?.kind || item?.collection || item?.category || '')
  if (id) return `${section}:${id}`
  return String(item?.slug || item?.href || item?.name || '')
}

/** One row per listing, first occurrence wins — the caller's order is kept. */
export function uniqueRows(items = []) {
  const seen = new Set()
  const out = []

  ;(Array.isArray(items) ? items : []).forEach((item) => {
    if (!item) return
    const key = identityOf(item)
    if (key && seen.has(key)) return
    if (key) seen.add(key)
    out.push(item)
  })

  return out
}

/**
 * THE ORDER OF THE CATALOGUE GRID — and the one place this page decides it.
 *
 *   1. listings with a RUNNING ТОП window, above everything;
 *   2. every other listing under them, VIP included.
 *
 * VIP buys the home page's paid row, not a place in the catalogue, so it gets no
 * lift here — that is the rule the server's feeds keep (`rankTopFirst()`), and a
 * screen that ranked differently would contradict the catalog's own API. The
 * comparison is against the clock (`compareFeedOrder` → `promotionWindows`), so a
 * placement whose paid date has passed is an ordinary listing with no stored flag
 * to clean up.
 *
 * The visitor's chosen sort still decides the order INSIDE both groups: the tier
 * is the first key of the comparison and the sort is the second, and `sort()` is
 * stable, so «спочатку дешевші» means cheapest-ТОП first, then cheapest of the
 * rest. Exported pure so it can be reasoned about (and checked) without a
 * browser, and so no other component invents a second ordering rule.
 */
export function orderCatalogRows(rows = [], sort = 'popular', now = Date.now()) {
  const sorted = [...(Array.isArray(rows) ? rows : [])]
  // The paid storey comes first, whatever the sort — that is what was bought.
  const byTier = (a, b) => compareFeedOrder(a, b, now)

  switch (sort) {
    case 'price-asc':
      sorted.sort((a, b) => byTier(a, b) || priceOf(a) - priceOf(b))
      break
    case 'price-desc':
      sorted.sort((a, b) => byTier(a, b) || priceOf(b) - priceOf(a))
      break
    case 'name':
      sorted.sort(
        (a, b) => byTier(a, b) || String(a.name || '').localeCompare(String(b.name || ''), 'uk')
      )
      break
    default:
      sorted.sort(
        (a, b) =>
          byTier(a, b) ||
          Number(Boolean(b.featured)) - Number(Boolean(a.featured)) ||
          Number(Boolean(b.inStock)) - Number(Boolean(a.inStock)) ||
          priceOf(a) - priceOf(b)
      )
  }

  return sorted
}

export default function useCatalogFilters(items = []) {
  const [searchParams, setSearchParams] = useSearchParams()

  const category = searchParams.get('category') || 'all'
  const query = searchParams.get('q') || ''
  const city = searchParams.get('city') || ''
  const price = searchParams.get('price') || 'all'
  const sort = searchParams.get('sort') || 'popular'
  const inStockOnly = searchParams.get('stock') === '1'
  const deal = searchParams.get('deal') || 'all'

  const update = useCallback(
    (patch) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          Object.entries(patch).forEach(([key, value]) => {
            const isDefault =
              value === '' ||
              value == null ||
              value === false ||
              value === 'all' ||
              (key === 'sort' && value === 'popular')
            if (isDefault) next.delete(key)
            else next.set(key, value === true ? '1' : String(value))
          })
          return next
        },
        { replace: true }
      )
    },
    [setSearchParams]
  )

  const setQuery = useCallback((value) => update({ q: value }), [update])
  // The city comes from the header's city picker. An empty value removes the
  // key, so «Усі міста» is the absence of a filter rather than `city=`.
  const setCity = useCallback((value) => update({ city: value }), [update])
  // Switching to another section drops the deal filter: «Оренда» makes sense in
  // «Нерухомість» and nowhere else, and a hidden filter that empties the grid is
  // the worst kind of surprise.
  const setCategory = useCallback(
    (value) =>
      update(
        DEAL_FILTER_CATEGORIES.includes(value)
          ? { category: value }
          : { category: value, deal: 'all' }
      ),
    [update]
  )
  const setPrice = useCallback((value) => update({ price: value }), [update])
  const setSort = useCallback((value) => update({ sort: value }), [update])
  const setInStockOnly = useCallback((value) => update({ stock: value }), [update])
  const setDeal = useCallback((value) => update({ deal: value }), [update])

  const reset = useCallback(() => {
    setSearchParams({}, { replace: true })
  }, [setSearchParams])

  // One card per listing, before anything else happens: the eleven collections
  // are merged by the page, and a row that arrived twice must not be printed
  // twice or counted twice in the section counters under the filters.
  const rows = useMemo(() => uniqueRows(items), [items])

  // Everything except the category, the deal type and the city: price,
  // availability and the query. The city is applied one step later so the city
  // list can still count what is left after the other choices.
  const preCity = useMemo(() => {
    const words = query
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean)
    const range = PRICE_RANGES.find((r) => r.value === price) || PRICE_RANGES[0]

    return rows.filter((item) => {
      const value = priceOf(item)
      if (value < range.min || value > range.max) return false
      if (inStockOnly && !item.inStock) return false
      if (words.length === 0) return true
      // Every word has to be found, so «бокс київ» narrows instead of widening.
      const haystack = haystackOf(item)
      return words.every((word) => haystack.includes(word))
    })
  }, [rows, price, inStockOnly, query])

  // Base filter — everything except category and the deal type
  const base = useMemo(() => {
    if (!city) return preCity
    const wanted = city.trim().toLowerCase()
    return preCity.filter((item) => cityOf(item).toLowerCase() === wanted)
  }, [preCity, city])

  // How many listings each city holds under the other filters — the numbers on
  // the city list, and the reason an empty city is never offered.
  const cities = useMemo(() => {
    const countsByCity = new Map()
    preCity.forEach((item) => {
      const name = cityOf(item)
      if (!name) return
      countsByCity.set(name, (countsByCity.get(name) || 0) + 1)
    })
    return [...countsByCity.entries()]
      .map(([value, count]) => ({ value, label: value, count }))
      .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value, 'uk'))
  }, [preCity])

  // The deal-type sub-filter only applies inside «Нерухомість» — the counts of
  // the other sections stay honest while it is on.
  const dealActive = DEAL_FILTER_CATEGORIES.includes(category) && deal !== 'all'

  const dealBase = useMemo(
    () => (dealActive ? base.filter((item) => dealTypeOf(item) === deal) : base),
    [base, deal, dealActive]
  )

  // Counts per category
  const counts = useMemo(() => {
    const result = { all: base.length }
    CATEGORY_OPTIONS.forEach((opt) => {
      if (opt.value !== 'all') {
        result[opt.value] = base.filter((item) => item.kind === opt.value || item.category === opt.value).length
      }
    })
    return result
  }, [base])

  // How many listings each deal type has — the numbers on the sub-filter chips.
  const dealCounts = useMemo(() => {
    const inSection = base.filter(
      (item) => item.kind === 'realestate' || item.category === 'realestate'
    )
    const result = { all: inSection.length }
    DEAL_TYPES.forEach((dealType) => {
      result[dealType.value] = inSection.filter(
        (item) => dealTypeOf(item) === dealType.value
      ).length
    })
    return result
  }, [base])

  const filtered = useMemo(() => {
    const list = category === 'all'
      ? dealBase
      : dealBase.filter((item) => item.kind === category || item.category === category)

    // The order is `orderCatalogRows()` above: a running ТОП window first, the
    // rest under it, and the visitor's sort deciding inside both groups. VIP is
    // deliberately not a ranking key here — it buys the front page, not the head
    // of the catalogue.
    return orderCatalogRows(list, sort)
  }, [dealBase, category, sort])

  const hasActiveFilters =
    category !== 'all' ||
    query.trim() !== '' ||
    city !== '' ||
    price !== 'all' ||
    inStockOnly ||
    sort !== 'popular' ||
    deal !== 'all'

  return {
    category,
    query,
    city,
    cities,
    price,
    sort,
    inStockOnly,
    deal,
    dealActive,
    dealCounts,
    setQuery,
    setCity,
    setCategory,
    setPrice,
    setSort,
    setInStockOnly,
    setDeal,
    reset,
    filtered,
    counts,
    total: rows.length,
    hasActiveFilters,
  }
}