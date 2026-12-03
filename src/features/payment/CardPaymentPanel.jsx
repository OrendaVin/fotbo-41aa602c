import { useEffect, useRef, useState } from 'react'
import { copyText, groupCardNumber } from '../../lib/clipboard.js'
import { money, paymentStatus } from '../../lib/payments.js'
import { RECEIPT_ACCEPT, RECEIPT_MAX_LABEL, receiptFileCheck } from '../../lib/orderStatus.js'
import { uploadPaymentReceipt } from '../../services/paymentsApi.js'

// «Переказ на картку» — the panel a buyer sees when the balance cannot cover a
// purchase.
//
// It is the same object in the checkout and in the promotion sheet, so the two
// can never show a different card, a different amount or a different code. It
// carries the three things a transfer needs — the card, the exact sum and the
// reference code for the payment comment — and one green button that says «Я
// переказав(ла)».
//
// Pressing that button does NOT pay anything: it moves the payment into the
// owner's queue, and the owner checks the bank and confirms. The panel says so
// in plain words, because a buyer who thinks the money is already gone will not
// understand why the order is still waiting.

/** One line of the requisites: a value, a copy button and a label.
 *  A wide row — the value and the button on the left, the label on the right —
 *  so the panel stays short instead of growing into a tall stack of boxes. */
function CopyRow({ label, value, display, copied, onCopy, mono = true }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface px-4 py-2.5">
      <div className="flex min-w-0 items-center gap-2">
        <p
          className={`min-w-0 truncate font-sans text-base font-extrabold leading-tight text-text sm:text-lg ${
            mono ? 'tabular-nums tracking-[0.04em]' : ''
          }`}
        >
          {display || value}
        </p>
        <button
          type="button"
          onClick={() => onCopy(value)}
          className="shrink-0 rounded-lg border border-line bg-bg px-2.5 py-1.5 font-sans text-[11px] font-bold text-text-muted transition-colors hover:border-primary/50 hover:text-primary"
        >
          {copied ? 'Скопійовано' : 'Копіювати'}
        </button>
      </div>
      <p className="max-w-[42%] shrink-0 text-right font-sans text-[10px] font-bold uppercase leading-tight tracking-[0.14em] text-text-muted sm:text-[11px]">
        {label}
      </p>
    </div>
  )
}

/** The amount row — same wide shape as CopyRow, but the sum is the loudest
 *  number on the panel, so it gets its own treatment. */
function AmountRow({ amount, title }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-buy/30 bg-buy/5 px-4 py-2.5">
      <div className="flex min-w-0 items-center gap-2">
        <p className="font-serif text-[24px] font-semibold tabular-nums leading-none text-price sm:text-2xl">
          {money(amount)}
        </p>
        {title ? (
          <p className="hidden min-w-0 truncate font-sans text-[11px] font-semibold text-text-muted sm:block">
            {title}
          </p>
        ) : null}
      </div>
      <p className="max-w-[42%] shrink-0 text-right font-sans text-[10px] font-bold uppercase leading-tight tracking-[0.14em] text-buy sm:text-[11px]">
        Сума до переказу
      </p>
    </div>
  )
}

/** A slip that is already attached — shown as a line, not as a picture, so the
 *  panel stays short. One click opens the file the owner will look at. */
function AttachedReceipt({ url, onReplace }) {
  if (!url) return null
  const isPdf = /\.pdf($|\?)/i.test(url)
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-buy/30 bg-buy/[0.07] px-4 py-2.5">
      <a
        href={url}
        target="_blank"
        rel="noreferrer"
        className="inline-flex min-w-0 items-center gap-1.5 font-sans text-[12px] font-bold text-buy transition-opacity hover:opacity-80"
      >
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M20 6L9 17l-5-5" />
        </svg>
        {isPdf ? 'PDF-квитанцію' : 'Квитанцію'} прикріплено · переглянути
      </a>
      {onReplace ? (
        <button
          type="button"
          onClick={onReplace}
          className="shrink-0 font-sans text-[11px] font-bold text-text-muted transition-colors hover:text-primary"
        >
          Замінити
        </button>
      ) : null}
    </div>
  )
}

/** The proof of the transfer: a photo of the bank slip or its PDF.
 *
 *  It is uploaded BEFORE «Я переказав(ла)» and its path travels with the
 *  confirmation, so the owner opens the very file the buyer picked instead of
 *  matching a bare code against the bank statement. Attaching is optional — a
 *  buyer whose slip lives in their banking app can still confirm without one —
 *  but the same rules apply on both sides: JPG, JPEG, PNG or PDF up to 10 MB,
 *  checked in the browser and again on the server. */
