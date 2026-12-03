import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AdminIcon, ICONS, money, plural } from './adminNav.js'
import StatusChip from '../../components/ui/StatusChip.jsx'
import ScrollTable, { Th, Td } from '../../components/ui/ScrollTable.jsx'
import AdOrderDetailDialog, { friendlyError } from './AdOrderDetailDialog.jsx'
import { adsPath } from './adsNav.js'
import { fetchAdOrders } from '../../services/bannerOrdersApi.js'
import {
  AD_ORDER_SORTS,
  AD_PAYMENT_LABELS,
  AD_PAYMENT_STATES,
  AD_PLACEMENT_LABELS,
  AD_PLACEMENT_STATES,
  AD_SERVICE_LABELS,
} from '../../lib/adOrderStatus.js'

// ── РЕКЛАМА › ЗАМОВЛЕННЯ РЕКЛАМИ — черга, з якої власник керує рекламою ────
//
// Одне замовлення реклами — це рядок `bannerOrders`: його створив гість із
// публічної форми або зареєстрований покупець із кабінету. Питання власника
// завжди одні й ті самі: чи прийшли гроші, чи стоїть реклама на сайті й до
// якого числа. Цей екран відповідає на них таблицею, карткою замовлення,
// пʼятьма діями та журналом, який нічого не переписує.
//
// ДВІ ОСІ, А НЕ ОДИН ПРАПОРЕЦЬ. «Оплачено» — факт про гроші; «Показується»,
// «Призупинено», «Вимкнено», «Термін минув» — факти про розміщення. Тому в
// рядку стоять дві пігулки, і фільтрів теж два: оплата й розміщення.
//
// НІЧОГО НЕ РАХУЄТЬСЯ ТУТ. Пошук, фільтри, сортування, сторінки й лічильники —
// відповідь сервера (/api/admin/ad-orders → src/lib/adOrderStatus.js). Панель
// надсилає відбір і показує те, що прийшло, тому екран не може показати стан,
// якого немає в базі, і не може вигадати суму, якої покупець не бачив.
//
// ОДИН РЯДОК НА ЗАМОВЛЕННЯ. Список будується з однієї колекції, тому купівля
// не може зʼявитися двічі. Дію виконує сервер і повертає свіжу чергу разом із
// пересунутим замовленням — після підтвердження оплати не потрібен другий
// запит, а отже й немає кадру зі старим станом.
//
// ТЕЛЕФОН. Широка таблиця живе у ScrollTable (скрол усередині картки, перша
// колонка закріплена), а до 1024px рядки стають картками — сторінка ніколи не
// їде вбік.

const CARD = 'rounded-2xl border border-line bg-surface'

const CONTROL =
  'w-full rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[12px] font-semibold text-text outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/15'

const LABEL = 'block text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-text-muted'

/** Типовий відбір: усе, найновіше зверху. */
const EMPTY_FILTERS = {
  q: '',
  service: 'all',
  payment: 'all',
  placement: 'all',
  from: '',
  to: '',
  sort: 'newest',
}

const isDirty = (filters) =>
  filters.q !== '' ||
  filters.service !== 'all' ||
  filters.payment !== 'all' ||
  filters.placement !== 'all' ||
  filters.from !== '' ||
  filters.to !== '' ||
  filters.sort !== 'newest'

/** Те, що сталося, — одним реченням після дії. */
function moveNotice(moved) {
  const order = moved?.order || {}
  const number = order.orderNumber || ''
  const until = order.endsAtLabel ? ` Показ до ${order.endsAtLabel}.` : ''

  switch (moved?.action) {
    case 'confirm_payment':
      return `Оплату замовлення ${number} підтверджено — банер показується ${order.termLabel || ''}.${until}`
    case 'reject':
      return `Оплату ${number} відхилено — нічого не активовано, покупець бачить причину.`
    case 'pause':
      return `Показ ${number} призупинено — банера на сайті немає, куплений строк не змінився.`
    case 'resume':
      return `Показ ${number} відновлено — банер знову на сторінках оголошень.${until}`
    case 'disable':
      return `Розміщення ${number} вимкнено до кінця строку — історія замовлення збережена.`
    default:
      return `Замовлення ${number} оновлено.`
  }
}

