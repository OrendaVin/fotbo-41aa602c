import { Link } from 'react-router-dom'
import StatusChip from '../../components/ui/StatusChip.jsx'
import { canPay, payLabel, serviceTone, thumbOf, windowPhrase } from './accountAdsStatus.js'

// ── One advertising order as a ledger row ─────────────────────────────────
//
// The cabinet already reads like a printed account: hairline rules, micro-caps
// labels, tabular figures. So an order is a ROW here, not a poster — a fixed
// number gutter, a 56px thumbnail of what was advertised, the two states on the
// right and the amount under them, with the base price struck through when a
// promotion took something off.
//
// EVERY VALUE IS PRINTED, NEVER COMPUTED. The number, the term, both prices, the
// two states and the dates come from the server's derivation
// (src/lib/myAds.js); this card only decides where they sit on the line. That is
// why a reload can never show a state the site does not actually have.
//
// ON A PHONE the same markup stacks: the number and its pills on the first line,
// the thumbnail beside the title, and the amount with its two buttons in a full
// width band underneath. Nothing has a fixed width wider than the 288px a 320px
// screen has to spare, so the page never scrolls sideways.
export default function MyAdOrderCard({ order, onOpen }) {
  const thumb = thumbOf(order)
  const included = Boolean(order.includedInPlan)

  return (
    <article className="overflow-hidden rounded-xl border border-line bg-surface transition-colors duration-200 hover:border-primary/35">
      {/* ── Head band: the number, the day it was placed, its two states ── */}
      <header className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 border-b border-line px-3 py-1.5 sm:px-3.5">
        <p className="min-w-0 font-sans text-[10px] leading-snug text-text-muted">
          <span className="font-bold uppercase tracking-[0.12em]">№</span>{' '}
          <span className="font-sans text-[11.5px] font-extrabold tabular-nums text-text">
            {order.orderNumber}
          </span>
          {order.createdAtLabel && (
            <span className="hidden sm:inline"> · {order.createdAtLabel}</span>
          )}
        </p>

        <div className="flex flex-wrap items-center gap-1">
          <StatusChip tone={serviceTone(order.serviceType)}>{order.serviceShort}</StatusChip>
          <StatusChip tone={order.paymentTone} dot>
            {order.paymentLabel}
          </StatusChip>
          <StatusChip tone={order.placementTone}>{order.placementLabel}</StatusChip>
        </div>
      </header>

      {/* ── The row itself ── */}
      <div className="flex flex-wrap items-start gap-2.5 px-3 py-2.5 sm:flex-nowrap sm:gap-3 sm:px-3.5">
        {thumb ? (
          <div
            className={`shrink-0 overflow-hidden rounded-lg border border-line bg-bg ${
              thumb.wide ? 'h-14 w-20' : 'h-14 w-14'
            }`}
          >
            <img
              src={thumb.url}
              alt={thumb.alt}
              width={thumb.wide ? 80 : 56}
              height={56}
              loading="lazy"
              className="h-full w-full object-cover"
            />
          </div>
        ) : (
          <div
            aria-hidden="true"
            className="grid h-14 w-14 shrink-0 place-items-center rounded-lg border border-line bg-bg font-serif text-[16px] font-extrabold text-primary"
          >
            {order.serviceShort.slice(0, 2)}
          </div>
        )}

        <div className="min-w-0 flex-1">
          <h3 className="truncate font-sans text-[12.5px] font-extrabold leading-tight text-text">
            {order.serviceTitle}
          </h3>
          <p className="mt-0.5 truncate font-sans text-[11px] leading-snug text-text-muted">
            {order.listingName || (included ? order.planLabel : 'Рекламне розміщення')}
            {order.termLabel ? ` · ${order.termLabel}` : ''}
          </p>
          <p className="mt-1 font-sans text-[10.5px] leading-snug text-text-muted">
            {windowPhrase(order)}
          </p>
          {order.note && (
            <p className="mt-0.5 font-sans text-[10px] leading-snug text-text-muted/90">
              {order.note}
            </p>
          )}
        </div>

        {/* ── The money, then the two moves ── */}
        <div className="w-full shrink-0 space-y-1.5 sm:w-40">
          <div className="flex items-baseline justify-between gap-2 sm:block sm:text-right">
            <span className="font-sans text-[9.5px] font-bold uppercase tracking-[0.1em] text-text-muted sm:hidden">
              Разом
            </span>
            <div className="min-w-0">
              {order.hasDiscount && (
                <p className="font-sans text-[10px] font-semibold tabular-nums text-text-muted line-through">
                  {order.basePriceLabel}
                </p>
              )}
              {included ? (
                <p className="font-sans text-[11px] font-bold leading-tight text-buy">
                  {order.planLabel || 'У складі пакета'}
                </p>
              ) : (
                <p className="font-serif text-[15px] font-extrabold leading-none tabular-nums text-price">
                  {order.totalAmountLabel}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onOpen(order)}
              className="flex-1 rounded-lg border border-line bg-surface px-2 py-1.5 font-sans text-[11px] font-bold text-text transition-colors duration-200 hover:border-primary/50 hover:text-primary"
            >
              Деталі
            </button>
            {canPay(order) && (
              <Link
                to={order.payPath}
                className="flex-1 rounded-lg bg-primary px-2 py-1.5 text-center font-sans text-[11px] font-bold text-white transition-all duration-200 hover:brightness-110 active:scale-[0.98]"
              >
                {payLabel(order)}
              </Link>
            )}
          </div>
        </div>
      </div>
    </article>
  )
}
