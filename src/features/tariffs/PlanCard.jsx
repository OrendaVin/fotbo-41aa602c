import { durationLabel, hryvnia, planPriceLabel } from '../../lib/tariffs.js'

// One paid package — a COMPACT datasheet, not a poster.
//
// What it must answer in one glance: what the package is called, what it costs,
// how many publications it gives, for how long, what it bundles and what else
// the owner listed — then the button that buys it. So the card is a ruled slip,
// not a hero: name, price, the numbers that actually differ between packages,
// the owner's own feature lines, the button.
//
// Density is the design here: 12–14px of interior padding, 10.5–11px labels,
// rows separated by a hairline instead of empty space. A card is ~250px tall
// and reads like the invoice slip the whole system is built on.
//
// Every card in the row is the same height (`h-full` inside `items-stretch`)
// and the button always sits on the bottom edge (`mt-auto`), so the row reads
// as one price ladder instead of four boxes of different sizes.
//
// The card holds NO price logic: everything is printed from the row the owner
// saved in the panel, and the buy button names the package only — the amount is
// priced by the server when the invoice is created. The one derived number (the
// price of a single publication) is a rounded comparison figure, never an
// amount anyone is charged.
//
// Two states keep the card honest rather than decorative: a buyer who already
// started an invoice for this package gets «Відкрити рахунок» (the server would
// return that same order anyway), and a package the account already runs is
// marked «Ваш» with «Продовжити».

function Check() {
  return (
    <svg
      width="11"
      height="11"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="3.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="mt-[2px] shrink-0 text-primary"
    >
      <path d="M20 6L9 17l-5-5" />
    </svg>
  )
}

/** One ruled key/value row of the datasheet. */
function Fact({ label, value, strong = false, accent = false }) {
  return (
    <div className="flex items-baseline justify-between gap-2 border-b border-line/70 py-[3px] last:border-b-0">
      <dt className="font-sans text-[10.5px] leading-tight text-text-muted">{label}</dt>
      <dd
        className={`font-sans text-[11px] font-bold leading-tight tabular-nums ${
          accent ? 'text-primary' : strong ? 'text-text' : 'text-text-muted'
        }`}
      >
        {value}
      </dd>
    </div>
  )
}

/**
 * The owner's feature lines, minus the ones the card already states as a
 * number. The packages seeded from the owner's PDF repeat their quota in words
 * («3 публікації»), and the datasheet right above prints the very same count —
 * so the shop would show it twice in one 250px card. Only that exact pattern is
 * dropped (a line that is nothing but a count of publications); every other
 * line the owner wrote is printed as written.
 */
const featureLinesFor = (plan) =>
  plan.features.filter((line) => !/^\s*\d+\s*(публікац|публикац)/i.test(line))

