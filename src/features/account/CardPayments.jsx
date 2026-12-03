import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  paymentKind,
  paymentStatus,
  isOpenPayment,
  paymentDate,
} from '../../lib/payments.js'
import { money } from '../../lib/wallet.js'
import { copyText, groupCardNumber } from '../../lib/clipboard.js'

// «Оплати карткою» — the purchases the balance could not cover.
//
// When the balance is empty or short, an order or a promotion is paid by a
// transfer to the shop's card. That transfer cannot confirm itself: the buyer
// sends the money, says «Я переказав(ла)», and the owner checks the bank. This
// list is what makes that wait visible — the buyer always sees where the money
// has to go, what to write in the comment, and at which step the payment is.
//
// It reads the same rows the checkout and the promotion sheet create, so a
// payment started anywhere on the site shows up here at once.

const TONE_CLASSES = {
  new: 'border-primary/30 bg-primary/10 text-primary',
  progress: 'border-secondary/30 bg-secondary/10 text-secondary',
  done: 'border-buy/30 bg-buy/10 text-buy',
  danger: 'border-sold/30 bg-sold/10 text-sold',
  muted: 'border-line bg-bg text-text-muted',
}

/** The little stroke icon of each kind of payment. */
const KIND_ICONS = {
  order: ['M3 9l1.6-5h14.8L21 9', 'M4 9v11h16V9', 'M9 20v-6h6v6'],
  promotion: ['M12 19V5', 'M5 12l7-7 7 7'],
  topup: ['M3 6h18a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1z', 'M2 10h20'],
}

