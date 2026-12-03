import { Link } from 'react-router-dom'
import { useCart } from '../../store/cartStore.js'
import { useSiteTexts } from '../../store/siteTexts.jsx'
import {
  palletsInCart,
  unitsInCart,
  PALLETS_FOR_FREE_DELIVERY,
  WHOLESALE_FROM_QTY,
} from '../checkout/checkoutOptions.js'
import { basePathOfKind, labelOfKind } from '../catalog/catalogSections.js'

// The cart page (/cart) — a short stop before the invoice.
//
// Buying does not end here: «Купити» on any card already opens /checkout. This
// page is for the buyer who wants to change quantities or drop a line first, so
// it holds the lines, the running total and ONE green button that leads to the
// invoice page. Contacts, delivery and payment are collected there, not here.
// Every label is an editable site text (admin → «Тексти сайту» → «Кошик»).
export default function CartPage() {
  const { t } = useSiteTexts()
  const { items, count, total, setQty, removeItem, clearCart } = useCart()

  const money = (value) => `${Number(value || 0).toLocaleString('uk-UA')} ₴`

  // The two standing conditions of the shop, read from the real cart.
  const pallets = palletsInCart(items)
  const units = unitsInCart(items)
  const freeDelivery = pallets >= PALLETS_FOR_FREE_DELIVERY
  const wholesale = units >= WHOLESALE_FROM_QTY

  // Ukrainian plural for the "N позицій у кошику" line.
  const countLabel = (
    count === 1
      ? t('cart.countOne', '{count} позиція у кошику')
      : count < 5
        ? t('cart.countFew', '{count} позиції у кошику')
        : t('cart.countMany', '{count} позицій у кошику')
  ).replace('{count}', count)

  // ---- Empty cart ---------------------------------------------------------
  if (!items.length) {
    return (
      <section className="pt-4 sm:pt-5 pb-10 bg-bg">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <div className="mx-auto w-20 h-20 rounded-2xl bg-surface border border-line flex items-center justify-center">
            <svg
              width="34"
              height="34"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="text-text-muted"
              aria-hidden="true"
            >
              <circle cx="9" cy="21" r="1" />
              <circle cx="20" cy="21" r="1" />
              <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
            </svg>
          </div>
          <h1 className="mt-6 font-serif text-2xl sm:text-4xl font-extrabold tracking-tight text-text">
            {t('cart.emptyTitle', 'Кошик порожній')}
          </h1>
          <p className="mt-3 text-text-muted">
            {t('cart.emptyText', 'Додайте бокси чи палети з каталогу — і вони з’являться тут.')}
          </p>
          <Link
            to="/catalog"
            className="mt-8 inline-flex items-center gap-2 rounded-lg bg-buy px-6 py-3 font-sans text-sm font-bold text-white shadow-lg shadow-buy/20 transition-all hover:bg-buy-dark active:scale-[0.98]"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <polyline points="15 18 9 12 15 6" />
            </svg>
            {t('cart.toCatalog', 'До каталогу')}
          </Link>
        </div>
      </section>
    )
  }

  // ---- Cart with lines ----------------------------------------------------
  return (
    <section className="pt-4 sm:pt-5 pb-10 bg-bg">
      <div className="page-col">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
          <div>
            <p className="font-sans text-[11px] font-bold uppercase tracking-[0.24em] text-primary">
              {t('cart.badge', 'Кошик')}
            </p>
            <h1 className="mt-2 font-serif text-2xl sm:text-4xl font-extrabold tracking-tight text-text">
              {t('cart.title', 'Ваше замовлення')}
            </h1>
            <p className="mt-2 text-text-muted">{countLabel}</p>
          </div>
          <button
            type="button"
            onClick={clearCart}
            className="text-sm font-medium text-text-muted transition-colors hover:text-accent"
          >
            {t('cart.clear', 'Очистити кошик')}
          </button>
        </div>

        <div className="mt-8 grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-8 items-start">
          {/* Lines */}
          <ul className="space-y-4">
            {items.map((line) => (
              <li
                key={line.key}
                className="flex gap-3 rounded-xl border border-line bg-surface p-3 transition-colors hover:border-primary/30 sm:gap-4 sm:p-4"
              >
                <Link
                  to={line.slug ? `${basePathOfKind(line.kind)}/${line.slug}` : '/catalog'}
                  className="shrink-0 w-16 h-20 sm:w-24 sm:h-28 rounded-lg overflow-hidden bg-bg"
                >
                  {line.image ? (
                    <img
                      src={line.image}
                      alt={line.title}
                      width={96}
                      height={112}
                      loading="lazy"
                      className="w-full h-full object-cover transition-transform duration-300 hover:scale-105"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-text-muted text-xs">
                      {t('cart.noPhoto', 'Немає фото')}
                    </div>
                  )}
                </Link>

                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-sans text-[10px] font-bold uppercase tracking-[0.18em] text-primary">
                        {line.kind === 'pallet'
                          ? t('cart.kindPallet', 'Палета')
                          : line.kind === 'box'
                            ? t('cart.kindBox', 'Бокс')
                            : labelOfKind(line.kind)}
                      </p>
                      <h2 className="mt-1 truncate font-sans text-base font-semibold text-text sm:text-lg">
                        {line.title}
                      </h2>
                      <p className="mt-1 text-sm text-text-muted">
                        {t('cart.perUnit', '{price} за одиницю').replace(
                          '{price}',
                          money(line.price)
                        )}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeItem(line.key)}
                      aria-label={t('cart.removeAria', 'Прибрати {title}').replace(
                        '{title}',
                        line.title
                      )}
                      className="shrink-0 rounded-lg p-2 text-text-muted transition-colors hover:bg-accent/10 hover:text-accent"
                    >
                      <svg
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <polyline points="3 6 5 6 21 6" />
                        <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                        <path d="M10 11v6M14 11v6" />
                        <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
                      </svg>
                    </button>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="inline-flex items-center rounded-lg border border-line bg-bg">
                      <button
                        type="button"
                        onClick={() => setQty(line.key, line.qty - 1)}
                        aria-label={t('cart.decreaseQty', 'Зменшити кількість')}
                        className="grid h-9 w-9 place-items-center text-text-muted transition-colors hover:text-primary"
                      >
                        −
                      </button>
                      <span className="w-10 text-center font-mono text-sm font-semibold tabular-nums text-text">
                        {line.qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => setQty(line.key, line.qty + 1)}
                        aria-label={t('cart.increaseQty', 'Збільшити кількість')}
                        className="grid h-9 w-9 place-items-center text-text-muted transition-colors hover:text-primary"
                      >
                        +
                      </button>
                    </div>

                    <span className="font-sans text-lg font-extrabold tabular-nums text-price">
                      {money(line.price * line.qty)}
                    </span>
                  </div>
                </div>
              </li>
            ))}
          </ul>

          {/* Summary + the single green step forward */}
          <aside className="rounded-xl border border-line bg-surface p-6 shadow-lg shadow-primary/5 lg:sticky lg:top-28">
            <h2 className="font-serif text-xl font-extrabold tracking-tight text-text">
              {t('cart.summaryTitle', 'Разом')}
            </h2>

            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between text-text-muted">
                <dt>{t('cart.itemsLabel', 'Товарів')}</dt>
                <dd className="font-mono tabular-nums text-text">{count}</dd>
              </div>
              <div className="flex justify-between text-text-muted">
                <dt>{t('cart.sumLabel', 'Сума')}</dt>
                <dd className="font-mono tabular-nums text-text">{money(total)}</dd>
              </div>
              <div className="flex justify-between text-text-muted">
                <dt>{t('cart.deliveryLabel', 'Доставка')}</dt>
                <dd className={`text-right ${freeDelivery ? 'font-semibold text-buy' : 'text-text'}`}>
                  {freeDelivery
                    ? t('cart.deliveryFree', 'Безкоштовно — від 2 палет')
                    : t('cart.deliveryValue', 'Розрахуємо на наступному кроці')}
                </dd>
              </div>
            </dl>

            <div className="mt-4 space-y-2">
              <p
                className={`rounded-lg border px-3 py-2 font-sans text-[11.5px] leading-relaxed ${
                  freeDelivery
                    ? 'border-buy/30 bg-buy/[0.07] text-buy-dark'
                    : 'border-line bg-bg/60 text-text-muted'
                }`}
              >
                {freeDelivery
                  ? t('cart.freeDeliveryOn', 'Доставка безкоштовна: у кошику {count} палети.')
                      .replace('{count}', pallets)
                  : t(
                      'cart.freeDeliveryHint',
                      'Від 2 палет — доставка безкоштовна. У кошику зараз {count}.'
                    ).replace('{count}', pallets)}
              </p>
              <p
                className={`rounded-lg border px-3 py-2 font-sans text-[11.5px] leading-relaxed ${
                  wholesale
                    ? 'border-primary/30 bg-primary/[0.06] text-primary'
                    : 'border-line bg-bg/60 text-text-muted'
                }`}
              >
                {wholesale
                  ? t(
                      'cart.wholesaleOn',
                      'Оптова закупівля: {count} одиниць — ціну перерахуємо індивідуально.'
                    ).replace('{count}', units)
                  : t(
                      'cart.wholesaleHint',
                      'Від 10 одиниць — оптова ціна. Залишилось {count} до оптової закупівлі.'
                    ).replace('{count}', Math.max(0, WHOLESALE_FROM_QTY - units))}
              </p>
            </div>

            <div className="mt-4 flex items-baseline justify-between border-t border-dashed border-line pt-4">
              <span className="font-sans text-xs font-bold uppercase tracking-[0.14em] text-text-muted">
                {t('cart.totalLabel', 'До сплати')}
              </span>
              <span className="font-serif text-2xl font-extrabold tabular-nums text-price">
                {money(total)}
              </span>
            </div>

            <Link
              to="/checkout"
              className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-buy px-5 py-3.5 font-sans text-sm font-bold text-white shadow-lg shadow-buy/20 transition-all hover:bg-buy-dark active:scale-[0.98]"
            >
              {t('cart.goToCheckout', 'Оформити замовлення')}
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <polyline points="9 18 15 12 9 6" />
              </svg>
            </Link>

            <Link
              to="/catalog"
              className="mt-3 inline-flex w-full items-center justify-center rounded-lg border border-line px-5 py-3 font-sans text-sm font-semibold text-text transition-colors hover:border-primary/50 hover:text-primary"
            >
              {t('cart.continueShopping', 'Продовжити покупки')}
            </Link>

            <p className="mt-4 text-center font-sans text-[11px] leading-relaxed text-text-muted">
              {t(
                'cart.checkoutNote',
                'Контакти, доставку та оплату заповнимо на наступному кроці — це займе хвилину.'
              )}
            </p>
          </aside>
        </div>
      </div>
    </section>
  )
}