function ReceiptStep({ url, uploading, error, onPick }) {
  const inputRef = useRef(null)
  return (
    <div className="rounded-xl border border-line bg-bg/60 px-4 py-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-sans text-[10px] font-bold uppercase tracking-[0.14em] text-text-muted">
          Квитанція про переказ
        </p>
        <span className="font-sans text-[10px] font-semibold text-text-muted/80">
          JPG · PNG · PDF — до {RECEIPT_MAX_LABEL}
        </span>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept={RECEIPT_ACCEPT}
        className="sr-only"
        disabled={uploading}
        onChange={(event) => {
          const file = event.target.files?.[0] || null
          event.target.value = ''
          if (file) onPick(file)
        }}
      />

      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={uploading}
        className={`mt-1.5 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-dashed px-3 py-2 font-sans text-[12px] font-bold transition-colors ${
          uploading
            ? 'cursor-wait border-line text-text-muted'
            : 'border-line bg-surface text-text-muted hover:border-primary/50 hover:text-primary'
        }`}
      >
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
          <path d="M17 8l-5-5-5 5" />
          <path d="M12 3v12" />
        </svg>
        {uploading ? 'Завантажуємо…' : 'Прикріпити квитанцію'}
      </button>

      {error ? (
        <p className="mt-1.5 font-sans text-[11px] leading-snug text-sold">{error}</p>
      ) : (
        <p className="mt-1.5 font-sans text-[10px] leading-snug text-text-muted">
          Не обов’язково, але з квитанцією власник знайде ваш переказ одразу.
        </p>
      )}
    </div>
  )
}