export default function PlanCard({
  plan,
  bestValue = false,
  current = false,
  guest = false,
  hasInvoice = false,
  busy = false,
  disabled = false,
  onBuy,
}) {
  const days = Math.max(0, Math.round(Number(plan.durationDays) || 0))
  const vip = Math.max(0, Math.round(Number(plan.vipCount) || 0))
  const top = Math.max(0, Math.round(Number(plan.topCount) || 0))
  const listings = Math.max(0, Math.round(Number(plan.listings) || 0))
  const price = Math.max(0, Math.round(Number(plan.price) || 0))

  // What one publication costs inside the package — the number that makes the
  // ladder comparable: START and STANDARD can sit at the same price per
  // listing while BUSINESS and PREMIUM drop visibly below them, so the bigger
  // package stops looking like "more expensive" and starts looking like "the
  // same money for more room". Rounded: this is orientation, not an invoice.
  const perListing = price > 0 && listings > 0 ? Math.round(price / listings) : 0

  // The owner's own words, minus lines that only repeat the quota (see
  // featureLinesFor) — computed once, printed once.
  const features = featureLinesFor(plan)

  // What the button says. An invoice this buyer already started for THIS
  // package is not a second purchase: the server hands back the same order, so
  // the button is honest about it and promises to OPEN the invoice, not to
  // charge for a new one.
  const label = busy
    ? 'Створюємо рахунок…'
    : guest
      ? 'Увійти й купити'
      : hasInvoice
        ? 'Відкрити рахунок'
        : current
          ? 'Продовжити'
          : 'Купити'

  return (
    <article
      className={`relative flex h-full min-w-0 flex-col rounded-xl border bg-surface p-3 transition-colors duration-200 sm:p-3.5 ${
        plan.isPopular
          ? 'border-primary/70 shadow-sm shadow-primary/15'
          : 'border-line hover:border-primary/40'
      }`}
    >
      {/* The recommended package carries a 3px brass rule along its top edge —
          the same "marked sheet" the invoice and the admin spotlight use, so
          the row reads as a price list with one line highlighted, not as four
          competing posters. Pure decoration, never content. */}
      {plan.isPopular && (
        <span aria-hidden="true" className="absolute inset-x-2 top-0 h-[3px] rounded-b bg-primary" />
      )}

      {/* Name + state. The «хіт» mark lives inline, so no badge ever sticks
          out above the row and collides with the card above it. */}
      <div className="flex items-start justify-between gap-1.5">
        <div className="min-w-0">
          <h3 className="truncate font-serif text-[15px] font-semibold uppercase leading-none tracking-[0.06em] text-text sm:text-[16px]">
            {plan.name}
          </h3>
          {plan.tagline && (
            <p className="mt-0.5 line-clamp-1 font-sans text-[10.5px] leading-snug text-text-muted">
              {plan.tagline}
            </p>
          )}
        </div>

        <div className="flex shrink-0 flex-col items-end gap-1">
          {current && (
            <span className="rounded-full border border-buy/35 bg-buy/10 px-1.5 py-[1px] font-sans text-[9px] font-extrabold uppercase tracking-[0.1em] text-buy">
              Ваш
            </span>
          )}
          {plan.isPopular && (
            <span className="inline-flex items-center gap-0.5 rounded-full bg-primary px-1.5 py-[1px] font-sans text-[9px] font-extrabold uppercase tracking-[0.1em] text-white">
              <svg width="7" height="7" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M12 2l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.3 5.9 20.6l1.4-6.8L2.2 9.1l6.9-.8L12 2z" />
              </svg>
              Хіт
            </span>
          )}
        </div>
      </div>

      {/* Price — the loudest line of the card, with the term beside it. Set in
          Onest with tabular numerals: the token set reserves the display face
          (Unbounded) for the brand and the front-door headings, never for a
          figure that has to line up in a column. */}
      <div className="mt-2.5 flex items-baseline justify-between gap-2 border-t border-line pt-2">
        <p className="font-serif text-[22px] font-semibold leading-none tabular-nums text-price sm:text-[24px]">
          {planPriceLabel(plan)}
        </p>
        <p className="text-right font-sans text-[10px] font-semibold leading-tight text-text-muted">
          разово
          <span className="block">{days ? `на ${durationLabel(days)}` : 'без строку'}</span>
        </p>
      </div>

      {/* The numbers that actually change from package to package — plus the
          price of one publication, which is what makes the ladder comparable. */}
      <dl className="mt-2 rounded-lg border border-line bg-bg/70 px-2 py-1">
        <Fact label="Публікації" value={String(listings)} strong />
        <Fact label="Термін дії" value={days ? durationLabel(days) : 'не обмежений'} />
        <Fact label="VIP-розміщення" value={vip ? String(vip) : 'не входять'} />
        <Fact label="ТОП-розміщення" value={top ? String(top) : 'не входять'} />
        <Fact
          label="Ціна публікації"
          value={perListing ? `≈ ${hryvnia(perListing)}` : '—'}
          accent={bestValue}
        />
      </dl>

      {bestValue && (
        <p className="mt-1 font-sans text-[9px] font-bold uppercase leading-tight tracking-[0.1em] text-primary">
          Найнижча ціна публікації
        </p>
      )}

      {/* The owner's own words — what else the package includes. The quota is
          already a number in the table above, so a line that only repeats it is
          dropped (see featureLinesFor). */}
      {features.length > 0 && (
        <ul className="mt-2 space-y-0.5">
          {features.map((line) => (
            <li
              key={line}
              className="flex items-start gap-1.5 font-sans text-[10.5px] leading-snug text-text-muted"
            >
              <Check />
              <span>{line}</span>
            </li>
          ))}
        </ul>
      )}

      {/* Action — always on the bottom edge of the card */}
      <div className="mt-auto pt-3">
        {hasInvoice && (
          <p className="mb-1 flex items-center gap-1 font-sans text-[9px] font-bold uppercase tracking-[0.1em] text-primary">
            <span aria-hidden="true" className="h-1 w-1 rounded-full bg-primary" />
            Рахунок уже створено
          </p>
        )}
        <button
          type="button"
          onClick={() => onBuy?.(plan)}
          disabled={busy || disabled}
          aria-busy={busy || undefined}
          aria-label={
            busy
              ? `Створюємо рахунок за пакет ${plan.name}`
              : `${label}: пакет ${plan.name}, ${planPriceLabel(plan)}`
          }
          className={`inline-flex w-full items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 font-sans text-[12px] font-bold transition-all duration-200 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 ${
            plan.isPopular
              ? 'bg-primary text-white hover:brightness-110'
              : 'border border-primary/45 bg-surface text-primary hover:bg-primary hover:text-white'
          }`}
        >
          {busy && (
            <span
              aria-hidden="true"
              className="h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent"
            />
          )}
          {label}
          {!busy && (
            <svg
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M5 12h14" />
              <path d="M13 6l6 6-6 6" />
            </svg>
          )}
        </button>
      </div>
    </article>
  )
}
