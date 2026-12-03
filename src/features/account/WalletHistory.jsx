import { useMemo, useState } from 'react'
import {
  money,
  signedMoney,
  transactionType,
  transactionDate,
  methodById,
} from '../../lib/wallet.js'

// «Історія поповнень» та «Історія витрат» — every movement on the balance.
//
// One list, two views: the top-up tab shows the money that came in (top-ups,
// bonuses and refunds), the expense tab shows what was spent on promoting the
// visitor's own listings — the only thing the balance pays for. Both read the
// same rows the server keeps, so nothing here can drift from the balance above.

const TABS = [
  { id: 'topups', label: 'Історія поповнень' },
  { id: 'expenses', label: 'Історія витрат' },
]

const IN_TYPES = ['topup', 'bonus', 'refund']

function Row({ row }) {
  const meta = transactionType(row.type)
  const isOut = meta.tone === 'out'
  const method = row.method ? methodById(row.method).label : ''

  return (
    <li className="flex items-start gap-3 rounded-xl border border-line bg-surface p-3.5 sm:gap-4 sm:p-4">
      <span
        className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl border ${
          isOut ? 'border-sold/25 bg-sold/10 text-sold' : 'border-buy/25 bg-buy/10 text-buy'
        }`}
      >
        <svg
          width="17"
          height="17"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          {isOut ? (
            <>
              <path d="M12 5v14" />
              <path d="M19 12l-7 7-7-7" />
            </>
          ) : (
            <>
              <path d="M12 19V5" />
              <path d="M5 12l7-7 7 7" />
            </>
          )}
        </svg>
      </span>

      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-1.5 font-sans text-[13px] font-bold leading-snug text-text sm:text-sm">
          {row.description || meta.label}
          {row.type === 'bonus' && (
            <span className="rounded border border-primary/40 px-1.5 py-0.5 font-sans text-[9px] font-extrabold uppercase tracking-[0.1em] text-primary">
              акція
            </span>
          )}
        </p>
        <p className="mt-0.5 font-sans text-[11px] text-text-muted">
          {transactionDate(row.createdAt)}
          {method ? ` · ${method}` : ''}
          {row.balanceAfter != null ? ` · залишок ${money(row.balanceAfter)}` : ''}
        </p>
      </div>

      <span
        className={`shrink-0 whitespace-nowrap font-sans text-sm font-extrabold tabular-nums ${
          isOut ? 'text-sold' : 'text-buy'
        }`}
      >
        {signedMoney(row.amount, row.type)}
      </span>
    </li>
  )
}

function Empty({ tab }) {
  return (
    <div className="rounded-xl border border-dashed border-line bg-bg/60 px-5 py-10 text-center">
      <p className="font-sans text-sm font-semibold text-text">
        {tab === 'topups' ? 'Поповнень ще не було' : 'Витрат ще не було'}
      </p>
      <p className="mx-auto mt-1.5 max-w-sm font-sans text-[12px] leading-relaxed text-text-muted">
        {tab === 'topups'
          ? 'Поповніть баланс — і кожне зарахування з’явиться тут із датою, сумою та способом оплати.'
          : 'Коли ви оплатите рекламу об’явлення з балансу, кожна витрата запишеться сюди: за що, скільки і коли.'}
      </p>
    </div>
  )
}

export default function WalletHistory({ transactions, loading }) {
  const [tab, setTab] = useState('topups')
  const [expanded, setExpanded] = useState(false)

  const rows = useMemo(() => {
    const list = Array.isArray(transactions) ? transactions : []
    return tab === 'topups'
      ? list.filter((row) => IN_TYPES.includes(row.type || 'topup'))
      : list.filter((row) => (row.type || '') === 'expense')
  }, [transactions, tab])

  // A long history is folded to the newest rows: the page stays readable and
  // the visitor opens the rest only when they actually need it.
  const PAGE = 8
  const visible = expanded ? rows : rows.slice(0, PAGE)
  const hidden = rows.length - visible.length

  const totals = useMemo(
    () =>
      rows.reduce((sum, row) => sum + (Number(row.amount) || 0), 0),
    [rows]
  )

  return (
    <div className="rounded-2xl border border-line bg-surface p-6 shadow-lg shadow-primary/5 sm:p-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="font-serif text-xl font-extrabold text-text sm:text-2xl">
          Історія операцій
        </h2>
        <p className="font-sans text-[12px] text-text-muted">
          {rows.length > 0 ? (
            <>
              {tab === 'topups' ? 'Зараховано' : 'Витрачено'}:{' '}
              <span
                className={`font-bold tabular-nums ${tab === 'topups' ? 'text-buy' : 'text-sold'}`}
              >
                {money(totals)}
              </span>
            </>
          ) : (
            'Записів немає'
          )}
        </p>
      </div>

      <div
        role="tablist"
        aria-label="Історія операцій"
        className="mt-4 flex flex-wrap gap-1 rounded-xl border border-line bg-bg/70 p-1"
      >
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => {
              setTab(item.id)
              setExpanded(false)
            }}
            className={`px-4 py-2 rounded-lg font-sans text-[13px] font-semibold transition-all duration-200 ${
              tab === item.id
                ? 'bg-primary text-white shadow-md shadow-primary/25'
                : 'text-text-muted hover:text-text'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="mt-4">
        {loading && rows.length === 0 ? (
          <div className="space-y-2">
            {[0, 1, 2].map((key) => (
              <div key={key} className="h-16 animate-pulse rounded-xl bg-bg" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <Empty tab={tab} />
        ) : (
          <>
            <ul className="space-y-2">
              {visible.map((row) => (
                <Row key={row.id} row={row} />
              ))}
            </ul>

            {(hidden > 0 || expanded) && (
              <button
                type="button"
                onClick={() => setExpanded((value) => !value)}
                className="mt-3 w-full rounded-xl border border-line bg-bg/60 px-4 py-2.5 font-sans text-[12px] font-semibold text-text-muted transition-all duration-200 hover:border-primary/40 hover:text-primary"
              >
                {expanded ? 'Згорнути історію' : `Показати всі записи (${rows.length})`}
              </button>
            )}
          </>
        )}
      </div>
    </div>
  )
}
