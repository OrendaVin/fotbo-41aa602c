import { useEffect, useState } from 'react'
import { copyText } from '../../lib/clipboard.js'

// «Скопіювати» — one value a buyer has to retype into their bank app.
//
// A card number, an amount, a reference code: anything that is copied by hand
// gets this row. The label sits ABOVE the value in small brass capitals (the
// receipt's own field label), the value is large and tabular so two similar
// numbers never blur together, and the copy button says «Скопійовано» only
// when the browser really put the text in the clipboard.
//
// Shared by the payment screens; it holds no business logic, so any place that
// shows a requisites row can use it.

export default function CopyField({
  label,
  value,
  display,
  hint = '',
  mono = true,
  // `variant="row"` is the dense form used INSIDE a requisites panel (the
  // invoice), where four bordered cards would each carry their own frame and
  // waste half the column. The default `"card"` is the stand-alone field.
  variant = 'card',
  className = '',
}) {
  const [copied, setCopied] = useState(false)

  // The confirmation is a moment, not a state: it returns to «Копіювати».
  useEffect(() => {
    if (!copied) return undefined
    const timer = setTimeout(() => setCopied(false), 2200)
    return () => clearTimeout(timer)
  }, [copied])

  const shown = display || value
  if (!shown) return null

  async function copy() {
    const ok = await copyText(value)
    if (ok) setCopied(true)
  }

  const copyButton = (
    <button
      type="button"
      onClick={copy}
      aria-label={`Копіювати: ${label}`}
      className={
        variant === 'row'
          ? `shrink-0 rounded-md border px-2.5 py-1.5 font-sans text-[10.5px] font-bold transition-colors duration-200 ${
              copied
                ? 'border-buy/40 bg-buy/10 text-buy'
                : 'border-line bg-surface text-text-muted hover:border-primary/50 hover:text-primary'
            }`
          : `shrink-0 rounded-lg border px-2.5 py-1.5 font-sans text-[11px] font-bold transition-colors duration-200 ${
              copied
                ? 'border-buy/40 bg-buy/10 text-buy'
                : 'border-line bg-bg text-text-muted hover:border-primary/50 hover:text-primary'
            }`
      }
    >
      {copied ? 'Скопійовано' : 'Копіювати'}
    </button>
  )

  // ── The dense row ────────────────────────────────────────────────────────
  // One line per requisite inside a panel that already has a frame: a small
  // brass label above a 13px value, the copy button on the right. The value
  // wraps (`break-words`) so a 29-character IBAN can never push the column.
  if (variant === 'row') {
    return (
      <div
        className={`flex items-center justify-between gap-2 rounded-lg border border-line bg-bg/60 px-2.5 py-1.5 ${className}`}
      >
        <div className="min-w-0">
          <p className="font-sans text-[9.5px] font-bold uppercase tracking-[0.14em] text-primary">
            {label}
          </p>
          <p
            className={`mt-0.5 min-w-0 break-words font-sans text-[13px] font-extrabold leading-tight text-text ${
              mono ? 'font-mono tabular-nums tracking-[0.01em]' : ''
            }`}
          >
            {shown}
          </p>
          {hint ? (
            <p className="mt-0.5 font-sans text-[10px] leading-snug text-text-muted">{hint}</p>
          ) : null}
        </div>
        {copyButton}
      </div>
    )
  }

  return (
    <div className={`rounded-xl border border-line bg-surface px-4 py-3 ${className}`}>
      <p className="font-sans text-[10px] font-bold uppercase tracking-[0.16em] text-primary">
        {label}
      </p>

      <div className="mt-1.5 flex items-center justify-between gap-3">
        <p
          className={`min-w-0 break-words font-sans text-[15px] font-extrabold leading-tight text-text sm:text-[17px] ${
            mono ? 'font-mono tabular-nums tracking-[0.02em]' : ''
          }`}
        >
          {shown}
        </p>

        {copyButton}
      </div>

      {hint ? (
        <p className="mt-1 font-sans text-[11px] leading-snug text-text-muted">{hint}</p>
      ) : null}
    </div>
  )
}
