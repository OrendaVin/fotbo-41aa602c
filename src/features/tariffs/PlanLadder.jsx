import { Link } from 'react-router-dom'
import { listingsLabel } from '../../lib/tariffs.js'
import { PageColumn, PageHead } from '../../components/layout/PageShell.jsx'
import PlanCard from './PlanCard.jsx'

// The ladder of packages — the part of the page that actually sells.
//
// The free allowance is NOT a card in the row: it cannot be bought, so putting
// it among the price cards only made the row crowded (five narrow columns) and
// made the four packages look smaller than they are. It is printed above them
// as one thin band with its own link, and the four paid packages — START,
// STANDARD, BUSINESS, PREMIUM — stand in one row of four equal-height cards on
// a desktop, two on a tablet and one on a phone.
//
// The band sits in the SAME capped column as every other section of the page
// (`PageColumn`, 1240px), so the four cards never stretch across a 2560px
// monitor: on a wide screen the price list stays a document, not a billboard.
//
// Equal height comes from `items-stretch` + `h-full` inside the card, so a
// package with four feature lines does not leave its neighbours hanging; the
// buy button always sits on the bottom edge of every card in the row.
//
// The most economical package (the lowest price of one publication) is marked
// on its own card — that is the comparison a seller actually makes, and it
// saves him having to divide prices in his head.

const gridFor = (count) => {
  if (count >= 4) return 'sm:grid-cols-2 lg:grid-cols-4'
  if (count === 3) return 'sm:grid-cols-2 lg:grid-cols-3'
  return 'sm:grid-cols-2'
}

const NO_OPEN_INVOICES = new Set()

/** The card that gives the most publications for the money, or '' if none. */
function bestValueId(plans) {
  let best = null
  let bestPrice = Infinity
  for (const plan of plans) {
    const price = Math.max(0, Number(plan.price) || 0)
    const listings = Math.max(0, Number(plan.listings) || 0)
    if (price <= 0 || listings <= 0) continue
    const perListing = price / listings
    if (perListing < bestPrice) {
      bestPrice = perListing
      best = plan.id
    }
  }
  // Only worth pointing at when there is something to compare it with.
  return plans.filter((plan) => Number(plan.price) > 0).length > 1 ? best || '' : ''
}

function GiftIcon() {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="shrink-0"
    >
      <path d="M20 12v9H4v-9" />
      <path d="M2 7h20v5H2z" />
      <path d="M12 21V7" />
      <path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z" />
      <path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z" />
    </svg>
  )
}

