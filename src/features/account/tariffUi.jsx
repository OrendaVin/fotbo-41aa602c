// The small pieces the tariff screens of the cabinet share: the «sheet» a block
// sits on, the status pills, the used-of-total meter, the figures and the
// heading of a block.
//
// Every one of them PRINTS what the server returned — the cabinet never decides
// that an order is paid or that a package has run out, it only draws the state
// it was given. That is why the pills read their colours from the shared
// vocabulary in src/lib/orderStatus.js and src/lib/tariffs.js instead of
// comparing status strings here.
//
// The look is the same as the invoice and the price list: a white sheet with a
// hairline border and a 12px radius, a head band separated by a line, and dense
// 11–13px type inside. A number is always set in Onest with `tabular-nums`,
// so a column of amounts lines up like a printed account.

import { formatDateUk, formatDateTimeUk } from '../../lib/format.js'
import { orderStatusLabel, statusBadgeClass, statusDotClass } from '../../lib/orderStatus.js'
import {
  hryvnia,
  plural,
  subscriptionStatusLabel,
  subscriptionStatusTone,
} from '../../lib/tariffs.js'

const SUBSCRIPTION_BADGE = {
  success: 'border-buy/30 bg-buy/10 text-buy',
  warning: 'border-primary/35 bg-primary/10 text-primary',
  danger: 'border-sold/30 bg-sold/10 text-sold',
  muted: 'border-line bg-bg text-text-muted',
}

const SUBSCRIPTION_DOT = {
  success: 'bg-buy',
  warning: 'bg-primary',
  danger: 'bg-sold',
  muted: 'bg-text-muted/50',
}

