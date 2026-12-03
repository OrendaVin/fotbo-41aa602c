import { money, promotionTerms, promotionEndLabel, bonusFor } from '../../lib/wallet.js'

// «Акція на поповнення» — the banner the owner switches on from the panel.
//
// It appears in the cabinet and above the top-up form the moment a promotion is
// running, and disappears the moment it is switched off — the visitor never has
// to guess whether the bonus still applies. When an amount is passed in, the
// banner also shows what that exact top-up would credit.

export default function TopupPromoBanner({ promotion, amount = 0, compact = false }) {
  if (!promotion) return null

  const bonus = amount > 0 ? bonusFor(promotion, amount) : 0
  const ends = promotionEndLabel(promotion)

  return (
    <div className="relative overflow-hidden rounded-xl border border-primary/30 bg-primary/[0.08] px-3 py-2.5">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -right-10 -top-12 h-32 w-32 rounded-full bg-primary/15 blur-3xl"
      />

      <div className="relative flex items-start gap-2.5">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-primary/30 bg-surface text-primary">
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M20 12v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-6" />
            <path d="M2 7h20v5H2z" />
            <path d="M12 21V7" />
            <path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z" />
            <path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z" />
          </svg>
        </span>

        <div className="min-w-0 flex-1">
          <p className="font-sans text-[9px] font-bold uppercase tracking-[0.16em] text-primary">
            Акція діє зараз
          </p>
          <h3 className="mt-0.5 font-serif text-[13.5px] font-extrabold leading-tight text-text sm:text-[14.5px]">
            {promotion.title}
          </h3>

          <p className="mt-0.5 font-sans text-[11px] font-semibold text-primary">
            {promotionTerms(promotion)}
            {ends ? ` · ${ends}` : ''}
          </p>

          {!compact && promotion.description && (
            <p className="mt-1 font-sans text-[11px] leading-snug text-text-muted">
              {promotion.description}
            </p>
          )}

          {amount > 0 && (
            <p className="mt-2 inline-flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg border border-buy/30 bg-buy/10 px-2.5 py-1.5 font-sans text-[11px] font-semibold text-buy">
              {bonus > 0 ? (
                <>
                  <span>Поповните на {money(amount)} — на баланс прийде</span>
                  <span className="font-extrabold tabular-nums">{money(amount + bonus)}</span>
                  <span className="font-normal">(бонус {money(bonus)})</span>
                </>
              ) : (
                <span>
                  Бонус почне діяти від {money(promotion.minTopup)} — додайте ще{' '}
                  {money(Math.max(0, (Number(promotion.minTopup) || 0) - amount))}
                </span>
              )}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
