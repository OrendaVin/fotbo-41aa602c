import { useCallback, useEffect, useState } from 'react'
import StatusChip from '../../components/ui/StatusChip.jsx'
import { AdminIcon } from './adminNav.js'
import AdPaymentHistoryList from './AdPaymentHistoryList.jsx'
import { friendlyError } from './AdOrderDetailDialog.jsx'
import {
  adPaymentIsOpen,
  adPaymentServiceLabel,
} from '../../lib/adsPayments.js'
import {
  confirmAdPayment,
  fetchAdPaymentReceipt,
  getAdPayment,
  rejectAdPayment,
} from '../../services/adsPaymentsApi.js'

// ── ОДНА ОПЛАТА РЕКЛАМИ, ВІДКРИТА ПОВНІСТЮ ─────────────────────────────────
//
// Таблиця платежів (AdsPaymentsPanel.jsx) показує рядок; ця картка показує все,
// що за рядком стоїть: хто й за що заплатив, скільки за прайсом, скільки зі
// знижкою, скільки надійшло, яким способом, квитанцію, обидва строки показу та
// журнал, який жодне рішення не переписує.
//
// ДВІ ДІЇ, ОДНА ВІДПОВІДЬ. «Підтвердити оплату» й «Відхилити» — це ті самі
// рішення, які власник ухвалює і в черзі замовлень, і на екрані карткових
// оплат: сервер викликає ту саму функцію, що володіє купівлею
// (server-ads-payments.js), і повертає свіжий платіж, його журнал і свіжий
// список. Тому картка не малює стан, якого немає в базі, і після підтвердження
// не потрібен другий запит.
//
// БЕЗ ПІДТВЕРДЖЕННЯ НІЧОГО НЕ ВМИКАЄТЬСЯ. Поки платіж відкритий, єдине, що
// тут можна зробити, — ухвалити рішення за грошима. Причина відхилення
// обовʼязкова: покупець має знати, що виправити.
//
// КВИТАНЦІЯ ЛЕЖИТЬ ПОЗА ПУБЛІЧНОЮ ТЕКОЮ, тому її тягне закритий маршрут із
// токеном панелі й показує blob-адресою. Один перегляд — і на весь екран, і
// вдвічі більший: це той самий файл, а не копія.

const CARD = 'rounded-xl border border-line bg-surface'

const LABEL = 'block text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-text-muted'

const BUTTON = {
  confirm: 'bg-primary text-white hover:brightness-110',
  reject: 'border border-danger/30 bg-surface text-danger hover:bg-danger/10',
  neutral:
    'border border-line bg-surface text-text transition-colors hover:border-primary/40 hover:text-primary',
}

const ICON_CONFIRM = ['M20 6 9 17l-5-5']
const ICON_REJECT = ['M18 6 6 18', 'M6 6l12 12']
const ICON_RECEIPT = [
  'M5 3h14a1 1 0 0 1 1 1v17l-3-2-2 2-2-2-2 2-3-2V4a1 1 0 0 1 1-1z',
  'M9 8h6',
  'M9 12h6',
]
const ICON_EYE = [
  'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7z',
  'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
]

/** Рядок «підпис — значення»: щільна таблиця фактів, як у картці замовлення. */
function Fact({ label, children }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-line/70 px-2.5 py-1.5 last:border-b-0">
      <dt className="shrink-0 text-[10px] font-extrabold uppercase tracking-[0.12em] text-text-muted">
        {label}
      </dt>
      <dd className="min-w-0 break-words text-right text-[12px] font-semibold leading-snug text-text">
        {children}
      </dd>
    </div>
  )
}

/** Замок прокрутки сторінки під модальним вікном + Escape. */
function useModalChrome(onClose, active = true) {
  useEffect(() => {
    if (!active) return undefined
    const onKey = (event) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = previous
    }
  }, [onClose, active])
}

// ---------------------------------------------------------------------------
// Квитанція великим планом
// ---------------------------------------------------------------------------

