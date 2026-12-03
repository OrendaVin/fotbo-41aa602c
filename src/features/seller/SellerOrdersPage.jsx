import { useCallback, useEffect, useMemo, useState } from 'react'
import { getMyShop } from '../../services/sellersApi.js'
import SellerLayout, { SellerIcon } from './SellerLayout.jsx'
import {
  dateTime,
  money,
  orderNumber,
  orderStatusMeta,
  plural,
  sellerLines,
  sellerOrderTotal,
} from './sellerNav.js'

// «Замовлення» — the orders that contain this shop's products.
//
// The seller sees what they need to pack and ship: the buyer's name, phone and
// delivery point, their own lines and their own share of the total. The status
// is set by the owner in the admin panel, so this page is read-only on purpose —
// one place decides what an order's state is.

const FILTERS = [
  { key: 'active', label: 'Активні' },
  { key: 'new', label: 'Нові' },
  { key: 'done', label: 'Виконані' },
  { key: 'all', label: 'Усі' },
]

const ACTIVE_STATUSES = ['new', 'awaiting_payment', 'confirmed', 'shipped']
const DONE_STATUSES = ['done']

export function SellerOrdersPanel() {
  const [orders, setOrders] = useState([])
  const [productIds, setProductIds] = useState(() => new Set())
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState('active')
  const [openId, setOpenId] = useState('')

  const reload = useCallback(async () => {
    setLoading(true)
    try {
      const data = await getMyShop()
      const products = Array.isArray(data?.products) ? data.products : []
      setProductIds(new Set(products.map((product) => String(product.id))))
      setOrders(Array.isArray(data?.orders) ? data.orders : [])
      setError('')
    } catch (err) {
      setError(err.message || 'Не вдалося завантажити замовлення')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    reload()
  }, [reload])

  const sorted = useMemo(
    () =>
      [...orders].sort((a, b) =>
        String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
      ),
    [orders]
  )

  const counts = useMemo(() => {
    const base = { all: sorted.length, active: 0, new: 0, done: 0 }
    sorted.forEach((order) => {
      const status = String(order.status || 'new')
      if (ACTIVE_STATUSES.includes(status)) base.active += 1
      if (status === 'new') base.new += 1
      if (DONE_STATUSES.includes(status)) base.done += 1
    })
    return base
  }, [sorted])

  const shown = useMemo(() => {
    return sorted.filter((order) => {
      const status = String(order.status || 'new')
      if (filter === 'all') return true
      if (filter === 'active') return ACTIVE_STATUSES.includes(status)
      if (filter === 'done') return DONE_STATUSES.includes(status)
      return status === filter
    })
  }, [sorted, filter])

  const revenue = useMemo(
    () =>
      sorted
        .filter((order) => ['confirmed', 'shipped', 'done'].includes(String(order.status || '')))
        .reduce((sum, order) => sum + sellerOrderTotal(order, productIds), 0),
    [sorted, productIds]
  )

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-serif text-2xl font-extrabold tracking-tight text-text">
            Замовлення
          </h2>
          <p className="mt-1 text-[13px] text-text-muted">
            {sorted.length} {plural(sorted.length, ['замовлення', 'замовлення', 'замовлень'])} з
            вашими товарами
          </p>
        </div>
        <div className="rounded-xl border border-line bg-surface px-4 py-2.5">
          <p className="font-sans text-[10px] font-bold uppercase tracking-[0.12em] text-text-muted">
            Ваші продажі
          </p>
          <p className="mt-0.5 font-sans text-lg font-extrabold text-text">{money(revenue)}</p>
        </div>
      </div>

      {error && (
        <p className="rounded-lg border border-sold/30 bg-sold/10 px-3.5 py-2.5 font-sans text-sm text-sold">
          {error}
        </p>
      )}

      <div className="flex flex-wrap gap-1.5 rounded-xl border border-line bg-surface p-3">
        {FILTERS.map((item) => {
          const active = filter === item.key
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setFilter(item.key)}
              className={`rounded-lg px-3 py-1.5 font-sans text-xs font-semibold transition-all duration-200 ${
                active ? 'bg-primary/10 text-primary' : 'text-text-muted hover:bg-bg hover:text-text'
              }`}
            >
              {item.label}
              <span className="ml-1.5 text-[10px] opacity-70">{counts[item.key] ?? 0}</span>
            </button>
          )
        })}
      </div>

      {loading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((row) => (
            <div key={row} className="h-28 animate-pulse rounded-xl bg-surface" />
          ))}
        </div>
      ) : shown.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-surface px-6 py-14 text-center">
          <div className="mx-auto grid h-12 w-12 place-items-center rounded-xl border border-line bg-bg text-text-muted">
            <SellerIcon name="receipt" size={22} />
          </div>
          <p className="mt-4 font-sans text-base font-bold text-text">
            {sorted.length === 0 ? 'Замовлень ще немає' : 'У цьому фільтрі порожньо'}
          </p>
          <p className="mx-auto mt-1.5 max-w-sm text-sm leading-relaxed text-text-muted">
            {sorted.length === 0
              ? 'Щойно покупець оформить замовлення з вашим товаром, воно з’явиться тут із контактами та адресою доставки.'
              : 'Оберіть інший статус, щоб побачити решту замовлень.'}
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {shown.map((order) => {
            const lines = sellerLines(order, productIds)
            const total = sellerOrderTotal(order, productIds)
            const meta = orderStatusMeta(order)
            const open = openId === order.id
            return (
              <li key={order.id} className="rounded-xl border border-line bg-surface">
                <button
                  type="button"
                  onClick={() => setOpenId(open ? '' : order.id)}
                  className="flex w-full flex-wrap items-center justify-between gap-3 px-4 py-3.5 text-left"
                >
                  <div className="min-w-0">
                    <p className="font-sans text-sm font-extrabold text-text">
                      {orderNumber(order)}
                      <span className="ml-2 font-sans text-[11px] font-semibold uppercase tracking-[0.08em] text-text-muted">
                        {dateTime(order.createdAt)}
                      </span>
                    </p>
                    <p className="mt-0.5 truncate font-sans text-[13px] text-text-muted">
                      {order.userName || 'Покупець'} · {lines.length}{' '}
                      {plural(lines.length, ['позиція', 'позиції', 'позицій'])}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span
                      className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-1 font-sans text-[11px] font-bold ${meta.chip}`}
                    >
                      {meta.label}
                    </span>
                    <span className="font-sans text-base font-extrabold text-text">
                      {money(total)}
                    </span>
                    <span
                      className={`text-text-muted transition-transform duration-200 ${open ? 'rotate-90' : ''}`}
                    >
                      <SellerIcon name="arrow" size={16} />
                    </span>
                  </div>
                </button>

                {open && (
                  <div className="border-t border-line px-4 py-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <p className="font-sans text-[10px] font-bold uppercase tracking-[0.12em] text-text-muted">
                          Покупець
                        </p>
                        <p className="mt-1 font-sans text-sm font-semibold text-text">
                          {order.userName || '—'}
                        </p>
                        {order.phone && (
                          <a
                            href={`tel:${String(order.phone).replace(/\s/g, '')}`}
                            className="mt-1 inline-flex items-center gap-1.5 font-mono text-[13px] text-primary hover:brightness-110"
                          >
                            <SellerIcon name="phone" size={13} />
                            {order.phone}
                          </a>
                        )}
                      </div>
                      <div>
                        <p className="font-sans text-[10px] font-bold uppercase tracking-[0.12em] text-text-muted">
                          Доставка
                        </p>
                        <p className="mt-1 font-sans text-sm text-text">
                          {order.deliveryLabel || '—'}
                        </p>
                        <p className="mt-0.5 font-sans text-[13px] text-text-muted">
                          {[order.city, order.branch].filter(Boolean).join(', ') || '—'}
                        </p>
                      </div>
                    </div>

                    <ul className="mt-4 divide-y divide-line rounded-lg border border-line">
                      {lines.map((line, index) => (
                        <li
                          key={`${line.productId}-${index}`}
                          className="flex items-center justify-between gap-3 px-3 py-2.5"
                        >
                          <span className="min-w-0">
                            <span className="block truncate font-sans text-[13px] font-semibold text-text">
                              {line.title}
                            </span>
                            <span className="font-sans text-[11px] text-text-muted">
                              {line.qty} × {money(line.price)}
                            </span>
                          </span>
                          <span className="shrink-0 font-sans text-sm font-bold text-text">
                            {money((Number(line.price) || 0) * (Number(line.qty) || 1))}
                          </span>
                        </li>
                      ))}
                    </ul>

                    {order.comment && (
                      <p className="mt-3 rounded-lg border border-line bg-bg/60 px-3 py-2 font-sans text-[12px] leading-relaxed text-text-muted">
                        <span className="font-bold text-text">Коментар покупця: </span>
                        {order.comment}
                      </p>
                    )}

                    <p className="mt-3 font-sans text-[12px] text-text-muted">
                      Статус замовлення змінює власник магазину в адмінці — тут він лише для
                      довідки.
                    </p>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

export default function SellerOrdersPage() {
  return (
    <SellerLayout>
      <SellerOrdersPanel />
    </SellerLayout>
  )
}
