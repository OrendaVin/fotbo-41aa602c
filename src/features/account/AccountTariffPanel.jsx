import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { fetchMyTariff } from '../../services/tariffsApi.js'
import {
  daysLeft,
  durationLabel,
  hryvnia,
  plural,
  subscriptionBalance,
  subscriptionIsLive,
  subscriptionTimeLeft,
} from '../../lib/tariffs.js'
import { formatDateTimeUk } from '../../lib/format.js'
import { PageHead } from '../../components/layout/PageShell.jsx'
import AccountOrdersHistory from './AccountOrdersHistory.jsx'
import {
  Counter,
  CounterGrid,
  LedgerRow,
  Meter,
  Money,
  OrderPill,
  Sheet,
  SubscriptionPill,
  dateLabel,
} from './tariffUi.jsx'

// «Мій тариф» — the package this account is running on, what is left of it, the
// free allowance every account starts with, and the full history of purchases.
//
// The panel is a READER, not a calculator. Every number on it comes from one
// call (`/me/tariff`): the running subscription with its totals and usage, the
// publication quota (free + paid), the orders and the notifications the server
// wrote when an owner confirmed or refused a transfer. Buying happens on the
// price list (/tariffs), paying on the invoice page — this screen only tells the
// seller where they stand, so a counter can never disagree with the server.
//
// Layout: the same dense sheet the invoice and the price list use. The identity
// band says WHICH package and until WHEN, the two panes below split the numbers
// in two — publications on the left (total / used / left, the three figures the
// seller actually asks about), VIP and ТОП placements on the right — and the
// footer band keeps the three actions on one line. Nothing stretches: the pane
// is one column on a phone and two from `sm`, and no block is taller than the
// numbers inside it.

const TARIFF_PAGE = '/tariffs'

