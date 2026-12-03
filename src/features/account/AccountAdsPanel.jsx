import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { getMyAd, listMyAds } from '../../services/myAdsApi.js'
import { countMyAds } from '../../lib/myAds.js'
import { priceLabel } from '../../lib/promotionPricing.js'
import { PageHead } from '../../components/layout/PageShell.jsx'
import StatusChip from '../../components/ui/StatusChip.jsx'
import { Sheet } from './tariffUi.jsx'
import MyAdOrderCard from './MyAdOrderCard.jsx'
import MyAdOrderDetail from './MyAdOrderDetail.jsx'
import { AD_FILTERS, AD_FILTER_EMPTY, orderKey, ordersFor } from './accountAdsStatus.js'

// ── «Моя реклама» — every advertising order of one account, in one place ──
//
// The cabinet had a tab per advertising service («Банерна реклама», «Тов-баннер»,
// VIP/ТОП у «Моїх просуваннях»), so a seller who bought three placements had to
// remember which tab each one lived in. This panel is the LEDGER the other tabs
// are pages of: one row per order — number, service, what it advertises, term,
// money and both states — with the four buckets a buyer actually thinks in
// (активні · очікують оплати · завершені · скасовані).
//
// IT OWNS NO TRUTH OF ITS OWN. Every value comes from GET /api/me/ads, which
// derives the list from the advertising rows the site already has and reads every
// state against the clock (src/lib/myAds.js). There is no order collection behind
// this screen, so nothing can be duplicated here, nothing drifts, and an expired
// placement drops into «Завершені» by itself without a single write.
//
// PAYING LEADS OUT, NEVER INTO A SECOND ORDER. An unpaid row carries the address
// the derivation gave it — the product-banner order's own page, or the card
// payment block of the cabinet — and a paid row carries none. Nothing on this
// screen can switch a placement on: that is the owner's confirmation in the panel.
//
// THE OPEN ORDER LIVES IN THE ADDRESS (`?tab=ads&order=…`), so a buyer can
// bookmark his own order, the browser's Back button returns to the list, and a
// reload lands on the same sheet instead of an empty one.

