import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { list } from '../../services/api.js'
import { AdminIcon, chipTone, dateTime, money, plural, statusMeta } from './adminNav.js'
import { Td, Th } from '../../components/ui/ScrollTable.jsx'
import StatusChip from '../../components/ui/StatusChip.jsx'
import { buildAttention, buildStats, quickLinks, recentOrders, walletSummary } from './panels.js'
import HomeControlCard from './HomeControlCard.jsx'

// The first screen after login: what is happening in the shop right now, what
// needs a decision, and a shortcut to every action the owner performs often.
// It reads the same collections the public site reads, so the numbers are real.

function StatCard({ stat }) {
  return (
    <Link
      to={stat.to}
      className={`group relative overflow-hidden rounded-2xl border bg-surface p-5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-text/5 ${
        stat.attention ? 'border-primary/35' : 'border-line'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <span
          className={`grid h-9 w-9 place-items-center rounded-xl ${
            stat.attention ? 'bg-primary/10 text-primary' : 'bg-text-muted/8 text-text-muted'
          }`}
        >
          <AdminIcon name={stat.icon} className="h-[18px] w-[18px]" />
        </span>
        <span className="text-text-muted/40 transition-transform duration-200 group-hover:translate-x-0.5">
          <AdminIcon paths={['M5 12h14', 'M13 6l6 6-6 6']} className="h-4 w-4" />
        </span>
      </div>
      <p className="mt-4 font-sans text-[11px] font-bold uppercase tracking-[0.16em] text-text-muted">
        {stat.label}
      </p>
      <p className="mt-1 font-serif text-2xl font-extrabold leading-none tracking-tight text-text">
        {stat.value}
      </p>
      <p className={`mt-2 text-xs ${stat.attention ? 'font-semibold text-primary' : 'text-text-muted'}`}>
        {stat.hint}
      </p>
    </Link>
  )
}

/** One number of the wallet strip — a label, an amount and a line of context. */
function MoneyTile({ label, value, hint, accent = false }) {
  return (
    <div className="bg-surface px-5 py-4">
      <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-text-muted">{label}</p>
      <p
        className={`mt-1.5 font-serif text-xl font-extrabold leading-none tracking-tight tabular-nums ${
          accent ? 'text-buy' : 'text-text'
        }`}
      >
        {value}
      </p>
      <p className="mt-1.5 text-[11px] leading-relaxed text-text-muted">{hint}</p>
    </div>
  )
}

function Skeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="h-[148px] animate-pulse rounded-2xl border border-line bg-surface" />
      ))}
    </div>
  )
}

export default function Dashboard({ resources }) {
  const collections = useMemo(() => Object.keys(resources || {}), [resources])
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let alive = true
    Promise.all(collections.map((name) => list(name).catch(() => [])))
      .then((results) => {
        if (!alive) return
        setData(Object.fromEntries(collections.map((name, index) => [name, results[index]])))
      })
      .catch((err) => alive && setError(String(err.message || err)))
    return () => {
      alive = false
    }
  }, [collections])

  const today = new Date().toLocaleDateString('uk-UA', { day: 'numeric', month: 'long', year: 'numeric' })
  const stats = data ? buildStats(data) : []
  const attention = data ? buildAttention(data) : []
  const orders = data ? recentOrders(data, 5) : []
  const links = quickLinks(resources)
  const wallet = data ? walletSummary(data) : null
  const orderSpec = resources?.carts || resources?.orders
  const ordersTo = resources?.carts ? '/admin/carts' : resources?.orders ? '/admin/orders' : '/admin'

  return (
    <div className="space-y-6">
      {/* Heading — the same compact head every screen of the panel wears: a
          micro-caps eyebrow, a 24–28px title, one line of explanation. The
          dashboard used to open with a 36px headline and a full empty row,
          which pushed the numbers below the fold on a laptop. */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="font-sans text-[11px] font-bold uppercase tracking-[0.22em] text-primary">
            Market · адмінпанель
          </p>
          <h1 className="mt-1.5 font-serif text-2xl font-extrabold tracking-tight text-text sm:text-3xl">
            Панель керування
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-text-muted">
            Сьогодні {today}. Тут ви бачите, що відбувається в магазині, і керуєте кожним розділом сайту —
            товарами, замовленнями, покупцями, статтями та текстами.
          </p>
        </div>
        <Link
          to="/"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-text transition-colors hover:border-primary/40 hover:text-primary"
        >
          Відкрити сайт
          <AdminIcon paths={['M14 3h7v7', 'M21 3l-9 9', 'M19 14v6a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h6']} className="h-4 w-4" />
        </Link>
      </div>

      {error && (
        <p className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">{error}</p>
      )}

      {/* Headline numbers */}
      {!data ? (
        <Skeleton />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {stats.map((stat) => (
            <StatCard key={stat.id} stat={stat} />
          ))}
        </div>
      )}

      {/* The money: what sits on the buyers' balances, what the top-up bonus
          has paid out, and whether the bonus is running right now. Read-only —
          the switch lives in «Реклама». */}
      {wallet && (wallet.wallets > 0 || wallet.promotions > 0) && (
        <section className="overflow-hidden rounded-2xl border border-line bg-surface">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
            <div className="min-w-0">
              <h2 className="font-serif text-lg font-bold text-text">Гаманець і бонуси</h2>
              <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-text-muted">
                {wallet.live ? (
                  <>
                    <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-buy/70" />
                      <span className="relative inline-flex h-2 w-2 rounded-full bg-buy" />
                    </span>
                    <span>
                      Працює акція «{wallet.live.title}» — {wallet.liveTerms}
                    </span>
                  </>
                ) : (
                  <span>Акція на поповнення вимкнена — покупці не бачать бонусів</span>
                )}
              </p>
            </div>
            <Link
              to="/admin/promotions/settings"
              className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-3.5 py-2 text-sm font-semibold text-text transition-colors hover:border-primary/40 hover:text-primary"
            >
              Керувати акцією
              <AdminIcon paths={['M5 12h14', 'M13 6l6 6-6 6']} className="h-4 w-4" />
            </Link>
          </header>
          <div className="grid gap-px bg-line sm:grid-cols-2 xl:grid-cols-4">
            <MoneyTile
              label="На балансах покупців"
              value={money(wallet.balance)}
              hint={`${wallet.wallets} ${plural(wallet.wallets, 'гаманець', 'гаманці', 'гаманців')} на сайті`}
            />
            <MoneyTile
              label="Поповнень усього"
              value={money(wallet.topups)}
              hint="Сума, яку покупці внесли на баланс"
            />
            <MoneyTile
              label="Бонусів видано"
              value={money(wallet.bonus)}
              hint={
                wallet.bonusCount
                  ? `${wallet.bonusCount} ${plural(wallet.bonusCount, 'зарахування', 'зарахування', 'зарахувань')} за акціями`
                  : 'Ще жодного бонусу не зараховували'
              }
              accent
            />
            <MoneyTile
              label="Витрачено на рекламу"
              value={money(wallet.spent)}
              hint="Оплачено з балансу за рекламу об’явлень"
            />
          </div>
        </section>
      )}

      {/* The shop window. Four doors to the front page and the one line of
          state an owner needs before opening any of them: how many bands show,
          which are hidden, how many tiles and paid banners are running. */}
      <HomeControlCard />

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Recent orders */}
        <section className="rounded-2xl border border-line bg-surface lg:col-span-2">
          <header className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
            <div>
              <h2 className="font-serif text-lg font-bold text-text">Останні замовлення</h2>
              <p className="mt-0.5 text-xs text-text-muted">Найновіші покупки з сайту</p>
            </div>
            <Link
              to={ordersTo}
              className="text-sm font-semibold text-primary transition-colors hover:text-accent"
            >
              Усі замовлення
            </Link>
          </header>

          {!data ? (
            <div className="space-y-3 p-5">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-10 animate-pulse rounded-lg bg-text-muted/5" />
              ))}
            </div>
          ) : !orders.length ? (
            <div className="px-5 py-6 text-center">
              <p className="text-sm text-text-muted">Замовлень ще немає.</p>
              <p className="mt-1 text-xs text-text-muted">
                Щойно покупець оформить покупку, вона з’явиться тут.
              </p>
            </div>
          ) : (
            /* The card is already the frame, so the table only adds the shared
               scroll window (`.table-scroll`): on a phone the table slides, the
               page does not. */
            <div className="table-scroll" role="region" aria-label="Останні замовлення" tabIndex={0}>
              <table className="w-full min-w-[34rem] border-collapse text-left text-[12.5px]">
                <thead>
                  <tr>
                    <Th>Покупець</Th>
                    <Th>Дата</Th>
                    <Th align="right">Сума</Th>
                    <Th>Статус</Th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((order) => {
                    const status = statusMeta(orderSpec, order.status)
                    return (
                      <tr key={order.id} className="transition-colors hover:bg-bg/60">
                        <Td>
                          <Link
                            to={`${ordersTo}/${order.id}`}
                            className="font-semibold text-text transition-colors hover:text-primary"
                          >
                            {order.userName || order.userEmail || 'Без імені'}
                          </Link>
                          <p className="text-xs text-text-muted">{order.phone || order.userEmail || '—'}</p>
                        </Td>
                        <Td className="whitespace-nowrap text-text-muted">{dateTime(order.createdAt)}</Td>
                        <Td align="right" numeric className="whitespace-nowrap font-semibold text-text">
                          {money(order.total)}
                        </Td>
                        <Td>
                          {status ? (
                            <StatusChip tone={chipTone(status.tone)} plain>
                              {status.label}
                            </StatusChip>
                          ) : (
                            <span className="text-text-muted">—</span>
                          )}
                        </Td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Needs attention */}
        <section className="rounded-2xl border border-line bg-surface">
          <header className="border-b border-line px-5 py-4">
            <h2 className="font-serif text-lg font-bold text-text">Потребує уваги</h2>
            <p className="mt-0.5 text-xs text-text-muted">Що варто зробити першим</p>
          </header>
          {!data ? (
            <div className="space-y-3 p-5">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-8 animate-pulse rounded-lg bg-text-muted/5" />
              ))}
            </div>
          ) : !attention.length ? (
            <div className="px-5 py-6 text-center">
              <span className="mx-auto grid h-10 w-10 place-items-center rounded-full bg-buy/10 text-buy">
                <AdminIcon paths={['M20 6 9 17l-5-5']} className="h-5 w-5" />
              </span>
              <p className="mt-3 text-sm font-semibold text-text">Усе гаразд</p>
              <p className="mt-1 text-xs text-text-muted">
                Немає замовлень без відповіді, чернеток чи позицій без наявності.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-line/70">
              {attention.map((item) => (
                <li key={item.id}>
                  <Link
                    to={item.to}
                    className="flex items-start gap-3 px-5 py-3.5 transition-colors hover:bg-bg/60"
                  >
                    <span
                      className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                        item.tone === 'danger'
                          ? 'bg-danger'
                          : item.tone === 'new'
                            ? 'bg-primary'
                            : 'bg-text-muted/40'
                      }`}
                    />
                    <span className="text-sm leading-snug text-text">{item.text}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Shortcuts */}
      {links.length > 0 && (
        <section>
          <h2 className="mb-3 font-serif text-lg font-bold text-text">Швидкі дії</h2>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {links.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                className="group flex items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3.5 transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md hover:shadow-text/5"
              >
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-primary/8 text-primary transition-colors group-hover:bg-primary group-hover:text-white">
                  <AdminIcon name={link.icon} className="h-[18px] w-[18px]" />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold text-text">{link.label}</span>
                  <span className="block truncate text-xs text-text-muted">{link.hint}</span>
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Every section of the panel — the map of the whole site */}
      <section>
        <h2 className="mb-3 font-serif text-lg font-bold text-text">Усі розділи</h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {Object.entries(resources || {}).map(([name, spec]) => {
            const count = Array.isArray(data?.[name]) ? data[name].length : null
            return (
              <Link
                key={name}
                to={`/admin/${name}`}
                className="group flex items-start gap-3 rounded-xl border border-line bg-surface px-4 py-3.5 transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md hover:shadow-text/5"
              >
                <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-text-muted/8 text-text-muted transition-colors group-hover:bg-primary/10 group-hover:text-primary">
                  <AdminIcon resource={name} group={spec.group} className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-semibold text-text">{spec.label || name}</span>
                    {count != null && (
                      <span className="shrink-0 rounded-full bg-text-muted/8 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-text-muted">
                        {count}
                      </span>
                    )}
                  </span>
                  <span className="mt-0.5 line-clamp-2 block text-xs leading-snug text-text-muted">
                    {spec.description || 'Керування розділом'}
                  </span>
                </span>
              </Link>
            )
          })}
        </div>
      </section>
    </div>
  )
}
