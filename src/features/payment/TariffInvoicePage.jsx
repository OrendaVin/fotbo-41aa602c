import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '../../store/authStore.jsx'
import { useSiteTexts } from '../../store/siteTexts.jsx'
import { fetchPaymentSettings, fetchTariffOrder, uploadTariffReceipt } from '../../services/tariffsApi.js'
import { formatDateUk, formatDateTimeUk } from '../../lib/format.js'
import { hryvnia, listingsLabel, placementsLabel } from '../../lib/tariffs.js'
import {
  orderNumberLabel,
  orderStatusLabel,
  orderStepsFor,
  statusBadgeClass,
  statusDotClass,
} from '../../lib/orderStatus.js'
import TariffInvoicePanel from './TariffInvoicePanel.jsx'
import PaymentRequisitesBlock from './PaymentRequisitesBlock.jsx'
import ReceiptUploader from './ReceiptUploader.jsx'
import PageShell from '../../components/layout/PageShell.jsx'

// «Оплата тарифу» — /payment/tariff/:orderId
//
// The page the «Купити» button of a package leads to. The order already exists
// by the time it opens: the server priced the package, froze the conditions and
// wrote the payment purpose, so this screen has nothing to ask the buyer — it
// prints the invoice and hands over the card.
//
// The whole journey on one slip:
//
//   total → purpose to copy → card to transfer to → attach the receipt →
//   «Відправити оплату на перевірку» → wait for the owner's confirmation.
//
// Nothing here can activate a package: the order moves to «Оплата на перевірці»
// and only the panel's confirmation credits the publications. The four steps at
// the top show where the money is, the banner under them says what to do next,
// and every state (waiting, on review, refused, paid) is read from the server —
// never guessed from the URL.

// Where «До тарифів» leads — the price list the buyer came from.
const TARIFFS_TO = '/tariffs'

/** The end of a freshly activated package: activation date + its term. */
function validityEnd(order) {
  const days = Math.max(0, Math.round(Number(order?.durationDays) || 0))
  const started = order?.activatedAt || order?.paidAt
  if (!started || days <= 0) return ''
  const date = new Date(started)
  if (Number.isNaN(date.getTime())) return ''
  date.setDate(date.getDate() + days)
  return formatDateUk(date.toISOString())
}

function Dot({ done, current }) {
  if (done) {
    return (
      <span className="grid h-4 w-4 shrink-0 place-items-center rounded-full bg-buy text-white">
        <svg
          width={9}
          height={9}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M20 6L9 17l-5-5" />
        </svg>
      </span>
    )
  }
  return (
    <span
      className={`h-4 w-4 shrink-0 rounded-full border ${
        current ? 'border-primary bg-primary/15' : 'border-line bg-bg'
      }`}
      aria-hidden="true"
    />
  )
}

/** The four steps of a purchase, drawn small — where the money is right now. */
function OrderSteps({ order }) {
  const steps = orderStepsFor(order)
  return (
    <ol className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
      {steps.map((step, index) => (
        <li
          key={step.id}
          className={`flex items-center gap-1.5 rounded-lg border px-2 py-1.5 ${
            step.done
              ? 'border-buy/30 bg-buy/5'
              : step.current
                ? 'border-primary/35 bg-primary/[0.07]'
                : 'border-line bg-surface'
          }`}
        >
          <Dot done={step.done} current={step.current} />
          <span
            className={`min-w-0 font-sans text-[10px] leading-tight ${
              step.done
                ? 'font-bold text-buy'
                : step.current
                  ? 'font-bold text-text'
                  : 'font-semibold text-text-muted'
            }`}
          >
            {index + 1}. {step.label}
          </span>
        </li>
      ))}
    </ol>
  )
}

/**
 * One ruled row of the activation slip. The dotted leader is the same one the
 * invoice uses, so the paid card beside it reads as part of the same document.
 */