/** `initialData` lets a test (or another screen) hand the panel a ready answer. */
export default function AccountAdsPanel({ initialData = null, initialFilter = 'all' }) {
  const [data, setData] = useState(initialData)
  const [loading, setLoading] = useState(!initialData)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState(initialFilter)
  const [fresh, setFresh] = useState(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [params, setParams] = useSearchParams()

  const openId = params.get('order') || ''

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    try {
      const answer = await listMyAds()
      setData(answer || null)
      setError('')
    } catch (err) {
      setError(err?.message || 'Не вдалося завантажити рекламні замовлення')
    } finally {
      if (!silent) setLoading(false)
    }
  }, [])

  useEffect(() => {
    // A supplied answer is already the truth — no need to re-read it on mount.
    if (initialData) return
    load()
  }, [load, initialData])

  // The sheet asks the server for ITS order once more: the list was read when the
  // panel opened, and a payment confirmed a minute ago must not be printed as
  // «очікує оплати» because the row on the screen is old.
  useEffect(() => {
    if (!openId) {
      setFresh(null)
      return undefined
    }
    let alive = true
    setDetailLoading(true)
    getMyAd(openId)
      .then((answer) => {
        if (alive && answer?.order) setFresh(answer.order)
      })
      .catch(() => {
        // The row from the list stays on the screen — a failed re-read is not a
        // reason to lose the order the buyer just opened.
      })
      .finally(() => {
        if (alive) setDetailLoading(false)
      })
    return () => {
      alive = false
    }
  }, [openId])

  const orders = useMemo(
    () => (Array.isArray(data?.orders) ? data.orders : []),
    [data]
  )

  const counts = useMemo(() => countMyAds(orders), [orders])

  const shown = useMemo(() => ordersFor(orders, filter), [orders, filter])

  const openOrder = useMemo(() => {
    if (!openId) return null
    if (fresh && orderKey(fresh) === openId) return fresh
    return orders.find((order) => orderKey(order) === openId) || null
  }, [openId, fresh, orders])

  const openDetail = useCallback(
    (order) => {
      const next = new URLSearchParams(params)
      next.set('order', orderKey(order))
      setParams(next)
    },
    [params, setParams]
  )

  const closeDetail = useCallback(() => {
    const next = new URLSearchParams(params)
    next.delete('order')
    setParams(next)
  }, [params, setParams])

  const spent = Number(data?.spent) || 0

  return (
    <div className="space-y-3">
      <PageHead
        kicker="Кабінет · реклама"
        title="Моя реклама"
        titleAs="h2"
        lead="Усі куплені рекламні послуги в одному списку: строк, ціна зі знижкою, стан оплати та до якої дати показується."
        aside={
          <>
            <div className="flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5">
              <span className="font-sans text-[9px] font-bold uppercase tracking-[0.1em] text-text-muted">
                Зараз
              </span>
              <span className="rounded-full border border-buy/30 bg-buy/10 px-1.5 py-[1px] font-sans text-[10.5px] font-extrabold tabular-nums text-buy">
                Активні {counts.active}
              </span>
              {counts.pending > 0 && (
                <span className="rounded-full border border-primary/30 bg-primary/10 px-1.5 py-[1px] font-sans text-[10.5px] font-extrabold tabular-nums text-primary">
                  В оплаті {counts.pending}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => load(true)}
              aria-label="Оновити список рекламних замовлень"
              className="rounded-lg border border-line bg-surface px-2.5 py-1.5 font-sans text-[10.5px] font-bold text-text-muted transition-colors duration-200 hover:border-primary/50 hover:text-primary"
            >
              Оновити
            </button>
          </>
        }
      />

      {error && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-danger/30 bg-danger/[0.07] px-3 py-2">
          <p className="font-sans text-[11.5px] font-semibold leading-snug text-danger">{error}</p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => load()}
              className="font-sans text-[10.5px] font-bold text-danger/80 hover:text-danger"
            >
              Спробувати ще
            </button>
            <button
              type="button"
              onClick={() => setError('')}
              className="font-sans text-[10.5px] font-bold text-danger/60 hover:text-danger"
            >
              Закрити
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="space-y-1.5">
          {[0, 1, 2].map((row) => (
            <div key={row} className="h-20 animate-pulse rounded-xl bg-surface" />
          ))}
        </div>
      ) : openOrder ? (
        <MyAdOrderDetail
          order={openOrder}
          onClose={closeDetail}
          refreshing={detailLoading}
        />
      ) : orders.length === 0 ? (
        <Sheet
          goldRule
          kicker="Замовлень ще немає"
          title="Реклама у вашому кабінеті"
          hint="Тут зберуться всі куплені послуги: VIP і ТОП, підняття та виділення, банери на сайті й Тов-баннер — зі строками, цінами та станом оплати."
        >
          <ul className="space-y-1 font-sans text-[11.5px] leading-snug text-text-muted">
            <li className="flex gap-2">
              <span className="text-primary" aria-hidden="true">
                ·
              </span>
              VIP показується в окремому блоці на головній, ТОП — першими в каталозі та
              рекомендаціях.
            </li>
            <li className="flex gap-2">
              <span className="text-primary" aria-hidden="true">
                ·
              </span>
              Розміщення починається лише після підтвердження оплати.
            </li>
            <li className="flex gap-2">
              <span className="text-primary" aria-hidden="true">
                ·
              </span>
              Коли оплачений строк спливає, оголошення саме повертається у звичайну видачу.
            </li>
          </ul>
          <Link
            to="/tariffs"
            className="mt-2.5 inline-flex items-center gap-1 rounded-lg bg-primary px-3 py-1.5 font-sans text-[12px] font-bold text-white transition-all duration-200 hover:brightness-110 active:scale-[0.98]"
          >
            Подивитися тарифи й ціни
          </Link>
        </Sheet>
      ) : (
        <>
          {/* The buckets — the list is filtered from state, live. */}
          <div className="flex flex-wrap items-center gap-1.5">
            {AD_FILTERS.map((item) => {
              const active = filter === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setFilter(item.id)}
                  aria-pressed={active}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-sans text-[11px] font-semibold transition-colors duration-200 ${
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
              to="/tariffs"
              className="ml-auto inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-2.5 py-1 font-sans text-[11px] font-bold text-text transition-colors duration-200 hover:border-primary/50 hover:text-primary"
            >
              ＋ Нове замовлення
            </Link>
          </div>

          {shown.length === 0 ? (
            <p className="rounded-lg border border-dashed border-line bg-bg px-3 py-6 text-center font-sans text-[11.5px] leading-snug text-text-muted">
              {AD_FILTER_EMPTY[filter] || AD_FILTER_EMPTY.all}
            </p>
          ) : (
            <div className="space-y-2">
              {shown.map((order) => (
                <MyAdOrderCard key={orderKey(order)} order={order} onOpen={openDetail} />
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
            <p className="font-sans text-[11px] leading-snug text-text-muted">
              {spent > 0 ? (
                <>
                  Сплачено за рекламу:{' '}
                  <span className="font-extrabold tabular-nums text-text">{priceLabel(spent)}</span> —
                  кожна сума зафіксована в замовленні.
                </>
              ) : (
                'Немає підтверджених оплат — усі замовлення ще попереду.'
              )}
            </p>
            <StatusChip tone="neutral" size="xs">
              Час Києва
            </StatusChip>
          </div>
        </>
      )}

      {!openOrder && !loading && orders.length > 0 && (
        <Sheet kicker="Правила" title="Як показується оплачена реклама">
          <ul className="space-y-1 font-sans text-[11.5px] leading-snug text-text-muted">
            <li>
              <span className="font-bold text-text">VIP — лише головна.</span> Таке оголошення
              стоїть в окремому блоці VIP на першій сторінці й не з’являється в каталозі вище за
              інші.
            </li>
            <li>
              <span className="font-bold text-text">ТОП — каталог і рекомендації.</span> Перші
              позиції видачі з позначкою ТОП; на головну воно не потрапляє.
            </li>
            <li>
              <span className="font-bold text-text">Строк важливіший за позначку.</span> Коли
              оплачений строк спливає, оголошення автоматично повертається у звичайну видачу —
              продовжити можна новим замовленням.
            </li>
            <li>
              <span className="font-bold text-text">Ціна не змінюється заднім числом.</span> Прайс
              і акції можуть оновлюватися, та сума в замовленні лишається тією, що ви бачили.
            </li>
          </ul>
        </Sheet>
      )}
    </div>
  )
}