// ---------------------------------------------------------------------------
// Маленькі частини
// ---------------------------------------------------------------------------

/** Один лічильник у смузі. `onSelect` робить його фільтром — без «мертвих» плиток. */
function StatCell({ label, value, hint, tone = 'plain', active = false, onSelect }) {
  const Tag = onSelect ? 'button' : 'div'
  return (
    <Tag
      {...(onSelect
        ? { type: 'button', onClick: onSelect, 'aria-pressed': active }
        : {})}
      className={`min-w-0 bg-surface px-3 py-2.5 text-left transition-colors ${
        onSelect ? 'hover:bg-bg/70' : ''
      } ${active ? 'ring-1 ring-inset ring-primary/40' : ''}`}
    >
      <span className="flex items-center gap-1">
        <span className="text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-text-muted">
          {label}
        </span>
        {onSelect ? (
          <AdminIcon
            paths={['M4 6h16', 'M7 12h10', 'M10 18h4']}
            className={`h-3 w-3 ${active ? 'text-primary' : 'text-text-muted/60'}`}
          />
        ) : null}
      </span>
      <span
        className={`mt-0.5 block font-serif text-lg font-extrabold leading-tight tracking-tight ${
          tone === 'wait' ? 'text-primary' : tone === 'money' ? 'text-buy' : 'text-text'
        }`}
      >
        {value}
      </span>
      {hint ? (
        <span className="mt-0.5 block text-[10.5px] leading-snug text-text-muted">{hint}</span>
      ) : null}
    </Tag>
  )
}

/** Сума рядка: ціна за прайсом (перекреслена, якщо була знижка) і до сплати. */
function Amount({ order }) {
  return (
    <span className="block whitespace-nowrap">
      {order.hasDiscount ? (
        <s className="block text-[10.5px] tabular-nums text-text-muted">{order.basePriceLabel}</s>
      ) : null}
      <span className="font-serif text-[13px] font-extrabold tabular-nums text-text">
        {order.totalPriceLabel}
      </span>
      {order.hasDiscount ? (
        <span className="block text-[10px] font-semibold text-primary">
          −{order.discountLabel}
        </span>
      ) : null}
    </span>
  )
}

/** Покупець: імʼя, контакт, гість чи акаунт. */
function Customer({ order }) {
  return (
    <span className="block min-w-0">
      <span className="flex items-center gap-1.5">
        <span className="truncate text-[12.5px] font-bold text-text">
          {order.customerName || 'Без імені'}
        </span>
        {order.isGuest ? (
          <StatusChip tone="info">Гість</StatusChip>
        ) : (
          <StatusChip tone="buy">Акаунт</StatusChip>
        )}
      </span>
      <span className="mt-0.5 block truncate text-[11px] text-text-muted">
        {[order.phone, order.email].filter(Boolean).join(' · ') || 'Контакти не вказані'}
      </span>
    </span>
  )
}

/** Показ: від — до, і скільки лишилось у діючого. */
function Window({ order }) {
  if (!order.startsAtLabel && !order.endsAtLabel) {
    return <span className="text-[11px] text-text-muted">Ще не заплановано</span>
  }
  return (
    <span className="block whitespace-nowrap text-[11px] leading-snug text-text-muted">
      <span className="block tabular-nums text-text">{order.endsAtLabel || '—'}</span>
      {order.startsAtLabel ? <span className="block">з {order.startsAtLabel}</span> : null}
      {order.placementStatus === 'active' && order.daysLeft ? (
        <span className="block font-semibold text-buy">
          {order.daysLeft} {plural(order.daysLeft, 'день', 'дні', 'днів')}
        </span>
      ) : null}
    </span>
  )
}

// ---------------------------------------------------------------------------
// Екран
// ---------------------------------------------------------------------------

