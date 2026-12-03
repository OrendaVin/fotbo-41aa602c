import { money, shortfallFor } from '../../lib/payments.js'

// «Оплата з балансу» — the panel that pays for a purchase with the money already
// on the account.
//
// It is the FIRST thing a buyer sees, because the balance is instant: no
// transfer, no code, no waiting for the owner to check the bank. The panel shows
// what is on the balance, what the purchase costs and what will be left after —
// so nobody presses a button without knowing the result.
//
// When the balance is short the panel does not disappear: it says by how much,
// and offers to put exactly that amount on the balance — the purchase then goes
// through from the balance, in one step, instead of a separate transfer.

export default function BalancePaymentPanel({
  balance,
  amount,
  loading = false,
  title = 'Оплатити з балансу',
  hint,
  onPay,
  onTopUp,
  topUpLabel,
  busy = false,
  error = '',
  compact = false,
}) {
  const price = Math.max(0, Math.round(Number(amount) || 0))
  const available = Math.max(0, Math.round(Number(balance) || 0))
  const enough = available >= price
  const missing = shortfallFor(available, price)
  const after = Math.max(0, available - price)

  return (
    <div
      className={`rounded-2xl border shadow-lg shadow-primary/5 ${
        enough ? 'border-buy/35 bg-buy/[0.06]' : 'border-line bg-surface'
      } ${compact ? 'p-4 sm:p-5' : 'p-6 sm:p-8'}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-sans text-[10px] font-bold uppercase tracking-[0.18em] text-buy">
            Баланс акаунта
          </p>
          <h3 className="mt-1 font-serif text-xl font-extrabold text-text sm:text-2xl">
            {enough ? title : 'На балансі не вистачає коштів'}
          </h3>
          <p className="mt-1.5 max-w-xl font-sans text-[13px] leading-relaxed text-text-muted">
            {enough
              ? hint || 'Гроші спишуться одразу — без переказу й очікування підтвердження.'
              : `На балансі ${money(available)}, а потрібно ${money(price)}. Поповніть баланс на ${money(
                  missing
                )} — і покупка пройде з балансу одразу.`}
          </p>
        </div>

        <div className="shrink-0 rounded-xl border border-line bg-surface px-4 py-2.5 text-right">
          <p className="font-sans text-[10px] font-bold uppercase tracking-[0.14em] text-text-muted">
            На балансі
          </p>
          <p
            className={`mt-0.5 font-sans text-lg font-extrabold tabular-nums ${
              enough ? 'text-buy' : 'text-sold'
            }`}
          >
            {loading ? '…' : money(available)}
          </p>
        </div>
      </div>

      {/* The arithmetic, in one line: what it costs and what will be left */}
      <dl className="mt-4 grid gap-2 sm:grid-cols-3">
        <div className="rounded-xl border border-line bg-surface px-3.5 py-2.5">
          <dt className="font-sans text-[10px] font-bold uppercase tracking-[0.12em] text-text-muted">
            До сплати
          </dt>
          <dd className="mt-0.5 font-sans text-base font-extrabold tabular-nums text-price">
            {money(price)}
          </dd>
        </div>
        <div className="rounded-xl border border-line bg-surface px-3.5 py-2.5">
          <dt className="font-sans text-[10px] font-bold uppercase tracking-[0.12em] text-text-muted">
            Залишиться
          </dt>
          <dd
            className={`mt-0.5 font-sans text-base font-extrabold tabular-nums ${
              enough ? 'text-text' : 'text-text-muted'
            }`}
          >
            {enough ? money(after) : '—'}
          </dd>
        </div>
        <div className="rounded-xl border border-line bg-surface px-3.5 py-2.5">
          <dt className="font-sans text-[10px] font-bold uppercase tracking-[0.12em] text-text-muted">
            Не вистачає
          </dt>
          <dd
            className={`mt-0.5 font-sans text-base font-extrabold tabular-nums ${
              enough ? 'text-buy' : 'text-sold'
            }`}
          >
            {enough ? '0 ₴' : money(missing)}
          </dd>
        </div>
      </dl>

      {error ? (
        <p className="mt-3 rounded-lg border border-sold/30 bg-sold/10 px-3 py-2 font-sans text-[12px] text-sold">
          {error}
        </p>
      ) : null}

      {enough ? (
        <button
          type="button"
          onClick={onPay}
          disabled={busy || loading}
          className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-buy px-5 py-3.5 font-sans text-sm font-bold text-white transition-all duration-200 hover:bg-buy-dark active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? (
            'Списуємо…'
          ) : (
            <>
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M20 6L9 17l-5-5" />
              </svg>
              Оплатити {money(price)} з балансу
            </>
          )}
        </button>
      ) : onTopUp ? (
        <button
          type="button"
          onClick={onTopUp}
          disabled={loading}
          className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-buy px-5 py-3.5 font-sans text-sm font-bold text-white transition-all duration-200 hover:bg-buy-dark active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M12 5v14" />
            <path d="M5 12h14" />
          </svg>
          {topUpLabel || `Поповнити баланс на ${money(missing)}`}
        </button>
      ) : null}
    </div>
  )
}
