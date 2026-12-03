// «Що я замовив» — the recap of ONE «Тов-баннер» purchase.
//
// Two buyer screens show the same document: the order's own payment page and
// the guest's «перевірити за номером» page. Both ask the same three questions —
// what did I buy, what did it cost, and when is it on the site — so the answers
// are printed by ONE component instead of being typed twice (and drifting).
//
// EVERYTHING IS READ, NOTHING IS DECIDED. The card prints the order the server
// returned: the status derived from the payment and the dates, the price the
// buyer was quoted (base, discount, total), the window of the advertisement and
// the two pictures that will be on the listing pages. No number here is
// computed from a URL — a stale tab can only show what is already true.
//
// The layout is the tight ledger of the marketplace: a ruled head with the order
// number, a body of small facts, the two banner thumbnails, and the money in a
// narrow column on the right of a desktop / at the bottom of a phone.

import { receiptKindLabel } from '../../lib/orderStatus.js'
import { bannerOrderSummary } from '../../lib/bannerOrder.js'
import StatusChip from '../../components/ui/StatusChip.jsx'

// The six states an order can be in, as TONES of the site's one pill
// (src/components/ui/StatusChip.jsx): green = the advertisement is on the site
// or the money arrived, gold = waiting for the buyer, red = refused, plain
// paper = closed. The pill itself is no longer painted here — see OrderPill.
export const STATUS_TONE = {
  active: 'buy',
  paid: 'gold',
  pending_payment: 'gold',
  expired: 'neutral',
  rejected: 'danger',
  cancelled: 'neutral',
}

const PAYMENT_TONE = {
  paid: 'buy',
  review: 'gold',
  rejected: 'danger',
  unpaid: 'neutral',
}

/** A state of the order or of its money — the shared StatusChip, so the buyer's
 *  page, the cabinet and the owner's panel print the same pill. */
export function OrderPill({ tone = 'gold', dot = false, children }) {
  return (
    <StatusChip tone={tone} size="xs" dot={Boolean(dot)}>
      {children}
    </StatusChip>
  )
}

/** Both pills of an order: where it stands and where the money stands. */
export function BannerOrderPills({ order }) {
  const status = String(order?.status || 'pending_payment')
  const payment = String(order?.paymentState || 'unpaid')

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <OrderPill tone={STATUS_TONE[status] || 'gold'} dot>
        {order?.statusLabel || 'Стан замовлення'}
      </OrderPill>
      <OrderPill tone={PAYMENT_TONE[payment] || 'neutral'}>
        {order?.paymentLabel || 'Не оплачено'}
      </OrderPill>
    </div>
  )
}

/** One fact of the order: a micro-label above a value. */
function Fact({ label, value, strong = false, tone = '' }) {
  return (
    <div className="min-w-0">
      <dt className="font-sans text-[9px] font-bold uppercase tracking-[0.12em] text-text-muted">
        {label}
      </dt>
      <dd
        className={`mt-0.5 break-words font-sans text-[11.5px] leading-snug tabular-nums ${
          strong ? 'font-extrabold' : 'font-semibold'
        } ${tone || 'text-text'}`}
      >
        {value}
      </dd>
    </div>
  )
}

/** The two pictures of the campaign — exactly the shapes the site shows. */
export function BannerOrderImages({ order, compact = false }) {
  if (!order?.hasDesktopImage && !order?.hasMobileImage) return null

  return (
    <div className="space-y-1.5">
      {order.hasDesktopImage ? (
        <figure className="overflow-hidden rounded-lg border border-line bg-bg">
          <img
            src={order.desktopImageUrl}
            alt={`Банер замовлення №${order.orderNumber} — версія для комп’ютера, 1200 × 200`}
            width={1200}
            height={200}
            loading="lazy"
            className="aspect-[6/1] w-full object-cover"
          />
        </figure>
      ) : null}

      {order.hasMobileImage ? (
        <div className="flex items-center gap-2">
          <figure
            className={`shrink-0 overflow-hidden rounded-md border border-line bg-bg ${
              compact ? 'w-20' : 'w-24'
            }`}
          >
            <img
              src={order.mobileImageUrl}
              alt={`Банер замовлення №${order.orderNumber} — версія для телефона, 600 × 300`}
              width={600}
              height={300}
              loading="lazy"
              className="aspect-[2/1] w-full object-cover"
            />
          </figure>
          <span className="font-sans text-[10px] leading-snug text-text-muted">
            Версія для телефона — 600 × 300
          </span>
        </div>
      ) : null}
    </div>
  )
}

