import { money, promotionTerms } from '../../lib/wallet.js'

// «Баланс» — the money card at the top of the payments section.
//
// The balance in a circle, the button that opens the top-up form right beside
// it, and the totals that explain the number (how much came in, how much went
// on promotions) underneath — so the visitor always knows what they can spend
// before they press «Просунути».
//
// The balance is a wallet for PROMOTION only: it pays for pushing a listing to
// ТОП or VIP, never for goods in the shop. The card says so in one sentence, so
// nobody expects a purchase to be taken from it.
//
// The layout is a ledger page: the amount sits in a circle right beside the
// «Поповнити» button, with the running bonus as a chip next to them, so the
// three read as one control; the totals follow in a row under a hairline rule.

/** «+10%» / «+50 ₴» — the stamp on the card. */
function stampLabel(promotion) {
  if (!promotion) return ''
  return promotion.bonusType === 'fixed'
    ? `+${money(promotion.bonusValue)}`
    : `+${Number(promotion.bonusValue) || 0}%`
}

export default function BalanceCard({
  balance,
  totals,
  loading,
  onTopUp,
  updatedAt,
  promotion,
  pending,
  pendingPayments,
}) {
  const updated = updatedAt
    ? new Date(updatedAt).toLocaleDateString('uk-UA', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : ''

  // Money that is on its way: a transfer the visitor already made, waiting for
  // the owner's confirmation. Shown next to the balance so nobody thinks the
  // payment was lost.
  const pendingAmount = Number(pending?.amount) || 0
  const pendingCount = Number(pending?.count) || 0

  // The same wait, but for a purchase paid by card instead of a top-up: an
  // order or a promotion the balance could not cover. Both are money in flight,
  // so both are named here — otherwise a buyer who paid by card would see a
  // balance that never moves and no explanation.
  const cardAmount = Number(pendingPayments?.amount) || 0
  const cardCount = Number(pendingPayments?.count) || 0

  return (
    <div className="relative overflow-hidden rounded-2xl border border-line bg-surface p-6 shadow-lg shadow-primary/5 sm:p-8">
      {/* A soft brass glow in the corner — the card reads as the money tile */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -right-16 -top-20 h-52 w-52 rounded-full bg-primary/10 blur-3xl"
      />

      <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="font-sans text-[11px] font-bold uppercase tracking-[0.18em] text-text-muted">
          Баланс акаунта
        </p>

        {/* The balance, circled, right beside the button that tops it up — and
            the bonus that top-up earns, so the three read as one control. */}
        <div className="flex flex-wrap items-center gap-2.5 sm:justify-end">
          <span
            title={`Баланс акаунта: ${money(balance)}`}
            className="grid h-20 w-20 shrink-0 place-items-center rounded-full border-2 border-primary/30 bg-primary/5 px-1.5 text-center font-serif text-[14px] font-extrabold leading-none tabular-nums text-price sm:h-24 sm:w-24 sm:text-base"
          >
            {loading && !balance ? (
              <span className="h-3 w-10 animate-pulse rounded bg-bg" aria-hidden="true" />
            ) : (
              money(balance)
            )}
          </span>

          <button
            type="button"
            onClick={onTopUp}
            className="inline-flex shrink-0 items-center justify-center rounded-xl bg-buy px-5 py-3 font-sans text-sm font-bold text-white transition-all duration-200 hover:bg-buy-dark active:scale-[0.98]"
          >
            Поповнити
          </button>

          {promotion && (
            <span
              title={promotionTerms(promotion)}
              className="inline-flex items-center rounded-full border border-primary/40 bg-primary/10 px-2.5 py-1 font-sans text-[11px] font-extrabold uppercase tracking-[0.1em] text-primary"
            >
              {stampLabel(promotion)} бонус
            </span>
          )}
        </div>
      </div>

      <p className="relative mt-4 max-w-md font-sans text-[13px] leading-relaxed text-text-muted">
        Баланс — гаманець для реклами: з нього оплачується підняття ваших об’явлень у ТОП і VIP.
        Покупки в магазині оплачуються карткою, тому баланс не витрачається випадково.
      </p>

      {updated && (
        <p className="relative mt-2 font-sans text-[11px] text-text-muted/80">Оновлено {updated}</p>
      )}

      {pendingCount > 0 && (
        <p className="relative mt-3 inline-flex flex-wrap items-center gap-x-1.5 rounded-lg border border-secondary/30 bg-secondary/10 px-3 py-2 font-sans text-[12px] font-semibold text-secondary">
          <span>На перевірці {money(pendingAmount)}</span>
          <span className="font-normal">
            — {pendingCount} {pendingCount === 1 ? 'заявка' : 'заявки'}, зарахуємо після
            підтвердження переказу
          </span>
        </p>
      )}

      {cardCount > 0 && (
        <p className="relative mt-2 inline-flex flex-wrap items-center gap-x-1.5 rounded-lg border border-primary/30 bg-primary/10 px-3 py-2 font-sans text-[12px] font-semibold text-primary">
          <span>Оплата карткою {money(cardAmount)}</span>
          <span className="font-normal">
            — {cardCount} {cardCount === 1 ? 'платіж' : 'платежі'} чекає підтвердження
          </span>
        </p>
      )}

      {/* The hairline rule of a ledger page, then what the balance is made of */}
      <div className="relative mt-6 border-t border-dashed border-line pt-5">
        <dl className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-line bg-bg/60 p-4">
            <dt className="font-sans text-[11px] font-semibold uppercase tracking-[0.1em] text-text-muted">
              Поповнено
            </dt>
            <dd className="mt-1 font-sans text-lg font-bold tabular-nums text-buy">
              {money(totals?.topups || 0)}
            </dd>
          </div>
          <div className="rounded-xl border border-line bg-bg/60 p-4">
            <dt className="font-sans text-[11px] font-semibold uppercase tracking-[0.1em] text-text-muted">
              Бонуси за акціями
            </dt>
            <dd className="mt-1 font-sans text-lg font-bold tabular-nums text-buy">
              {money(totals?.bonus || 0)}
            </dd>
          </div>
          <div className="rounded-xl border border-line bg-bg/60 p-4">
            <dt className="font-sans text-[11px] font-semibold uppercase tracking-[0.1em] text-text-muted">
              Витрачено на рекламу
            </dt>
            <dd className="mt-1 font-sans text-lg font-bold tabular-nums text-sold">
              {money(totals?.expenses || 0)}
            </dd>
          </div>
        </dl>
      </div>
    </div>
  )
}
