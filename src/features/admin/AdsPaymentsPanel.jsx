import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AdminIcon, ICONS, plural } from './adminNav.js'
import StatusChip from '../../components/ui/StatusChip.jsx'
import ScrollTable, { Th, Td } from '../../components/ui/ScrollTable.jsx'
import AdPaymentDetailDialog, {
  AdPaymentReceiptDialog,
  friendlyError,
} from './AdPaymentDetailDialog.jsx'
import { adsPath } from './adsNav.js'
import { listAdsPayments } from '../../services/adsPaymentsApi.js'
import {
  AD_PAYMENT_SERVICES,
  AD_PAYMENT_STATUS_FILTERS,
  adPaymentStatusLabel,
} from '../../lib/adsPayments.js'

// ── РЕКЛАМА › ОПЛАТИ ТА КВИТАНЦІЇ — усі гроші за рекламу в одному екрані ───
//
// Сайт продає шість рекламних послуг і приймає гроші двома способами: переказом
// на картку (черга `paymentRequests`) і замовленням «Тов-баннера»
// (`bannerOrders`). Доти власник бачив ці гроші у двох різних місцях, а питання
// в нього одне: «що надійшло, а що ще ні?». Цей екран відповідає на нього
// однією таблицею.
//
// РЯДОК ПЛАТЕЖУ НЕ СТВОРЮЄТЬСЯ ТУТ. Його складає сервер із того замовлення, що
// вже існує (src/lib/adsPayments.js): тому одного замовлення не може бути у
// списку двічі, а сума, знижка й строк — це ті самі числа, які бачив покупець.
// Панель надсилає відбір і малює відповідь; вона не додає грошей у браузері.
//
// РІШЕННЯ — ТАМ, ДЕ ЖИВЕ КУПІВЛЯ. «Підтвердити оплату» й «Відхилити» виконує
// та сама функція, що й у черзі замовлень / на екрані карткових оплат, і вона ж
// активує послугу на куплений строк. Тому підтвердити з цього екрана означає
// зробити рівно те саме, що з будь-якого іншого, — і жодного другого шляху
// грошей не зʼявляється. Відповідь на дію містить свіжий список, тож після
// підтвердження не потрібен другий запит і немає кадру зі старим станом.
//
// ГРОШІ НЕ РЕДАГУЮТЬСЯ. Сума до сплати, знижка, сплачена сума й спосіб
// приходять із замовлення; екран їх показує й не пропонує змінити. Це принципово:
// інакше «фактично оплачена сума» перестала б бути фактом.
//
// ТЕЛЕФОН. До 1024px ті самі рядки стають картками, широка таблиця живе у
// ScrollTable (скрол усередині картки), а кожна клітинка має `min-w-0` — тому
// сторінка ніколи не їде вбік.

const CARD = 'rounded-2xl border border-line bg-surface'

const CONTROL =
  'w-full rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[12px] font-semibold text-text outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/15'

const LABEL = 'block text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-text-muted'

const FILTER_ICON = ['M4 6h16', 'M7 12h10', 'M10 18h4']

const RECEIPT_ICON = [
  'M5 3h14a1 1 0 0 1 1 1v17l-3-2-2 2-2-2-2 2-3-2V4a1 1 0 0 1 1-1z',
  'M9 8h6',
  'M9 12h6',
]

/** Типовий відбір: усі платежі, найновіші зверху (порядок дає сервер). */
const EMPTY_FILTERS = { q: '', service: 'all', status: 'all', from: '', to: '' }

const isDirty = (filters) =>
  filters.q !== '' ||
  filters.service !== 'all' ||
  filters.status !== 'all' ||
  filters.from !== '' ||
  filters.to !== ''

/** Чотири стани, за якими власник насправді думає про гроші. */
const KPI = [
  {
    id: 'claimed',
    label: 'На перевірці',
    hint: 'Квитанція чекає рішення',
    tone: 'wait',
  },
  {
    id: 'pending',
    label: 'Чекають переказу',
    hint: 'Оформлено, грошей немає',
    tone: 'plain',
  },
  {
    id: 'confirmed',
    label: 'Підтверджено',
    hint: 'Гроші надійшли',
    tone: 'money',
  },
  {
    id: 'rejected',
    label: 'Відхилено',
    hint: 'Нічого не активовано',
    tone: 'danger',
  },
]

// ---------------------------------------------------------------------------
// Маленькі частини
// ---------------------------------------------------------------------------

