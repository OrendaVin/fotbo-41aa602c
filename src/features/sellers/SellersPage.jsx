import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import SellerCard from './SellerCard.jsx'
import TopSellersStrip from './TopSellersStrip.jsx'
import AdSlotMount from '../../components/ads/AdSlotMount.jsx'
import { listSellers } from '../../services/sellersApi.js'

// «Продавці» — довідник магазинів платформи.
//
// Список приходить із /api/sellers, який віддає лише підтверджені власником
// магазини: ті, що ще на перевірці, покупцю не показуються. Пошук і
// сортування працюють на клієнті — список невеликий, тож результат
// оновлюється одразу під час набору.
const SORTS = [
  { id: 'rating', label: 'За рейтингом' },
  { id: 'reviews', label: 'За кількістю відгуків' },
  { id: 'products', label: 'За кількістю товарів' },
  { id: 'name', label: 'За назвою' },
]

export default function SellersPage() {
  const [sellers, setSellers] = useState([])
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState('rating')

  useEffect(() => {
    let alive = true
    listSellers()
      .then((rows) => {
        if (alive) setSellers(Array.isArray(rows) ? rows : [])
      })
      .catch(() => {
        if (alive) setSellers([])
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [])

  const shown = useMemo(() => {
    const needle = query.trim().toLowerCase()
    const filtered = needle
      ? sellers.filter((seller) =>
          [seller.name, seller.city, seller.description]
            .filter(Boolean)
            .some((field) => String(field).toLowerCase().includes(needle))
        )
      : sellers

    const sorted = [...filtered]
    sorted.sort((a, b) => {
      if (sort === 'name') return String(a.name).localeCompare(String(b.name), 'uk')
      if (sort === 'reviews') return (Number(b.reviewsCount) || 0) - (Number(a.reviewsCount) || 0)
      if (sort === 'products') return (Number(b.productsCount) || 0) - (Number(a.productsCount) || 0)
      return (
        (Number(b.rating) || 0) - (Number(a.rating) || 0) ||
        (Number(b.reviewsCount) || 0) - (Number(a.reviewsCount) || 0)
      )
    })
    return sorted
  }, [sellers, query, sort])

  return (
    <section className="bg-bg pb-16 pt-4 sm:pt-5">
      {/* Заголовок сторінки */}
      <div className="page-col">
        <div className="flex flex-col gap-5 border-b border-line pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-sans text-[11px] font-bold uppercase tracking-[0.22em] text-primary">
              Магазини платформи
            </p>
            <h1 className="mt-2 font-serif text-2xl font-extrabold uppercase leading-none tracking-tight text-text sm:text-4xl md:text-5xl">
              Продавці
            </h1>
            <p className="mt-3 max-w-2xl text-text-muted">
              Перевірені власником магазини електроніки: рейтинг, відгуки покупців і
              прямий телефон. Кожен продавець проходить перевірку перед публікацією.
            </p>
          </div>

          <div className="flex flex-shrink-0 items-end gap-4">
            <p className="font-sans text-sm text-text-muted sm:text-right">
              <span className="block font-serif text-2xl font-extrabold tabular-nums text-text">
                {loading ? '—' : sellers.length}
              </span>
              магазинів
            </p>
            <Link
              to="/seller/register"
              className="inline-flex items-center gap-2 rounded-lg border border-primary/40 bg-primary/5 px-4 py-2.5 font-sans text-[13px] font-bold text-primary transition-all duration-200 hover:bg-primary hover:text-white active:scale-[0.98]"
            >
              Стати продавцем
            </Link>
          </div>
        </div>
      </div>

      {/* Місце під шапкою довідника (registry key `shop_top`) — та сама смуга,
          що й на сторінці магазину. Порожнє місце не малює нічого. */}
      <AdSlotMount slotKey="shop_top" className="mt-5" />

      {/* Топ продавців */}
      <div className="mt-6">
        <TopSellersStrip sellers={sellers} />
      </div>

      {/* Пошук і сортування */}
      <div className="page-col pt-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <label className="relative flex-1 sm:max-w-md">
            <span className="sr-only">Пошук магазину</span>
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
              placeholder="Назва магазину або місто…"
              className="w-full rounded-lg border border-line bg-surface py-2.5 pl-9 pr-3 font-sans text-sm text-text placeholder:text-text-muted/70 focus:border-primary/50 focus:outline-none focus:ring-2 focus:ring-primary/15"
            />
          </label>

          <div className="flex items-center gap-2">
            <span className="font-sans text-[11px] font-bold uppercase tracking-[0.12em] text-text-muted">
              Сортувати
            </span>
            <select
              value={sort}
              onChange={(event) => setSort(event.target.value)}
              className="rounded-lg border border-line bg-surface px-3 py-2.5 font-sans text-sm font-semibold text-text focus:border-primary/50 focus:outline-none focus:ring-2 focus:ring-primary/15"
            >
              {SORTS.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Сітка магазинів */}
        {loading ? (
          <div className="mt-6 grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="h-44 animate-pulse rounded-xl border border-line bg-surface" />
            ))}
          </div>
        ) : shown.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-line bg-surface/60 px-6 py-16 text-center">
            <h2 className="font-serif text-xl font-bold text-text sm:text-2xl">
              {query.trim() ? 'Нічого не знайшлося' : 'Магазинів поки немає'}
            </h2>
            <p className="mx-auto mt-2 max-w-md text-text-muted">
              {query.trim()
                ? `За запитом «${query.trim()}» магазинів не знайдено. Спробуйте іншу назву або місто.`
                : 'Перші продавці проходять перевірку. Зазирніть трохи пізніше.'}
            </p>
            {query.trim() && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="mt-6 inline-flex items-center gap-2 rounded-lg bg-primary px-6 py-3 font-sans text-sm font-bold text-white transition-all duration-200 hover:brightness-110 active:scale-[0.99]"
              >
                Скинути пошук
              </button>
            )}
          </div>
        ) : (
          <>
            <p className="mt-4 font-sans text-[12px] text-text-muted">
              Знайдено: {shown.length}
            </p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
              {shown.map((seller) => (
                <SellerCard key={seller.id} seller={seller} />
              ))}
            </div>
          </>
        )}
      </div>

      {/* Місце наприкінці довідника (registry key `shop_bottom`) — під
          останнім рядом магазинів, перед підвалом сайту. */}
      <AdSlotMount slotKey="shop_bottom" className="mt-8" />
    </section>
  )
}
