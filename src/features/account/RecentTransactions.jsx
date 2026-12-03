import { Link } from 'react-router-dom'
import {
  money,
  signedMoney,
  transactionType,
  transactionDate,
  methodById,
} from '../../lib/wallet.js'

// «Останні операції» — the last few movements on the balance, right in the
// cabinet overview.
//
// The full history lives in «Платежі» (/account/payments); here the visitor sees
// only what happened most recently, so the cabinet answers the question «куди
// поділися гроші» without a single extra click. Both screens read the same rows
// from the wallet store, so a top-up or a promotion paid from the balance shows
// up in both at once.

const LIMIT = 4

export default function RecentTransactions({
  transactions = [],
  loading = false,
  promotion = null,
  limit = LIMIT,
}) {
  const rows = (Array.isArray(transactions) ? transactions : []).slice(0, limit)

  return (
    <section className="rounded-2xl border border-line bg-surface p-5 shadow-lg shadow-primary/5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-serif text-lg font-extrabold text-text sm:text-xl">Останні операції</h2>
        <Link
          to="/account/history"
          className="inline-flex items-center gap-1.5 font-sans text-[12px] font-bold text-primary transition-all hover:gap-2.5"
        >
          Уся історія
          <svg
            width="13"
            height="13"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <line x1="5" y1="12" x2="19" y2="12" />
            <polyline points="12 5 19 12 12 19" />
          </svg>
        </Link>
      </div>

      {loading && rows.length === 0 ? (
        <div className="mt-4 space-y-2">
          {[0, 1, 2].map((key) => (
            <div key={key} className="h-14 animate-pulse rounded-xl bg-bg" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <div className="mt-4 rounded-xl border border-dashed border-line bg-bg/60 px-4 py-7 text-center">
          <p className="font-sans text-sm font-semibold text-text">Операцій ще не було</p>
          <p className="mx-auto mt-1 max-w-sm font-sans text-[12px] leading-relaxed text-text-muted">
            {promotion
              ? 'Поповніть баланс — і бонус за акцією зарахується разом із сумою.'
              : 'Поповніть баланс, щоб просувати свої об’явлення в ТОП і VIP.'}
          </p>
          <Link
            to="/account/payments"
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-buy px-4 py-2.5 font-sans text-sm font-bold text-white transition-all hover:bg-buy-dark active:scale-[0.98]"
          >
            Поповнити
          </Link>
        </div>
      ) : (
        <ul className="mt-4 divide-y divide-line overflow-hidden rounded-xl border border-line">
          {rows.map((row) => {
            const meta = transactionType(row.type)
            const isOut = meta.tone === 'out'
            const method = row.method ? methodById(row.method).label : ''
            return (
              <li key={row.id} className="flex items-center gap-3 bg-bg/40 px-3.5 py-3">
                <span
                  className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg border ${
                    isOut
                      ? 'border-sold/25 bg-sold/10 text-sold'
                      : 'border-buy/25 bg-buy/10 text-buy'
                  }`}
                >
                  <svg
                    width="15"
                    height="15"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.4"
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
                  <p className="line-clamp-1 font-sans text-[13px] font-bold text-text">
                    {row.description || meta.label}
                  </p>
                  <p className="mt-0.5 font-sans text-[11px] text-text-muted">
                    {transactionDate(row.createdAt)}
                    {method ? ` · ${method}` : ''}
                  </p>
                </div>

                <span
                  className={`shrink-0 whitespace-nowrap font-sans text-[13px] font-extrabold tabular-nums ${
                    isOut ? 'text-sold' : 'text-buy'
                  }`}
                >
                  {signedMoney(row.amount, row.type)}
                </span>
              </li>
            )
          })}
        </ul>
      )}

      {rows.length > 0 && rows[0]?.balanceAfter != null && (
        <p className="mt-3 font-sans text-[11px] text-text-muted">
          Залишок після останньої операції:{' '}
          <span className="font-bold tabular-nums text-price">{money(rows[0].balanceAfter)}</span>
        </p>
      )}
    </section>
  )
}
