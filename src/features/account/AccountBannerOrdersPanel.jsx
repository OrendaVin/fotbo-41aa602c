import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { cancelBannerOrder, fetchMyBannerOrders } from '../../services/bannerOrdersApi.js'
import { PageHead } from '../../components/layout/PageShell.jsx'
import StatusChip from '../../components/ui/StatusChip.jsx'
import { Sheet } from './tariffUi.jsx'

// «Мої банери» — замовлення рекламного місця «Тов-баннер» у кабінеті.
//
// THE CARD IS THE ORDER, THE STATE IS THE SERVER'S. Every line here is printed
// from what GET /api/me/banner-orders returned: the status pill, the price the
// buyer was actually quoted (base, discount, total), the term and the window of
// the advertisement. The cabinet never decides that an order is paid or that a
// banner is running — the server derives both from the payment and the dates
// (see src/lib/bannerOrder.js), so a reload can only confirm what is already
// true.
//
// PAYING IS NOT DONE HERE. The receipt, the requisites and the «я переказав»
// step live on the order's own payment page, which the cabinet links to; this
// screen answers the three questions a seller asks in the cabinet — what did I
// buy, is it showing, and until when.
//
// A GUEST sees the very same facts on the payment page reached by the order
// number and the contact; this panel only exists because the account knows the
// orders without being asked for a number.

/** Where the order is bought — the public form, the same for guest and account. */
const ORDER_FORM_PATH = '/advertising/product-banner'

/** The order's own page: recap, requisites, receipt, live status. */
const orderPagePath = (orderNumber) =>
  `${ORDER_FORM_PATH}/${encodeURIComponent(orderNumber)}/pay`