/** «Очікує оплату» / «Оплачено» — the state of one order. */
export function OrderPill({ status }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-[3px] font-sans text-[10.5px] font-bold ${statusBadgeClass(status)}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${statusDotClass(status)}`} aria-hidden="true" />
      {orderStatusLabel(status)}
    </span>
  )
}

/** «Активний» / «Завершився» — the state of the running package. */
export function SubscriptionPill({ status }) {
  const tone = subscriptionStatusTone(status)
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-[3px] font-sans text-[10.5px] font-bold ${SUBSCRIPTION_BADGE[tone] || SUBSCRIPTION_BADGE.muted}`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${SUBSCRIPTION_DOT[tone] || SUBSCRIPTION_DOT.muted}`}
        aria-hidden="true"
      />
      {subscriptionStatusLabel(status)}
    </span>
  )
}

/**
 * «12 із 20 використано» — a thin bar under a pair of numbers. `tone` picks the
 * colour: `buy` for what is being spent, `primary` for a package's term.
 */
export function Meter({ used = 0, total = 0, tone = 'buy', label = '', showPercent = true }) {
  const all = Math.max(0, Math.round(Number(total) || 0))
  const spent = Math.max(0, Math.round(Number(used) || 0))
  const percent = all > 0 ? Math.min(100, Math.round((spent / all) * 100)) : 0
  const fill = tone === 'primary' ? 'bg-primary' : tone === 'sold' ? 'bg-sold' : 'bg-buy'

  return (
    <div>
      {(label || showPercent) && (
        <div className="mb-1 flex items-center justify-between gap-2">
          {label && (
            <span className="font-sans text-[11px] font-semibold leading-snug text-text-muted">
              {label}
            </span>
          )}
          {showPercent && (
            <span className="font-sans text-[11px] font-bold tabular-nums text-text">
              {percent}%
            </span>
          )}
        </div>
      )}
      <div
        className="h-1.5 overflow-hidden rounded-full bg-bg"
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label || 'Використано'}
      >
        <div
          className={`h-full rounded-full ${fill} transition-all duration-500`}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  )
}

/**
 * One number of a package: «Публікації — 8», with a line under it that says
 * what the number is counted against. `tone="primary"` marks the figure a
 * reader came for (how many publications are left), `tone="buy"` a free one.
 */
export function Counter({ label, value, hint, strong = false, tone = 'primary' }) {
  const valueTone = strong
    ? tone === 'buy'
      ? 'text-buy'
      : tone === 'muted'
        ? 'text-text-muted'
        : 'text-primary'
    : 'text-text'

  return (
    <div className="min-w-0 rounded-lg border border-line bg-bg/60 px-2.5 py-1.5">
      <p className="font-sans text-[9px] font-bold uppercase leading-tight tracking-[0.1em] text-text-muted">
        {label}
      </p>
      <p
        className={`mt-0.5 truncate font-serif text-[15.5px] font-extrabold leading-none tabular-nums ${valueTone}`}
      >
        {value}
      </p>
      {hint && <p className="mt-0.5 truncate font-sans text-[10px] leading-snug text-text-muted">{hint}</p>}
    </div>
  )
}

/**
 * The dense row of counters a cabinet panel opens with: two per line on a
 * phone, three from `sm`, all of them on one line from `lg`. Kept in one place
 * so «Мій тариф", «Мої просування» and «Огляд» print their figures at exactly
 * the same size and rhythm.
 */
export function CounterGrid({ columns = 5, className = '', children }) {
  const cols =
    columns >= 5
      ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5'
      : columns === 4
        ? 'grid-cols-2 sm:grid-cols-4'
        : 'grid-cols-2 sm:grid-cols-3'
  return <div className={`grid gap-1.5 ${cols} ${className}`}>{children}</div>
}

/**
 * A hairline row of a datasheet: the label on the left, the value on the right.
 * This is the ordinary way the cabinet prints «Термін дії — 30 днів», and it is
 * never a paragraph: dense screens are read down a column.
 */
export function LedgerRow({ label, value, hint, tone = 'default', strong = false }) {
  const valueTone =
    tone === 'buy'
      ? 'text-buy'
      : tone === 'primary'
        ? 'text-primary'
        : tone === 'sold'
          ? 'text-sold'
          : 'text-text'

  return (
    <div className="flex items-baseline justify-between gap-3 py-[5px]">
      <dt className="min-w-0 font-sans text-[11.5px] leading-snug text-text-muted">
        {label}
        {hint && <span className="block text-[10.5px] leading-snug">{hint}</span>}
      </dt>
      <dd
        className={`shrink-0 text-right font-sans text-[11.5px] tabular-nums ${valueTone} ${
          strong ? 'font-extrabold' : 'font-bold'
        }`}
      >
        {value}
      </dd>
    </div>
  )
}

/** «1 290 ₴» — an amount with the ink and size of a price. */
export function Money({ value, className = 'text-[15px]' }) {
  return (
    <span
      className={`font-serif font-extrabold tabular-nums text-price ${className}`}
    >
      {hryvnia(value)}
    </span>
  )
}

/** The heading of one block inside a cabinet panel. */
export function SectionHead({ title, hint, action }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div className="min-w-0">
        <h3 className="font-sans text-[13px] font-extrabold leading-tight text-text">{title}</h3>
        {hint && (
          <p className="mt-0.5 font-sans text-[11.5px] leading-snug text-text-muted">{hint}</p>
        )}
      </div>
      {action}
    </div>
  )
}

/**
 * The sheet a cabinet block sits on — the same light «ledger» the invoice and
 * the price list use: white, a hairline border, a 12px radius, a head band
 * separated by a line and, optionally, a 3px gold rule in front of the title.
 *
 * `kicker` is the small caps label above the title («Активний пакет»); `footer`
 * is a band at the bottom edge for the actions of the block, so a button never
 * floats in the middle of the numbers.
 */
export function Sheet({
  kicker,
  title,
  hint,
  action,
  children,
  footer,
  goldRule = false,
  className = '',
  // `undefined` keeps the default inner padding; an explicit value (including
  // an empty string) replaces it — a list of hairline rows brings its own.
  bodyClassName,
}) {
  return (
    <section
      className={`overflow-hidden rounded-xl border border-line bg-surface ${className}`}
    >
      {(title || kicker || action) && (
        <header className="flex flex-wrap items-start justify-between gap-2 border-b border-line px-3.5 py-2.5 sm:px-4">
          <div className={`min-w-0 ${goldRule ? 'rule-gold' : ''}`}>
            {kicker && (
              <p className="font-sans text-[9.5px] font-bold uppercase tracking-[0.16em] text-text-muted">
                {kicker}
              </p>
            )}
            {title && (
              <h3 className="font-sans text-[13.5px] font-extrabold leading-tight text-text">
                {title}
              </h3>
            )}
            {hint && (
              <p className="mt-0.5 font-sans text-[11.5px] leading-snug text-text-muted">{hint}</p>
            )}
          </div>
          {action && <div className="flex shrink-0 items-center gap-1.5">{action}</div>}
        </header>
      )}
      <div className={bodyClassName === undefined ? 'px-3.5 py-3 sm:px-4' : bodyClassName}>
        {children}
      </div>
      {footer && (
        <footer className="flex flex-wrap items-center gap-2 border-t border-line bg-bg/50 px-3.5 py-2.5 sm:px-4">
          {footer}
        </footer>
      )}
    </section>
  )
}

/** «13.11.2026» — a date, or a dash when the row has none. */
export const dateLabel = (iso) => (iso ? formatDateUk(iso) : '—')

/** «13.11.2026, 14:20» — a date with the time, for a journal line. */
export const dateTimeLabel = (iso) => (iso ? formatDateTimeUk(iso) : '—')

/** One short line for what an order handed over: «20 публікацій · 30 днів». */
export function orderQuotaLine(order) {
  if (!order) return ''
  const publications = Math.max(0, Math.round(Number(order.publications) || 0))
  const days = Math.max(0, Math.round(Number(order.durationDays) || 0))
  const vip = Math.max(0, Math.round(Number(order.vipCount) || 0))
  const top = Math.max(0, Math.round(Number(order.topCount) || 0))

  const parts = []
  if (publications) {
    parts.push(`${publications} ${plural(publications, 'публікація', 'публікації', 'публікацій')}`)
  }
  if (days) parts.push(`${days} дн.`)
  if (vip) parts.push(`${vip} VIP`)
  if (top) parts.push(`${top} ТОП`)
  return parts.join(' · ')
}