export default function CardPaymentPanel({
  request,
  card,
  title = 'Перекажіть суму на картку',
  intro,
  onClaim,
  onCancel,
  busy = false,
  error = '',
  compact = false,
}) {
  const [copied, setCopied] = useState('')
  const [claimed, setClaimed] = useState(false)
  const [localBusy, setLocalBusy] = useState(false)
  const [localError, setLocalError] = useState('')
  // The slip of the transfer: the one already stored on the request, or the one
  // attached in this sitting. It is uploaded at once, so the confirmation sends
  // a path that really exists.
  const [receiptUrl, setReceiptUrl] = useState(() => String(request?.receiptUrl || ''))
  const [uploading, setUploading] = useState(false)
  const [receiptError, setReceiptError] = useState('')

  // A new payment is a new panel: no leftover «надіслано» from the previous one.
  useEffect(() => {
    setClaimed(false)
    setCopied('')
    setLocalError('')
    setReceiptUrl(String(request?.receiptUrl || ''))
    setReceiptError('')
    // The receipt already stored on the request is the one to show; it is read
    // once per payment, not on every update of the same request.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request?.id, request?.receiptUrl])

  useEffect(() => {
    if (!copied) return undefined
    const timer = setTimeout(() => setCopied(''), 2500)
    return () => clearTimeout(timer)
  }, [copied])

  if (!request) return null

  const cardNumber = request.cardNumber || card?.cardNumber || ''
  const holder = request.cardHolder || card?.cardHolder || ''
  const display = groupCardNumber(cardNumber)
  const meta = paymentStatus(request.status)
  const isBusy = busy || localBusy
  const alreadyClaimed = claimed || request.status === 'claimed'
  const closed = ['confirmed', 'rejected', 'cancelled'].includes(String(request.status))

  const instructions = String(card?.instructions || '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)

  async function copy(field, text) {
    const ok = await copyText(text)
    if (!ok) return
    setCopied(field)
  }

  async function claim() {
    setLocalBusy(true)
    setLocalError('')
    try {
      await onClaim?.(request.id, receiptUrl)
      setClaimed(true)
    } catch (err) {
      setLocalError(err?.message || 'Не вдалося позначити переказ')
    } finally {
      setLocalBusy(false)
    }
  }

  // Attach the slip. The file is checked here (format and size) and again on the
  // server, which reads the bytes — a file called «квитанція.png» that is not a
  // picture is refused before the owner ever sees it.
  async function pickReceipt(file) {
    const local = receiptFileCheck(file)
    if (!local.ok) {
      setReceiptError(local.error)
      return
    }
    setUploading(true)
    setReceiptError('')
    try {
      const uploaded = await uploadPaymentReceipt(file)
      setReceiptUrl(String(uploaded?.url || ''))
    } catch (err) {
      setReceiptError(err?.message || 'Не вдалося завантажити квитанцію')
    } finally {
      setUploading(false)
    }
  }

  async function cancel() {
    setLocalBusy(true)
    setLocalError('')
    try {
      await onCancel?.(request.id)
    } catch (err) {
      setLocalError(err?.message || 'Не вдалося скасувати оплату')
    } finally {
      setLocalBusy(false)
    }
  }

  return (
    <div
      className={`rounded-2xl border border-line bg-surface shadow-lg shadow-primary/5 ${
        compact ? 'p-4 sm:p-5' : 'p-6 sm:p-8'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="font-sans text-[10px] font-bold uppercase tracking-[0.18em] text-primary">
            Оплата карткою
          </p>
          <h3 className="mt-1 font-serif text-xl font-extrabold text-text sm:text-2xl">
            {alreadyClaimed ? 'Оплату надіслано на перевірку' : title}
          </h3>
          <p className="mt-1.5 max-w-xl font-sans text-[13px] leading-snug text-text-muted">
            {alreadyClaimed
              ? 'Ми перевіримо надходження і підтвердимо оплату. Зазвичай це кілька годин у робочий час — стан видно у вашому кабінеті.'
              : intro ||
                'Переказ робиться у застосунку вашого банку. Обов’язково вкажіть код у коментарі — за ним ми знайдемо ваш платіж.'}
          </p>
        </div>
        {!closed && (
          <span className="shrink-0 rounded-full border border-secondary/30 bg-secondary/10 px-3 py-1 font-sans text-[11px] font-bold text-secondary">
            {meta.label}
          </span>
        )}
      </div>

      {/* The amount and the code — the two things the buyer must not mix up */}
      <div className="mt-4 space-y-2">
        <AmountRow amount={request.amount} title={request.title} />
        <CopyRow
          label="Код — у коментар до переказу"
          value={request.reference}
          copied={copied === 'code'}
          onCopy={(text) => copy('code', text)}
        />
        <CopyRow
          label="Номер картки"
          value={String(cardNumber).replace(/\s+/g, '')}
          display={display}
          copied={copied === 'card'}
          onCopy={(text) => copy('card', text)}
        />
        <CopyRow
          label="Отримувач"
          value={holder}
          copied={copied === 'holder'}
          onCopy={(text) => copy('holder', text)}
          mono={false}
        />
      </div>

      {card?.bank ? (
        <p className="mt-2 font-sans text-[12px] text-text-muted">Банк: {card.bank}</p>
      ) : null}

      {instructions.length > 0 && !alreadyClaimed ? (
        <ol className="mt-3 grid gap-1 rounded-xl border border-line bg-bg/60 px-4 py-2.5 sm:grid-cols-3 sm:gap-3">
          {instructions.map((line, index) => (
            <li key={line} className="flex gap-2 font-sans text-[12px] leading-snug text-text">
              <span className="mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full bg-primary/15 font-sans text-[10px] font-bold text-primary">
                {index + 1}
              </span>
              <span>{line.replace(/^\d+[.)]\s*/, '')}</span>
            </li>
          ))}
        </ol>
      ) : null}

      {card?.note && !alreadyClaimed ? (
        <p className="mt-2 rounded-xl border border-primary/25 bg-primary/5 px-4 py-2.5 font-sans text-[12px] leading-snug text-text">
          {card.note}
        </p>
      ) : null}

      {error || localError ? (
        <p className="mt-3 rounded-lg border border-sold/30 bg-sold/10 px-3 py-2 font-sans text-[12px] text-sold">
          {error || localError}
        </p>
      ) : null}

      {alreadyClaimed ? (
        <div className="mt-3 space-y-2">
          <div className="flex items-start gap-3 rounded-xl border border-buy/30 bg-buy/10 p-3">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-buy text-white">
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M20 6L9 17l-5-5" />
              </svg>
            </span>
            <p className="font-sans text-[12px] leading-snug text-text">
              Оплату <span className="font-bold">{request.reference}</span> на{' '}
              {money(request.amount)} надіслано на перевірку. Ми підтвердимо її — і все
              продовжиться автоматично.
            </p>
          </div>
          <AttachedReceipt url={receiptUrl} />
        </div>
      ) : closed ? (
        <div className="mt-3 space-y-2">
          <p className="rounded-xl border border-line bg-bg/60 px-4 py-2.5 font-sans text-[12px] leading-snug text-text-muted">
            {meta.hint}
          </p>
          <AttachedReceipt url={receiptUrl} />
        </div>
      ) : (
        <div className="mt-3 space-y-2">
          {receiptUrl ? (
            <AttachedReceipt
              url={receiptUrl}
              onReplace={() => {
                setReceiptUrl('')
                setReceiptError('')
              }}
            />
          ) : (
            <ReceiptStep
              url={receiptUrl}
              uploading={uploading}
              error={receiptError}
              onPick={pickReceipt}
            />
          )}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={claim}
              disabled={isBusy || uploading}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-buy px-5 py-3 font-sans text-sm font-bold text-white transition-all duration-200 hover:bg-buy-dark active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isBusy ? 'Надсилаємо…' : 'Я переказав(ла)'}
            </button>
            {onCancel ? (
              <button
                type="button"
                onClick={cancel}
                disabled={isBusy || uploading}
                className="rounded-xl border border-line bg-bg px-4 py-3 font-sans text-sm font-semibold text-text-muted transition-colors hover:border-sold/40 hover:text-sold disabled:opacity-50"
              >
                Скасувати
              </button>
            ) : null}
          </div>
        </div>
      )}

      <p className="mt-2 text-center font-sans text-[10px] leading-snug text-text-muted">
        Оплата підтверджується вручну — сайт не бачить банківської виписки. Дані картки сайт не
        зберігає.
      </p>
    </div>
  )
}