function NoticeRow({ notice }) {
  const type = String(notice.type || '')
  const tone =
    type === 'tariff_rejected' || type === 'tariff_expired'
      ? 'border-sold/25 bg-sold/[0.04]'
      : type === 'tariff_activated' || type === 'tariff_paid'
        ? 'border-buy/25 bg-buy/[0.04]'
        : 'border-line bg-bg'
  const titleTone =
    type === 'tariff_activated' || type === 'tariff_paid' ? 'text-buy' : 'text-text'

  return (
    <li className={`rounded-lg border px-2.5 py-1.5 ${tone}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <p className={`font-sans text-[11.5px] font-bold leading-snug ${titleTone}`}>
          {notice.title}
        </p>
        <span className="font-sans text-[10px] font-semibold uppercase tracking-[0.08em] text-text-muted">
          {notice.createdAt ? formatDateTimeUk(notice.createdAt) : ''}
        </span>
      </div>
      {notice.body && (
        <p className="mt-0.5 font-sans text-[11px] leading-snug text-text-muted">{notice.body}</p>
      )}
    </li>
  )
}

/** The two arrows/refresh glyphs this screen needs, drawn once. */
function RefreshIcon() {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M21 12a9 9 0 1 1-2.6-6.4" />
      <path d="M21 3v6h-6" />
    </svg>
  )
}

export default function AccountTariffPanel({ onNavigate }) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    try {
      const answer = await fetchMyTariff()
      setData(answer || null)
      setError('')
    } catch (err) {
      setError(err.message || 'Не вдалося завантажити дані тарифу')
    } finally {
      if (!silent) setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  // The owner confirms a payment in HIS tab, not this one. When the seller comes
  // back to the browser, the numbers on screen are re-read, so a confirmed
  // package appears without anyone pressing «Оновити».
  useEffect(() => {
    if (typeof document === 'undefined') return undefined
    const onVisible = () => {
      if (document.visibilityState === 'visible') load(true)
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [load])

  const subscription = data?.subscription || null
  const live = subscriptionIsLive(subscription)
  const balance = subscriptionBalance(subscription)
  const quota = data?.quota || null
  const orders = Array.isArray(data?.orders) ? data.orders : []
  const allNotices = Array.isArray(data?.notifications) ? data.notifications : []
  const notices = allNotices.slice(0, 4)

  const freeLimit = Math.max(0, Number(quota?.freeLimit ?? data?.freeListings ?? 2) || 0)
  const freeUsed = Math.max(0, Number(quota?.freeUsed) || 0)
  const freeLeft = Math.max(0, Number(quota?.freeRemaining ?? freeLimit - freeUsed) || 0)

  // The order the buyer still has to finish — the panel puts it on top, because
  // an invoice waiting for a receipt is the one thing to act on.
  const openOrder = orders.find((order) =>
    ['awaiting_payment', 'on_review', 'rejected'].includes(String(order.status || ''))
  )

  const publicationsTotal = Math.max(0, Number(subscription?.publicationsTotal) || 0)
  const publicationsUsed = Math.max(0, Number(subscription?.publicationsUsed) || 0)
  const vipTotal = Math.max(0, Number(subscription?.vipTotal) || 0)
  const topTotal = Math.max(0, Number(subscription?.topTotal) || 0)
  const placementDays = Math.max(0, Number(subscription?.placementDays) || 0)
  const termDays = live ? daysLeft(subscription?.endsAt) : 0

  // The order that credited the running package — the row with the frozen
  // conditions, the amount paid and the receipt. The cabinet prints its number
  // and links to the invoice, so «що я купив» is never only a plan name.
  const activeOrder =
    orders.find((order) => String(order.id) === String(subscription?.orderId)) ||
    orders.find((order) => String(order.status || '') === 'paid') ||
    null
  const benefits = Array.isArray(activeOrder?.features) ? activeOrder.features : []

  const publicationsSpent =
    publicationsTotal > 0 &&
    publicationsUsed >= publicationsTotal &&
    balance.publications === 0 &&
    freeLeft === 0

  // A package that has RUN OUT is still something the cabinet has to explain.
  // The server stops returning it as a subscription the moment its term is
  // over, so the last paid order (the frozen conditions, the amount, the
  // purchase date) and the expiry notice the server wrote are what say what
  // happened — «сплатного пакета немає» would be a lie for a seller who bought
  // one a month ago.
  const lastPaidOrder = orders.find((order) => String(order.status || '') === 'paid') || null
  const expiryNotice =
    allNotices.find((row) => String(row.type || '') === 'tariff_expired') || null
  const hadPlan = Boolean(lastPaidOrder || expiryNotice)
  const lastPlanName = lastPaidOrder?.planName || ''
  const lastPlanDays = Math.max(0, Number(lastPaidOrder?.durationDays) || 0)

  return (
    <div className="space-y-3">
      {/* ── Head ────────────────────────────────────────────────────────── */}
      <PageHead
        kicker="Кабінет · тариф"
        title="Мій тариф"
        titleAs="h2"
        lead="Пакет, залишок публікацій і рекламних розміщень, строк дії та всі покупки — в одному місці."
        aside={
          <>
            <button
              type="button"
              onClick={() => load(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 font-sans text-[11px] font-bold text-text-muted transition-colors hover:border-primary/40 hover:text-primary"
            >
              <RefreshIcon />
              Оновити
            </button>
            <Link
              to={TARIFF_PAGE}
              className="inline-flex items-center gap-1.5 rounded-lg bg-buy px-3 py-1.5 font-sans text-[12px] font-bold text-white transition-all hover:bg-buy-dark active:scale-[0.98]"
            >
              {live ? 'Продовжити пакет' : 'Обрати пакет'}
              <svg
                width="12"
                height="12"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M5 12h14" />
                <path d="M13 6l6 6-6 6" />
              </svg>
            </Link>
          </>
        }
      />

      {error && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-sold/30 bg-sold/[0.05] px-3 py-2">
          <p className="font-sans text-[12px] font-semibold text-sold">{error}</p>
          <button
            type="button"
            onClick={() => load()}
            className="rounded-md border border-sold/40 px-2 py-0.5 font-sans text-[10.5px] font-bold text-sold transition-colors hover:bg-sold/10"
          >
            Спробувати ще
          </button>
        </div>
      )}

      {/* ── An invoice still waiting for the buyer ──────────────────────── */}
      {openOrder && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/30 bg-primary/[0.05] px-3.5 py-2.5">
          <div className="min-w-0">
            <p className="font-sans text-[9.5px] font-bold uppercase tracking-[0.16em] text-primary">
              Незавершене замовлення
            </p>
            <p className="mt-0.5 font-sans text-[12.5px] font-bold text-text">
              {openOrder.planName} · {hryvnia(openOrder.price)}
              {openOrder.number ? ` · №${openOrder.number}` : ''}
            </p>
            <p className="mt-0.5 font-sans text-[11px] leading-snug text-text-muted">
              {openOrder.status === 'on_review'
                ? 'Квитанцію надіслано — адміністратор перевіряє оплату.'
                : openOrder.status === 'rejected'
                  ? `Оплату відхилено${openOrder.rejectReason ? `: ${openOrder.rejectReason}` : ''}. Надішліть квитанцію ще раз.`
                  : 'Перекажіть суму на картку та прикріпіть квитанцію.'}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <OrderPill status={openOrder.status} />
            <Link
              to={`/payment/tariff/${openOrder.id}`}
              className="inline-flex items-center gap-1 rounded-lg bg-primary px-3 py-1.5 font-sans text-[11.5px] font-bold text-white transition-all hover:brightness-110 active:scale-[0.98]"
            >
              Відкрити рахунок
            </Link>
          </div>
        </div>
      )}

      {/* ── The running package ─────────────────────────────────────────── */}
      {loading ? (
        <div className="h-40 animate-pulse rounded-xl bg-surface" />
      ) : live ? (
        <section className="overflow-hidden rounded-xl border border-line bg-surface">
          {/* Identity band: which package, how long it runs, which order paid for it */}
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-3.5 py-3 sm:px-4">
            <div className="min-w-0 rule-gold">
              <p className="font-sans text-[9.5px] font-bold uppercase tracking-[0.16em] text-text-muted">
                Активний пакет
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                <h3 className="font-serif text-[19px] font-extrabold uppercase leading-none tracking-[0.04em] text-text">
                  {subscription.planName || 'Пакет'}
                </h3>
                <SubscriptionPill status={subscription.status} />
                {subscription.priority === true && (
                  <span className="rounded-full border border-primary/35 bg-primary/10 px-1.5 py-[2px] font-sans text-[9px] font-extrabold uppercase tracking-[0.08em] text-primary">
                    Пріоритет
                  </span>
                )}
              </div>
              <p className="mt-1 font-sans text-[11px] leading-snug text-text-muted">
                {activeOrder?.createdAt
                  ? `Куплено ${dateLabel(activeOrder.createdAt)}`
                  : subscription.startsAt
                    ? `Активовано ${dateLabel(subscription.startsAt)}`
                    : 'Активовано'}
                {subscription.endsAt ? ` · діє до ${dateLabel(subscription.endsAt)}` : ''}
              </p>
            </div>

            <dl className="grid w-full grid-cols-2 gap-x-4 gap-y-1 border-t border-line pt-2 text-left sm:w-auto sm:shrink-0 sm:border-0 sm:pt-0 sm:text-right">
              <div>
                <dt className="font-sans text-[9.5px] font-bold uppercase tracking-[0.14em] text-text-muted">
                  Строк дії
                </dt>
                <dd className="mt-0.5 font-serif text-[17px] font-extrabold leading-none tabular-nums text-price">
                  {termDays > 0
                    ? `${termDays} ${plural(termDays, 'день', 'дні', 'днів')}`
                    : '—'}
                </dd>
                <dd className="mt-0.5 font-sans text-[10.5px] text-text-muted">
                  {subscriptionTimeLeft(subscription)}
                </dd>
              </div>
              {activeOrder && (
                <div>
                  <dt className="font-sans text-[9.5px] font-bold uppercase tracking-[0.14em] text-text-muted">
                    Замовлення
                  </dt>
                  <dd className="mt-0.5 font-sans text-[12px] font-extrabold tabular-nums text-text">
                    {activeOrder.number ? `№${activeOrder.number}` : '—'}
                  </dd>
                  <dd className="mt-0.5">
                    <Money value={activeOrder.price} className="text-[12px]" />
                  </dd>
                </div>
              )}
            </dl>
          </div>

          {/* One row of figures the seller actually asks about: how many
              publications the package has, how many are spent, how many are
              left, and the VIP/ТОП placements still in hand. Five cells across
              on a desk screen, two per line on a phone — never a pane inside a
              pane. */}
          <div className="px-3.5 py-3 sm:px-4">
            <CounterGrid columns={5}>
              <Counter label="Публікації" value={publicationsTotal} hint="у пакеті" />
              <Counter label="Вжито" value={publicationsUsed} hint={`із ${publicationsTotal}`} />
              <Counter
                label="Вільно"
                value={balance.publications}
                hint="можна подати"
                strong
              />
              <Counter
                label="VIP вільно"
                value={balance.vip}
                hint={`із ${vipTotal}`}
                strong
              />
              <Counter
                label="ТОП вільно"
                value={balance.top}
                hint={`із ${topTotal}`}
                tone="buy"
                strong
              />
            </CounterGrid>

            {publicationsTotal > 0 && (
              <div className="mt-2">
                <Meter
                  used={publicationsUsed}
                  total={publicationsTotal}
                  label={`Використано ${publicationsUsed} із ${publicationsTotal}`}
                />
              </div>
            )}

            <dl className="mt-1.5 grid grid-cols-1 gap-x-6 border-t border-line pt-1 sm:grid-cols-2">
              <LedgerRow
                label="Одне розміщення діє"
                value={placementDays > 0 ? durationLabel(placementDays) : '—'}
              />
              <LedgerRow
                label="Пріоритетне просування"
                value={subscription.priority === true ? 'включено' : '—'}
                tone={subscription.priority === true ? 'primary' : 'default'}
              />
            </dl>
          </div>

          {/* What the package includes — the same lines the invoice listed */}
          {benefits.length > 0 && (
            <ul className="flex flex-wrap gap-1 border-t border-line px-3.5 py-2 sm:px-4">
              {benefits.slice(0, 6).map((line) => (
                <li
                  key={line}
                  className="rounded-full border border-line bg-bg px-1.5 py-[1px] font-sans text-[10px] font-semibold leading-relaxed text-text-muted"
                >
                  {line}
                </li>
              ))}
            </ul>
          )}

          {/* The package is running out of days — said once, with the way out. */}
          {termDays > 0 && termDays <= 7 && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-primary/[0.05] px-3.5 py-2 sm:px-4">
              <p className="min-w-0 font-sans text-[11.5px] leading-snug text-text">
                <span className="font-bold">
                  Пакет завершується через {termDays} {plural(termDays, 'день', 'дні', 'днів')}
                </span>{' '}
                — після {dateLabel(subscription.endsAt)} рекламні розміщення перестануть діяти.
              </p>
              <Link
                to={TARIFF_PAGE}
                className="shrink-0 rounded-lg bg-buy px-2.5 py-1 font-sans text-[11px] font-bold text-white transition-all hover:bg-buy-dark active:scale-[0.98]"
              >
                Продовжити
              </Link>
            </div>
          )}

          {/* Every publication of the package is spent — the next listing needs a
              new package, so the buttons below would only stop the seller. */}
          {publicationsSpent && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-bg px-3.5 py-2 sm:px-4">
              <p className="min-w-0 font-sans text-[11.5px] leading-snug text-text-muted">
                <span className="font-bold text-text">Публікації пакета використані.</span> Оберіть
                новий пакет, щоб подавати оголошення далі.
              </p>
              <Link
                to={TARIFF_PAGE}
                className="shrink-0 rounded-lg bg-buy px-2.5 py-1 font-sans text-[11px] font-bold text-white transition-all hover:bg-buy-dark active:scale-[0.98]"
              >
                Обрати пакет
              </Link>
            </div>
          )}

          <footer className="flex flex-wrap items-center gap-2 border-t border-line bg-bg/50 px-3.5 py-2.5 sm:px-4">
            <button
              type="button"
              onClick={() => onNavigate?.('promotions')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 font-sans text-[11.5px] font-bold text-text transition-colors hover:border-primary/50 hover:text-primary"
            >
              Використати VIP або ТОП
              {/* How many placements are left — the button leads to the screen
                  that spends them, so it carries the balance. */}
              <span className="rounded-full bg-primary/12 px-1.5 py-[1px] font-sans text-[10px] font-extrabold tabular-nums text-primary">
                {balance.vip + balance.top}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate?.('create')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 font-sans text-[11.5px] font-bold text-text transition-colors hover:border-primary/50 hover:text-primary"
            >
              Подати оголошення
            </button>
            {activeOrder && (
              <Link
                to={`/payment/tariff/${activeOrder.id}`}
                className="font-sans text-[11.5px] font-bold text-primary transition-colors hover:text-primary/80"
              >
                Рахунок та квитанція →
              </Link>
            )}
          </footer>
        </section>
      ) : (
        <Sheet
          goldRule
          kicker={hadPlan ? 'Пакет завершився' : 'Платного пакета немає'}
          title={
            hadPlan
              ? lastPlanName
                ? `Пакет ${lastPlanName} завершився`
                : 'Пакет завершився'
              : freeLeft > 0
                ? 'Спершу безкоштовні публікації'
                : 'Публікації вичерпано'
          }
          hint={
            hadPlan
              ? // The server's own words about the end of the term — it knows the
                // date the package should have ended, even if the cabinet is
                // opened weeks later.
                expiryNotice?.body ||
                (lastPlanName
                  ? `Пакет ${lastPlanName} більше не діє. Новий пакет додасть публікації та рекламні розміщення до акаунта.`
                  : 'Термін пакета минув. Новий пакет додасть публікації та рекламні розміщення до акаунта.')
              : freeLeft > 0
                ? 'Кожен акаунт починає з безкоштовних публікацій. Коли вони закінчаться — оберіть пакет і публікуйте далі.'
                : `Безкоштовні ${freeLimit} ${plural(
                    freeLimit,
                    'публікація',
                    'публікації',
                    'публікацій'
                  )} уже використані — оберіть пакет, щоб подавати оголошення далі.`
          }
        >
          {/* What the last package was: the frozen terms of the order that paid
              for it, so «я купував 20 публікацій 14 листопада» is answered
              without scrolling to the history below. */}
          {hadPlan && lastPaidOrder && (
            <dl className="mb-2 rounded-lg border border-line bg-bg/60 px-2.5 py-1">
              <LedgerRow label="Останній пакет" value={lastPaidOrder.planName || '—'} />
              <LedgerRow
                label="Куплено"
                value={dateLabel(lastPaidOrder.paidAt || lastPaidOrder.createdAt)}
              />
              {lastPlanDays > 0 && (
                <LedgerRow label="Термін пакета" value={durationLabel(lastPlanDays)} />
              )}
              <LedgerRow
                label="Сплачено"
                value={hryvnia(lastPaidOrder.price)}
                strong
              />
              {lastPaidOrder.number && (
                <LedgerRow label="Замовлення" value={`№${lastPaidOrder.number}`} />
              )}
            </dl>
          )}

          {/* No plan AND nothing left to publish with: the next listing would be
              refused by the server, so the cabinet says it here, before the
              seller fills in a form that cannot be saved. */}
          {quota && quota.canPublish === false && (
            <p className="mb-2 rounded-lg border border-sold/30 bg-sold/[0.05] px-2.5 py-1.5 font-sans text-[11.5px] leading-snug text-sold">
              <span className="font-bold">Публікації вичерпано.</span> Безкоштовні {freeLimit}{' '}
              {plural(freeLimit, 'публікація', 'публікації', 'публікацій')} уже використані — нове
              оголошення не опублікується, поки не обрано пакет.
            </p>
          )}

          <CounterGrid columns={4}>
            <Counter
              label="Безкоштовні"
              value={freeLeft}
              hint={`залишилось із ${freeLimit}`}
              strong
            />
            <Counter
              label="Платні"
              value={Math.max(0, Number(quota?.paidRemaining) || 0)}
              hint="додано пакетом"
            />
            <Counter label="VIP" value="0" hint="у старших пакетах" />
            <Counter label="ТОП" value="0" hint="у старших пакетах" />
          </CounterGrid>

          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <Link
              to={TARIFF_PAGE}
              className="inline-flex items-center gap-1 rounded-lg bg-buy px-3 py-1.5 font-sans text-[12px] font-bold text-white transition-all hover:bg-buy-dark active:scale-[0.98]"
            >
              {hadPlan ? 'Обрати новий пакет' : 'Обрати пакет'}
            </Link>
            <button
              type="button"
              onClick={() => load(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-line px-2.5 py-1.5 font-sans text-[11px] font-bold text-text-muted transition-colors hover:border-primary/40 hover:text-primary"
            >
              <RefreshIcon />
              Оновити
            </button>
          </div>
        </Sheet>
      )}

      {/* ── The free allowance every account has ────────────────────────── */}
      <Sheet
        kicker="Безкоштовно"
        title="Перші публікації"
        hint={`Перші ${freeLimit} ${plural(
          freeLimit,
          'публікація',
          'публікації',
          'публікацій'
        )} — без оплати й без строку. Використано ${freeUsed}, залишилось ${freeLeft}.`}
        action={
          // On a phone the numbers are already in the hint above; the bar only
          // appears where there is room for it beside the text.
          <div className="hidden w-40 sm:block">
            <Meter used={freeUsed} total={freeLimit} tone="primary" showPercent={false} />
          </div>
        }
        bodyClassName="px-3.5 py-2.5 sm:px-4"
      >
        {freeLeft === 0 ? (
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-sans text-[11.5px] leading-snug text-text-muted">
              Безкоштовні публікації використані — далі публікує пакет.
            </p>
            <Link
              to={TARIFF_PAGE}
              className="font-sans text-[11.5px] font-bold text-primary transition-colors hover:text-primary/80"
            >
              Обрати пакет →
            </Link>
          </div>
        ) : (
          <p className="font-sans text-[11.5px] leading-snug text-text-muted">
            Кожне видалене оголошення не повертає безкоштовну публікацію — ліміт рахує сервер.
          </p>
        )}
      </Sheet>

      {/* ── Notifications the server wrote for this account ─────────────── */}
      {notices.length > 0 && (
        <Sheet
          kicker="Повідомлення"
          title="Рішення щодо оплат"
          hint="Останні рішення адміністратора стосовно ваших замовлень"
        >
          <ul className="space-y-1.5">
            {notices.map((notice) => (
              <NoticeRow key={notice.id} notice={notice} />
            ))}
          </ul>
        </Sheet>
      )}

      {/* ── Every order, with its receipt and status ─────────────────────── */}
      <AccountOrdersHistory orders={orders} loading={loading} onRefresh={() => load(true)} />
    </div>
  )
}