export default function PlanLadder({
  plans = [],
  loading = false,
  currentPlanId = '',
  buyingId = '',
  guest = false,
  error = '',
  freeHref = '/seller/register',
  freeListings = 0,
  freeRemaining = null,
  openPlanIds = NO_OPEN_INVOICES,
  onBuy,
}) {
  const paidPlans = plans.filter((plan) => Number(plan.price) > 0)
  const freePlan = plans.find((plan) => Number(plan.price) <= 0) || null
  const freeCount = Math.max(
    0,
    Math.round(Number(freePlan ? freePlan.listings : freeListings) || 0),
  )
  const bestId = bestValueId(paidPlans)

  // A signed-in seller reads his own allowance instead of the general promise:
  // «залишилось 1 із 2» is the sentence that tells him whether the next listing
  // needs a package. Guests and the loading state keep the generic wording.
  const allowanceLabel =
    freeRemaining === null ? null : freeRemaining > 0 ? 'залишилось' : 'використано'

  return (
    <section id="plans" className="scroll-mt-24 bg-bg">
      <PageColumn className="py-5 sm:py-6">
        <PageHead
          kicker="Пакети публікацій"
          kickerClassName="text-primary"
          title="Пакет додає публікації та просування"
          titleAs="h2"
          lead="Виберіть пакет і натисніть «Купити» — рахунок відкриється одразу, з уже порахованою сумою, призначенням платежу й реквізитами."
          leadClassName="max-w-lg"
        />

        {/* ── The free allowance: one band, not a card in the row ────────── */}
        {freeCount > 0 && (
          <div className="mt-3 flex flex-col gap-2 rounded-xl border border-primary/30 bg-primary/5 px-3 py-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 font-sans text-[9.5px] font-bold uppercase tracking-[0.16em] text-primary">
                <GiftIcon />
                Безкоштовний старт
              </p>
              <p className="mt-0.5 font-sans text-[11.5px] leading-snug text-text">
                <span className="font-bold">{listingsLabel(freeCount)}</span> кожному акаунту — без
                оплати й без картки.{' '}
                {allowanceLabel ? (
                  <span className="font-semibold text-primary">
                    У вас {allowanceLabel}{' '}
                    {freeRemaining > 0 ? `${freeRemaining} із ${freeCount}` : `всі ${freeCount}`}.
                  </span>
                ) : (
                  <span className="text-text-muted">
                    Пакет потрібен із наступної публікації; ліміт не відновлюється після видалення
                    оголошення.
                  </span>
                )}
              </p>
            </div>
            <Link
              to={freeHref}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-primary/45 bg-surface px-3 py-1.5 font-sans text-[11.5px] font-bold text-primary transition-all duration-200 hover:bg-primary hover:text-white active:scale-[0.98]"
            >
              Подати оголошення
              <svg
                width="11"
                height="11"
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
            </Link>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-lg border border-sold/30 bg-sold/5 px-3 py-2"
          >
            <p className="font-sans text-[12px] font-semibold text-sold">{error}</p>
          </div>
        )}

        {/* ── The four paid packages, one row of equal-height cards ──────── */}
        <div className={`mt-2.5 grid items-stretch gap-3 ${gridFor(paidPlans.length)}`}>
          {loading
            ? [0, 1, 2, 3].map((key) => (
                <div
                  key={key}
                  className="flex h-full flex-col rounded-xl border border-line bg-surface p-3.5"
                >
                  <div className="h-3.5 w-1/2 animate-pulse rounded bg-black/5" />
                  <div className="mt-3 h-6 w-2/3 animate-pulse rounded bg-black/5" />
                  <div className="mt-2 h-20 w-full animate-pulse rounded-lg bg-black/5" />
                  <div className="mt-2 space-y-1.5">
                    <div className="h-2.5 w-full animate-pulse rounded bg-black/5" />
                    <div className="h-2.5 w-5/6 animate-pulse rounded bg-black/5" />
                  </div>
                  <div className="mt-auto pt-3">
                    <div className="h-8 w-full animate-pulse rounded-lg bg-black/5" />
                  </div>
                </div>
              ))
            : paidPlans.map((plan) => (
                /* While one invoice is being created, every other button is
                   locked as well: two packages must never be opened by a second
                   click on a slow connection. */
                <PlanCard
                  key={plan.id}
                  plan={plan}
                  bestValue={String(plan.id) === String(bestId)}
                  current={String(plan.id) === String(currentPlanId)}
                  guest={guest}
                  hasInvoice={openPlanIds.has(String(plan.id))}
                  busy={String(plan.id) === String(buyingId)}
                  disabled={Boolean(buyingId) && String(plan.id) !== String(buyingId)}
                  onBuy={onBuy}
                />
              ))}
        </div>

        {!loading && paidPlans.length === 0 && (
          <p className="mt-3 rounded-lg border border-dashed border-line bg-surface px-4 py-5 text-center font-sans text-[12.5px] text-text-muted">
            Пакети тимчасово недоступні — власник сайту їх редагує. Безкоштовні публікації
            працюють як звичайно.
          </p>
        )}

        {/* The step between the press and the invoice. It is announced to a
            screen reader as well, because the card's own label changes for a
            moment and a blind buyer would otherwise hear nothing at all. */}
        <p
          aria-live="polite"
          className={`font-sans text-[11px] leading-relaxed text-text-muted ${
            buyingId ? 'mt-2' : 'sr-only'
          }`}
        >
          {buyingId
            ? 'Створюємо рахунок — за секунду відкриється сторінка оплати з сумою й реквізитами.'
            : ''}
        </p>

        <p className="mt-2.5 font-sans text-[11px] leading-relaxed text-text-muted">
          Ціни разові, без підписки й автоматичних списань. Тариф активується після того, як
          власник підтвердить оплату; термін дії починається з дня активації. Публікації, VIP- і
          ТОП-розміщення зараховуються на акаунт і витрачаються в кабінеті — на ті оголошення, які
          ви оберете самі.
        </p>
      </PageColumn>
    </section>
  )
}
