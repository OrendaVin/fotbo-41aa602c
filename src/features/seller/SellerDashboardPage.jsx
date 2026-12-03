import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { getMyShop } from '../../services/sellersApi.js'
import { useAuth } from '../../store/authStore.jsx'
import { normalizeMedia } from '../../lib/media.js'
import SellerLayout, { SellerIcon, useSellerTab } from './SellerLayout.jsx'
import { SellerProductsPanel } from './SellerProductsPage.jsx'
import { SellerOrdersPanel } from './SellerOrdersPage.jsx'
import SellerProfileForm from './SellerProfileForm.jsx'
import {
  dateOnly,
  money,
  orderNumber,
  orderStatusMeta,
  plural,
  productStatus,
  productStatusMeta,
  sellerLines,
  sellerOrderTotal,
} from './sellerNav.js'

// The seller cabinet (/seller/dashboard).
//
// One route, four tabs — the tab comes from `?tab=` so each one has its own URL.
// «Огляд» is the working screen: how many listings are live, what is waiting for
// the owner, what came in today, and the two things a seller does most often
// (add a product, answer a buyer).

const ACTIVE_ORDER_STATUSES = ['new', 'awaiting_payment', 'confirmed', 'shipped']

function StatCard({ label, value, hint, icon, tone = 'neutral' }) {
  const tones = {
    neutral: 'border-line bg-surface text-text',
    buy: 'border-buy/30 bg-buy/5 text-buy',
    primary: 'border-primary/30 bg-primary/5 text-primary',
    sold: 'border-sold/30 bg-sold/5 text-sold',
  }
  return (
    <div className={`rounded-xl border p-4 ${tones[tone] || tones.neutral}`}>
      <div className="flex items-center justify-between gap-2">
        <p className="font-sans text-[10px] font-bold uppercase tracking-[0.12em] opacity-80">
          {label}
        </p>
        <SellerIcon name={icon} size={15} className="opacity-60" />
      </div>
      <p className="mt-1.5 font-sans text-2xl font-extrabold leading-none">{value}</p>
      {hint && <p className="mt-1.5 text-[11px] leading-snug opacity-70">{hint}</p>}
    </div>
  )
}

