import { useEffect, useRef, useState } from 'react'
import { fetchReceiptBlobUrl, openReceiptFile } from '../../services/tariffsApi.js'
import { formatDateTimeUk } from '../../lib/format.js'
import {
  RECEIPT_ACCEPT,
  RECEIPT_MAX_LABEL,
  receiptFileCheck,
  receiptIsImage,
  receiptKindLabel,
  receiptSizeLabel,
} from '../../lib/orderStatus.js'

// «Квитанція про оплату» — the proof of the transfer, attached to ONE order.
//
// The buyer picks the file, sees what they picked (a preview for a photo, the
// name and the size for a PDF) and only then presses «Відправити оплату на
// перевірку». The file goes to the server bound to this order — sending again
// replaces the receipt, it never opens a second order.
//
// A receipt that is already attached is shown as a file card with its date and
// a «Переглянути» button: the picture itself is streamed through a guarded
// route (a bank receipt is between the buyer and the owner), so it is read as a
// blob and never linked by a plain address.

function FileGlyph({ pdf = false, size = 18 }) {
  if (pdf) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <path d="M14 2v6h6" />
        <path d="M9 15h6" />
      </svg>
    )
  }
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <circle cx="8.5" cy="8.5" r="1.5" />
      <path d="M21 15l-5-5L5 21" />
    </svg>
  )
}

function UploadGlyph({ size = 15 }) {
  return (
    <svg
      width={size}
      height={size}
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
  )
}

function CheckMark({ size = 13 }) {
  return (
    <svg
      width={size}
      height={size}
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
  )
}

/** The clock of a file that is waiting for the owner's decision. */
function ClockMark({ size = 13 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7.5V12l3 2" />
    </svg>
  )
}

/** A receipt the owner refused — the buyer has to send another one. */
function CrossMark({ size = 13 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M18 6L6 18" />
      <path d="M6 6l12 12" />
    </svg>
  )
}

// A receipt on the server is not always a happy one: it can be waiting, already
// accepted, or refused by the owner. The card says which, in colour and icon —
// a refused receipt must never look like a completed step.
const RECEIPT_STATES = {
  pending: {
    label: 'Квитанція на перевірці',
    box: 'border-primary/35 bg-primary/[0.06]',
    text: 'text-primary',
    Glyph: ClockMark,
  },
  approved: {
    label: 'Квитанцію прийнято',
    box: 'border-buy/30 bg-buy/5',
    text: 'text-buy',
    Glyph: CheckMark,
  },
  rejected: {
    label: 'Квитанцію відхилено',
    box: 'border-sold/30 bg-sold/5',
    text: 'text-sold',
    Glyph: CrossMark,
  },
}

const receiptState = (receipt) =>
  RECEIPT_STATES[String(receipt?.status || 'pending')] || RECEIPT_STATES.pending

/** The receipt the server already holds, with where it stands. */
function ExistingReceipt({ receipt, previewUrl, onOpen, opening, onReplace, allowReplace }) {
  const isImage = receiptIsImage(receipt?.mimeType)
  const state = receiptState(receipt)
  const Glyph = state.Glyph
  const rejected = String(receipt?.status || '') === 'rejected'

  return (
    <div className={`rounded-xl border p-2.5 ${state.box}`}>
      <div className="flex items-center gap-2.5">
        <div className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-lg border border-line bg-surface text-text-muted">
          {isImage && previewUrl ? (
            <img
              src={previewUrl}
              alt="Квитанція про оплату"
              width={56}
              height={56}
              className="h-full w-full object-cover"
            />
          ) : (
            <FileGlyph pdf={!isImage} size={20} />
          )}
        </div>

        <div className="min-w-0 flex-1">
          <p
            className={`inline-flex items-center gap-1 font-sans text-[11px] font-bold uppercase tracking-[0.1em] ${state.text}`}
          >
            <Glyph size={11} />
            {state.label}
          </p>
          <p className="mt-0.5 truncate font-sans text-[12px] font-bold text-text">
            {receipt.originalName || 'Файл квитанції'}
          </p>
          <p className="font-sans text-[11px] text-text-muted">
            {receiptKindLabel(receipt.mimeType)} · {receiptSizeLabel(receipt.size)}
            {receipt.uploadedAt ? ` · ${formatDateTimeUk(receipt.uploadedAt)}` : ''}
          </p>
        </div>
      </div>

      <div className="mt-2 flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={onOpen}
          disabled={opening}
          className="min-w-[7.5rem] flex-1 rounded-lg border border-line bg-surface px-3 py-2 font-sans text-[12px] font-semibold text-text transition-colors hover:border-primary/50 hover:text-primary disabled:opacity-60"
        >
          {opening ? 'Відкриваємо…' : 'Переглянути'}
        </button>

        {allowReplace ? (
          <button
            type="button"
            onClick={onReplace}
            className={`min-w-[7.5rem] flex-1 rounded-lg px-3 py-2 font-sans text-[12px] font-bold transition-all duration-200 active:scale-[0.99] ${
              rejected
                ? 'bg-buy text-white hover:bg-buy-dark'
                : 'border border-dashed border-line bg-surface text-text-muted hover:border-primary/50 hover:text-primary'
            }`}
          >
            {rejected ? 'Нова квитанція' : 'Замінити'}
          </button>
        ) : null}
      </div>
    </div>
  )
}

