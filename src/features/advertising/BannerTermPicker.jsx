// Вибір строку розміщення «Тов-баннера» — і ціна просто в кожному варіанті.
//
// Строк і ціна живуть в ОДНОМУ рядку прайса (РЕКЛАМА › Ціни та тарифи), тому
// покупець не мусить обирати строк, а потім окремо шукати суму: кожна кнопка
// показує і строк, і скільки він коштує сьогодні. Акція (РЕКЛАМА › Акції та
// знижки) стоїть там само — закреслена звичайна ціна, ціна до сплати, сума
// економії; під сіткою — рядок про те, до якого моменту діє знижка (київський
// час). Нічого не рахується тут: усі числа приходять із прайса сервера.

import { moneyLabel } from './useBannerQuote.js'

/** Скільки строків показує заголовок — «7 варіантів» без магічних чисел. */
const rowsWord = (count) => {
  const value = Math.max(0, Math.round(Number(count) || 0))
  const mod10 = value % 10
  const mod100 = value % 100
  if (mod10 === 1 && mod100 !== 11) return `${value} варіант`
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${value} варіанти`
  return `${value} варіантів`
}

function PriceMark({ basePrice = 0, price = 0, saving = 0 }) {
  const discounted = saving > 0 && basePrice > price
  return (
    <span className="mt-1 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
      {discounted && (
        <s className="font-sans text-[10.5px] font-semibold tabular-nums text-text-muted/70 decoration-text-muted/50">
          {moneyLabel(basePrice)}
        </s>
      )}
      <span
        className={`font-sans text-[15px] font-extrabold leading-none tabular-nums ${
          discounted ? 'text-buy' : 'text-price'
        }`}
      >
        {moneyLabel(price)}
      </span>
      {discounted && (
        <span className="inline-flex items-center rounded-full bg-buy/10 px-1.5 py-[1px] font-sans text-[9.5px] font-bold tabular-nums text-buy">
          −{moneyLabel(saving)}
        </span>
      )}
    </span>
  )
}

function Skeleton() {
  return (
    <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
      {Array.from({ length: 4 }).map((_, index) => (
        <div
          key={index}
          className="h-[58px] animate-pulse rounded-lg border border-line bg-bg/70"
        />
      ))}
    </div>
  )
}

/**
 * `terms` — рядки прайса з `useBannerQuote` (дні, ціна, акція).
 * `value` — обраний строк у днях; `onChange(days)` — покупець обрав інший.
 */
export default function BannerTermPicker({
  terms = [],
  value = 0,
  onChange,
  loading = false,
  error = '',
  onRetry,
  disabled = false,
  idPrefix = 'banner-term',
}) {
  const rows = Array.isArray(terms) ? terms : []
  const selected = rows.find((term) => term.days === Number(value)) || null

  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-sans text-[11px] font-bold uppercase tracking-[0.14em] text-text-muted">
          Строк розміщення<span className="text-accent"> *</span>
        </p>
        {rows.length > 0 && (
          <p className="font-sans text-[10.5px] font-semibold text-text-muted">
            {rowsWord(rows.length)} · ціна з прайса на сьогодні
          </p>
        )}
      </div>

      {loading ? (
        <Skeleton />
      ) : error ? (
        <div className="mt-2 rounded-lg border border-sold/30 bg-sold/[0.06] px-3 py-2.5">
          <p className="font-sans text-[12px] leading-relaxed text-sold">{error}</p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="mt-2 rounded-lg border border-sold/40 bg-surface px-3 py-1.5 font-sans text-[11px] font-bold text-sold transition-colors hover:bg-sold/10"
            >
              Спробувати ще
            </button>
          )}
        </div>
      ) : rows.length === 0 ? (
        <p className="mt-2 rounded-lg border border-line bg-bg/70 px-3 py-2.5 font-sans text-[12px] leading-relaxed text-text-muted">
          Строки розміщення зараз не продаються. Спробуйте пізніше або напишіть нам.
        </p>
      ) : (
        <>
          <div
            role="radiogroup"
            aria-label="Строк розміщення банера"
            className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4"
          >
            {rows.map((term) => {
              const active = term.days === Number(value)
              return (
                <button
                  key={`${idPrefix}-${term.days}`}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  disabled={disabled}
                  onClick={() => onChange?.(term.days)}
                  className={`group flex min-w-0 flex-col rounded-lg border px-2.5 py-2 text-left transition-all duration-200 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 ${
                    active
                      ? 'border-primary bg-primary/[0.07] shadow-sm shadow-primary/15'
                      : 'border-line bg-surface hover:border-primary/45 hover:bg-primary/[0.03]'
                  }`}
                >
                  <span className="flex items-center justify-between gap-1">
                    <span
                      className={`truncate font-sans text-[12px] font-bold leading-tight ${
                        active ? 'text-primary' : 'text-text'
                      }`}
                    >
                      {term.label}
                    </span>
                    {term.hasDiscount && (
                      <span
                        aria-label="Діє акція"
                        title={term.promotionTitle ? `Акція «${term.promotionTitle}»` : 'Діє акція'}
                        className="shrink-0 rounded-full bg-buy/10 px-1.5 py-[1px] font-sans text-[9px] font-extrabold uppercase tracking-[0.08em] text-buy"
                      >
                        акція
                      </span>
                    )}
                  </span>
                  <PriceMark
                    basePrice={term.basePrice}
                    price={term.price}
                    saving={term.saving}
                  />
                </button>
              )
            })}
          </div>

          {selected ? (
            selected.hasDiscount ? (
              <p className="mt-2 rounded-lg border border-buy/25 bg-buy/[0.06] px-2.5 py-2 font-sans text-[11px] leading-snug text-buy">
                {selected.promotionTitle ? `Акція «${selected.promotionTitle}»` : 'Акція'}:
                звичайна ціна {moneyLabel(selected.basePrice)}, зараз{' '}
                {moneyLabel(selected.price)} — економія {moneyLabel(selected.saving)}
                {selected.endsLabel
                  ? `. Діє ${selected.endsLabel}, далі знову звичайна ціна.`
                  : '. Після завершення акції повертається звичайна ціна.'}
              </p>
            ) : (
              <p className="mt-2 font-sans text-[11px] leading-snug text-text-muted">
                Ціну на {selected.label} зафіксовано в прайсі сайту — саме цю суму буде
                записано в замовлення.
              </p>
            )
          ) : (
            <p className="mt-2 font-sans text-[11px] leading-snug text-text-muted">
              Оберіть строк, щоб побачити суму до сплати.
            </p>
          )}
        </>
      )}
    </div>
  )
}