/**
 * Файл покупця, відкритий на весь екран.
 *
 * `payment` — рядок, з якого відомо номер, імʼя та назву файлу; `paymentId` —
 * адреса платежу для закритого маршруту. Використовується і з таблиці (кнопка
 * «Квитанція»), і з картки платежу (кнопка «Перевірити квитанцію»).
 */
export function AdPaymentReceiptDialog({ payment = null, paymentId = '', onClose, onConfirm }) {
  const [url, setUrl] = useState('')
  const [mime, setMime] = useState('')
  const [error, setError] = useState('')
  const id = paymentId || payment?.id || ''
  const receipt = payment?.receipt || null
  const name = receipt?.name || 'Квитанція'
  const number = payment?.orderNumber || ''

  useModalChrome(onClose)

  useEffect(() => {
    if (!id) return undefined
    let alive = true
    let created = ''
    setUrl('')
    setMime('')
    setError('')

    fetchAdPaymentReceipt(id)
      .then((answer) => {
        if (!alive) return
        created = answer.url
        setUrl(answer.url)
        setMime(String(answer.type || receipt?.mimeType || ''))
      })
      .catch((err) => {
        if (alive) setError(friendlyError(err))
      })

    return () => {
      alive = false
      if (created) URL.revokeObjectURL(created)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  const isPdf = /pdf/i.test(mime) || receipt?.kind === 'pdf'

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Квитанція до оплати ${number || 'реклами'}`}
      className="fixed inset-0 z-[70] flex items-start justify-center overflow-y-auto bg-dark/75 p-3 backdrop-blur-sm sm:items-center sm:p-6"
    >
      <button
        type="button"
        aria-label="Закрити перегляд квитанції"
        onClick={onClose}
        className="absolute inset-0 cursor-default"
      />

      <div className="relative z-10 w-full max-w-2xl overflow-hidden rounded-2xl border border-line bg-surface shadow-lift">
        <div className="flex items-start gap-2 border-b border-line px-3 py-2.5 sm:px-4">
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-text-muted">
              Квитанція покупця
            </p>
            <p className="truncate text-[13px] font-bold text-text">
              {number ? `Оплата ${number}` : 'Квитанція'} · {payment?.customerName || 'без імені'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрити"
            className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-line bg-surface text-text-muted transition-colors hover:border-primary/40 hover:text-primary"
          >
            <AdminIcon paths={['M18 6 6 18', 'M6 6l12 12']} className="h-4 w-4" />
          </button>
        </div>

        <div className="bg-bg/60 p-2 sm:p-3">
          {error ? (
            <p className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-[12px] leading-relaxed text-danger">
              Не вдалося відкрити файл: {error}
            </p>
          ) : !url ? (
            <div className="grid h-48 place-items-center">
              <span className="flex items-center gap-2 text-[12px] text-text-muted">
                <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
                Завантажуємо квитанцію…
              </span>
            </div>
          ) : isPdf ? (
            <iframe
              src={url}
              title={`Квитанція до оплати ${number}`}
              className="h-[62vh] w-full rounded-lg border border-line bg-surface"
            />
          ) : (
            <img
              src={url}
              alt={`Квитанція до оплати ${number}`}
              className="mx-auto block max-h-[62vh] w-auto max-w-full rounded-lg border border-line bg-surface object-contain"
            />
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-line px-3 py-2.5 sm:px-4">
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[11px] font-semibold text-text">{name}</span>
            <span className="block text-[10px] text-text-muted">
              {receipt?.uploadedAtLabel || 'Файл покупця'}
            </span>
          </span>
          {onConfirm ? (
            <button
              type="button"
              onClick={onConfirm}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-bold transition-all active:scale-[.98] ${BUTTON.confirm}`}
            >
              <AdminIcon paths={ICON_CONFIRM} className="h-3.5 w-3.5" />
              Підтвердити оплату
            </button>
          ) : null}
          {url ? (
            <a
              href={url}
              download={name}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-bold ${BUTTON.neutral}`}
            >
              <AdminIcon paths={['M12 3v12', 'M7 11l5 5 5-5', 'M5 21h14']} className="h-3.5 w-3.5" />
              Завантажити
            </a>
          ) : null}
          <button
            type="button"
            onClick={onClose}
            className={`rounded-lg px-3 py-1.5 text-[11px] font-bold ${BUTTON.neutral}`}
          >
            Готово
          </button>
        </div>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Картка платежу
// ---------------------------------------------------------------------------

/** Одне речення про те, що цей стан оплати означає для власника. */
function statusSentence(payment) {
  switch (payment?.status) {
    case 'claimed':
      return 'Покупець сказав, що переказав. Звірте суму з випискою банку й підтвердьте — лише тоді послуга ввімкнеться.'
    case 'pending':
      return 'Грошей ще немає: замовлення оформлено, покупець обрав переказ. Нічого не показується, доки ви не підтвердите оплату.'
    case 'confirmed':
      return payment?.endsAtLabel
        ? `Оплачено, послугу активовано. Оплачений строк — до ${payment.endsAtLabel}.`
        : 'Оплачено, послугу активовано на куплений строк.'
    case 'rejected':
      return 'Оплату відхилено — нічого не активовано. Покупець бачить причину й може надіслати квитанцію ще раз.'
    case 'cancelled':
      return 'Платіж скасовано — гроші не списувались, реклама не показувалась.'
    default:
      return 'Стан оплати не визначено.'
  }
}

/**
 * `paymentId` — що відкрити; `row` — рядок із таблиці, щоб шапка не була
 * порожньою перший кадр; `filters` — поточний відбір, який сервер повертає
 * разом із рішенням; `onChanged` — «список змінився, ось свіжа відповідь».
 */
export default function AdPaymentDetailDialog({
  paymentId,
  row = null,
  filters = {},
  initialDetail = null,
  onClose,
  onChanged,
}) {
  const [detail, setDetail] = useState(initialDetail)
  const [loading, setLoading] = useState(!initialDetail)
  const [error, setError] = useState('')
  const [actionError, setActionError] = useState('')
  const [mode, setMode] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [receiptOpen, setReceiptOpen] = useState(false)

  const payment = detail?.payment || row || null
  const events = detail?.history || []
  const open = adPaymentIsOpen(payment)

  useModalChrome(onClose, !receiptOpen)

  const load = useCallback(() => {
    if (!paymentId) return undefined
    let alive = true
    setLoading(true)
    setError('')
    getAdPayment(paymentId)
      .then((answer) => {
        if (alive) setDetail(answer)
      })
      .catch((err) => {
        if (alive) setError(friendlyError(err))
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [paymentId])

  useEffect(() => {
    if (initialDetail) {
      setLoading(false)
      return
    }
    load()
  }, [load, initialDetail])

  async function submit() {
    if (!mode) return
    setBusy(true)
    setActionError('')
    try {
      const answer =
        mode === 'confirm'
          ? await confirmAdPayment(paymentId, note.trim(), filters)
          : await rejectAdPayment(paymentId, note.trim(), filters)

      if (answer?.decided?.payment) {
        setDetail({
          payment: answer.decided.payment,
          history: answer.decided.history || [],
        })
      }
      setMode('')
      setNote('')
      onChanged?.(answer, answer?.decided || null)
    } catch (err) {
      setActionError(friendlyError(err))
    } finally {
      setBusy(false)
    }
  }

  const number = payment?.orderNumber || payment?.reference || '—'
  const canDecide = open && !loading
  const rejectNeedsReason = mode === 'reject' && !note.trim()

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Оплата реклами ${number}`}
      className="fixed inset-0 z-[60] overflow-y-auto bg-dark/70 p-2 backdrop-blur-sm sm:p-5"
    >
      <button
        type="button"
        aria-label="Закрити картку оплати"
        onClick={onClose}
        className="absolute inset-0 cursor-default"
      />

      <div className="relative z-10 mx-auto w-full max-w-4xl overflow-hidden rounded-2xl border border-line bg-surface shadow-lift">
        {/* ── Шапка: номер, стан, покупець і послуга ─────────────────────── */}
        <header className="flex flex-wrap items-start justify-between gap-2 border-b border-line bg-bg/50 px-3 py-2.5 sm:px-4">
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-1.5">
              <span className="rounded-md border border-line bg-surface px-1.5 py-0.5 font-mono text-[11px] font-bold tracking-[0.04em] text-text">
                {number}
              </span>
              {payment?.statusLabel ? (
                <StatusChip tone={payment.statusTone} dot>
                  {payment.statusLabel}
                </StatusChip>
              ) : null}
              {payment?.placementLabel ? (
                <StatusChip tone="info">{payment.placementLabel}</StatusChip>
              ) : null}
              <StatusChip tone="info">{payment?.isGuest ? 'Гість' : 'Акаунт'}</StatusChip>
            </p>
            <p className="mt-1 truncate text-[13px] font-bold text-text">
              {payment?.customerName || payment?.companyName || 'Без імені'}
            </p>
            <p className="truncate text-[11px] text-text-muted">
              {[payment?.serviceLabel, payment?.termLabel, payment?.createdAtLabel]
                .filter(Boolean)
                .join(' · ') || 'Рекламна послуга'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрити"
            className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-line bg-surface text-text-muted transition-colors hover:border-primary/40 hover:text-primary"
          >
            <AdminIcon paths={['M18 6 6 18', 'M6 6l12 12']} className="h-4 w-4" />
          </button>
        </header>

        {error ? (
          <div className="px-3 py-3 sm:px-4">
            <p className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-[12px] leading-relaxed text-danger">
              {error}{' '}
              <button
                type="button"
                onClick={load}
                className="font-bold underline decoration-danger/40 underline-offset-2"
              >
                Спробувати ще раз
              </button>
            </p>
          </div>
        ) : null}

        <div className="grid gap-3 p-3 sm:p-4 lg:grid-cols-[minmax(0,300px)_minmax(0,1fr)]">
          {/* ── Ліворуч: гроші та квитанція ─────────────────────────────── */}
          <div className="min-w-0 space-y-2">
            <div className={`${CARD} px-3 py-2.5`}>
              <p className="text-[10px] font-extrabold uppercase tracking-[0.12em] text-text-muted">
                До сплати
              </p>
              <p className="mt-0.5 font-serif text-2xl font-extrabold leading-none tracking-tight text-text">
                {payment?.amountLabel || '—'}
              </p>
              {payment?.hasDiscount ? (
                <p className="mt-1 text-[11px] leading-snug text-text-muted">
                  замість <s className="tabular-nums">{payment.basePriceLabel}</s>
                  <span className="ml-1 font-semibold text-primary">
                    економія {payment.discountLabel}
                  </span>
                </p>
              ) : (
                <p className="mt-1 text-[11px] leading-snug text-text-muted">
                  без знижки — ціна з прайсу
                </p>
              )}
              <p className="mt-1.5 border-t border-line pt-1.5 text-[11px] leading-snug text-text-muted">
                Надійшло:{' '}
                <span className="font-bold text-text">
                  {payment?.status === 'confirmed' ? payment.paidAmountLabel : '—'}
                </span>
                {payment?.paidAtLabel ? ` · ${payment.paidAtLabel}` : ''}
              </p>
              <p className="mt-0.5 text-[11px] leading-snug text-text-muted">
                Спосіб: <span className="font-semibold text-text">{payment?.methodLabel || '—'}</span>
              </p>
            </div>

            <div className={`${CARD} px-3 py-2.5`}>
              <p className="text-[10px] font-extrabold uppercase tracking-[0.12em] text-text-muted">
                Квитанція
              </p>
              {payment?.receipt ? (
                <>
                  <p className="mt-0.5 truncate text-[12px] font-semibold text-text">
                    {payment.receipt.name}
                  </p>
                  <p className="text-[10.5px] text-text-muted">
                    {payment.receipt.uploadedAtLabel || 'Файл покупця'}
                  </p>
                  <button
                    type="button"
                    onClick={() => setReceiptOpen(true)}
                    className={`mt-1.5 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-bold ${BUTTON.neutral}`}
                  >
                    <AdminIcon paths={ICON_EYE} className="h-3.5 w-3.5" />
                    Відкрити квитанцію
                  </button>
                </>
              ) : (
                <p className="mt-0.5 text-[11.5px] leading-relaxed text-text-muted">
                  Квитанції немає — цей спосіб оплати її не потребує, або покупець її ще не
                  прикріпив. Гроші могли надійти без файлу: вирішуйте за випискою банку.
                </p>
              )}
              {payment?.submittedAtLabel ? (
                <p className="mt-1 text-[10.5px] leading-snug text-text-muted">
                  Покупець позначив оплату {payment.submittedAtLabel}
                </p>
              ) : null}
            </div>

            <p className="rounded-lg border border-line bg-bg px-2.5 py-2 text-[11px] leading-relaxed text-text-muted">
              {statusSentence(payment)}
            </p>
          </div>

          {/* ── Праворуч: факти й журнал ────────────────────────────────── */}
          <div className="min-w-0 space-y-2.5">
            <dl className={CARD}>
              <Fact label="Замовлення">{number}</Fact>
              <Fact label="Послуга">
                {payment?.serviceLabel || adPaymentServiceLabel(payment?.serviceKey)}
              </Fact>
              <Fact label="Строк">{payment?.termLabel || '—'}</Fact>
              <Fact label="Замовник">
                {payment?.isGuest ? 'Гість без акаунта' : 'Зареєстрований покупець'}
              </Fact>
              {payment?.companyName ? <Fact label="Компанія">{payment.companyName}</Fact> : null}
              <Fact label="Телефон">
                {payment?.phone ? (
                  <a
                    href={`tel:${String(payment.phone).replace(/[^\d+]/g, '')}`}
                    className="hover:text-primary"
                  >
                    {payment.phone}
                  </a>
                ) : (
                  '—'
                )}
              </Fact>
              <Fact label="Пошта">
                {payment?.email ? (
                  <a href={`mailto:${payment.email}`} className="break-all hover:text-primary">
                    {payment.email}
                  </a>
                ) : (
                  '—'
                )}
              </Fact>
              <Fact label="Оформлено">{payment?.createdAtLabel || '—'}</Fact>
              <Fact label="Ціна за прайсом">{payment?.basePriceLabel || '—'}</Fact>
              <Fact label="Знижка">
                {payment?.hasDiscount ? (
                  <span className="text-primary">−{payment.discountLabel}</span>
                ) : (
                  'Без знижки'
                )}
              </Fact>
              <Fact label="До сплати">
                <span className="font-serif text-[13px] font-extrabold text-text">
                  {payment?.amountLabel || '—'}
                </span>
              </Fact>
              <Fact label="Сплачено">
                {payment?.status === 'confirmed' ? (
                  <span className="text-buy">{payment.paidAmountLabel}</span>
                ) : (
                  '—'
                )}
              </Fact>
              <Fact label="Показ від">{payment?.startsAtLabel || '—'}</Fact>
              <Fact label="Показ до">{payment?.endsAtLabel || '—'}</Fact>
            </dl>

            {payment?.note ? (
              <p className="rounded-lg border border-line bg-bg px-2.5 py-2 text-[11.5px] leading-relaxed text-text-muted">
                <span className="font-bold text-text">Причина або нотатка.</span> {payment.note}
              </p>
            ) : null}

            <div className={CARD}>
              <p className="border-b border-line px-2.5 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.12em] text-text-muted">
                Історія змін статусу
              </p>
              {loading && !detail ? (
                <p className="px-2.5 py-2 text-[11.5px] text-text-muted">Читаємо журнал…</p>
              ) : (
                <AdPaymentHistoryList
                  events={events}
                  heightClass="max-h-52"
                  empty="Записів ще немає — журнал почнеться з першого рішення."
                />
              )}
            </div>
          </div>
        </div>

        {/* ── Рішення за грошима ─────────────────────────────────────────── */}
        <footer className="border-t border-line bg-bg/50 px-3 py-2.5 sm:px-4">
          {actionError ? (
            <p className="mb-2 rounded-lg border border-danger/30 bg-danger/10 px-2.5 py-2 text-[11.5px] leading-relaxed text-danger">
              {actionError}
            </p>
          ) : null}

          {!canDecide ? (
            <p className="text-[11.5px] leading-relaxed text-text-muted">
              {loading && !payment
                ? 'Читаємо платіж…'
                : payment?.status === 'confirmed'
                  ? 'Оплату вже підтверджено — рішення не потрібне. Квитанція лишається в журналі.'
                  : payment?.status === 'rejected'
                    ? 'Оплату вже відхилено. Покупець може надіслати квитанцію ще раз — тоді з’явиться новий платіж.'
                    : 'Цей платіж закрито — рішень за ним більше немає.'}
            </p>
          ) : mode ? (
            <div className="space-y-2">
              <p className="text-[12px] font-semibold leading-relaxed text-text">
                {mode === 'confirm'
                  ? 'Підтверджуємо надходження грошей. Послуга ввімкнеться на куплений строк — саме стільки, скільки оплачено.'
                  : 'Відхиляємо оплату. Нічого не активується, а покупець побачить причину й зможе надіслати квитанцію ще раз.'}
              </p>
              <label className="block">
                <span className={LABEL}>
                  {mode === 'confirm' ? 'Нотатка до підтвердження' : 'Причина відхилення'} —{' '}
                  {mode === 'confirm' ? 'необов’язково' : 'обов’язково'}
                </span>
                <textarea
                  rows={2}
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  placeholder={
                    mode === 'confirm'
                      ? 'Наприклад: «Переказ 399 ₴ від 24.11, виписка збігається»'
                      : 'Наприклад: «На картку надійшло 149 ₴ замість 399 ₴ — надішліть решту»'
                  }
                  className="mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2 text-[12.5px] text-text outline-none transition-colors placeholder:text-text-muted/70 focus:border-primary focus:ring-2 focus:ring-primary/15"
                />
              </label>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={submit}
                  disabled={busy || rejectNeedsReason}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-[12px] font-bold transition-all active:scale-[.98] disabled:opacity-50 ${
                    mode === 'confirm' ? BUTTON.confirm : BUTTON.reject
                  }`}
                >
                  {busy ? (
                    <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  ) : (
                    <AdminIcon
                      paths={mode === 'confirm' ? ICON_CONFIRM : ICON_REJECT}
                      className="h-3.5 w-3.5"
                    />
                  )}
                  {mode === 'confirm' ? 'Так, підтвердити оплату' : 'Так, відхилити оплату'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('')
                    setNote('')
                    setActionError('')
                  }}
                  disabled={busy}
                  className={`rounded-lg px-3 py-2 text-[12px] font-semibold disabled:opacity-60 ${BUTTON.neutral}`}
                >
                  Назад
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setMode('confirm')
                  setNote('')
                  setActionError('')
                }}
                disabled={busy}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-[12px] font-bold transition-all active:scale-[.98] disabled:opacity-60 ${BUTTON.confirm}`}
              >
                <AdminIcon paths={ICON_CONFIRM} className="h-3.5 w-3.5" />
                Підтвердити оплату
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('reject')
                  setNote('')
                  setActionError('')
                }}
                disabled={busy}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-[12px] font-bold disabled:opacity-60 ${BUTTON.reject}`}
              >
                <AdminIcon paths={ICON_REJECT} className="h-3.5 w-3.5" />
                Відхилити
              </button>
              {payment?.receipt ? (
                <button
                  type="button"
                  onClick={() => setReceiptOpen(true)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-[11.5px] font-bold ${BUTTON.neutral}`}
                >
                  <AdminIcon paths={ICON_RECEIPT} className="h-3.5 w-3.5" />
                  Квитанція
                </button>
              ) : null}
              <span className="ml-auto text-[10.5px] leading-snug text-text-muted">
                Суму не редагують: вона з прайсу на момент оформлення.
              </span>
            </div>
          )}
        </footer>
      </div>

      {receiptOpen ? (
        <AdPaymentReceiptDialog
          payment={payment}
          paymentId={paymentId}
          onClose={() => setReceiptOpen(false)}
          onConfirm={
            canDecide
              ? () => {
                  setReceiptOpen(false)
                  setMode('confirm')
                  setNote('')
                  setActionError('')
                }
              : null
          }
        />
      ) : null}
    </div>
  )
}

export { friendlyError }