export default function AdsOrdersPanel({ initialStore = null }) {
  const [data, setData] = useState(initialStore)
  const [filters, setFilters] = useState(EMPTY_FILTERS)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(!initialStore)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [openId, setOpenId] = useState('')
  const [openRow, setOpenRow] = useState(null)
  const firstLoad = useRef(Boolean(initialStore))

  const orders = useMemo(() => (Array.isArray(data?.orders) ? data.orders : []), [data])
  const counts = data?.counts || {}

  // Лічильники: з відповіді сервера, а якщо її ще немає — з того, що на екрані.
  // `Number(null)` — це 0, а не «немає даних», тому кожне значення проходить
  // через `whole()`: нуль лишається нулем, відсутнє — рахується з рядків.
  const facets = useMemo(() => {
    const whole = (value, fallback) => {
      if (value === null || value === undefined || value === '') return fallback
      const parsed = Number(value)
      return Number.isFinite(parsed) ? parsed : fallback
    }
    const count = (test) => orders.filter(test).length

    return {
      needsDecision: whole(
        counts.needsDecision ?? counts.review,
        count((order) => order.paymentStatus === 'review'),
      ),
      unpaid: whole(counts.payment?.unpaid, count((order) => order.paymentStatus === 'unpaid')),
      active: whole(
        counts.placement?.active,
        count((order) => order.placementStatus === 'active'),
      ),
      revenue: whole(counts.revenue ?? data?.paidTotal, 0),
      total: whole(counts.total, orders.length),
    }
  }, [counts, data, orders])

  const reload = useCallback(
    (nextFilters = filters, nextPage = page, silent = false) => {
      if (!silent) setLoading(true)
      return fetchAdOrders({ ...nextFilters, page: nextPage })
        .then((answer) => {
          setData(answer)
          setError('')
          return answer
        })
        .catch((err) => {
          setError(friendlyError(err))
          return null
        })
        .finally(() => setLoading(false))
    },
    [filters, page],
  )

  // Перший кадр: якщо чергу вже дали ззовні (тест або інший екран) — не питаємо.
  useEffect(() => {
    if (firstLoad.current) {
      firstLoad.current = false
      return
    }
    reload(filters, page)
  }, [filters, page, reload])

  // Пошук — з паузою: власник друкує номер, а не надсилає запит на кожну букву.
  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1)
      setFilters((prev) => (prev.q === search ? prev : { ...prev, q: search }))
    }, 260)
    return () => clearTimeout(timer)
  }, [search])

  useEffect(() => {
    if (!notice) return undefined
    const timer = setTimeout(() => setNotice(''), 9000)
    return () => clearTimeout(timer)
  }, [notice])

  const patchFilters = (patch) => {
    setPage(1)
    setFilters((prev) => ({ ...prev, ...patch }))
  }

  const reset = () => {
    setSearch('')
    setPage(1)
    setFilters(EMPTY_FILTERS)
  }

  const openOrder = (order) => {
    setOpenId(order.id)
    setOpenRow(order)
  }

  /** Дія повернула свіжу чергу — беремо її як є, без другого запиту. */
  const onChanged = (answer, moved) => {
    if (answer && Array.isArray(answer.orders)) {
      setData((prev) => ({ ...(prev || {}), ...answer }))
    }
    if (moved?.order) setOpenRow(moved.order)
    setNotice(moveNotice(moved))
  }

  const serviceOptions = useMemo(() => {
    const fromServer = Array.isArray(counts.services) ? counts.services : []
    if (fromServer.length) {
      return fromServer.map((entry) => ({
        key: entry.key,
        label: entry.label || AD_SERVICE_LABELS[entry.key] || 'Реклама',
        count: entry.count,
      }))
    }
    return Object.entries(AD_SERVICE_LABELS).map(([key, label]) => ({ key, label, count: 0 }))
  }, [counts])

  const sorts = Array.isArray(data?.sorts) && data.sorts.length ? data.sorts : AD_ORDER_SORTS
  const pages = Number(data?.pages) || 1
  const shownPage = Number(data?.page) || page
  const filteredTotal = Number(data?.filtered ?? orders.length)

  return (
    <div className="space-y-3">
      {/* ── Голова черги: чотири числа, три з них — фільтри ──────────────── */}
      <section className={CARD}>
        <div className="flex flex-wrap items-start justify-between gap-2 border-b border-line px-3 py-2.5 sm:px-4">
          <div className="min-w-0">
            <h2 className="font-serif text-base font-bold text-text">Черга замовлень</h2>
            <p className="mt-0.5 max-w-2xl text-[11.5px] leading-relaxed text-text-muted">
              Гості й зареєстровані покупці разом. Без підтвердження оплати на сайті нічого не
              з'являється.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Link
              to={adsPath('prices')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[11.5px] font-semibold text-text transition-colors hover:border-primary/40 hover:text-primary"
            >
              <AdminIcon paths={ICONS.tariff} className="h-3.5 w-3.5" />
              Ціни та тарифи
            </Link>
            <Link
              to={adsPath('top-banner')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[11.5px] font-semibold text-text transition-colors hover:border-primary/40 hover:text-primary"
            >
              <AdminIcon paths={ICONS.topBanner} className="h-3.5 w-3.5" />
              Тов-баннер
            </Link>
            {/* The money side of the same orders, one click away: this queue
                decides whether a placement goes live, «Оплати та квитанції»
                shows what actually arrived and keeps the history of each
                decision. Both read the same orders — no second truth. */}
            <Link
              to={adsPath('payments')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[11.5px] font-semibold text-text transition-colors hover:border-primary/40 hover:text-primary"
            >
              <AdminIcon paths={ICONS.receipt} className="h-3.5 w-3.5" />
              Оплати та квитанції
            </Link>
          </div>
        </div>

        {/* Чотири числа; три з них — ще й фільтри (`onSelect`). Волосяні лінії
            між клітинками — це `gap-px` на тлі `line`: та сама сітка тримає
            2×2 на телефоні й 1×4 на компʼютері, і жодна клітинка не має
            власної рамки, яка б ламалася на вузькому екрані. */}
        <div className="grid grid-cols-2 gap-px bg-line sm:grid-cols-4">
          <StatCell
            label="Чекають рішення"
            value={loading && !data ? '…' : String(facets.needsDecision)}
            hint="Квитанції на перевірці"
            tone="wait"
            active={filters.payment === 'review'}
            onSelect={() =>
              patchFilters({ payment: filters.payment === 'review' ? 'all' : 'review' })
            }
          />
          <StatCell
            label="Очікують оплати"
            value={loading && !data ? '…' : String(facets.unpaid)}
            hint="Оформлено, грошей ще немає"
            active={filters.payment === 'unpaid'}
            onSelect={() =>
              patchFilters({ payment: filters.payment === 'unpaid' ? 'all' : 'unpaid' })
            }
          />
          <StatCell
            label="Показуються"
            value={loading && !data ? '…' : String(facets.active)}
            hint={
              facets.active
                ? `${facets.active} ${plural(facets.active, 'банер', 'банери', 'банерів')} на сайті`
                : 'На сторінках оголошень реклами немає'
            }
            active={filters.placement === 'active'}
            onSelect={() =>
              patchFilters({ placement: filters.placement === 'active' ? 'all' : 'active' })
            }
          />
          <StatCell
            label="Оплачено всього"
            value={loading && !data ? '…' : money(facets.revenue)}
            hint={`${facets.total} ${plural(facets.total, 'замовлення', 'замовлення', 'замовлень')} за весь час`}
            tone="money"
          />
        </div>
      </section>

      {/* ── Пошук і фільтри ─────────────────────────────────────────────── */}
      <section className={CARD}>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-3 py-2">
          <p className="text-[9.5px] font-extrabold uppercase tracking-[0.14em] text-text-muted">
            Пошук і фільтри
          </p>
          <div className="flex items-center gap-2">
            <span className="text-[11px] tabular-nums text-text-muted">
              {filteredTotal} із {facets.total}
            </span>
            {isDirty(filters) ? (
              <button
                type="button"
                onClick={reset}
                className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-2 py-1 text-[11px] font-bold text-text-muted transition-colors hover:border-primary/40 hover:text-primary"
              >
                <AdminIcon paths={['M18 6 6 18', 'M6 6l12 12']} className="h-3 w-3" />
                Скинути
              </button>
            ) : null}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 p-3 sm:grid-cols-3 lg:grid-cols-6">
          <label className="col-span-2 min-w-0">
            <span className={LABEL}>Пошук</span>
            <span className="mt-1 flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15">
              <AdminIcon
                paths={['M21 21l-4.3-4.3', 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z']}
                className="h-3.5 w-3.5 shrink-0 text-text-muted"
              />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Номер, ім’я, телефон або пошта"
                aria-label="Пошук замовлення"
                className="w-full bg-transparent text-[12px] font-semibold text-text outline-none placeholder:font-normal placeholder:text-text-muted/70"
              />
              {search ? (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Очистити пошук"
                  className="shrink-0 text-text-muted transition-colors hover:text-primary"
                >
                  <AdminIcon paths={['M18 6 6 18', 'M6 6l12 12']} className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </span>
          </label>

          <label className="min-w-0">
            <span className={LABEL}>Послуга</span>
            <select
              value={filters.service}
              onChange={(event) => patchFilters({ service: event.target.value })}
              className={`mt-1 ${CONTROL}`}
            >
              <option value="all">Усі послуги</option>
              {serviceOptions.map((entry) => (
                <option key={entry.key} value={entry.key}>
                  {entry.label}
                  {entry.count ? ` (${entry.count})` : ''}
                </option>
              ))}
            </select>
          </label>

          <label className="min-w-0">
            <span className={LABEL}>Оплата</span>
            <select
              value={filters.payment}
              onChange={(event) => patchFilters({ payment: event.target.value })}
              className={`mt-1 ${CONTROL}`}
            >
              <option value="all">Будь-яка</option>
              {AD_PAYMENT_STATES.map((state) => (
                <option key={state} value={state}>
                  {AD_PAYMENT_LABELS[state]}
                </option>
              ))}
            </select>
          </label>

          <label className="min-w-0">
            <span className={LABEL}>Розміщення</span>
            <select
              value={filters.placement}
              onChange={(event) => patchFilters({ placement: event.target.value })}
              className={`mt-1 ${CONTROL}`}
            >
              <option value="all">Будь-яке</option>
              {AD_PLACEMENT_STATES.map((state) => (
                <option key={state} value={state}>
                  {AD_PLACEMENT_LABELS[state]}
                </option>
              ))}
            </select>
          </label>

          <label className="min-w-0">
            <span className={LABEL}>Сортування</span>
            <select
              value={filters.sort}
              onChange={(event) => patchFilters({ sort: event.target.value })}
              className={`mt-1 ${CONTROL}`}
            >
              {sorts.map((sort) => (
                <option key={sort.id} value={sort.id}>
                  {sort.label}
                </option>
              ))}
            </select>
          </label>

          <label className="min-w-0">
            <span className={LABEL}>Оформлено від</span>
            <input
              type="date"
              value={filters.from}
              onChange={(event) => patchFilters({ from: event.target.value })}
              className={`mt-1 ${CONTROL}`}
            />
          </label>

          <label className="min-w-0">
            <span className={LABEL}>Оформлено до</span>
            <input
              type="date"
              value={filters.to}
              onChange={(event) => patchFilters({ to: event.target.value })}
              className={`mt-1 ${CONTROL}`}
            />
          </label>
        </div>
      </section>

      {error ? (
        <p className="rounded-xl border border-danger/30 bg-danger/10 px-3 py-2.5 text-[12.5px] text-danger">
          {error}{' '}
          <button
            type="button"
            onClick={() => reload(filters, page)}
            className="font-bold underline decoration-danger/40 underline-offset-2"
          >
            Спробувати ще раз
          </button>
        </p>
      ) : null}
      {notice ? (
        <p
          role="status"
          className="rounded-xl border border-buy/25 bg-buy/5 px-3 py-2.5 text-[12.5px] font-medium text-buy"
        >
          {notice}
        </p>
      ) : null}

      {/* ── Черга ───────────────────────────────────────────────────────── */}
      {loading && !data ? (
        <div className="space-y-2">
          {[0, 1, 2].map((index) => (
            <div key={index} className="h-14 animate-pulse rounded-2xl border border-line bg-surface" />
          ))}
        </div>
      ) : !orders.length ? (
        <section className={`${CARD} px-4 py-10 text-center`}>
          <span className="mx-auto grid h-11 w-11 place-items-center rounded-full bg-primary/10 text-primary">
            <AdminIcon paths={ICONS.topBanner} className="h-5 w-5" />
          </span>
          <p className="mt-3 font-serif text-base font-bold text-text">
            {isDirty(filters) ? 'За цим фільтром замовлень немає' : 'Замовлень поки немає'}
          </p>
          <p className="mx-auto mt-1 max-w-md text-[12.5px] leading-relaxed text-text-muted">
            {isDirty(filters)
              ? 'Замовлення нікуди не зникло — змініть відбір або скиньте фільтри.'
              : 'Щойно покупець оформить рекламну смугу на сторінці оголошення, його замовлення з’явиться тут: гості й зареєстровані покупці разом.'}
          </p>
          <button
            type="button"
            onClick={isDirty(filters) ? reset : () => reload()}
            className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-[11.5px] font-bold text-text transition-colors hover:border-primary/40 hover:text-primary"
          >
            <AdminIcon paths={['M21 21l-4.3-4.3', 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z']} className="h-3.5 w-3.5" />
            {isDirty(filters) ? 'Скинути фільтри' : 'Оновити чергу'}
          </button>
        </section>
      ) : (
        <>
          {/* Компʼютер: щільна таблиця, скрол усередині картки */}
          <div className="hidden lg:block">
            <ScrollTable label="Замовлення реклами" minWidth="xl">
              <thead>
                <tr>
                  <Th>№ / оформлено</Th>
                  <Th>Замовник</Th>
                  <Th>Послуга · строк</Th>
                  <Th align="right">Сума</Th>
                  <Th>Оплата</Th>
                  <Th>Розміщення</Th>
                  <Th>Показ</Th>
                  <Th align="right"> </Th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => (
                  <tr
                    key={order.id}
                    className="transition-colors hover:bg-bg/60"
                  >
                    <Td className="whitespace-nowrap">
                      <span className="block font-mono text-[11.5px] font-bold tracking-[0.03em] text-text">
                        {order.orderNumber}
                      </span>
                      <span className="block text-[10.5px] text-text-muted">
                        {order.createdAtLabel || '—'}
                      </span>
                    </Td>
                    <Td className="max-w-[220px]">
                      <Customer order={order} />
                    </Td>
                    <Td className="whitespace-nowrap">
                      <span className="block text-[11.5px] font-semibold text-text">
                        {order.serviceLabel}
                      </span>
                      <span className="block text-[10.5px] text-text-muted">{order.termLabel}</span>
                    </Td>
                    <Td align="right">
                      <Amount order={order} />
                      {order.promotionTitle ? (
                        <span className="block max-w-[120px] truncate text-[10px] text-primary">
                          {order.promotionTitle}
                        </span>
                      ) : null}
                    </Td>
                    <Td>
                      <StatusChip tone={order.paymentTone} dot>
                        {order.paymentLabel}
                      </StatusChip>
                      {order.hasReceipt ? (
                        <span className="mt-1 flex items-center gap-1 text-[10px] text-text-muted">
                          <AdminIcon
                            paths={['M5 3h14a1 1 0 0 1 1 1v17l-3-2-2 2-2-2-2 2-3-2V4a1 1 0 0 1 1-1z']}
                            className="h-3 w-3"
                          />
                          Квитанція
                        </span>
                      ) : null}
                    </Td>
                    <Td>
                      <StatusChip tone={order.placementTone}>{order.placementLabel}</StatusChip>
                    </Td>
                    <Td>
                      <Window order={order} />
                    </Td>
                    <Td align="right">
                      <button
                        type="button"
                        onClick={() => openOrder(order)}
                        className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-line bg-surface px-2 py-1 text-[11px] font-bold text-text transition-colors hover:border-primary/40 hover:text-primary"
                      >
                        Деталі
                        <AdminIcon paths={['M9 18l6-6-6-6']} className="h-3 w-3" />
                      </button>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </ScrollTable>
          </div>

          {/* Телефон і планшет: ті самі дані картками, без горизонтального скролу */}
          <ul className="space-y-2 lg:hidden">
            {orders.map((order) => (
              <li key={order.id} className={`${CARD} overflow-hidden`}>
                <button
                  type="button"
                  onClick={() => openOrder(order)}
                  className="block w-full px-3 py-2.5 text-left transition-colors hover:bg-bg/50"
                >
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="font-mono text-[11.5px] font-bold tracking-[0.03em] text-text">
                      {order.orderNumber}
                    </span>
                    <span className="shrink-0 text-[10.5px] text-text-muted">
                      {order.createdAtLabel || '—'}
                    </span>
                  </span>

                  <span className="mt-1 block">
                    <Customer order={order} />
                  </span>

                  <span className="mt-1.5 flex flex-wrap items-center gap-1">
                    <StatusChip tone={order.paymentTone} dot>
                      {order.paymentLabel}
                    </StatusChip>
                    <StatusChip tone={order.placementTone}>{order.placementLabel}</StatusChip>
                  </span>

                  <span className="mt-1.5 flex items-end justify-between gap-2">
                    <span className="min-w-0">
                      <span className="block truncate text-[11px] font-semibold text-text">
                        {order.serviceLabel} · {order.termLabel}
                      </span>
                      <Window order={order} />
                    </span>
                    <Amount order={order} />
                  </span>
                </button>
              </li>
            ))}
          </ul>

          {/* Сторінки: показуємо, лише коли їх справді більше однієї */}
          {pages > 1 ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface px-3 py-2">
              <span className="text-[11.5px] tabular-nums text-text-muted">
                Сторінка {shownPage} з {pages} · {filteredTotal}{' '}
                {plural(filteredTotal, 'замовлення', 'замовлення', 'замовлень')}
              </span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setPage(Math.max(1, shownPage - 1))}
                  disabled={shownPage <= 1 || loading}
                  className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[11.5px] font-bold text-text transition-colors hover:border-primary/40 hover:text-primary disabled:opacity-40"
                >
                  <AdminIcon paths={['M15 18l-6-6 6-6']} className="h-3.5 w-3.5" />
                  Назад
                </button>
                <button
                  type="button"
                  onClick={() => setPage(Math.min(pages, shownPage + 1))}
                  disabled={shownPage >= pages || loading}
                  className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[11.5px] font-bold text-text transition-colors hover:border-primary/40 hover:text-primary disabled:opacity-40"
                >
                  Далі
                  <AdminIcon paths={['M9 18l6-6-6-6']} className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ) : null}
        </>
      )}

      <p className="rounded-xl border border-line bg-surface px-3 py-2 text-[11px] leading-relaxed text-text-muted">
        Суми не редагуються: вони пораховані за прайсом «Ціни та тарифи» й чинною акцією на
        момент оформлення та збережені в замовленні. VIP, ТОП, підняття, виділення та банери
        сайту цим екраном не змінюються, а кожна дія лишається в журналі замовлення.
      </p>

      {openId ? (
        <AdOrderDetailDialog
          orderId={openId}
          row={openRow}
          filters={filters}
          onClose={() => {
            setOpenId('')
            setOpenRow(null)
          }}
          onChanged={onChanged}
        />
      ) : null}
    </div>
  )
}