export default function ReceiptUploader({
  orderId = '',
  existing = null,
  sending = false,
  error = '',
  actionLabel = 'Відправити оплату на перевірку',
  allowReplace = true,
  hint = 'Квитанція — це скріншот або PDF із застосунку банку: на ній видно суму, дату й отримувача. Так адміністратор швидше знайде ваш переказ.',
  // What happens after the file lands — the buyer must know that nothing is
  // activated by the upload itself. A screen selling something other than a
  // tariff (the advertising place) passes its own sentence.
  notice = 'Тариф активується лише після того, як адміністратор перевірить переказ.',
  onSubmit,
}) {
  const [file, setFile] = useState(null)
  const [localError, setLocalError] = useState('')
  const [previewUrl, setPreviewUrl] = useState('')
  const [existingUrl, setExistingUrl] = useState('')
  const [opening, setOpening] = useState(false)
  // A file is being dragged over the card — the drop zone says it accepts it.
  const [dragging, setDragging] = useState(false)
  // A receipt is already attached — the picker is hidden until «Замінити».
  const [replacing, setReplacing] = useState(false)
  const inputRef = useRef(null)

  // The file the buyer just picked — its preview lives only in this browser.
  useEffect(() => {
    if (!file || !String(file.type || '').startsWith('image/')) {
      setPreviewUrl('')
      return undefined
    }
    const url = URL.createObjectURL(file)
    setPreviewUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  // A receipt that has just landed on the server replaces the local choice:
  // the picker closes and the stored file is shown instead.
  const uploadedAt = String(existing?.uploadedAt || '')
  useEffect(() => {
    setFile(null)
    setReplacing(false)
    setLocalError('')
    if (inputRef.current) inputRef.current.value = ''
  }, [uploadedAt])

  // The receipt already on the server is read through the guarded route.
  const existingOrderId = existing?.orderId || orderId
  useEffect(() => {
    const isImage = receiptIsImage(existing?.mimeType)
    if (!existingOrderId || !isImage) {
      setExistingUrl('')
      return undefined
    }

    let alive = true
    let created = ''
    fetchReceiptBlobUrl(existingOrderId)
      .then((url) => {
        if (!alive) {
          URL.revokeObjectURL(url)
          return
        }
        created = url
        setExistingUrl(url)
      })
      .catch(() => {
        // A missing preview is not an error: the file is still attached.
      })

    return () => {
      alive = false
      if (created) URL.revokeObjectURL(created)
    }
  }, [existingOrderId, existing?.mimeType, existing?.uploadedAt])

  function pick(nextFile) {
    const check = receiptFileCheck(nextFile)
    if (!check.ok) {
      setFile(null)
      setLocalError(check.error)
      return
    }
    setLocalError('')
    setFile(nextFile)
  }

  function clearFile() {
    setFile(null)
    setLocalError('')
    if (inputRef.current) inputRef.current.value = ''
  }

  async function openExisting() {
    if (!existingOrderId) return
    setOpening(true)
    setLocalError('')
    try {
      await openReceiptFile(existingOrderId)
    } catch (err) {
      setLocalError(err?.message || 'Не вдалося відкрити квитанцію')
    } finally {
      setOpening(false)
    }
  }

  async function send() {
    if (!file || sending) return
    await onSubmit?.(file)
    // The page owns the result: on success the order is re-read and the
    // uploader shows the stored file; on failure `error` comes back as a prop.
  }

  // The owner refused this slip: the card keeps the reason visible AND the
  // picker is open under it, so «Прикріпити квитанцію» on the banner above
  // lands on a file input instead of on a button that must be pressed first.
  const rejectedReceipt = String(existing?.status || '') === 'rejected'
  const showExisting = Boolean(existing) && !replacing
  const showPicker = !showExisting || rejectedReceipt
  const chosenIsImage = String(file?.type || '').startsWith('image/')
  const combinedError = localError || error

  return (
    <section className="overflow-hidden rounded-xl border border-line bg-surface card-lit">
      <header className="flex flex-wrap items-center justify-between gap-1.5 border-b border-line px-3 py-2">
        <h2 className="font-sans text-[10px] font-bold uppercase tracking-[0.16em] text-primary">
          Квитанція про оплату
        </h2>
        <span className="font-sans text-[10px] font-bold text-text-muted">
          до {RECEIPT_MAX_LABEL}
        </span>
      </header>

      <div
        className="space-y-2 p-3"
        onDragOver={(event) => {
          event.preventDefault()
          if (!sending) setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault()
          setDragging(false)
          if (sending) return
          const dropped = event.dataTransfer?.files?.[0]
          if (dropped) pick(dropped)
        }}
      >
        {showExisting ? (
          <ExistingReceipt
            receipt={existing}
            previewUrl={existingUrl}
            onOpen={openExisting}
            opening={opening}
            allowReplace={allowReplace && !rejectedReceipt}
            onReplace={() => {
              setReplacing(true)
              setLocalError('')
            }}
          />
        ) : null}

        {showPicker ? (
          <>
            {rejectedReceipt && showExisting ? (
              <p className="rounded-lg border border-sold/25 bg-sold/[0.06] px-3 py-2 font-sans text-[11px] leading-snug text-sold">
                Попередню квитанцію відхилено — прикріпіть іншу. Замовлення те саме: якщо переказ
                уже зроблено, платити вдруге не потрібно.
              </p>
            ) : null}

            {file ? (
              <div className="rounded-xl border border-line bg-bg/60 p-2.5">
                <div className="flex items-center gap-2.5">
                  <div className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-lg border border-line bg-surface text-primary">
                    {chosenIsImage && previewUrl ? (
                      <img
                        src={previewUrl}
                        alt="Вибрана квитанція"
                        width={64}
                        height={64}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <FileGlyph pdf={!chosenIsImage} size={22} />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="font-sans text-[11px] font-bold uppercase tracking-[0.1em] text-primary">
                      Файл вибрано
                    </p>
                    <p className="mt-0.5 break-words font-sans text-[12px] font-bold text-text">
                      {file.name}
                    </p>
                    <p className="font-sans text-[11px] text-text-muted">
                      {receiptSizeLabel(file.size)}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={clearFile}
                    aria-label="Прибрати файл"
                    className="shrink-0 rounded-lg border border-line bg-surface px-2 py-1 font-sans text-[11px] font-bold text-text-muted transition-colors hover:border-sold/40 hover:text-sold"
                  >
                    Прибрати
                  </button>
                </div>
              </div>
            ) : (
              <label
                className={`flex cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-dashed px-3 py-4 text-center transition-colors ${
                  sending
                    ? 'cursor-wait border-line bg-bg text-text-muted'
                    : dragging
                      ? 'border-primary bg-primary/[0.06] text-primary'
                      : 'border-line bg-bg/60 text-text-muted hover:border-primary/50 hover:text-primary'
                }`}
              >
                <span className="inline-flex items-center gap-1.5 font-sans text-[12.5px] font-bold">
                  <UploadGlyph />
                  Вибрати файл
                </span>
                <span className="font-sans text-[11px] leading-snug">
                  {dragging
                    ? 'Відпустіть файл — він прикріпиться до цього замовлення'
                    : 'Перетягніть квитанцію сюди або натисніть, щоб вибрати'}
                </span>
                <span className="font-sans text-[10px] font-semibold uppercase tracking-[0.08em]">
                  JPG · JPEG · PNG · PDF — до {RECEIPT_MAX_LABEL}
                </span>
                <input
                  ref={inputRef}
                  type="file"
                  accept={RECEIPT_ACCEPT}
                  className="sr-only"
                  disabled={sending}
                  onChange={(event) => pick(event.target.files?.[0] || null)}
                />
              </label>
            )}

            {file ? (
              <>
                <button
                  type="button"
                  onClick={send}
                  disabled={sending}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-buy px-4 py-2.5 font-sans text-[12.5px] font-bold text-white transition-all duration-200 hover:bg-buy-dark active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {sending ? 'Надсилаємо…' : actionLabel}
                </button>

                {existing && !rejectedReceipt ? (
                  <button
                    type="button"
                    onClick={() => {
                      setReplacing(false)
                      clearFile()
                    }}
                    disabled={sending}
                    className="w-full rounded-lg border border-line px-3 py-2 font-sans text-[12px] font-semibold text-text-muted transition-colors hover:border-primary/50 hover:text-primary disabled:opacity-60"
                  >
                    Залишити попередню квитанцію
                  </button>
                ) : null}
              </>
            ) : null}
          </>
        ) : null}

        <p className="font-sans text-[10px] leading-snug text-text-muted">{hint}</p>

        {combinedError ? (
          <p
            role="alert"
            className="rounded-lg border border-sold/30 bg-sold/10 px-3 py-2 font-sans text-[11px] leading-snug text-sold"
          >
            {combinedError}
          </p>
        ) : null}

        <p className="font-sans text-[10px] leading-snug text-text-muted">
          {notice}
        </p>
      </div>
    </section>
  )
}