function Overview() {
  const { seller } = useAuth()
  const [products, setProducts] = useState([])
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const reload = useCallback(async () => {
    setLoading(true)
    try {
      const data = await getMyShop()
      setProducts(Array.isArray(data?.products) ? data.products : [])
      setOrders(Array.isArray(data?.orders) ? data.orders : [])
      setError('')
    } catch (err) {
      setError(err.message || 'Не вдалося завантажити дані кабінету')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    reload()
  }, [reload])

  const productIds = useMemo(
    () => new Set(products.map((product) => String(product.id))),
    [products]
  )

  const stats = useMemo(() => {
    const approved = products.filter((product) => productStatus(product) === 'approved').length
    const pending = products.filter((product) => productStatus(product) === 'pending').length
    const rejected = products.filter((product) => productStatus(product) === 'rejected').length
    const activeOrders = orders.filter((order) =>
      ACTIVE_ORDER_STATUSES.includes(String(order.status || 'new'))
    ).length
    const revenue = orders
      .filter((order) => ['confirmed', 'shipped', 'done'].includes(String(order.status || '')))
      .reduce((sum, order) => sum + sellerOrderTotal(order, productIds), 0)
    return { approved, pending, rejected, activeOrders, revenue }
  }, [products, orders, productIds])

  const recentProducts = useMemo(
    () =>
      [...products]
        .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
        .slice(0, 4),
    [products]
  )

  const recentOrders = useMemo(
    () =>
      [...orders]
        .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
        .slice(0, 4),
    [orders]
  )

  const rejected = products.filter((product) => productStatus(product) === 'rejected')

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((card) => (
            <div key={card} className="h-24 animate-pulse rounded-xl bg-surface" />
          ))}
        </div>
        <div className="h-56 animate-pulse rounded-xl bg-surface" />
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-serif text-2xl font-extrabold tracking-tight text-text">
          Вітаємо, {seller?.name || 'продавцю'}!
        </h2>
        <p className="mt-1 text-[13px] text-text-muted">
          Коротко про магазин: що опубліковано, що на перевірці та що замовили покупці.
        </p>
      </div>

      {error && (
        <p className="rounded-lg border border-sold/30 bg-sold/10 px-3.5 py-2.5 font-sans text-sm text-sold">
          {error}
        </p>
      )}

      {/* Numbers */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="У каталозі"
          value={stats.approved}
          hint={`${products.length} ${plural(products.length, ['позиція', 'позиції', 'позицій'])} загалом`}
          icon="box"
          tone="buy"
        />
        <StatCard
          label="На перевірці"
          value={stats.pending}
          hint={stats.pending ? 'Власник ще не схвалив' : 'Черга порожня'}
          icon="refresh"
          tone="primary"
        />
        <StatCard
          label="Активні замовлення"
          value={stats.activeOrders}
          hint={`${orders.length} ${plural(orders.length, ['замовлення', 'замовлення', 'замовлень'])} за весь час`}
          icon="receipt"
        />
        <StatCard
          label="Ваші продажі"
          value={money(stats.revenue)}
          hint="Підтверджені та виконані"
          icon="star"
        />
      </div>

      {/* Rejected listings need attention */}
      {rejected.length > 0 && (
        <div className="rounded-xl border border-sold/30 bg-sold/5 p-4">
          <p className="flex items-center gap-2 font-sans text-sm font-bold text-sold">
            <SellerIcon name="alert" size={15} />
            {rejected.length} {plural(rejected.length, ['товар потребує', 'товари потребують', 'товарів потребують'])}{' '}
            правок
          </p>
          <ul className="mt-2 space-y-1.5">
            {rejected.slice(0, 3).map((product) => (
              <li key={product.id} className="font-sans text-[12px] leading-relaxed text-text">
                <span className="font-semibold">{product.name}</span>
                {product.rejectionReason ? ` — ${product.rejectionReason}` : ''}
              </li>
            ))}
          </ul>
          <Link
            to="/seller/dashboard?tab=products"
            className="mt-3 inline-flex items-center gap-1.5 font-sans text-xs font-bold text-sold hover:brightness-110"
          >
            Виправити
            <SellerIcon name="arrow" size={13} />
          </Link>
        </div>
      )}

      {/* Quick actions */}
      <div className="grid gap-3 sm:grid-cols-3">
        <Link
          to="/seller/dashboard?tab=products&new=1"
          className="group flex items-center gap-3 rounded-xl border border-line bg-surface p-4 transition-all duration-200 hover:border-primary/40 hover:shadow-sm"
        >
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-buy/10 text-buy">
            <SellerIcon name="plus" size={18} />
          </span>
          <span>
            <span className="block font-sans text-sm font-bold text-text">Додати товар</span>
            <span className="block text-[11px] text-text-muted">Фото, ціна, опис</span>
          </span>
        </Link>
        <Link
          to="/messages"
          className="group flex items-center gap-3 rounded-xl border border-line bg-surface p-4 transition-all duration-200 hover:border-primary/40 hover:shadow-sm"
        >
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
            <SellerIcon name="chat" size={18} />
          </span>
          <span>
            <span className="block font-sans text-sm font-bold text-text">Повідомлення</span>
            <span className="block text-[11px] text-text-muted">Чати з покупцями</span>
          </span>
        </Link>
        <Link
          to="/seller/dashboard?tab=profile"
          className="group flex items-center gap-3 rounded-xl border border-line bg-surface p-4 transition-all duration-200 hover:border-primary/40 hover:shadow-sm"
        >
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-secondary/10 text-secondary">
            <SellerIcon name="store" size={18} />
          </span>
          <span>
            <span className="block font-sans text-sm font-bold text-text">Профіль магазину</span>
            <span className="block text-[11px] text-text-muted">Телефон, місто, опис</span>
          </span>
        </Link>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Recent products */}
        <div className="rounded-xl border border-line bg-surface">
          <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
            <p className="font-sans text-sm font-bold text-text">Останні товари</p>
            <Link
              to="/seller/dashboard?tab=products"
              className="font-sans text-xs font-semibold text-primary hover:brightness-110"
            >
              Усі
            </Link>
          </div>
          {recentProducts.length === 0 ? (
            <p className="px-4 py-8 text-center font-sans text-[13px] text-text-muted">
              Товарів ще немає — додайте перший.
            </p>
          ) : (
            <ul className="divide-y divide-line">
              {recentProducts.map((product) => {
                const cover = normalizeMedia(product.images, product.video)[0] || null
                const meta = productStatusMeta(product)
                return (
                  <li key={product.id} className="flex items-center gap-3 px-4 py-3">
                    <span className="h-11 w-9 shrink-0 overflow-hidden rounded-md border border-line bg-bg">
                      {cover ? (
                        <img
                          src={cover.url}
                          alt=""
                          width={36}
                          height={44}
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <span className="grid h-full w-full place-items-center text-text-muted">
                          <SellerIcon name="image" size={13} />
                        </span>
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-sans text-[13px] font-semibold text-text">
                        {product.name}
                      </span>
                      <span className="font-sans text-[11px] text-text-muted">
                        {money(product.price)} · {dateOnly(product.createdAt)}
                      </span>
                    </span>
                    <span
                      className={`shrink-0 rounded-full border px-2 py-0.5 font-sans text-[10px] font-bold ${meta.chip}`}
                    >
                      {meta.label}
                    </span>
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        {/* Recent orders */}
        <div className="rounded-xl border border-line bg-surface">
          <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
            <p className="font-sans text-sm font-bold text-text">Останні замовлення</p>
            <Link
              to="/seller/dashboard?tab=orders"
              className="font-sans text-xs font-semibold text-primary hover:brightness-110"
            >
              Усі
            </Link>
          </div>
          {recentOrders.length === 0 ? (
            <p className="px-4 py-8 text-center font-sans text-[13px] text-text-muted">
              Замовлень ще немає.
            </p>
          ) : (
            <ul className="divide-y divide-line">
              {recentOrders.map((order) => {
                const meta = orderStatusMeta(order)
                const lines = sellerLines(order, productIds)
                return (
                  <li key={order.id} className="flex items-center gap-3 px-4 py-3">
                    <span className="min-w-0 flex-1">
                      <span className="block font-sans text-[13px] font-semibold text-text">
                        {orderNumber(order)} · {order.userName || 'Покупець'}
                      </span>
                      <span className="font-sans text-[11px] text-text-muted">
                        {lines.length} {plural(lines.length, ['позиція', 'позиції', 'позицій'])} ·{' '}
                        {dateOnly(order.createdAt)}
                      </span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="block font-sans text-[13px] font-extrabold text-text">
                        {money(sellerOrderTotal(order, productIds))}
                      </span>
                      <span
                        className={`mt-0.5 inline-block rounded-full border px-2 py-0.5 font-sans text-[10px] font-bold ${meta.chip}`}
                      >
                        {meta.label}
                      </span>
                    </span>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </div>

      <p className="rounded-xl border border-line bg-surface px-4 py-3 font-sans text-[12px] leading-relaxed text-text-muted">
        <span className="font-bold text-text">Пам’ятка.</span> Товар публікується після перевірки
        власником. Спілкуйтеся з покупцями лише в чаті сайту — посилання, телефони та месенджери в
        повідомленнях блокуються автоматично.
      </p>
    </div>
  )
}

export default function SellerDashboardPage() {
  const tab = useSellerTab()

  return (
    <SellerLayout>
      {tab === 'products' && <SellerProductsPanel />}
      {tab === 'orders' && <SellerOrdersPanel />}
      {tab === 'profile' && <SellerProfileForm />}
      {tab === 'overview' && <Overview />}
    </SellerLayout>
  )
}