// The order's state and the money's state, as TONES of the panel's one pill
// (src/components/ui/StatusChip.jsx): green = the advert is live / the money
// arrived, gold = the seller's next move, red = refused, neutral = nothing to do.
// The cabinet used to paint its own pill with its own three ramps, which is how
// the same «Оплачено» ended up a different shade here and in the panel.
const STATUS_TONE = {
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

/** The four buckets a seller actually thinks in. */
const FILTERS = [
  { id: 'all', label: 'Усі', match: () => true },
  { id: 'live', label: 'Показуються', match: (order) => order.status === 'active' },
  {
    id: 'waiting',
    // «До оплати» — the money stage: nothing paid yet, or paid and waiting for
    // its first day on the site. Both are the seller's next move, not the site's.
    label: 'До оплати',
    match: (order) => order.status === 'pending_payment' || order.status === 'paid',
  },
  {
    id: 'closed',
    label: 'Завершені',
    match: (order) => ['expired', 'rejected', 'cancelled'].includes(order.status),
  },
]

/** One fact of the order: a micro-label above a value. */
function Fact({ label, value, strong = false, tone = '' }) {
  return (
    <div className="min-w-0">
      <dt className="font-sans text-[9px] font-bold uppercase tracking-[0.12em] text-text-muted">
        {label}
      </dt>
      <dd
        className={`mt-0.5 font-sans text-[11.5px] leading-snug ${
          strong ? 'font-extrabold' : 'font-semibold'
        } ${tone || 'text-text'}`}
      >
        {value}
      </dd>
    </div>
  )
}

function Pill({ tone = 'neutral', dot, children }) {
  // The site's one status pill — the same chip the panel prints, so a seller's
  // «Показується» in the cabinet and the owner's «Активний» in the panel are the
  // same shape and the same green.
  return (
    <StatusChip tone={tone} size="xs" dot={dot}>
      {children}
    </StatusChip>
  )
}

function BannerPreview({ order }) {
  if (!order.hasDesktopImage && !order.hasMobileImage) return null
  return (
    <div className="space-y-1.5">
      {order.hasDesktopImage && (
        <div className="overflow-hidden rounded-lg border border-line bg-bg">
          <img
            src={order.desktopImageUrl}
            alt={`Банер замовлення №${order.orderNumber} — версія для комп’ютера`}
            width={1200}
            height={200}
            loading="lazy"
            className="aspect-[6/1] w-full object-cover"
          />
        </div>
      )}
      {order.hasMobileImage && (
        <div className="flex items-center gap-2">
          <div className="w-24 shrink-0 overflow-hidden rounded-md border border-line bg-bg">
            <img
              src={order.mobileImageUrl}
              alt={`Банер замовлення №${order.orderNumber} — версія для телефона`}
              width={600}
              height={300}
              loading="lazy"
              className="aspect-[2/1] w-full object-cover"
            />
          </div>
          <span className="font-sans text-[10px] leading-snug text-text-muted">
            Версія для телефона 600 × 300
          </span>
        </div>
      )}
    </div>
  )
}

function OrderCard({ order, onCancel, cancelling }) {
  const [confirming, setConfirming] = useState(false)

  const awaitingPayment = order.status === 'pending_payment'
  const live = order.status === 'active'

  return (
    <article className="overflow-hidden rounded-xl border border-line bg-surface">
      <header className="flex flex-wrap items-start justify-between gap-2 border-b border-line px-3.5 py-2.5 sm:px-4">
        <div className="min-w-0">
          <p className="font-sans text-[9.5px] font-bold uppercase tracking-[0.16em] text-text-muted">
            Замовлення №{order.orderNumber || order.id}
          </p>
          <h3 className="mt-0.5 font-sans text-[13.5px] font-extrabold leading-tight text-text">
            Тов-баннер · {order.termLabel}
          </h3>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Pill tone={STATUS_TONE[order.status] || STATUS_TONE.expired} dot>
            {order.statusLabel}
          </Pill>
          <Pill tone={PAYMENT_TONE[order.paymentState] || PAYMENT_TONE.unpaid}>
            {order.paymentLabel}
          </Pill>
        </div>
      </header>

      <div className="grid gap-3 px-3.5 py-3 sm:px-4 lg:grid-cols-[minmax(0,1fr)_190px]">
        <div className="min-w-0 space-y-2.5">
          <BannerPreview order={order} />

          {order.targetUrl && (
            <p className="truncate font-sans text-[11px] text-text-muted">
              Посилання:{' '}
              <a
                href={order.targetUrl}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="font-semibold text-primary underline decoration-primary/30 underline-offset-2 hover:decoration-primary"
              >
                {order.targetUrl}
              </a>
            </p>
          )}

          <dl className="grid grid-cols-2 gap-x-3 gap-y-2 sm:grid-cols-3">
            <Fact label="Строк" value={order.termLabel} />
            <Fact label="Замовлено" value={order.createdAtLabel || '—'} />
            {order.paidAt ? (
              <Fact label="Оплачено" value={order.paidAtLabel || '—'} />
            ) : (
              <Fact label="Оплата" value={order.paymentLabel} />
            )}

            {order.startsAt && order.endsAt ? (
              <>
                <Fact label="Показ з" value={order.startsAtLabel} />
                <Fact
                  label="Реклама до"
                  value={order.endsAtLabel}
                  strong
                  tone={live ? 'text-buy' : undefined}
                />
                <Fact
                  label={live ? 'Залишилось' : 'Строк'}
                  value={
                    live
                      ? `${order.daysLeft} дн.`
                      : order.status === 'expired'
                        ? 'завершено'
                        : order.status === 'paid'
                          ? 'очікує старту'
                          : '—'
                  }
                />
              </>
            ) : (
              <Fact
                label="Коли почнеться показ"
                value="після підтвердження оплати"
              />
            )}
          </dl>

          {order.status === 'rejected' && (order.rejectReason || order.adminNote) && (
            <p className="rounded-lg border border-sold/25 bg-sold/[0.05] px-2.5 py-1.5 font-sans text-[11px] leading-snug text-sold">
              Причина: {order.rejectReason || order.adminNote}
            </p>
          )}
        </div>

        <div className="min-w-0 space-y-2 rounded-lg border border-line bg-bg/60 px-2.5 py-2">
          {order.hasDiscount ? (
            <>
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-sans text-[10.5px] text-text-muted">Звичайна ціна</span>
                <span className="font-sans text-[11px] font-semibold text-text-muted line-through tabular-nums">
                  {order.basePriceLabel}
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-sans text-[10.5px] text-text-muted">Знижка</span>
                <span className="font-sans text-[11px] font-bold text-primary tabular-nums">
                  −{order.discountLabel}
                </span>
              </div>
            </>
          ) : (
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-sans text-[10.5px] text-text-muted">Ціна</span>
              <span className="font-sans text-[11px] font-bold text-text tabular-nums">
                {order.basePriceLabel}
              </span>
            </div>
          )}

          <div className="flex items-baseline justify-between gap-2 border-t border-line pt-1.5">
            <span className="font-sans text-[10px] font-bold uppercase tracking-[0.1em] text-text-muted">
              Разом
            </span>
            <span className="font-serif text-[15px] font-extrabold leading-none text-price tabular-nums">
              {order.totalPriceLabel}
            </span>
          </div>

          {order.hasDiscount && (
            <p className="font-sans text-[10px] leading-snug text-primary">
              {order.promotionTitle ? `Акція «${order.promotionTitle}»` : 'Акційна ціна'}
              {order.endsAt ? '' : ' · застосована при оформленні'}
            </p>
          )}

          <div className="space-y-1 pt-0.5">
            {awaitingPayment && (
              <Link
                to={orderPagePath(order.orderNumber)}
                className="block rounded-lg bg-primary px-2.5 py-1.5 text-center font-sans text-[11.5px] font-bold text-white transition-all duration-200 hover:brightness-110 active:scale-[0.98]"
              >
                {order.paymentState === 'review' ? 'Дані оплати' : 'Сплатити'}
              </Link>
            )}

            {!awaitingPayment && (
              <Link
                to={orderPagePath(order.orderNumber)}
                className="block rounded-lg border border-line bg-surface px-2.5 py-1.5 text-center font-sans text-[11.5px] font-bold text-text transition-colors hover:border-primary/50 hover:text-primary"
              >
                Деталі замовлення
              </Link>
            )}

            {live && (
              <Link
                to={`${ORDER_FORM_PATH}`}
                className="block rounded-lg border border-line bg-surface px-2.5 py-1.5 text-center font-sans text-[11px] font-semibold text-text-muted transition-colors hover:border-primary/50 hover:text-primary"
              >
                Продовжити показ
              </Link>
            )}

            {['expired', 'rejected', 'cancelled'].includes(order.status) && (
              <Link
                to={ORDER_FORM_PATH}
                className="block rounded-lg border border-line bg-surface px-2.5 py-1.5 text-center font-sans text-[11px] font-semibold text-text-muted transition-colors hover:border-primary/50 hover:text-primary"
              >
                Замовити знову
              </Link>
            )}

            {awaitingPayment &&
              (confirming ? (
                <div className="space-y-1">
                  <p className="font-sans text-[10.5px] leading-snug text-text">
                    Скасувати замовлення №{order.orderNumber}?
                  </p>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setConfirming(false)
                        onCancel(order)
                      }}
                      disabled={cancelling}
                      className="flex-1 rounded-md bg-sold px-2 py-1 font-sans text-[10.5px] font-bold text-white transition-all hover:brightness-110 active:scale-[0.98] disabled:opacity-60"
                    >
                      {cancelling ? '…' : 'Так'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirming(false)}
                      disabled={cancelling}
                      className="flex-1 rounded-md border border-line bg-surface px-2 py-1 font-sans text-[10.5px] font-semibold text-text-muted transition-colors hover:text-text disabled:opacity-60"
                    >
                      Ні
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirming(true)}
                  className="block w-full rounded-lg border border-line bg-surface px-2.5 py-1.5 text-center font-sans text-[11px] font-semibold text-text-muted transition-colors hover:border-sold/40 hover:text-sold"
                >
                  Скасувати
                </button>
              ))}
          </div>
        </div>
      </div>
    </article>
  )
}

