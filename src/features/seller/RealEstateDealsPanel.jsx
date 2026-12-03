import { Link } from 'react-router-dom'
import { DEAL_TYPES, dealTypeOf } from '../../data/dealTypes.js'
import { SellerIcon } from './SellerLayout.jsx'

// «Нерухомість» in the cabinet — the three sub-sections a seller fills in.
//
// The catalog has продаж, оренда and купівля as sub-sections of «Нерухомість»;
// this is the same three, as the places to add a listing. Each card opens the
// listing form already set to that deal type, so the seller never has to
// remember to pick it, and shows how many of their own listings are in it.
//
// The counts come from the products the cabinet has already loaded — no second
// request, and the number is always the same as the list below.

const ICONS = {
  Продаж: (
    <>
      <path d="M3 10.5 12 3l9 7.5" />
      <path d="M5 9.5V21h14V9.5" />
      <path d="M9.5 21v-6h5v6" />
    </>
  ),
  Оренда: (
    <>
      <path d="M4 21V8l8-5 8 5v13" />
      <path d="M9 21v-5h6v5" />
      <path d="M9 11h.01M15 11h.01" />
    </>
  ),
  Купівля: (
    <>
      <circle cx="11" cy="11" r="7" />
      <line x1="20" y1="20" x2="16.2" y2="16.2" />
      <path d="M8 11h6M11 8v6" />
    </>
  ),
}

export default function RealEstateDealsPanel({
  products = [],
  activeDealType = '',
  onAdd,
}) {
  const mine = products.filter((product) => product.collection === 'realestate')

  return (
    <section className="rounded-2xl border border-line bg-surface p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-end justify-between gap-2 border-b border-line pb-3.5">
        <div>
          <h3 className="font-sans text-base font-extrabold tracking-tight text-text sm:text-lg">
            Нерухомість — швидкий старт
          </h3>
          <p className="mt-0.5 font-sans text-[13px] leading-relaxed text-text-muted">
            Три підрозділи — як у каталозі. Оберіть потрібний, і форма «Створити оголошення»
            відкриється з уже вибраним типом угоди.
          </p>
        </div>
        <Link
          to="/catalog?category=realestate"
          className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 font-sans text-xs font-semibold text-text-muted transition-colors hover:border-primary/50 hover:text-primary"
        >
          <SellerIcon name="external" size={13} />
          Розділ у каталозі
        </Link>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        {DEAL_TYPES.map((deal) => {
          const count = mine.filter((product) => dealTypeOf(product) === deal.value).length
          const isActive = activeDealType === deal.value
          return (
            <div
              key={deal.value}
              className={`flex flex-col rounded-xl border p-3.5 transition-all duration-200 ${
                isActive
                  ? 'border-buy bg-buy/[0.04] ring-2 ring-buy/15'
                  : 'border-line bg-bg/50 hover:border-buy/40 hover:bg-surface'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="grid h-9 w-9 place-items-center rounded-lg border border-line bg-surface text-buy">
                  <svg
                    width="17"
                    height="17"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    {ICONS[deal.value]}
                  </svg>
                </span>
                <span className="rounded-full border border-line bg-surface px-2.5 py-0.5 font-sans text-[11px] font-bold tabular-nums text-text-muted">
                  {count}
                </span>
              </div>
              <p className="mt-2.5 font-sans text-sm font-bold text-text">{deal.label}</p>
              <p className="mt-0.5 flex-1 font-sans text-[12px] leading-snug text-text-muted">
                {deal.hint}
              </p>
              <p className="mt-2.5 font-sans text-[11px] font-semibold text-text-muted">
                {count > 0 ? `Ваших оголошень: ${count}` : 'Ще немає оголошень'}
              </p>
              <button
                type="button"
                onClick={() => onAdd?.(deal.value)}
                className="mt-2.5 inline-flex items-center justify-center gap-1.5 rounded-lg bg-buy px-3 py-2 font-sans text-xs font-bold text-white transition-all duration-200 hover:bg-buy-dark active:scale-[0.98]"
              >
                <SellerIcon name="plus" size={13} />
                {isActive ? 'Обрано у формі' : 'Створити оголошення'}
              </button>
            </div>
          )
        })}
      </div>
    </section>
  )
}