function SlipRow({ label, value }) {
  return (
    <div className="flex items-baseline gap-2 border-b border-line py-1.5 last:border-b-0">
      <dt className="shrink-0 font-sans text-[11.5px] leading-snug text-text-muted">{label}</dt>
      <span
        aria-hidden="true"
        className="mx-0.5 mb-1 min-w-3 flex-1 border-b border-dotted border-line"
      />
      <dd className="min-w-0 max-w-[60%] break-words text-right font-sans text-[12px] font-bold leading-snug text-text">
        {value}
      </dd>
    </div>
  )
}

/**
 * «Що далі» — ONE line about the state of the money, right under the steps.
 *
 * It is shown for the two states where the buyer has something to understand or
 * do: the receipt is being checked, or the owner refused it and a new one is
 * needed. The waiting state needs no banner (the card itself says where to
 * transfer), and the paid state is described by the activation card beside the
 * invoice — so no sentence ever appears twice on one screen.
 */
function StatusBanner({ order, onGoToReceipt }) {
  const status = String(order?.status || '')

  if (status === 'on_review') {
    return (
      <div
        role="status"
        className="mt-3 flex items-start gap-2.5 rounded-xl border border-primary/35 bg-primary/[0.07] px-3 py-2.5"
      >
        <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-primary/15 text-primary">
          <svg
            width="12"
            height="12"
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
        </span>
        <div className="min-w-0">
          <p className="font-sans text-[12px] font-extrabold text-text">
            Квитанцію надіслано — оплата на перевірці
          </p>
          <p className="mt-0.5 font-sans text-[12px] leading-snug text-text-muted">
            Адміністратор звірить переказ
            {order.receiptSentAt ? ` (надіслано ${formatDateTimeUk(order.receiptSentAt)})` : ''}.
            Тариф активується автоматично після підтвердження — стежити не потрібно.
          </p>
          <Link
            to="/account/tariff"
            className="mt-1 inline-block font-sans text-[11px] font-bold text-primary transition-colors hover:text-primary/80"
          >
            Стан тарифу в кабінеті →
          </Link>
        </div>
      </div>
    )
  }

  if (status === 'rejected') {
    return (
      <div
        role="alert"
        className="mt-3 flex items-start gap-2.5 rounded-xl border border-sold/35 bg-sold/[0.07] px-3 py-2.5"
      >
        <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-sold/15 text-sold">
          <svg
            width="11"
            height="11"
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
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-sans text-[12px] font-extrabold text-text">Оплату відхилено</p>
          <p className="mt-0.5 font-sans text-[12px] leading-snug text-text-muted">
            {order.rejectReason ? (
              <>
                <span className="font-bold text-text">Причина: </span>
                {order.rejectReason}.{' '}
              </>
            ) : null}
            Перевірте суму та прикріпіть іншу квитанцію — це саме замовлення, нове створювати не
            потрібно.
          </p>
          {onGoToReceipt ? (
            <button
              type="button"
              onClick={onGoToReceipt}
              className="mt-1.5 rounded-lg bg-buy px-3 py-1.5 font-sans text-[11px] font-bold text-white transition-all duration-200 hover:bg-buy-dark active:scale-[0.99]"
            >
              Прикріпити квитанцію
            </button>
          ) : null}
        </div>
      </div>
    )
  }

  return null
}

function Notice({ title, text, children }) {
  return (
    <div className="mx-auto w-full max-w-md overflow-hidden rounded-xl border border-line bg-surface card-lit">
      <div className="px-4 py-5 text-center">
        <p className="font-sans text-[9.5px] font-bold uppercase tracking-[0.2em] text-primary">
          Оплата тарифу
        </p>
        <h1 className="mt-1 font-serif text-xl font-extrabold leading-tight text-text">{title}</h1>
        <p className="mt-1.5 font-sans text-[12.5px] leading-relaxed text-text-muted">{text}</p>
        <div className="mt-3 space-y-2">{children}</div>
      </div>
    </div>
  )
}

