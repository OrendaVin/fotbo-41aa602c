import { Link } from 'react-router-dom'
import { durationLabel, hryvnia, listingsLabel } from '../../lib/tariffs.js'
import { PageColumn, PageHead } from '../../components/layout/PageShell.jsx'

// «Що входить у кожен пакет» — the ladder written as one dense ledger.
//
// The cards above sell; this table lets a seller DECIDE. Every line that can
// differ between packages sits on its own row, every package on its own column,
// so «чим BUSINESS кращий за STANDARD» is answered by reading one line across
// instead of comparing four boxes by eye.
//
// It is a LEDGER, not a slide: 10px column headings, 11.5px cells, 6–8px of
// cell padding and a hairline between rows. The whole thing fits above the fold
// on a laptop instead of asking for a scroll through air.
//
// Nothing is computed into a promise: publications, term, VIP, ТОП, priority
// and the price all come from the rows the owner saved in the panel, and the
// per-publication figure is the same rounded comparison the cards print — the
// sum charged is always the server's.
//
// On a phone the table is the ONE place on this page allowed to scroll
// sideways, and it scrolls inside its own frame (`overflow-x-auto` on the
// wrapper): the page itself never gains a horizontal scrollbar, and the label
// column stays put (`sticky`) so a number is never read without its name.

function Tick({ on }) {
  if (!on) {
    return <span className="font-sans text-[12px] text-text-muted">—</span>
  }
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="inline-block text-primary"
    >
      <path d="M20 6L9 17l-5-5" />
    </svg>
  )
}

export default function ComparePlans({ plans = [], loading = false }) {
  if (loading || plans.length === 0) return null

  const perListing = (plan) => {
    const price = Math.max(0, Math.round(Number(plan.price) || 0))
    const listings = Math.max(0, Math.round(Number(plan.listings) || 0))
    if (!price || !listings) return '—'
    return `≈ ${hryvnia(Math.round(price / listings))}`
  }

  const rows = [
    {
      key: 'listings',
      label: 'Публікації',
      cell: (plan) => (
        <span className="font-sans text-[11.5px] font-bold tabular-nums text-text">
          {String(Math.max(0, Math.round(Number(plan.listings) || 0)))}
        </span>
      ),
    },
    {
      key: 'term',
      label: 'Термін дії',
      cell: (plan) =>
        Number(plan.durationDays) > 0 ? durationLabel(plan.durationDays) : 'Без строку',
    },
    {
      key: 'vip',
      label: 'VIP-розміщення',
      cell: (plan) => (
        <span className={Number(plan.vipCount) > 0 ? 'font-bold text-text' : ''}>
          {Number(plan.vipCount) > 0 ? `+${plan.vipCount}` : '—'}
        </span>
      ),
    },
    {
      key: 'top',
      label: 'ТОП-розміщення',
      cell: (plan) => (
        <span className={Number(plan.topCount) > 0 ? 'font-bold text-text' : ''}>
          {Number(plan.topCount) > 0 ? `+${plan.topCount}` : '—'}
        </span>
      ),
    },
    {
      key: 'priority',
      label: 'Пріоритетне просування',
      cell: (plan) => <Tick on={plan.priority === true} />,
    },
    {
      key: 'perListing',
      label: 'Ціна публікації',
      cell: (plan) => perListing(plan),
    },
  ]

  return (
    <section className="border-t border-line bg-surface">
      <PageColumn className="py-5 sm:py-6">
        <PageHead
          kicker="Порівняння"
          kickerClassName="text-primary"
          title="Що входить у кожен пакет"
          titleAs="h2"
          lead="Один рядок — одна відмінність. Купують пакет кнопкою на картці вище."
          leadClassName="max-w-sm"
        />

        <div className="mt-3 overflow-x-auto rounded-xl border border-line">
          <table className="w-full min-w-[520px] border-collapse text-left">
            <caption className="sr-only">
              Порівняння пакетів: публікації, термін дії, VIP- і ТОП-розміщення, ціна
            </caption>
            <thead>
              <tr className="border-b border-line bg-bg">
                <th
                  scope="col"
                  className="sticky left-0 z-10 bg-bg px-2.5 py-2 font-sans text-[9.5px] font-bold uppercase tracking-[0.14em] text-text-muted"
                >
                  Пакет
                </th>
                {plans.map((plan) => (
                  <th
                    key={plan.id}
                    scope="col"
                    className={`px-2.5 py-2 text-right align-bottom ${
                      plan.isPopular ? 'bg-primary/5' : ''
                    }`}
                  >
                    <span className="block font-serif text-[12.5px] font-semibold uppercase leading-none tracking-[0.05em] text-text">
                      {plan.name}
                    </span>
                    <span className="mt-1 block font-sans text-[10.5px] font-semibold tabular-nums text-primary">
                      {Number(plan.price) > 0 ? hryvnia(plan.price) : 'безкоштовно'}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.key} className="border-b border-line last:border-b-0">
                  <th
                    scope="row"
                    className="sticky left-0 z-10 whitespace-nowrap bg-surface px-2.5 py-1.5 font-sans text-[11px] font-semibold text-text-muted"
                  >
                    {row.label}
                  </th>
                  {plans.map((plan) => (
                    <td
                      key={plan.id}
                      className={`px-2.5 py-1.5 text-right font-sans text-[11px] leading-snug tabular-nums ${
                        plan.isPopular ? 'bg-primary/5' : ''
                      }`}
                    >
                      {row.cell(plan)}
                    </td>
                  ))}
                </tr>
              ))}

              {/* The last line is the one the buyer is looking for: what the
                  package costs, for how many publications. */}
              <tr className="bg-bg">
                <th
                  scope="row"
                  className="sticky left-0 z-10 whitespace-nowrap bg-bg px-2.5 py-2 font-sans text-[11px] font-bold text-text"
                >
                  Разом
                </th>
                {plans.map((plan) => (
                  <td key={plan.id} className="px-2.5 py-2 text-right">
                    <span className="font-serif text-[13.5px] font-semibold leading-none tabular-nums text-price">
                      {Number(plan.price) > 0 ? hryvnia(plan.price) : '0 ₴'}
                    </span>
                    <span className="mt-0.5 block font-sans text-[9.5px] leading-tight text-text-muted">
                      {listingsLabel(Number(plan.listings) || 0)}
                    </span>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>

        <p className="mt-2 font-sans text-[11px] leading-relaxed text-text-muted">
          У старших пакетах VIP- і ТОП-розміщення вже входять у ціну. Продавець витрачає їх сам —
          на те об’явлення, яке обере в кабінеті (
          <Link
            to="/account?tab=promotions"
            className="font-semibold text-primary underline-offset-2 transition-colors hover:underline"
          >
            «Мої просування»
          </Link>
          ), і воно піднімається без доплати. Невикористані розміщення діють, поки діє пакет.
        </p>
      </PageColumn>
    </section>
  )
}