/** `initialData` lets a test (or another screen) hand the panel a ready answer. */
export default function AccountBannerOrdersPanel({ initialData = null, initialFilter = 'all' }) {
  const [data, setData] = useState(initialData)
  const [loading, setLoading] = useState(!initialData)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [filter, setFilter] = useState(initialFilter)
  const [cancellingId, setCancellingId] = useState('')

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    try {
      const answer = await fetchMyBannerOrders()
      setData(answer || null)
      setError('')
    } catch (err) {
      setError(err?.message || 'Не вдалося завантажити замовлення банерів')
    } finally {
      if (!silent) setLoading(false)
    }
  }, [])

  useEffect(() => {
    // A supplied answer is already the truth — no need to re-read it on mount.
    if (initialData) return
    load()
  }, [load, initialData])

  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(''), 7000)
    return () => clearTimeout(timer)
  }, [notice])

  const orders = useMemo(
    () =>
      (Array.isArray(data?.orders) ? data.orders : [])
        .slice()
        .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))),
    [data]
  )

  const counts = useMemo(() => {
    const counters = {}
    FILTERS.forEach((item) => {
      counters[item.id] = orders.filter(item.match).length
    })
    return counters
  }, [orders])

  const shown = useMemo(() => {
    const active = FILTERS.find((item) => item.id === filter) || FILTERS[0]
    return orders.filter(active.match)
  }, [orders, filter])

  const spentTotal = useMemo(
    () =>
      orders
        .filter((order) => Boolean(order.paidAt))
        .reduce((sum, order) => sum + (Number(order.totalPrice) || 0), 0),
    [orders]
  )

  const liveCount = counts.live || 0
  const waitingCount = counts.waiting || 0

  async function handleCancel(order) {
    setCancellingId(order.id)
    setError('')
    try {
      await cancelBannerOrder(order.orderNumber)
      setNotice(`Замовлення №${order.orderNumber} скасовано. Оплата не потрібна.`)
      await load(true)
    } catch (err) {
      setError(err?.message || 'Не вдалося скасувати замовлення')
    } finally {
      setCancellingId('')
    }
  }

  return (
    <div className="space-y-3">
      <PageHead
        kicker="Кабінет · реклама"
        title="Мої банери"
        titleAs="h2"
        lead="Рекламне місце «Тов-баннер» на сторінках оголошень: строк, ціна, стан оплати та до якої дати показується банер."
        aside={
          <>
            <div className="flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5">
              <span className="font-sans text-[9px] font-bold uppercase tracking-[0.1em] text-text-muted">
                Зараз
              </span>
              <span className="rounded-full border border-buy/30 bg-buy/10 px-1.5 py-[1px] font-sans text-[10.5px] font-extrabold tabular-nums text-buy">
                {liveCount} на показі
              </span>
              {waitingCount > 0 && (
                <span className="rounded-full border border-primary/30 bg-primary/10 px-1.5 py-[1px] font-sans text-[10.5px] font-extrabold tabular-nums text-primary">
                  {waitingCount} в оплаті
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => load(true)}
              aria-label="Оновити список банерів"
              className="rounded-lg border border-line bg-surface px-2.5 py-1.5 font-sans text-[10.5px] font-bold text-text-muted transition-colors hover:border-primary/50 hover:text-primary"
            >
              Оновити
            </button>
          </>
        }
      />

      {notice && (
        <div className="flex items-start justify-between gap-2 rounded-lg border border-buy/30 bg-buy/[0.07] px-3 py-2">
          <p className="font-sans text-[11.5px] leading-snug text-buy">{notice}</p>
          <button
            type="button"
            onClick={() => setNotice('')}
            className="shrink-0 font-sans text-[10.5px] font-bold text-buy/70 hover:text-buy"
          >
            Закрити
          </button>
        </div>
      )}

      {error && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-sold/30 bg-sold/[0.07] px-3 py-2">
          <p className="font-sans text-[11.5px] font-semibold leading-snug text-sold">{error}</p>
          <button
            type="button"
            onClick={() => setError('')}
            className="font-sans text-[10.5px] font-bold text-sold/70 hover:text-sold"
          >
            Закрити
          </button>
        </div>
      )}

      {loading ? (
        <div className="space-y-1.5">
          {[0, 1, 2].map((row) => (
            <div key={row} className="h-24 animate-pulse rounded-xl bg-surface" />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <Sheet
          goldRule
          kicker="Замовлень ще немає"
          title="Банер на сторінках оголошень"
          hint="Широка смуга перед блоком «Інші оголошення продавця та схожі товари»: окреме зображення для комп’ютера та для телефона, посилання й строк показу."
        >
          <ul className="space-y-1 font-sans text-[11.5px] leading-snug text-text-muted">
            <li className="flex gap-2">
              <span className="text-primary" aria-hidden="true">
                ·
              </span>
              Строк від 1 до 30 днів — за прайсом розділу «Реклама».
            </li>
            <li className="flex gap-2">
              <span className="text-primary" aria-hidden="true">
                ·
              </span>
              Оплата за реквізитами сайту; банер з’являється після підтвердження оплати.
            </li>
            <li className="flex gap-2">
              <span className="text-primary" aria-hidden="true">
                ·
              </span>
              Коли строк спливає, банер зникає з сайту сам.
            </li>
          </ul>
          <Link
            to={ORDER_FORM_PATH}
            className="mt-2.5 inline-flex items-center gap-1 rounded-lg bg-buy px-3 py-1.5 font-sans text-[12px] font-bold text-white transition-all hover:bg-buy-dark active:scale-[0.98]"
          >
            Замовити Тов-баннер
          </Link>
        </Sheet>
      ) : (
        <>
          {/* The buckets: the list is filtered from state, live. */}
          <div className="flex flex-wrap items-center gap-1.5">
            {FILTERS.map((item) => {
              const active = filter === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setFilter(item.id)}
                  aria-pressed={active}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-sans text-[11px] font-semibold transition-colors ${
                    active
                      ? 'border-primary/50 bg-primary/[0.08] text-primary'
                      : 'border-line bg-surface text-text-muted hover:border-primary/30 hover:text-text'
                  }`}
                >
                  {item.label}
                  <span
                    className={`rounded-full px-1.5 py-[1px] font-sans text-[9.5px] font-extrabold tabular-nums ${
                      active ? 'bg-primary/15 text-primary' : 'bg-bg text-text-muted'
                    }`}
                  >
                    {counts[item.id] || 0}
                  </span>
                </button>
              )
            })}

            <Link
              to={ORDER_FORM_PATH}
              className="ml-auto inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-2.5 py-1 font-sans text-[11px] font-bold text-text transition-colors hover:border-primary/50 hover:text-primary"
            >
              ＋ Новий банер
            </Link>
          </div>

          {shown.length === 0 ? (
            <p className="rounded-lg border border-dashed border-line bg-bg px-3 py-6 text-center font-sans text-[11.5px] leading-snug text-text-muted">
              У цій групі замовлень немає.
            </p>
          ) : (
            <div className="space-y-2.5">
              {shown.map((order) => (
                <OrderCard
                  key={order.id || order.orderNumber}
                  order={order}
                  onCancel={handleCancel}
                  cancelling={cancellingId === order.id}
                />
              ))}
            </div>
          )}

          {spentTotal > 0 && (
            <p className="px-0.5 font-sans text-[11px] leading-snug text-text-muted">
              Сплачено за банери:{' '}
              <span className="font-extrabold tabular-nums text-text">
                {spentTotal.toLocaleString('uk-UA')} ₴
              </span>{' '}
              — кожна сума зафіксована в замовленні й не змінюється разом із прайсом.
            </p>
          )}
        </>
      )}

      <Sheet kicker="Правила" title="Як працює Тов-баннер">
        <ul className="space-y-1 font-sans text-[11.5px] leading-snug text-text-muted">
          <li>
            <span className="font-bold text-text">Показ — лише після оплати.</span> Неоплачене
            замовлення нічого не показує на сайті.
          </li>
          <li>
            <span className="font-bold text-text">Строк рахується від підтвердження.</span> Коли він
            спливає, банер зникає автоматично — продовжити можна новим замовленням.
          </li>
          <li>
            <span className="font-bold text-text">Ціна фіксується при оформленні.</span> Навіть якщо
            прайс або акція зміняться, сума в замовленні лишиться тією, що ви бачили.
          </li>
        </ul>
      </Sheet>
    </div>
  )
}
