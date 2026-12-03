import { useEffect, useState } from 'react'
import CopyField from '../../components/ui/CopyField.jsx'
import { copyText } from '../../lib/clipboard.js'
import { formatDateTimeUk } from '../../lib/format.js'
import {
  entitlementRows,
  hryvnia,
  paymentPurposeFor,
  placementsLabel,
} from '../../lib/tariffs.js'
import { orderNumberLabel } from '../../lib/orderStatus.js'

// «Інформація про замовлення» — the left half of the invoice.
//
// It prints the order the SERVER built: the number, the buyer, the package and
// exactly what that package hands over — publications, term, VIP and ТОП
// placements, priority. Every number here comes from `order`, never from the
// coming page: the buyer must be able to see what they are paying for and no
// script of theirs can change it.
//
// The total is the loudest thing on the slip, and the payment purpose sits right
// under it with its own copy button. What the order is DOING right now (waiting,
// on review, refused, paid) is said once — by the page, above the columns — so a
// buyer never reads the same sentence twice on one screen.

function SectionHead({ children }) {
  return (
    <p className="font-sans text-[9.5px] font-bold uppercase tracking-[0.18em] text-primary">
      {children}
    </p>
  )
}

/**
 * One ruled line of the slip: label, a dotted leader and the value.
 *
 * The leader is what makes a column of details read as a printed receipt
 * instead of a table of two columns that happen to be far apart — and on a
 * phone it is the only thing that keeps the eye on the right row. The value
 * wraps (`break-words`), so an e-mail or a long plan name never pushes the
 * panel sideways.
 */
function Row({ label, value, strong = false }) {
  return (
    <div className="flex items-baseline gap-2 py-1.5">
      <dt className="shrink-0 font-sans text-[12px] leading-snug text-text-muted">{label}</dt>
      <span
        aria-hidden="true"
        className="mx-0.5 mb-1 min-w-3 flex-1 border-b border-dotted border-line"
      />
      <dd
        className={`min-w-0 max-w-[62%] break-words text-right font-sans text-[12.5px] leading-snug ${
          strong ? 'font-extrabold text-text' : 'font-bold text-text'
        }`}
      >
        {value}
      </dd>
    </div>
  )
}