function KindIcon({ kind }) {
  return (
    <svg
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {(KIND_ICONS[kind] || KIND_ICONS.order).map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  )
}

function StatusChip({ status }) {
  const meta = paymentStatus(status)
  return (
    <span
      className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full border px-2.5 py-1 font-sans text-[11px] font-bold ${
        TONE_CLASSES[meta.tone] || TONE_CLASSES.muted
      }`}
    >
      {meta.label}
    </span>
  )
}

export default function CardPayments({ payments = [], loading = false, onClaim, onCancel }) {
  const [busyId, setBusyId] = useState('')
  const [error, setError] = useState('')
  const [copied, setCopied] = useState('')

  async function copy(field, text) {
    const ok = await copyText(text)
    if (!ok) return
    setCopied(field)
    setTimeout(() => setCopied(''), 2500)
  }

  async function run(id, action) {
    setBusyId(id)
    setError('')
    try {
      await action(id)
    } catch (err) {
      setError(err?.message || 'Не вдалося оновити платіж')
    } finally {
      setBusyId('')
    }
  }

  if (loading && !payments.length) {
    return (
      <div className="rounded-2xl border border-line bg-surface p-6 shadow-lg shadow-primary/5 sm:p-8">
        <div className="h-5 w-40 animate-pulse rounded bg-bg" />
        <div className="mt-4 h-16 animate-pulse rounded-xl bg-bg" />
      </div>
    )
  }

  // Nothing to show until a purchase actually falls back to a card — the
  // section stays out of the way of a visitor who pays from the balance.
  if (!payments.length) return null

  const open = payments.filter(isOpenPayment)

  return (
    <div className="rounded-2xl border border-line bg-surface p-6 shadow-lg shadow-primary/5 sm:p-8">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-serif text-xl font-extrabold text-text sm:text-2xl">Оплати карткою</h2>
        <p className="font-sans text-[12px] font-semibold text-text-muted">
          {open.length > 0
            ? `${open.length} у роботі · ${payments.length} усього`
            : `${payments.length} платежів`}
        </p>
      </div>
      <p className="mt-1.5 font-sans text-[13px] leading-relaxed text-text-muted">
        Коли на балансі не вистачає грошей, замовлення чи реклама оплачується переказом на
        картку. Тут видно, куди переказати, який код вписати в коментар і на якому кроці платіж.
      </p>

      {error && (
        <p className="mt-3 rounded-lg border border-sold/30 bg-sold/10 px-3 py-2 font-sans text-[12px] text-sold">
          {error}
        </p>
      )}

      <ul className="mt-4 space-y-2">
        {payments.map((payment) => {
          const meta = paymentStatus(payment.status)
          const kind = paymentKind(payment.kind)
          const busy = busyId === payment.id
          return (
            <li
              key={payment.id}
              className="rounded-xl border border-line bg-bg/60 px-4 py-3.5 transition-colors hover:border-primary/30"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-line bg-surface text-primary">
                      <KindIcon kind={payment.kind} />
                    </span>
                    <span className="font-sans text-base font-extrabold tabular-nums text-price">
                      {money(payment.amount)}
                    </span>
                    <StatusChip status={payment.status} />
                    <span className="rounded-md border border-line bg-surface px-1.5 py-0.5 font-sans text-[10px] font-bold tracking-[0.06em] text-text-muted">
                      {payment.code}
                    </span>
                  </div>

                  <p className="mt-1.5 font-sans text-[12px] font-semibold text-text">
                    {kind.label}
                    {payment.title ? ` · ${payment.title}` : ''}
                  </p>
                  <p className="mt-0.5 font-sans text-[12px] leading-relaxed text-text-muted">
                    {meta.hint}
                  </p>
                  <p className="mt-1 font-sans text-[11px] text-text-muted/80">
                    {paymentDate(payment.createdAt)}
                    {payment.adminNote ? ` · ${payment.adminNote}` : ''}
                  </p>

                  {/* The requisites stay reachable after a reload: a buyer who
                      closed the page still has to know where to send the money. */}
                  {payment.status === 'pending' && payment.cardNumber && (
                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-lg border border-line bg-surface px-2.5 py-2">
                      <span className="font-sans text-[11px] text-text-muted">Картка</span>
                      <span className="font-sans text-[12px] font-bold tabular-nums tracking-[0.06em] text-text">
                        {groupCardNumber(payment.cardNumber)}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          copy(`card-${payment.id}`, String(payment.cardNumber).replace(/\s+/g, ''))
                        }
                        className="rounded-md border border-line bg-bg px-2 py-0.5 font-sans text-[10px] font-bold text-text-muted transition-colors hover:border-primary/50 hover:text-primary"
                      >
                        {copied === `card-${payment.id}` ? 'Скопійовано' : 'Копіювати'}
                      </button>
                      <span className="font-sans text-[11px] text-text-muted">· код у коментар</span>
                      <span className="font-sans text-[12px] font-bold tracking-[0.06em] text-text">
                        {payment.code}
                      </span>
                      <button
                        type="button"
                        onClick={() => copy(`code-${payment.id}`, payment.code)}
                        className="rounded-md border border-line bg-bg px-2 py-0.5 font-sans text-[10px] font-bold text-text-muted transition-colors hover:border-primary/50 hover:text-primary"
                      >
                        {copied === `code-${payment.id}` ? 'Скопійовано' : 'Копіювати'}
                      </button>
                    </div>
                  )}
                </div>

                {isOpenPayment(payment) && (
                  <div className="flex shrink-0 flex-wrap gap-1.5">
                    {payment.status === 'pending' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => run(payment.id, onClaim)}
                        className="rounded-lg bg-buy px-3 py-1.5 font-sans text-[12px] font-bold text-white transition hover:bg-buy-dark disabled:opacity-50"
                      >
                        {busy ? '…' : 'Я переказав(ла)'}
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => run(payment.id, onCancel)}
                      className="rounded-lg border border-line bg-surface px-3 py-1.5 font-sans text-[12px] font-semibold text-text-muted transition-colors hover:border-sold/40 hover:text-sold disabled:opacity-50"
                    >
                      Скасувати
                    </button>
                  </div>
                )}
              </div>
            </li>
          )
        })}
      </ul>

      <p className="mt-3 font-sans text-[11px] leading-relaxed text-text-muted">
        Оплата підтверджується вручну — щойно ми побачимо переказ, замовлення піде в роботу, а
        реклама увімкнеться.{' '}
        <Link to="/account?tab=promotions" className="font-semibold text-primary hover:underline">
          Мої рекламні об’явлення
        </Link>
      </p>
    </div>
  )
}
