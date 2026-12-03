import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  listPaymentRequests,
  confirmPaymentRequest,
  rejectPaymentRequest,
} from '../../services/paymentsApi.js'
import { money, paymentStatus, isOpenPayment, paymentKind } from '../../lib/payments.js'
import { formatDateTimeUk } from '../../lib/format.js'
import { AdminIcon, chipTone, plural } from './adminNav.js'
import StatusChip from '../../components/ui/StatusChip.jsx'

// «Оплати карткою» — the money that comes in for orders and promotions.
//
// When a buyer's balance cannot cover a purchase, the site opens a card payment:
// the buyer transfers the sum to the shop's card and says «Я переказав(ла)».
// This screen is the owner's side of it — the queue, the reference code to look
// for in the bank statement, and the two buttons that decide.
//
// Confirming is the ONLY place a card payment becomes real (see
// /api/admin/payment-requests/:id/confirm in server.js): it activates the
// promotion or confirms the order. The amount comes from the stored request, so
// the panel cannot invent a sum the buyer never transferred.

const inputClass =
  'mt-1.5 w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-sm text-text outline-none transition-colors placeholder:text-text-muted/70 focus:border-primary focus:ring-2 focus:ring-primary/15'

const FILTERS = [
  { id: 'open', label: 'Чекають рішення' },
  { id: 'confirmed', label: 'Підтверджені' },
  { id: 'rejected', label: 'Відхилені' },
  { id: 'all', label: 'Усі' },
]

function Chip({ label, tone = 'neutral' }) {
  // One pill for the whole panel (src/components/ui/StatusChip.jsx): a payment
  // request's state and an advertising order's state are the same shape, the
  // same 11px sentence type and the same four tones.
  return (
    <StatusChip tone={chipTone(tone)} plain>
      {label}
    </StatusChip>
  )
}

/**
 * The slip the buyer attached to a transfer — the ONE thing the owner needs
 * beside the amount and the code.
 *
 * A picture is shown as a small thumbnail and a PDF as a file mark; both open in
 * a new tab, because the decision is made with the bank statement on screen and
 * not with the slip alone. When no slip came with the payment, the row says so
 * plainly instead of leaving a silent gap: «без квитанції» is information too.
 */
function ReceiptLine({ url }) {
  const raw = String(url || '')
  if (!raw) {
    return (
      <p className="mt-1.5 inline-flex items-center gap-1.5 font-sans text-[11px] text-text-muted">
        <span aria-hidden="true">—</span> Квитанцію покупець не прикріпив
      </p>
    )
  }

  const isPdf = /\.pdf($|\?)/i.test(raw)
  const isImage = /\.(png|jpe?g|webp|gif)($|\?)/i.test(raw)

  return (
    <a
      href={raw}
      target="_blank"
      rel="noreferrer"
      title="Відкрити квитанцію в новій вкладці"
      className="mt-1.5 inline-flex max-w-full items-center gap-2 rounded-lg border border-primary/30 bg-primary/5 px-2 py-1 transition-colors hover:border-primary/60 hover:bg-primary/10"
    >
      {isImage ? (
        <img
          src={raw}
          alt="Квитанція про оплату"
          width="30"
          height="30"
          loading="lazy"
          className="h-[30px] w-[30px] shrink-0 rounded border border-line bg-surface object-cover"
        />
      ) : (
        <span className="grid h-[30px] w-[30px] shrink-0 place-items-center rounded border border-line bg-surface text-[9px] font-extrabold text-primary">
          {isPdf ? 'PDF' : 'ФАЙЛ'}
        </span>
      )}
      <span className="min-w-0">
        <span className="block font-sans text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-primary">
          Квитанція
        </span>
        <span className="block truncate font-sans text-[11px] font-semibold text-text-muted">
          Відкрити
        </span>
      </span>
    </a>
  )
}