export default function TariffInvoicePanel({ order, brand = 'Market', buyerName = '', className = '' }) {
  // The exact sum is one tap away from the bank app: retyping «599» by hand is
  // how a transfer arrives as «599,00» — or as 59 — and never gets matched.
  const [amountCopied, setAmountCopied] = useState(false)
  useEffect(() => {
    if (!amountCopied) return undefined
    const timer = setTimeout(() => setAmountCopied(false), 2200)
    return () => clearTimeout(timer)
  }, [amountCopied])

  if (!order) return null

  // The name printed on the slip: the one the server froze into the order, and
  // only when it is empty the signed-in account's own name. An invoice with no
  // buyer on it reads like a stranger's bill.
  const buyer = String(order.userName || buyerName || '').trim() || 'Ваш акаунт'

  const amount = Number(order.price) || 0
  const purpose =
    String(order.paymentPurpose || '').trim() ||
    paymentPurposeFor({ planName: order.planName, number: order.number, brand })
  const rows = entitlementRows(order)
  const features = Array.isArray(order.features) ? order.features : []
  const vip = Number(order.vipCount) || 0
  const top = Number(order.topCount) || 0

  // A closed order must not talk about a transfer any more: «До сплати» and a
  // copyable payment purpose on a PAID invoice would invite a second transfer
  // of money the buyer has already sent.
  const status = String(order.status || '')
  const paid = status === 'paid'
  const cancelled = status === 'cancelled'
  const payable = !paid && !cancelled
  const amountLabel = paid ? 'Сплачено' : cancelled ? 'Сума замовлення' : 'До сплати'

  async function copyAmount() {
    const ok = await copyText(String(Math.max(0, Math.round(amount))))
    if (ok) setAmountCopied(true)
  }

  const timeline = [
    { label: 'Створено', value: order.createdAt },
    { label: 'Квитанцію надіслано', value: order.receiptSentAt },
    { label: 'Оплату підтверджено', value: order.paidAt },
  ].filter((row) => Boolean(row.value))

  return (
    <section
      className={`overflow-hidden rounded-xl border border-line bg-surface card-lit ${className}`}
    >
      <header className="border-b border-line px-3.5 py-2.5">
        <div className="min-w-0">
          <p className="font-sans text-[9.5px] font-bold uppercase tracking-[0.18em] text-text-muted">
            Замовлення {orderNumberLabel(order)}
          </p>
          <h2 className="mt-0.5 font-serif text-[19px] font-semibold uppercase leading-none tracking-[0.05em] text-text">
            {order.planName}
          </h2>
        </div>
      </header>

      <div className="p-3 sm:p-3.5">
        {/* ── The money, first ─────────────────────────────────────────
            The buyer opens the invoice to learn two things: how much and with
            which line in the comment. Both sit at the very top of the summary,
            so on a phone the amount is on the first screen instead of below
            seven rows of details. */}
        <div
          className={`rule-gold rounded-lg border border-line py-2.5 pr-3 ${
            paid ? 'bg-buy/[0.06]' : 'bg-bg/70'
          }`}
        >
          <div className="flex items-end justify-between gap-3">
            <p className="font-sans text-[9.5px] font-bold uppercase tracking-[0.16em] text-text-muted">
              {amountLabel}
            </p>
            <p
              className={`font-serif text-[26px] font-semibold leading-none tabular-nums ${
                paid ? 'text-buy' : 'text-price'
              }`}
            >
              {hryvnia(amount)}
            </p>
          </div>
          <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1.5">
            <p className="font-sans text-[11px] leading-snug text-text-muted">
              {vip + top > 0 ? placementsLabel(order) : ''}
            </p>
            {payable && amount > 0 ? (
              <button
                type="button"
                onClick={copyAmount}
                className={`rounded-lg border px-2.5 py-1.5 font-sans text-[10.5px] font-bold transition-colors duration-200 ${
                  amountCopied
                    ? 'border-buy/40 bg-buy/10 text-buy'
                    : 'border-line bg-surface text-text-muted hover:border-primary/50 hover:text-primary'
                }`}
              >
                {amountCopied ? 'Суму скопійовано' : 'Скопіювати суму'}
              </button>
            ) : null}
          </div>
        </div>

        {/* ── The line the buyer writes in the transfer ─────────────────
            Copyable only while the invoice expects money — see the note above.
            Same dense row as the requisites, so the purpose and the card it is
            paid to read as two lines of ONE slip. */}
        <div className="mt-1.5">
          {payable ? (
            <CopyField
              variant="row"
              label="Призначення платежу"
              value={purpose}
              mono={false}
              hint="Вкажіть цей рядок у коментарі до переказу — за ним адміністратор знайде оплату."
            />
          ) : (
            <div className="rounded-lg border border-line bg-bg/60 px-2.5 py-1.5">
              <p className="font-sans text-[9.5px] font-bold uppercase tracking-[0.14em] text-primary">
                Призначення платежу
              </p>
              <p className="mt-0.5 break-words font-sans text-[12px] leading-snug text-text">
                {purpose}
              </p>
            </div>
          )}
        </div>

        <dl className="mt-3 divide-y divide-line border-t border-line">
          <Row label="Покупець" value={buyer} />
          <Row label="Тариф" value={order.planName} strong />
          {rows.map((row) => (
            <Row key={row.label} label={row.label} value={row.value} />
          ))}
        </dl>

        {features.length ? (
          <div className="mt-3">
            <SectionHead>Що входить у пакет</SectionHead>
            <ul className="mt-1.5 space-y-1">
              {features.map((line) => (
                <li
                  key={line}
                  className="flex items-start gap-1.5 font-sans text-[12px] leading-snug text-text-muted"
                >
                  <svg
                    width={11}
                    height={11}
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="mt-1 shrink-0 text-buy"
                    aria-hidden="true"
                  >
                    <path d="M20 6L9 17l-5-5" />
                  </svg>
                  <span className="min-w-0 break-words">{line}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {timeline.length ? (
          <dl className="mt-3 border-t border-line pt-2">
            {timeline.map((row) => (
              <Row key={row.label} label={row.label} value={formatDateTimeUk(row.value)} />
            ))}
          </dl>
        ) : null}
      </div>
    </section>
  )
}