/** Один лічильник у смузі; `onSelect` робить його фільтром — без «мертвих» плиток. */
function StatCell({ label, value, hint, tone = 'plain', active = false, onSelect }) {
  const Tag = onSelect ? 'button' : 'div'
  return (
    <Tag
      {...(onSelect ? { type: 'button', onClick: onSelect, 'aria-pressed': active } : {})}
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
            paths={FILTER_ICON}
            className={`h-3 w-3 ${active ? 'text-primary' : 'text-text-muted/60'}`}
          />
        ) : null}
      </span>
      <span
        className={`mt-0.5 block font-serif text-lg font-extrabold leading-tight tracking-tight tabular-nums ${
          tone === 'wait'
            ? 'text-primary'
            : tone === 'money'
              ? 'text-buy'
              : tone === 'danger'
                ? 'text-danger'
                : 'text-text'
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

/** Замовник: імʼя, контакти, гість чи акаунт. */
function Customer({ payment }) {
  return (
    <span className="block min-w-0">
      <span className="flex items-center gap-1.5">
        <span className="truncate text-[12.5px] font-bold text-text">
          {payment.customerName || payment.companyName || 'Без імені'}
        </span>
        {payment.isGuest ? (
          <StatusChip tone="info">Гість</StatusChip>
        ) : (
          <StatusChip tone="buy">Акаунт</StatusChip>
        )}
      </span>
      <span className="mt-0.5 block truncate text-[11px] text-text-muted">
        {[payment.phone, payment.email].filter(Boolean).join(' · ') || 'Контакти не вказані'}
      </span>
    </span>
  )
}

/** Сума: ціна за прайсом (перекреслена, якщо була знижка), до сплати й економія. */
function Amount({ payment }) {
  return (
    <span className="block whitespace-nowrap">
      {payment.hasDiscount ? (
        <s className="block text-[10.5px] tabular-nums text-text-muted">
          {payment.basePriceLabel}
        </s>
      ) : null}
      <span className="font-serif text-[13px] font-extrabold tabular-nums text-text">
        {payment.amountLabel}
      </span>
      {payment.hasDiscount ? (
        <span className="block text-[10px] font-semibold text-primary">
          −{payment.discountLabel}
        </span>
      ) : null}
    </span>
  )
}

/** Гроші: скільки надійшло, коли і яким способом. */
function Paid({ payment }) {
  if (payment.status !== 'confirmed') {
    return (
      <span className="block whitespace-nowrap text-[11px] leading-snug text-text-muted">
        <span className="block font-semibold text-text-muted">—</span>
        <span className="block">{payment.methodLabel}</span>
      </span>
    )
  }
  return (
    <span className="block whitespace-nowrap text-[11px] leading-snug text-text-muted">
      <span className="block font-bold tabular-nums text-buy">{payment.paidAmountLabel}</span>
      <span className="block">{payment.paidAtLabel || '—'}</span>
      <span className="block">{payment.methodLabel}</span>
    </span>
  )
}

/** Кнопка «Квитанція» або чесне «немає», коли способу оплати файл не потрібен. */
function ReceiptCell({ payment, onOpen }) {
  if (!payment.receipt) {
    return <span className="text-[10.5px] text-text-muted">Немає</span>
  }
  return (
    <button
      type="button"
      onClick={() => onOpen(payment)}
      className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-line bg-surface px-2 py-1 text-[11px] font-bold text-text transition-colors hover:border-primary/40 hover:text-primary"
    >
      <AdminIcon paths={RECEIPT_ICON} className="h-3.5 w-3.5" />
      Квитанція
    </button>
  )
}

// ---------------------------------------------------------------------------
// Екран
// ---------------------------------------------------------------------------

/** `initialData` — готовий список для тесту або іншого екрана; інакше — запит. */
export default function AdsPaymentsPanel({ initialData = null }) {
  const [data, setData] = useState(initialData)
  const [filters, setFilters] = useState(EMPTY_FILTERS)
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(!initialData)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [openId, setOpenId] = useState('')
  const [openRow, setOpenRow] = useState(null)
  const [receiptId, setReceiptId] = useState('')
  const [receiptRow, setReceiptRow] = useState(null)
  const firstLoad = useRef(Boolean(initialData))

  const payments = useMemo(
    () => (Array.isArray(data?.payments) ? data.payments : []),
    [data],
  )
  const totals = data?.totals || null
  const facetServices = Array.isArray(data?.facets?.services) ? data.facets.services : []

  const reload = useCallback(
    (nextFilters = filters, silent = false) => {
      if (!silent) setLoading(true)
      return listAdsPayments(nextFilters)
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
    [filters],
  )

  // Перший кадр: якщо список уже дали ззовні — не питаємо.
  useEffect(() => {
    if (firstLoad.current) {
      firstLoad.current = false
      return
    }
    reload(filters)
  }, [filters, reload])

  // Пошук — з паузою: власник друкує номер, а не надсилає запит на кожну букву.
  useEffect(() => {
    const timer = setTimeout(() => {
      setFilters((prev) => (prev.q === search ? prev : { ...prev, q: search }))
    }, 260)
    return () => clearTimeout(timer)
  }, [search])

  useEffect(() => {
    if (!notice) return undefined
    const timer = setTimeout(() => setNotice(''), 9000)
    return () => clearTimeout(timer)
  }, [notice])

  const patchFilters = (patch) => setFilters((prev) => ({ ...prev, ...patch }))

  const reset = () => {
    setSearch('')
    setFilters(EMPTY_FILTERS)
  }

  /** Дія повернула свіжий список — беремо його як є, без другого запиту. */
  const onChanged = (answer, decided) => {
    if (answer && Array.isArray(answer.payments)) {
      setData((prev) => ({ ...(prev || {}), ...answer }))
    }
    const number = decided?.payment?.orderNumber || ''
    const ends = decided?.payment?.endsAtLabel
    if (answer?.decidedStatus === 'confirmed') {
      setNotice(
        `Оплату ${number} підтверджено — рекламу активовано${ends ? ` до ${ends}` : ''}.`,
      )
    } else if (answer?.decidedStatus === 'rejected') {
      setNotice(`Оплату ${number} відхилено — нічого не активовано, покупець бачить причину.`)
    } else {
      setNotice(`Платіж ${number} оновлено.`)
    }
  }

  const serviceOptions = useMemo(() => {
    const listed = facetServices.map((entry) => ({
      key: entry.key,
      label: entry.label || entry.short,
      count: entry.count,
    }))
    // Значення у списку мусить існувати, інакше `select` покаже порожньо, коли
    // останній платіж цієї послуги щойно змінився й зник із фасетів.
    if (filters.service !== 'all' && !listed.some((entry) => entry.key === filters.service)) {
      const known = AD_PAYMENT_SERVICES.find((service) => service.key === filters.service)
      if (known) listed.unshift({ key: known.key, label: known.label, count: 0 })
    }
    return listed
  }, [facetServices, filters.service])

  const statusOptions = useMemo(
    () =>
      Array.isArray(data?.facets?.statuses) && data.facets.statuses.length
        ? data.facets.statuses
        : AD_PAYMENT_STATUS_FILTERS.map((status) => ({ key: status, label: adPaymentStatusLabel(status), count: 0 })),
    [data],
  )

  const counts = totals?.byStatus || {}
  const totalCount = Number(totals?.total) || 0
  const openPayment = (payment) => {
    setOpenId(payment.id)
    setOpenRow(payment)
  }
  const openReceipt = (payment) => {
    setReceiptId(payment.id)
    setReceiptRow(payment)
  }

  return (
    <div className="min-w-0 space-y-3">
      {/* ── Голова: чотири стани грошей і одна сума ─────────────────────── */}
      <section className={CARD}>
        <div className="flex flex-wrap items-start justify-between gap-2 border-b border-line px-3 py-2.5 sm:px-4">
          <div className="min-w-0">
            <h2 className="font-serif text-base font-bold text-text">Гроші за рекламу</h2>
            <p className="mt-0.5 max-w-2xl text-[11.5px] leading-relaxed text-text-muted">
              Усі оплати рекламних послуг — гостей і покупців з акаунтом. Доки оплату не
              підтверджено, на сайті нічого не показується.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Link
              to={adsPath('orders')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[11.5px] font-semibold text-text transition-colors hover:border-primary/40 hover:text-primary"
            >
              <AdminIcon paths={ICONS.orders} className="h-3.5 w-3.5" />
              Замовлення реклами
            </Link>
            <Link
              to={adsPath('prices')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[11.5px] font-semibold text-text transition-colors hover:border-primary/40 hover:text-primary"
            >
              <AdminIcon paths={ICONS.tariff} className="h-3.5 w-3.5" />
              Ціни та тарифи
            </Link>
          </div>
        </div>

        {/* Волосяні лінії — `gap-px` на тлі `line`: 2×2 на телефоні, 1×5 на
            компʼютері, без окремих рамок у кожної клітинки. */}
        <div className="grid grid-cols-2 gap-px bg-line sm:grid-cols-3 lg:grid-cols-5">
          {KPI.map((cell) => (
            <StatCell
              key={cell.id}
              label={cell.label}
              value={totals ? String(counts[cell.id] || 0) : '…'}
              hint={cell.hint}
              tone={cell.tone}
              active={filters.status === cell.id}
              onSelect={() =>
                patchFilters({ status: filters.status === cell.id ? 'all' : cell.id })
              }
            />
          ))}
          <StatCell
            label="Отримано всього"
            value={totals ? totals.confirmedAmountLabel : '…'}
            hint={
              totals
                ? `${totalCount} ${plural(totalCount, 'платіж', 'платежі', 'платежів')} за весь час`
                : 'За весь час'
            }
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
              {payments.length} із {totalCount}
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
                placeholder="Номер замовлення, ім’я або телефон"
                aria-label="Пошук платежу"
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
            <span className={LABEL}>Статус</span>
            <select
              value={filters.status}
              onChange={(event) => patchFilters({ status: event.target.value })}
              className={`mt-1 ${CONTROL}`}
            >
              <option value="all">Будь-який</option>
              {statusOptions.map((entry) => (
                <option key={entry.key} value={entry.key}>
                  {entry.label}
                  {entry.count ? ` (${entry.count})` : ''}
                </option>
              ))}
            </select>
          </label>

          <label className="min-w-0">
            <span className={LABEL}>Дата від</span>
            <input
              type="date"
              value={filters.from}
              onChange={(event) => patchFilters({ from: event.target.value })}
              className={`mt-1 ${CONTROL}`}
            />
          </label>

          <label className="min-w-0">
            <span className={LABEL}>Дата до</span>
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
            onClick={() => reload(filters)}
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

      {/* ── Платежі ─────────────────────────────────────────────────────── */}
      {loading && !data ? (
        <div className="space-y-2">
          {[0, 1, 2].map((index) => (
            <div
              key={index}
              className="h-14 animate-pulse rounded-2xl border border-line bg-surface"
            />
          ))}
        </div>
      ) : !payments.length ? (
        <section className={`${CARD} px-4 py-10 text-center`}>
          <span className="mx-auto grid h-11 w-11 place-items-center rounded-full bg-primary/10 text-primary">
            <AdminIcon paths={ICONS.receipt} className="h-5 w-5" />
          </span>
          <p className="mt-3 font-serif text-base font-bold text-text">
            {isDirty(filters) ? 'За цим відбором платежів немає' : 'Платежів за рекламу ще немає'}
          </p>
          <p className="mx-auto mt-1 max-w-md text-[12.5px] leading-relaxed text-text-muted">
            {isDirty(filters)
              ? 'Платіж нікуди не зник — змініть період, послугу чи статус або скиньте фільтри.'
              : 'Щойно покупець оформить рекламну послугу й надішле квитанцію — VIP, ТОП, підняття, виділення, банер на сайті чи тов-баннер — його оплата з’явиться тут.'}
          </p>
          <button
            type="button"
            onClick={isDirty(filters) ? reset : () => reload(filters)}
            className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-[11.5px] font-bold text-text transition-colors hover:border-primary/40 hover:text-primary"
          >
            <AdminIcon paths={FILTER_ICON} className="h-3.5 w-3.5" />
            {isDirty(filters) ? 'Скинути фільтри' : 'Оновити список'}
          </button>
        </section>
      ) : (
        <>
          {/* Компʼютер: щільна таблиця, скрол усередині картки */}
          <div className="hidden lg:block">
            <ScrollTable label="Оплати та квитанції реклами" minWidth="xl">
              <thead>
                <tr>
                  <Th>№ / оформлено</Th>
                  <Th>Замовник</Th>
                  <Th>Послуга · строк</Th>
                  <Th align="right">Сума</Th>
                  <Th>Оплачено</Th>
                  <Th>Статус</Th>
                  <Th>Квитанція</Th>
                  <Th align="right"> </Th>
                </tr>
              </thead>
              <tbody>
                {payments.map((payment) => (
                  <tr key={payment.id} className="transition-colors hover:bg-bg/60">
                    <Td className="whitespace-nowrap">
                      <span className="block font-mono text-[11.5px] font-bold tracking-[0.03em] text-text">
                        {payment.orderNumber || payment.reference || '—'}
                      </span>
                      <span className="block text-[10.5px] text-text-muted">
                        {payment.createdAtLabel || '—'}
                      </span>
                    </Td>
                    <Td className="max-w-[220px]">
                      <Customer payment={payment} />
                    </Td>
                    <Td className="whitespace-nowrap">
                      <span className="block text-[11.5px] font-semibold text-text">
                        {payment.serviceShort || payment.serviceLabel}
                      </span>
                      <span className="block text-[10.5px] text-text-muted">
                        {payment.termLabel || payment.serviceLabel}
                      </span>
                    </Td>
                    <Td align="right">
                      <Amount payment={payment} />
                    </Td>
                    <Td>
                      <Paid payment={payment} />
                    </Td>
                    <Td>
                      <StatusChip tone={payment.statusTone} dot>
                        {payment.statusLabel}
                      </StatusChip>
                    </Td>
                    <Td>
                      <ReceiptCell payment={payment} onOpen={openReceipt} />
                    </Td>
                    <Td align="right">
                      <button
                        type="button"
                        onClick={() => openPayment(payment)}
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
            {payments.map((payment) => (
              <li key={payment.id} className={`${CARD} overflow-hidden`}>
                <button
                  type="button"
                  onClick={() => openPayment(payment)}
                  className="block w-full px-3 py-2.5 text-left transition-colors hover:bg-bg/50"
                >
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="min-w-0 truncate font-mono text-[11.5px] font-bold tracking-[0.03em] text-text">
                      {payment.orderNumber || payment.reference || '—'}
                    </span>
                    <span className="shrink-0 text-[10.5px] text-text-muted">
                      {payment.createdAtLabel || '—'}
                    </span>
                  </span>

                  <span className="mt-1 block">
                    <Customer payment={payment} />
                  </span>

                  <span className="mt-1.5 flex flex-wrap items-center gap-1">
                    <StatusChip tone={payment.statusTone} dot>
                      {payment.statusLabel}
                    </StatusChip>
                    <StatusChip tone="neutral">{payment.serviceShort || payment.serviceLabel}</StatusChip>
                    {payment.termLabel ? (
                      <StatusChip tone="neutral">{payment.termLabel}</StatusChip>
                    ) : null}
                  </span>

                  <span className="mt-1.5 flex items-end justify-between gap-2">
                    <span className="min-w-0 text-[11px] leading-snug text-text-muted">
                      {payment.hasDiscount ? (
                        <span className="block">
                          знижка <span className="font-semibold text-primary">{payment.discountLabel}</span>
                        </span>
                      ) : null}
                      <span className="block truncate">
                        {payment.status === 'confirmed'
                          ? `надійшло ${payment.paidAmountLabel}`
                          : 'грошей ще немає'}
                      </span>
                      <span className="block truncate">{payment.methodLabel}</span>
                    </span>
                    <Amount payment={payment} />
                  </span>
                </button>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-3 py-1.5">
                  <span className="min-w-0 truncate text-[10.5px] text-text-muted">
                    {payment.paidAtLabel
                      ? `Оплачено ${payment.paidAtLabel}`
                      : payment.submittedAtLabel
                        ? `Позначено ${payment.submittedAtLabel}`
                        : 'Оплати ще немає'}
                  </span>
                  <span className="flex items-center gap-1.5">
                    {payment.receipt ? (
                      <button
                        type="button"
                        onClick={() => openReceipt(payment)}
                        className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-2 py-1 text-[11px] font-bold text-text transition-colors hover:border-primary/40 hover:text-primary"
                      >
                        <AdminIcon paths={RECEIPT_ICON} className="h-3 w-3" />
                        Квитанція
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => openPayment(payment)}
                      className="inline-flex items-center gap-1 rounded-lg bg-primary px-2 py-1 text-[11px] font-bold text-white transition-all hover:brightness-110 active:scale-[.98]"
                    >
                      Деталі
                      <AdminIcon paths={['M9 18l6-6-6-6']} className="h-3 w-3" />
                    </button>
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      <p className="rounded-xl border border-line bg-surface px-3 py-2 text-[11px] leading-relaxed text-text-muted">
        Кожен платіж пов’язаний зі своїм замовленням, і другого такого ж тут не буде. Сума до
        сплати, знижка й фактично отримані гроші не редагуються: вони з прайсу та акції на момент
        оформлення. Підтвердження вмикає оплачену послугу рівно на куплений строк і надсилає
        покупцеві те саме повідомлення, що й будь-яке інше рішення за оплатою.
      </p>

      {openId ? (
        <AdPaymentDetailDialog
          paymentId={openId}
          row={openRow}
          filters={filters}
          onClose={() => {
            setOpenId('')
            setOpenRow(null)
          }}
          onChanged={onChanged}
        />
      ) : null}

      {receiptId ? (
        <AdPaymentReceiptDialog
          payment={receiptRow}
          paymentId={receiptId}
          onClose={() => {
            setReceiptId('')
            setReceiptRow(null)
          }}
        />
      ) : null}
    </div>
  )
}
