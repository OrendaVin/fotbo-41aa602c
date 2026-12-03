import { Link } from 'react-router-dom'
import { money } from './checkoutOptions.js'

// The right-hand column of the checkout: a paper invoice card that stays in
// view while the buyer fills the form. It is deliberately read-only — the
// quantities are changed in the cart, not on the invoice — so the page keeps
// the feel of a document being filled in rather than a second cart.
//
// Visual signature: dashed perforation lines, monospace tabular numerals, and a
// heavy double rule above the total.

function Perforation() {
  return (
    <div className="relative h-0" aria-hidden="true">
      <div className="border-t border-dashed border-line" />
      <span className="absolute -left-[9px] -top-[9px] h-[18px] w-[18px] rounded-full border border-line bg-bg" />
      <span className="absolute -right-[9px] -top-[9px] h-[18px] w-[18px] rounded-full border border-line bg-bg" />
    </div>
  )
}

export default function CheckoutSummary({
  items = [],
  subtotal = 0,
  delivery = 0,
  total = 0,
  deliveryLabel = '',
  freeFrom = 0,
  count = 0,
  pallets = 0,
  wholesale = false,
  badge = 'Покладна',
}) {
  const freeDelivery = delivery === 0
  // Two pallets already ship free, so the "add more for free delivery" nudge
  // would be a lie in that case.
  const untilFree = pallets >= 2 ? 0 : freeFrom > 0 ? Math.max(0, freeFrom - subtotal) : 0

  return (
    <aside className="lg:sticky lg:top-28">
      <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-lg shadow-primary/10">
        {/* Invoice head */}
        <div className="flex items-start justify-between gap-3 px-5 pb-4 pt-5">
          <div>
            <p className="font-sans text-[10px] font-bold uppercase tracking-[0.24em] text-primary">
              {badge}
            </p>
            <h2 className="mt-1 font-serif text-lg font-extrabold tracking-tight text-text">
              Ваше замовлення
            </h2>
          </div>
          <span className="rounded border border-line px-2 py-1 font-sans text-[11px] font-semibold tabular-nums text-text-muted">
            {count} поз.
          </span>
        </div>

        <Perforation />

        {/* Line items */}
        <ul className="px-5 py-1">
          {items.map((line) => (
            <li key={line.key} className="flex gap-3 border-b border-dashed border-line/80 py-3 last:border-b-0">
              <span className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-md border border-line bg-bg">
                {line.image ? (
                  <img
                    src={line.image}
                    alt=""
                    width={48}
                    height={48}
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="font-sans text-[10px] text-text-muted">—</span>
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-sans text-[13px] font-semibold leading-snug text-text">
                  {line.title}
                </span>
                <span className="mt-0.5 block font-mono text-[11px] tabular-nums text-text-muted">
                  {line.qty} × {money(line.price)}
                </span>
              </span>
              <span className="shrink-0 font-mono text-[13px] font-semibold tabular-nums text-price">
                {money(line.price * line.qty)}
              </span>
            </li>
          ))}
        </ul>

        <Perforation />

        {/* Totals */}
        <dl className="space-y-2 px-5 py-4 font-sans text-sm">
          <div className="flex items-baseline justify-between gap-3">
            <dt className="text-text-muted">Товари</dt>
            <dd className="font-mono tabular-nums text-text">{money(subtotal)}</dd>
          </div>
          <div className="flex items-baseline justify-between gap-3">
            <dt className="min-w-0 text-text-muted">
              Доставка
              {deliveryLabel ? (
                <span className="block truncate text-[11px] text-text-muted/80">{deliveryLabel}</span>
              ) : null}
            </dt>
            <dd className={`font-mono tabular-nums ${freeDelivery ? 'font-semibold text-buy' : 'text-text'}`}>
              {freeDelivery ? 'Безкоштовно' : money(delivery)}
            </dd>
          </div>
        </dl>

        <div className="mx-5 border-t-2 border-text/80" />

        <div className="flex items-baseline justify-between gap-3 px-5 py-4">
          <span className="font-sans text-[11px] font-bold uppercase tracking-[0.16em] text-text-muted">
            До сплати
          </span>
          <span className="font-serif text-2xl font-extrabold tabular-nums tracking-tight text-price">
            {money(total)}
          </span>
        </div>

        {untilFree > 0 ? (
          <p className="mx-5 mb-4 rounded-lg border border-primary/25 bg-primary/[0.06] px-3 py-2 font-sans text-[11px] leading-relaxed text-primary">
            Додайте товарів на {money(untilFree)} — і доставка буде безкоштовною.
          </p>
        ) : null}

        {pallets >= 2 ? (
          <p className="mx-5 mb-4 rounded-lg border border-buy/30 bg-buy/[0.07] px-3 py-2 font-sans text-[11px] leading-relaxed text-buy-dark">
            Від 2 палет — доставка безкоштовна. У замовленні {pallets}.
          </p>
        ) : null}

        {wholesale ? (
          <p className="mx-5 mb-4 rounded-lg border border-primary/25 bg-primary/[0.06] px-3 py-2 font-sans text-[11px] leading-relaxed text-primary">
            Оптова закупівля від 10 одиниць: ціну перерахуємо індивідуально і надішлемо рахунок у Telegram.
          </p>
        ) : null}

        <div className="border-t border-line bg-bg/60 px-5 py-3">
          <Link
            to="/cart"
            className="font-sans text-xs font-semibold text-text-muted underline decoration-line underline-offset-4 transition-colors hover:text-primary hover:decoration-primary/60"
          >
            Змінити склад у кошику
          </Link>
        </div>
      </div>

      <p className="mt-3 px-1 font-sans text-[11px] leading-relaxed text-text-muted">
        Ціни вказані у гривнях. Остаточну вартість доставки підтвердимо після оформлення.
      </p>
    </aside>
  )
}