/** «Квитанція: slip.jpg · 12.11.2026, 14:20 → Переглянути». */
function ReceiptLine({ order, receiptUrl }) {
  if (!order.hasReceipt) {
    return (
      <p className="font-sans text-[10.5px] leading-snug text-text-muted">
        Квитанцію ще не прикріплено.
      </p>
    )
  }

  return (
    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 rounded-lg border border-line bg-bg/60 px-2.5 py-1.5">
      <p className="min-w-0 flex-1 font-sans text-[10.5px] leading-snug text-text-muted">
        <span className="font-bold text-text">Квитанція:</span>{' '}
        {order.receiptFileName || 'файл'}
        {order.receiptUploadedAtLabel ? ` · ${order.receiptUploadedAtLabel}` : ''} ·{' '}
        {receiptKindLabel(order.receiptMimeType)}
      </p>
      {receiptUrl ? (
        <a
          href={receiptUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="shrink-0 font-sans text-[10.5px] font-bold text-primary underline decoration-primary/30 underline-offset-2 transition-colors hover:decoration-primary"
        >
          Переглянути
        </a>
      ) : null}
    </div>
  )
}

/**
 * The whole recap of one order.
 *
 * `order` may be the server's buyer payload (already labelled) or a bare row —
 * `bannerOrderSummary()` fills in every label either way, so the card can never
 * print «undefined ₴» where a sum belongs.
 */
export default function BannerOrderSummary({
  order,
  now,
  receiptUrl = '',
  showCustomer = true,
  showImages = true,
  className = '',
}) {
  const summary = bannerOrderSummary(order, now)
  if (!summary?.id && !summary?.orderNumber) return null

  const live = summary.status === 'active'
  const showWindow = Boolean(summary.startsAt || summary.endsAt)

  return (
    <article
      className={`overflow-hidden rounded-xl border border-line bg-surface card-lit ${className}`}
    >
      <header className="flex flex-wrap items-start justify-between gap-2 border-b border-line px-3.5 py-2.5 sm:px-4">
        <div className="min-w-0">
          <p className="font-sans text-[9.5px] font-bold uppercase tracking-[0.16em] text-text-muted">
            Замовлення №{summary.orderNumber || summary.id}
          </p>
          <h2 className="mt-0.5 font-serif text-[15px] font-extrabold leading-tight text-text">
            {summary.serviceLabel} · {summary.termLabel}
          </h2>
        </div>
        <BannerOrderPills order={summary} />
      </header>

      <div className="grid gap-3 px-3.5 py-3 sm:px-4 lg:grid-cols-[minmax(0,1fr)_205px]">
        <div className="min-w-0 space-y-2.5">
          {showImages ? <BannerOrderImages order={summary} /> : null}

          {summary.targetUrl ? (
            <p className="min-w-0 font-sans text-[11px] leading-snug text-text-muted">
              Посилання:{' '}
              <a
                href={summary.targetUrl}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="break-all font-semibold text-primary underline decoration-primary/30 underline-offset-2 transition-colors hover:decoration-primary"
              >
                {summary.targetUrl}
              </a>
            </p>
          ) : null}

          <dl className="grid grid-cols-2 gap-x-3 gap-y-2 sm:grid-cols-3">
            <Fact label="Строк" value={summary.termLabel} />
            <Fact label="Замовлено" value={summary.createdAtLabel || '—'} />
            {summary.paidAt ? (
              <Fact label="Оплачено" value={summary.paidAtLabel || '—'} />
            ) : (
              <Fact label="Оплата" value={summary.paymentLabel} />
            )}

            {showWindow ? (
              <>
                <Fact label="Показ з" value={summary.startsAtLabel || '—'} />
                <Fact
                  label="Реклама до"
                  value={summary.endsAtLabel || '—'}
                  strong
                  tone={live ? 'text-buy' : undefined}
                />
                <Fact
                  label={live ? 'Залишилось' : 'Строк показу'}
                  value={
                    live
                      ? `${summary.daysLeft} дн.`
                      : summary.status === 'expired'
                        ? 'завершено'
                        : summary.status === 'paid'
                          ? 'очікує старту'
                          : '—'
                  }
                />
              </>
            ) : (
              <Fact label="Коли почнеться показ" value="після підтвердження оплати" />
            )}
          </dl>

          {showCustomer ? (
            <dl className="grid grid-cols-2 gap-x-3 gap-y-2 border-t border-line pt-2 sm:grid-cols-3">
              <Fact label="Замовник" value={summary.customerName || '—'} />
              <Fact label="Телефон" value={summary.phone || '—'} />
              <Fact label="Пошта" value={summary.email || '—'} />
            </dl>
          ) : null}

          <ReceiptLine order={summary} receiptUrl={receiptUrl} />
        </div>

        {/* The money — narrow column on a desktop, a plain block on a phone. */}
        <div className="min-w-0 space-y-1 self-start rounded-lg border border-line bg-bg/60 px-2.5 py-2">
          {summary.hasDiscount ? (
            <>
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-sans text-[10.5px] text-text-muted">Звичайна ціна</span>
                <s className="font-sans text-[11px] font-semibold tabular-nums text-text-muted/70 decoration-text-muted/50">
                  {summary.basePriceLabel}
                </s>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-sans text-[10.5px] text-text-muted">Знижка за акцією</span>
                <span className="font-sans text-[11px] font-bold tabular-nums text-buy">
                  −{summary.discountLabel}
                </span>
              </div>
            </>
          ) : (
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-sans text-[10.5px] text-text-muted">Ціна</span>
              <span className="font-sans text-[11px] font-bold tabular-nums text-text">
                {summary.basePriceLabel}
              </span>
            </div>
          )}

          <div className="flex items-baseline justify-between gap-2 border-t border-line pt-1.5">
            <span className="font-sans text-[10px] font-bold uppercase tracking-[0.1em] text-text-muted">
              {summary.paidAt ? 'Сплачено' : 'До сплати'}
            </span>
            <span className="font-serif text-[15px] font-extrabold leading-none tabular-nums text-price">
              {summary.totalPriceLabel}
            </span>
          </div>

          {summary.hasDiscount && summary.promotionTitle ? (
            <p className="font-sans text-[10px] leading-snug text-primary">
              Акція «{summary.promotionTitle}» — ціну зафіксовано в замовленні.
            </p>
          ) : null}

          <p className="font-sans text-[9.5px] leading-snug text-text-muted">
            Суму визначив сервер за прайсом «Ціни та тарифи» — змінити її зі сторінки
            неможливо.
          </p>
        </div>
      </div>
    </article>
  )
}
