import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { openReceiptFile } from '../../services/tariffsApi.js'
import { hryvnia, paidTotal, plural } from '../../lib/tariffs.js'
import { ordersCountLabel, receiptSizeLabel } from '../../lib/orderStatus.js'
import { OrderPill, SectionHead, dateLabel, orderQuotaLine } from './tariffUi.jsx'

// «Історія покупок і платежів» — every tariff order of this account.
//
// One row per order: its number, the package bought, what that package handed
// over, the amount, the state and the proof of payment. The buttons follow the
// state exactly: an order waiting for money offers the invoice, an order on
// review opens its own page, a paid one shows the receipt. Nothing here changes
// a status — the owner confirms the transfer in the panel and the row moves by
// itself on the next read.
//
// The list is filtered in the browser from what the server already returned
// (`/me/tariff` answers with this account's own orders), so the chips and the
// search narrow the rows instantly and never ask the server for a private row
// it would refuse. Chips carry their counts, so a seller sees at a glance that
// one order is still waiting for a receipt.
//
// Only the first few rows are printed until the reader asks for the rest, so
// the cabinet stays compact even after a year of purchases. A row is a dense
// ledger line — number and date above, package in the middle, amount on the
// right — never a card.

const INVOICE_PATH = (orderId) => `/payment/tariff/${orderId}`

// The states worth a chip. `cancelled` has none — a cancelled invoice is noise
// in a filter row, and it still shows under «Усі».
const FILTERS = [
  { id: 'all', label: 'Усі' },
  { id: 'awaiting_payment', label: 'Очікує оплату' },
  { id: 'on_review', label: 'На перевірці' },
  { id: 'paid', label: 'Оплачено' },
  { id: 'rejected', label: 'Відхилено' },
]

const PAGE_SIZE = 6

const statusOf = (order) => String(order?.status || '')