function StatTile({ label, value, hint, tone = 'neutral' }) {
  const accent =
    tone === 'wait'
      ? 'border-primary/30 bg-primary/5'
      : tone === 'money'
        ? 'border-buy/30 bg-buy/5'
        : 'border-line bg-surface'
  return (
    <div className={`rounded-2xl border p-4 ${accent}`}>
      <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-text-muted">{label}</p>
      <p className="mt-1.5 font-serif text-xl font-extrabold leading-tight tracking-tight text-text">
        {value}
      </p>
      <p className="mt-1 text-[11px] leading-relaxed text-text-muted">{hint}</p>
    </div>
  )
}

export default function PaymentRequestsPanel() {
  const [requests, setRequests] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [filter, setFilter] = useState('open')
  const [busyId, setBusyId] = useState('')
  const [rejectingId, setRejectingId] = useState('')
  const [rejectNote, setRejectNote] = useState('')

  const reload = useCallback(() => {
    setLoading(true)
    listPaymentRequests()
      .then((rows) => {
        setRequests(Array.isArray(rows) ? rows : [])
        setError('')
      })
      .catch((err) => setError(String(err.message || err)))
      .finally(() => setLoading(false))
  }, [])

  useEffect(reload, [reload])

  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(''), 7000)
    return () => clearTimeout(timer)
  }, [notice])

  const open = useMemo(() => requests.filter(isOpenPayment), [requests])
  const confirmed = useMemo(
    () => requests.filter((row) => row.status === 'confirmed'),
    [requests]
  )

  const shown = useMemo(() => {
    if (filter === 'open') return open
    if (filter === 'all') return requests
    return requests.filter((row) => row.status === filter)
  }, [requests, open, filter])

  const waitingSum = open.reduce((sum, row) => sum + (Number(row.amount) || 0), 0)
  const confirmedSum = confirmed.reduce((sum, row) => sum + (Number(row.amount) || 0), 0)

  async function confirm(request) {
    setBusyId(request.id)
    try {
      const result = await confirmPaymentRequest(request.id)
      setNotice(
        request.kind === 'tariff'
          ? `Оплату ${money(request.amount)} підтверджено — «${request.title}» увімкнено.`
          : request.kind === 'promotion'
            ? `Оплату ${money(request.amount)} підтверджено — рекламу «${request.title}» увімкнено.`
            : `Оплату ${money(request.amount)} підтверджено — замовлення ${request.title} переведено в «Підтверджене».`
      )
      reload()
      return result
    } catch (err) {
      setNotice(String(err.message || err))
    } finally {
      setBusyId('')
    }
  }

  async function reject(request) {
    setBusyId(request.id)
    try {
      await rejectPaymentRequest(request.id, rejectNote)
      setNotice('Оплату відхилено — нічого не активовано, покупець бачить причину.')
      setRejectingId('')
      setRejectNote('')
      reload()
    } catch (err) {
      setNotice(String(err.message || err))
    }
    setBusyId('')
  }

  return (
    <div className="space-y-5">
      <nav aria-label="Навігація" className="flex flex-wrap items-center gap-1.5 text-xs text-text-muted">
        <Link to="/admin" className="transition-colors hover:text-primary">
          Панель
        </Link>
        <span className="text-text-muted/40">/</span>
        <span>Замовлення та оплата</span>
        <span className="text-text-muted/40">/</span>
        <span className="font-semibold text-text">Оплати карткою</span>
      </nav>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-serif text-2xl font-extrabold tracking-tight text-text sm:text-3xl">
            Оплати карткою
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-text-muted">
            Замовлення й рекламу, які покупець оплачує переказом на вашу картку — коли на його
            балансі не вистачило грошей. Перевірте надходження у застосунку банку (код — у
            коментарі до переказу) і підтвердьте: замовлення піде в роботу, а реклама
            увімкнеться.
          </p>
          <p className="mt-2 text-xs text-text-muted">
            {loading
              ? 'Завантаження…'
              : `${open.length} ${plural(open.length, 'оплата чекає', 'оплати чекають', 'оплат чекають')} рішення`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/admin/payments/topup"
            className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-text transition-colors hover:border-primary/40 hover:text-primary"
          >
            <AdminIcon name="card" className="h-4 w-4" />
            Заявки на поповнення
          </Link>
          <Link
            to="/admin/carts"
            className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-text transition-colors hover:border-primary/40 hover:text-primary"
          >
            <AdminIcon name="orders" className="h-4 w-4" />
            Замовлення
          </Link>
        </div>
      </div>

      {error && (
        <p className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">{error}</p>
      )}
      {notice && (
        <p className="rounded-xl border border-primary/25 bg-primary/5 px-4 py-3 text-sm font-medium text-primary">
          {notice}
        </p>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        <StatTile
          label="Чекають рішення"
          value={loading ? '…' : `${open.length}`}
          hint={loading ? 'Завантаження…' : open.length ? `На суму ${money(waitingSum)}` : 'Черга порожня'}
          tone="wait"
        />
        <StatTile
          label="Підтверджено всього"
          value={loading ? '…' : money(confirmedSum)}
          hint={
            loading
              ? 'Завантаження…'
              : `${confirmed.length} ${plural(confirmed.length, 'оплата', 'оплати', 'оплат')} підтверджено`
          }
          tone="money"
        />
        <StatTile
          label="Усього оплат карткою"
          value={loading ? '…' : `${requests.length}`}
          hint="Замовлення й реклама разом"
        />
      </div>

      <div className="space-y-3">
        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((item) => {
            const active = filter === item.id
            const count =
              item.id === 'open'
                ? open.length
                : item.id === 'all'
                  ? requests.length
                  : requests.filter((row) => row.status === item.id).length
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id)}
                aria-pressed={active}
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'border-primary bg-primary text-white'
                    : 'border-line bg-surface text-text-muted hover:border-primary/40 hover:text-primary'
                }`}
              >
                {item.label}
                <span className={`ml-1.5 ${active ? 'text-white/80' : 'text-text-muted/70'}`}>
                  {count}
                </span>
              </button>
            )
          })}
        </div>

        {loading ? (
          <div className="space-y-2">
            {[0, 1].map((i) => (
              <div key={i} className="h-28 animate-pulse rounded-2xl border border-line bg-surface" />
            ))}
          </div>
        ) : !shown.length ? (
          <div className="rounded-2xl border border-line bg-surface px-6 py-14 text-center">
            <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-buy/10 text-buy">
              <AdminIcon name="card" className="h-5 w-5" />
            </span>
            <p className="mt-4 font-serif text-lg font-bold text-text">
              {filter === 'open' ? 'Черга порожня' : 'Тут поки нічого немає'}
            </p>
            <p className="mx-auto mt-1 max-w-md text-sm text-text-muted">
              {filter === 'open'
                ? 'Усі оплати підтверджені. Нова з’явиться тут, щойно покупець перекаже гроші за замовлення або рекламу.'
                : 'Оберіть інший фільтр, щоб побачити інші оплати.'}
            </p>
          </div>
        ) : (
          <ul className="space-y-2">
            {shown.map((request) => {
              const meta = paymentStatus(request.status)
              const kind = paymentKind(request.kind)
              const busy = busyId === request.id
              const isRejecting = rejectingId === request.id
              return (
                <li key={request.id} className="rounded-2xl border border-line bg-surface p-4">
                  <div className="flex flex-wrap items-start gap-3">
                    <span
                      className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${
                        isOpenPayment(request)
                          ? 'bg-primary/10 text-primary'
                          : request.status === 'confirmed'
                            ? 'bg-buy/10 text-buy'
                            : 'bg-text-muted/10 text-text-muted'
                      }`}
                    >
                      <AdminIcon name={kind.icon} className="h-4 w-4" />
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-serif text-base font-extrabold tabular-nums text-text">
                          {money(request.amount)}
                        </span>
                        <Chip label={kind.short} tone="neutral" />
                        <Chip label={meta.label} tone={meta.tone} />
                        <span className="rounded-md border border-line bg-bg px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-[0.06em] text-text-muted">
                          {request.reference}
                        </span>
                      </div>

                      <p className="mt-1 text-xs font-semibold text-text">
                        {request.title || kind.label}
                      </p>
                      <p className="mt-0.5 text-[11px] text-text-muted">
                        {request.userName || 'Покупець'}
                        {request.userEmail ? ` · ${request.userEmail}` : ''}
                      </p>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-text-muted">
                        {meta.hint}
                      </p>
                      <p className="mt-1 text-[11px] text-text-muted">
                        Створено {formatDateTimeUk(request.createdAt)}
                        {request.claimedAt
                          ? ` · покупець підтвердив переказ ${formatDateTimeUk(request.claimedAt)}`
                          : ''}
                        {request.decidedAt ? ` · рішення ${formatDateTimeUk(request.decidedAt)}` : ''}
                      </p>
                      {request.note && (
                        <p className="mt-1 rounded-lg border border-line bg-bg/60 px-2.5 py-1.5 text-[11px] text-text">
                          {request.note}
                        </p>
                      )}
                      {/* The proof of the transfer — what the owner opens before
                          deciding. It is the same file the buyer attached. */}
                      <ReceiptLine url={request.receiptUrl || request.meta?.receiptUrl} />
                    </div>

                    {isOpenPayment(request) && (
                      <div className="flex shrink-0 flex-wrap gap-1.5">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => confirm(request)}
                          className="rounded-lg bg-buy px-3 py-1.5 text-xs font-semibold text-white transition hover:brightness-110 disabled:opacity-50"
                        >
                          {busy ? '…' : 'Підтвердити'}
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            setRejectingId(isRejecting ? '' : request.id)
                            setRejectNote('')
                          }}
                          className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-1.5 text-xs font-semibold text-danger transition hover:bg-danger/15 disabled:opacity-50"
                        >
                          Відхилити
                        </button>
                      </div>
                    )}
                  </div>

                  {isRejecting && (
                    <div className="mt-3 rounded-xl border border-danger/30 bg-danger/10 p-3">
                      <label htmlFor={`reject-${request.id}`} className="block text-xs font-semibold text-text">
                        Причина відхилення
                      </label>
                      <input
                        id={`reject-${request.id}`}
                        value={rejectNote}
                        onChange={(event) => setRejectNote(event.target.value)}
                        placeholder="Наприклад: переказ не надійшов"
                        className={inputClass}
                      />
                      <div className="mt-2 flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => reject(request)}
                          className="rounded-lg bg-danger px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-danger disabled:opacity-50"
                        >
                          {busy ? '…' : 'Підтвердити відхилення'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setRejectingId('')
                            setRejectNote('')
                          }}
                          className="rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-text-muted transition-colors hover:text-text"
                        >
                          Скасувати
                        </button>
                      </div>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        )}

        <div className="rounded-2xl border border-line bg-surface p-4">
          <h2 className="font-serif text-base font-bold text-text">Як це працює</h2>
          <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-text-muted">
            <li>• Покупець оформлює замовлення — сайт показує вашу картку, суму та код для переказу.</li>
            <li>• Реклама об’явлення оплачується з балансу, а якщо його не вистачає — так само карткою.</li>
            <li>• Після «Я переказав(ла)» оплата з’являється тут, у черзі.</li>
            <li>
              • Ви бачите надходження у застосунку банку (код — у коментарі до переказу) і натискаєте
              «Підтвердити»: замовлення переходить у «Підтверджене», а реклама вмикається.
            </li>
            <li>• «Відхилити» нічого не активує — покупець бачить причину у своєму кабінеті.</li>
          </ul>
        </div>
      </div>
    </div>
  )
}
