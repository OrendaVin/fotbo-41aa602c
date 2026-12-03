import { money, promotionTerms, promotionEndLabel, bonusFor } from '../../lib/wallet.js'

// «Умови акції» — the small print of the running top-up bonus, in plain words.
//
// The banner above the form says WHAT the bonus is; this card says HOW it
// works: when the money lands, what it can be spent on, and what happens when
// the owner switches the promotion off. It is rendered only while a promotion
// is running, so a visitor never reads terms for a bonus that is over.

export default function PromoTerms({ promotion }) {
  if (!promotion) return null

  const min = Number(promotion.minTopup) || 0
  const ends = promotionEndLabel(promotion)
  // The example the visitor can check against their own top-up: the smallest
  // amount that earns the bonus, and what it credits.
  const example = min > 0 ? min : 100
  const exampleBonus = bonusFor(promotion, example)

  const rules = [
    {
      title: 'Коли зараховується',
      text: 'Бонус приходить на баланс разом із поповненням — тобто одразу після того, як ми підтвердимо ваш переказ.',
    },
    {
      title: 'На що можна витратити',
      text: 'Бонусні гроші не відрізняються від звичайних: ними оплачується реклама ваших об’явлень.',
    },
    {
      title: 'Скільки діє',
      text: ends
        ? `Акція триває ${ends}. Після цього поповнення зараховуються без бонусу.`
        : 'Акція діє, поки власник сайту її не вимкне. Вимкнення не скасовує вже зараховані бонуси.',
    },
  ]

  return (
    <div className="rounded-2xl border border-line bg-surface p-6 shadow-lg shadow-primary/5 sm:p-8">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-serif text-xl font-extrabold text-text sm:text-2xl">Умови акції</h2>
        <p className="font-sans text-[12px] font-semibold text-primary">
          {promotionTerms(promotion)}
        </p>
      </div>

      <div className="mt-4 rounded-xl border border-primary/25 bg-primary/5 px-4 py-3.5">
        <p className="font-sans text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
          Приклад
        </p>
        <p className="mt-1 font-sans text-[13px] leading-relaxed text-text">
          Поповнюєте на <span className="font-bold tabular-nums">{money(example)}</span> — на
          баланс приходить{' '}
          <span className="font-bold tabular-nums text-buy">{money(example + exampleBonus)}</span>
          {exampleBonus > 0 ? ` (з них бонус ${money(exampleBonus)})` : ''}.
        </p>
      </div>

      <dl className="mt-4 grid gap-3 sm:grid-cols-3">
        {rules.map((rule) => (
          <div key={rule.title} className="rounded-xl border border-line bg-bg/60 p-4">
            <dt className="font-sans text-[12px] font-bold text-text">{rule.title}</dt>
            <dd className="mt-1 font-sans text-[12px] leading-relaxed text-text-muted">
              {rule.text}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