export default function AccountOrdersHistory({ orders = [], loading = false, onRefresh }) {
  const [filter, setFilter] = useState('all')
  const [query, setQuery] = useState('')
  const [showAll, setShowAll] = useState(false)
  const [openingId, setOpeningId] = useState('')
  const [error, setError] = useState('')

  const rows = useMemo(() => (Array.isArray(orders) ? orders : []), [orders])
  const paid = paidTotal(rows)

  const counts = useMemo(() => {
    const map = { all: rows.length }
    for (const row of rows) {
      const status = statusOf(row)
      map[status] = (map[status] || 0) + 1
    }
    return map
  }, [rows])

  const search = query.trim().toLowerCase()

  const visible = useMemo(() => {
    return rows.filter((order) => {
      if (filter !== 'all' && statusOf(order) !== filter) return false
      if (!search) return true
      return (
        String(order.number || '').toLowerCase().includes(search) ||
        String(order.planName || '').toLowerCase().includes(search) ||
        String(order.paymentPurpose || '').toLowerCase().includes(search)
      )
    })
  }, [rows, filter, search])

  const shown = showAll ? visible : visible.slice(0, PAGE_SIZE)

  async function openReceipt(order) {
    setError('')
    setOpeningId(order.id)
    try {
      await openReceiptFile(order.id)
    } catch (err) {
      setError(err.message || 'Не вдалося відкрити квитанцію')
    } finally {
      setOpeningId('')
    }
  }

  function actionFor(order) {
    const status = statusOf(order)
    if (status === 'awaiting_payment') {
      return (
        <Link
          to={INVOICE_PATH(order.id)}
          className="inline-flex items-center gap-1 rounded-lg bg-buy px-2 py-[3px] font-sans text-[10.5px] font-bold text-white transition-all hover:bg-buy-dark active:scale-[0.98]"
        >
          Оплатити
        </Link>
      )
    }
    if (status === 'rejected') {
      return (
        <Link
          to={INVOICE_PATH(order.id)}
          className="inline-flex items-center gap-1 rounded-lg bg-primary px-2 py-[3px] font-sans text-[10.5px] font-bold text-white transition-all hover:brightness-110 active:scale-[0.98]"
        >
          Надіслати повторно
        </Link>
      )
    }
    return (
      <Link
        to={INVOICE_PATH(order.id)}
        className="inline-flex items-center gap-1 rounded-lg border border-line px-2 py-[3px] font-sans text-[10.5px] font-semibold text-text transition-colors hover:border-primary/50 hover:text-primary"
      >
        {status === 'paid' ? 'Рахунок' : 'Деталі'}
      </Link>
    )
  }

  return (
    <section className="overflow-hidden rounded-xl border border-line bg-surface">
      {/* ── Head: the totals and the refresh ─────────────────────────────── */}
      <header className="border-b border-line px-3.5 py-2 sm:px-4">
        <SectionHead
          title="Історія покупок і платежів"
          hint={`${ordersCountLabel(rows.length)} · оплачено ${hryvnia(paid)}`}
          action={
            onRefresh ? (
              <button
                type="button"
                onClick={onRefresh}
                className="rounded-lg border border-line bg-bg px-2 py-1 font-sans text-[10.5px] font-bold text-text transition-colors hover:border-primary/50 hover:text-primary"
              >
                Оновити
              </button>
            ) : null
          }
        />
      </header>

      {/* ── The filters — derived from what is actually in the list ──────── */}
      {rows.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 border-b border-line px-3.5 py-1.5 sm:px-4">
          <div className="flex flex-1 flex-wrap gap-1">
            {FILTERS.map((item) => {
              const count = counts[item.id] || 0
              if (item.id !== 'all' && count === 0) return null
              const on = filter === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setFilter(item.id)
                    setShowAll(false)
                  }}
                  aria-pressed={on}
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-[2px] font-sans text-[10.5px] font-bold transition-colors ${
                    on
                      ? 'border-primary/45 bg-primary/10 text-primary'
                      : 'border-line bg-bg text-text-muted hover:border-primary/30 hover:text-text'
                  }`}
                >
                  {item.label}
                  <span className={`tabular-nums ${on ? 'text-primary/80' : 'text-text-muted/80'}`}>
                    {count}
                  </span>
                </button>
              )
            })}
          </div>

          <div className="relative w-full sm:w-48">
            <input
              type="search"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value)
                setShowAll(false)
              }}
              placeholder="Номер або назва тарифу"
              aria-label="Пошук у історії покупок"
              className="w-full rounded-lg border border-line bg-bg py-1 pl-7 pr-2 font-sans text-[11px] text-text placeholder:text-text-muted/70 focus:border-primary/50 focus:outline-none focus:ring-2 focus:ring-primary/15"
            />
            <svg
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-text-muted"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-3.6-3.6" />
            </svg>
          </div>
        </div>
      )}

      {error && (
        <p className="mx-3.5 mt-2 rounded-lg border border-sold/30 bg-sold/10 px-2.5 py-1.5 font-sans text-[11.5px] font-semibold text-sold sm:mx-4">
          {error}
        </p>
      )}

      {loading ? (
        <div className="space-y-1.5 p-3.5 sm:p-4">
          {[0, 1, 2].map((row) => (
            <div key={row} className="h-14 animate-pulse rounded-lg bg-bg" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <div className="p-3.5 sm:p-4">
          <div className="rounded-lg border border-dashed border-line bg-bg px-3 py-6 text-center">
            <p className="font-sans text-[13px] font-bold text-text">Замовлень ще немає</p>
            <p className="mx-auto mt-1 max-w-sm font-sans text-[11.5px] leading-snug text-text-muted">
              Щойно ви оберете пакет, тут з’явиться рахунок, а після перевірки оплати — квитанція та
              підтвердження.
            </p>
            <Link
              to="/tariffs"
              className="mt-3 inline-flex items-center gap-1 rounded-lg bg-buy px-3 py-1.5 font-sans text-[11.5px] font-bold text-white transition-all hover:bg-buy-dark active:scale-[0.98]"
            >
              Обрати пакет
            </Link>
          </div>
        </div>
      ) : visible.length === 0 ? (
        <div className="p-3.5 sm:p-4">
          <div className="rounded-lg border border-dashed border-line bg-bg px-3 py-5 text-center">
            <p className="font-sans text-[12px] font-bold text-text">Нічого не знайдено</p>
            <p className="mx-auto mt-1 max-w-sm font-sans text-[11.5px] leading-snug text-text-muted">
              За цим фільтром замовлень немає. Змініть фільтр або очистіть пошук.
            </p>
            <button
              type="button"
              onClick={() => {
                setFilter('all')
                setQuery('')
              }}
              className="mt-2.5 rounded-lg border border-line px-2.5 py-1 font-sans text-[10.5px] font-bold text-text transition-colors hover:border-primary/50 hover:text-primary"
            >
              Показати всі замовлення
            </button>
          </div>
        </div>
      ) : (
        <>
          <ul className="divide-y divide-line">
            {shown.map((order) => {
              const receipt = order.receipt || null
              const hasReceipt = Boolean(receipt || order.receiptId)
              return (
                <li key={order.id} className="px-3.5 py-2 sm:px-4">
                  {/* One dense ledger line: number and package on the left, the
                      amount, the state and the one action on the right. The
                      actions sit in the row itself — a second band of buttons
                      under every order doubled the height of the history. */}
                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                    <div className="min-w-0 flex-1">
                      <p className="font-sans text-[9px] font-bold uppercase tracking-[0.1em] text-text-muted">
                        {order.number ? `№${order.number}` : 'Рахунок'} ·{' '}
                        {dateLabel(order.createdAt)}
                      </p>
                      <p className="mt-0.5 truncate font-serif text-[13.5px] font-extrabold uppercase leading-tight tracking-[0.03em] text-text">
                        {order.planName || 'Пакет Market'}
                      </p>
                      <p className="mt-0.5 truncate font-sans text-[10.5px] leading-snug text-text-muted">
                        {orderQuotaLine(order)}
                      </p>
                    </div>

                    <div className="flex w-full flex-wrap items-center justify-end gap-1.5 sm:w-auto sm:shrink-0">
                      <span className="font-serif text-[14px] font-extrabold leading-none tabular-nums text-price">
                        {hryvnia(order.price)}
                      </span>
                      <OrderPill status={order.status} />
                      {actionFor(order)}
                      {hasReceipt && (
                        <button
                          type="button"
                          onClick={() => openReceipt(order)}
                          disabled={openingId === order.id}
                          title={receipt?.originalName || 'Квитанція про оплату'}
                          className="inline-flex items-center gap-1 rounded-lg border border-line px-2 py-[3px] font-sans text-[10.5px] font-semibold text-text-muted transition-colors hover:border-primary/50 hover:text-primary disabled:opacity-60"
                        >
                          {openingId === order.id ? 'Відкриваємо…' : 'Квитанція'}
                        </button>
                      )}
                    </div>
                  </div>

                  {statusOf(order) === 'rejected' && order.rejectReason && (
                    <p className="mt-1 rounded-md border border-sold/25 bg-sold/[0.05] px-2 py-1 font-sans text-[10.5px] leading-snug text-sold">
                      Причина відхилення: {order.rejectReason}
                    </p>
                  )}

                  {/* The proof of payment, named: the buyer recognises the slip
                      he sent, and its size says whether the file arrived whole. */}
                  {(receipt?.originalName || order.paidAt || order.receiptSentAt) && (
                    <p className="mt-0.5 truncate font-sans text-[10px] text-text-muted">
                      {receipt?.originalName
                        ? `${receipt.originalName}${receipt.size ? ` · ${receiptSizeLabel(receipt.size)}` : ''}`
                        : ''}
                      {receipt?.originalName && (order.paidAt || order.receiptSentAt)
                        ? ' · '
                        : ''}
                      {order.paidAt
                        ? `оплачено ${dateLabel(order.paidAt)}`
                        : statusOf(order) === 'on_review' && order.receiptSentAt
                          ? `квитанцію надіслано ${dateLabel(order.receiptSentAt)}`
                          : ''}
                    </p>
                  )}
                </li>
              )
            })}
          </ul>

          <div className="flex items-center justify-between gap-2 border-t border-line px-3.5 py-2 sm:px-4">
            <span className="font-sans text-[10.5px] text-text-muted">
              Показано {shown.length} із {visible.length}{' '}
              {plural(visible.length, 'замовлення', 'замовлення', 'замовлень')}
            </span>
            {visible.length > PAGE_SIZE && (
              <button
                type="button"
                onClick={() => setShowAll((value) => !value)}
                className="font-sans text-[11px] font-bold text-primary transition-colors hover:text-primary/80"
              >
                {showAll ? 'Згорнути' : `Показати всі (${visible.length})`}
              </button>
            )}
          </div>
        </>
      )}
    </section>
  )
}