function LoadingSlip() {
  return (
    <div className="grid animate-pulse gap-3 md:grid-cols-[minmax(0,1fr)_340px]">
      <div className="rounded-xl border border-line bg-surface p-4">
        <div className="h-3 w-24 rounded bg-bg" />
        <div className="mt-3 h-5 w-1/2 rounded bg-bg" />
        <div className="mt-4 space-y-2">
          <div className="h-3.5 rounded bg-bg" />
          <div className="h-3.5 rounded bg-bg" />
          <div className="h-3.5 w-2/3 rounded bg-bg" />
        </div>
        <div className="mt-4 h-16 rounded-xl bg-bg" />
      </div>
      <div className="space-y-3">
        <div className="h-36 rounded-xl border border-line bg-surface" />
        <div className="h-28 rounded-xl border border-line bg-surface" />
      </div>
    </div>
  )
}

export default function TariffInvoicePage() {
  const { orderId = '' } = useParams()
  const { user, loading: authLoading } = useAuth()
  const { t } = useSiteTexts()

  const [order, setOrder] = useState(null)
  const [receipt, setReceipt] = useState(null)
  const [settings, setSettings] = useState(null)
  const [serverBrand, setServerBrand] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [errorStatus, setErrorStatus] = useState(0)
  const [attempt, setAttempt] = useState(0)

  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState('')
  // Set the moment a receipt is accepted, read once by the effect below.
  const justSent = useRef(false)

  const brand = serverBrand || t('brand.name', 'Market') || 'Market'

  // The invoice is re-read on every visit: after a reload, after the receipt
  // was sent, and when the owner has already confirmed the payment.
  useEffect(() => {
    if (authLoading) return undefined
    if (!user) {
      setLoading(false)
      return undefined
    }

    let alive = true
    setError('')

    Promise.all([fetchTariffOrder(orderId), fetchPaymentSettings().catch(() => null)])
      .then(([data, paymentSettings]) => {
        if (!alive) return
        setOrder(data?.order || null)
        setReceipt(data?.receipt || null)
        setSettings(data?.paymentSettings || paymentSettings || null)
        setServerBrand(String(data?.brand || '').trim())
        setLoading(false)
      })
      .catch((err) => {
        if (!alive) return
        setError(err?.message || 'Не вдалося відкрити рахунок')
        setErrorStatus(Number(err?.status) || 0)
        setLoading(false)
      })

    return () => {
      alive = false
    }
  }, [authLoading, user, orderId, attempt])

  // While the owner is checking the transfer, the page re-reads itself quietly:
  // the buyer keeps the slip open and sees «Тариф активовано» without pressing
  // anything. Only in that one state — everywhere else the button is enough.
  const awaitingDecision = String(order?.status || '') === 'on_review'
  useEffect(() => {
    if (!awaitingDecision) return undefined
    const timer = setInterval(() => setAttempt((value) => value + 1), 30_000)
    return () => clearInterval(timer)
  }, [awaitingDecision])

  async function sendReceipt(file) {
    if (!order?.id || sending) return
    setSending(true)
    setSendError('')
    try {
      // The receipt is bound to THIS order: sending again replaces the file and
      // the order stays one — no second invoice, no second charge.
      const data = await uploadTariffReceipt(order.id, file)
      justSent.current = true
      if (data?.order) setOrder(data.order)
      setReceipt(data?.receipt || null)
    } catch (err) {
      setSendError(err?.message || 'Не вдалося надіслати квитанцію')
    } finally {
      setSending(false)
    }
  }

  // A sent receipt changes the state of the money, and the sentence that says
  // so sits at the TOP of the page — far above the button the buyer just pressed.
  // Without this the confirmation happens off screen and the buyer is left
  // wondering whether the file arrived. The page brings the answer into view.
  useEffect(() => {
    if (!justSent.current || String(order?.status || '') !== 'on_review') return
    justSent.current = false
    const node = document.getElementById('order-status')
    if (node) node.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [order?.status, receipt?.uploadedAt])

  function scrollToSection(id) {
    const node = document.getElementById(id)
    if (!node) return
    node.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  function scrollToReceipt() {
    scrollToSection('receipt-block')
  }

  const next = `/payment/tariff/${orderId}`
  const amount = Number(order?.price) || 0
  const status = String(order?.status || '')
  // The buyer may still attach a receipt while the order is open: waiting for
  // the transfer, refused by the owner, or already sent (replacing a wrong file).
  const canAttach = status === 'awaiting_payment' || status === 'rejected' || status === 'on_review'
  const endDate = validityEnd(order)

  let content = null

  if (authLoading || (loading && !order)) {
    content = <LoadingSlip />
  } else if (!user) {
    content = (
      <Notice
        title="Увійдіть, щоб оплатити тариф"
        text="Рахунок прив’язаний до вашого акаунта — увійдіть, і ми повернемо вас на цю саму сторінку оплати."
      >
        <Link
          to={`/login?next=${encodeURIComponent(next)}`}
          className="inline-flex w-full items-center justify-center rounded-lg bg-buy px-4 py-2.5 font-sans text-[13px] font-bold text-white transition-all duration-200 hover:bg-buy-dark active:scale-[0.99]"
        >
          Увійти в акаунт
        </Link>
        <Link
          to={TARIFFS_TO}
          className="inline-flex w-full items-center justify-center rounded-lg border border-line px-4 py-2.5 font-sans text-[13px] font-semibold text-text transition-colors hover:border-primary/50 hover:text-primary"
        >
          До тарифів
        </Link>
      </Notice>
    )
  } else if (error && !order) {
    const missing = errorStatus === 403 || errorStatus === 404
    content = (
      <Notice
        title={missing ? 'Замовлення не знайдено' : 'Не вдалося відкрити рахунок'}
        text={
          missing
            ? 'Це замовлення належить іншому акаунту або його вже не існує. Оберіть тариф — і ми створимо новий рахунок.'
            : error
        }
      >
        <button
          type="button"
          onClick={() => setAttempt((value) => value + 1)}
          className="inline-flex w-full items-center justify-center rounded-lg bg-buy px-4 py-2.5 font-sans text-[13px] font-bold text-white transition-all duration-200 hover:bg-buy-dark active:scale-[0.99]"
        >
          Спробувати ще
        </button>
        <Link
          to={TARIFFS_TO}
          className="inline-flex w-full items-center justify-center rounded-lg border border-line px-4 py-2.5 font-sans text-[13px] font-semibold text-text transition-colors hover:border-primary/50 hover:text-primary"
        >
          До тарифів
        </Link>
      </Notice>
    )
  } else if (!order) {
    content = (
      <Notice
        title="Рахунок порожній"
        text="Ми не отримали даних замовлення. Спробуйте відкрити сторінку ще раз або оберіть тариф заново."
      >
        <Link
          to={TARIFFS_TO}
          className="inline-flex w-full items-center justify-center rounded-lg bg-buy px-4 py-2.5 font-sans text-[13px] font-bold text-white transition-all duration-200 hover:bg-buy-dark active:scale-[0.99]"
        >
          До тарифів
        </Link>
      </Notice>
    )
  } else {
    content = (
      <>
        {/* ── The slip's heading ───────────────────────────────────────── */}
        <nav
          aria-label="Навігація"
          className="flex flex-wrap items-center gap-1.5 font-sans text-[11.5px] text-text-muted"
        >
          <Link to={TARIFFS_TO} className="transition-colors hover:text-primary">
            Тарифи
          </Link>
          <span aria-hidden="true">/</span>
          <span className="font-semibold text-text">Оплата тарифу</span>
        </nav>

        {/* One tight head, the same rhythm as the price list: a small brass
            kicker, a 24/28px title on the gold rule of a ledger sheet, and ONE
            line that carries the order number and its date. No landing-size
            band — the amount must be in sight without scrolling. */}
        <div className="mt-2 flex flex-wrap items-end justify-between gap-2">
          <div className="rule-gold min-w-0">
            <p className="font-sans text-[9.5px] font-bold uppercase tracking-[0.2em] text-primary">
              Рахунок
            </p>
            <h1 className="mt-0.5 font-serif text-2xl font-extrabold leading-[1.1] tracking-tight text-text sm:text-3xl">
              Оплата тарифу {brand}
            </h1>
            <p className="mt-1 font-sans text-[12px] leading-snug text-text-muted">
              Замовлення {orderNumberLabel(order)} · створено {formatDateUk(order.createdAt)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-sans text-[10px] font-bold uppercase tracking-[0.08em] ${statusBadgeClass(
                status
              )}`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${statusDotClass(status)}`}
                aria-hidden="true"
              />
              {orderStatusLabel(status)}
            </span>
            <button
              type="button"
              onClick={() => setAttempt((value) => value + 1)}
              disabled={loading}
              className="rounded-lg border border-line bg-surface px-2.5 py-1.5 font-sans text-[10.5px] font-bold text-text-muted transition-colors hover:border-primary/50 hover:text-primary disabled:opacity-60"
            >
              {loading ? 'Оновлюємо…' : 'Оновити статус'}
            </button>
          </div>
        </div>

        <div className="mt-2.5">
          <OrderSteps order={order} />
        </div>

        {/* On a phone the card number and the upload sit below the whole
            summary, two screens down. One chip takes the buyer straight there
            instead of leaving them to scroll and hunt for the file input. */}
        {canAttach ? (
          <div className="mt-2 flex md:hidden">
            <button
              type="button"
              onClick={() => scrollToSection('requisites-block')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-primary/30 bg-primary/[0.06] px-2.5 py-1.5 font-sans text-[11px] font-bold text-primary transition-colors hover:border-primary/60"
            >
              Реквізити та квитанція
              <svg
                width={11}
                height={11}
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M12 5v14" />
                <path d="M19 12l-7 7-7-7" />
              </svg>
            </button>
          </div>
        ) : null}

        <div id="order-status">
          <StatusBanner order={order} onGoToReceipt={canAttach ? scrollToReceipt : null} />
        </div>

        {/* ── The invoice: what is bought on the left, how it is paid on
            the right. Two columns from a tablet; one stack on a phone, where
            the amount, the purpose, the card and the receipt follow each other
            in the order the buyer needs them. ───────────────────────────── */}
        <div className="mt-3 grid items-start gap-3 md:grid-cols-[minmax(0,1fr)_340px]">
          <TariffInvoicePanel
            order={order}
            brand={brand}
            buyerName={user?.name || user?.email || ''}
          />

          <div className="space-y-3">
            {canAttach ? (
              <>
                <div id="requisites-block">
                  <PaymentRequisitesBlock
                    settings={settings}
                    amount={amount}
                    pending={status !== 'on_review'}
                  />
                </div>

                <div id="receipt-block">
                  <ReceiptUploader
                    orderId={order.id}
                    existing={receipt}
                    sending={sending}
                    error={sendError}
                    allowReplace
                    actionLabel={
                      receipt ? 'Надіслати нову квитанцію' : 'Відправити оплату на перевірку'
                    }
                    onSubmit={sendReceipt}
                  />
                </div>
              </>
            ) : status === 'paid' ? (
              <div className="overflow-hidden rounded-xl border border-buy/30 bg-surface card-lit">
                <div className="h-1 w-full bg-buy" />
                <div className="p-3.5">
                  <p className="inline-flex items-center gap-1.5 rounded-full border border-buy/25 bg-buy/10 px-2.5 py-1 font-sans text-[9.5px] font-bold uppercase tracking-[0.1em] text-buy">
                    Тариф активовано
                  </p>
                  <p className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-1">
                    <span className="font-serif text-[19px] font-semibold uppercase leading-none tracking-[0.05em] text-text">
                      {order.planName}
                    </span>
                    <span className="font-sans text-[12px] font-bold text-text-muted">
                      {listingsLabel(order.publications)}
                    </span>
                  </p>
                  {/* The same ruled rows as the invoice beside it — one slip,
                      not two different tables. */}
                  <dl className="mt-2 border-t border-line">
                    <SlipRow
                      label="Оплату підтверджено"
                      value={order.paidAt ? formatDateUk(order.paidAt) : '—'}
                    />
                    <SlipRow
                      label="Тариф діє до"
                      value={endDate || 'Без обмеження строку'}
                    />
                    {Number(order.vipCount) + Number(order.topCount) > 0 ? (
                      <SlipRow label="Розміщення" value={placementsLabel(order)} />
                    ) : null}
                  </dl>
                  <p className="mt-2 font-sans text-[11.5px] leading-relaxed text-text-muted">
                    Публікації та VIP/ТОП-розміщення вже на вашому акаунті — квитанція більше не
                    потрібна.
                  </p>
                  {receipt ? (
                    <p className="mt-1.5 break-words font-sans text-[10.5px] text-text-muted">
                      Квитанція: {receipt.originalName || 'файл'} ·{' '}
                      {receipt.uploadedAt ? formatDateTimeUk(receipt.uploadedAt) : ''}
                    </p>
                  ) : null}
                  <Link
                    to="/account/tariff"
                    className="mt-2.5 inline-flex w-full items-center justify-center rounded-lg bg-buy px-4 py-2.5 font-sans text-[12.5px] font-bold text-white transition-all duration-200 hover:bg-buy-dark active:scale-[0.99]"
                  >
                    Перейти до мого тарифу
                  </Link>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-line bg-surface px-3.5 py-3.5 text-center card-lit">
                <p className="font-sans text-[13px] leading-relaxed text-text-muted">
                  {status === 'cancelled'
                    ? 'Замовлення скасовано — гроші не списувались. Оберіть тариф, щоб створити новий рахунок.'
                    : 'Це замовлення вже закрите. Історія покупок зберігається в особистому кабінеті.'}
                </p>
                <Link
                  to={TARIFFS_TO}
                  className="mt-3 inline-flex w-full items-center justify-center rounded-lg bg-buy px-4 py-2.5 font-sans text-[13px] font-bold text-white transition-all duration-200 hover:bg-buy-dark active:scale-[0.99]"
                >
                  Обрати тариф
                </Link>
              </div>
            )}

            <p className="px-1 font-sans text-[10px] leading-relaxed text-text-muted">
              Оплату підтверджує власник сайту вручну — сайт не бачить банківської виписки. Суму{' '}
              {hryvnia(amount)} і умови пакета зафіксовано на сервері: змінити їх зі сторінки
              неможливо.
            </p>
          </div>
        </div>
      </>
    )
  }

  return (
    <PageShell
      // The header above sits in the normal flow, so the invoice starts a
      // compact step below it instead of a landing-size 96/112px band: on a
      // phone the amount due is visible without scrolling past empty paper.
      className="pb-10 pt-4 sm:pt-5"
      // A receipt dropped NEXT to the upload block would otherwise make the
      // browser open the file and throw away the half-filled invoice. Here the
      // page simply keeps the buyer where they are.
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => event.preventDefault()}
    >
      {/* No decorative bar above the breadcrumb: the gold rule of the head is
          already the marker of a ledger sheet, and a second ornament would only
          push the amount one line further down on a phone. */}
      {content}
    </PageShell>
  )
}
