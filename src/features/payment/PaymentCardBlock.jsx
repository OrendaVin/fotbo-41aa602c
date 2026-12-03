import { useEffect, useState } from 'react'
import { copyText, groupCardNumber } from '../../lib/clipboard.js'

// The card the buyer has to pay to — the loudest object on the payment page.
//
// It is drawn as a real bank card: a deep ink panel with the site's green
// accent as a top bar, a brass sheen in the corner, a chip, the number set
// large in tabular digits with wide letter-spacing, and the recipient in small
// uppercase tracking. The green button copies the number WITHOUT spaces, which
// is what a banking app expects when it is pasted into the card field.
//
// Every word here comes from the checkout settings the owner edits in the admin
// panel («Оформлення замовлення» → «Оплата карткою»).
export default function PaymentCardBlock({ settings }) {
  const [copied, setCopied] = useState(false)
  const [failed, setFailed] = useState(false)

  const display = groupCardNumber(settings.paymentCardNumber)
  const plain = String(settings.paymentCardNumber || '').replace(/\s+/g, '')

  // The confirmation label lives for a moment, then the button returns to its
  // normal state — a permanent «скопійовано» would read as a stuck button.
  useEffect(() => {
    if (!copied && !failed) return undefined
    const timer = setTimeout(() => {
      setCopied(false)
      setFailed(false)
    }, 2400)
    return () => clearTimeout(timer)
  }, [copied, failed])

  async function onCopy() {
    const ok = await copyText(plain)
    setCopied(ok)
    setFailed(!ok)
  }

  return (
    <div className="relative overflow-hidden rounded-2xl bg-dark text-white shadow-lift shadow-dark/25">
      {/* Green accent bar — the same green as the «Купити» button */}
      <div className="h-1.5 w-full bg-buy" />

      {/* Brass sheen, so the panel reads as a card and not as a dark box */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-primary/25 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-28 -left-16 h-56 w-56 rounded-full bg-secondary/20 blur-3xl"
      />

      <div className="relative p-6 sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <p className="font-sans text-[10px] font-bold uppercase tracking-[0.28em] text-brass-light">
            {settings.paymentCardLabel}
          </p>

          {/* Chip */}
          <span
            aria-hidden="true"
            className="grid h-8 w-11 shrink-0 place-items-center rounded-md bg-gradient-to-br from-brass-light to-primary shadow-inner"
          >
            <span className="h-4 w-7 rounded-sm border border-dark/25" />
          </span>
        </div>

        <p className="mt-6 break-words font-mono text-[clamp(1.3rem,5.4vw,2.5rem)] font-semibold leading-none tracking-[0.12em] tabular-nums text-white">
          {display}
        </p>

        <div className="mt-7 flex flex-wrap items-end justify-between gap-4 border-t border-white/10 pt-5">
          <div className="min-w-0">
            <p className="font-sans text-[10px] font-bold uppercase tracking-[0.24em] text-white/40">
              {settings.paymentCardHolderLabel}
            </p>
            <p className="mt-1 truncate font-serif text-lg font-bold text-white">
              {settings.paymentCardHolder}
            </p>
          </div>

          <button
            type="button"
            onClick={onCopy}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 font-sans text-sm font-bold text-white transition-all active:scale-[0.98] ${
              copied ? 'bg-buy-dark' : 'bg-buy hover:bg-buy-dark'
            }`}
          >
            {copied ? (
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <polyline points="20 6 9 17 4 12" />
              </svg>
            ) : (
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect x="9" y="9" width="12" height="12" rx="2" />
                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
              </svg>
            )}
            {copied ? settings.paymentCopiedLabel : settings.paymentCopyLabel}
          </button>
        </div>

        {/* Screen-reader feedback for the copy action */}
        <p aria-live="polite" className="sr-only">
          {copied ? settings.paymentCopiedLabel : ''}
        </p>
        {failed ? (
          <p className="mt-3 font-sans text-xs text-white/60">
            Не вдалося скопіювати автоматично — виділіть номер і скопіюйте вручну.
          </p>
        ) : null}
      </div>
    </div>
  )
}
