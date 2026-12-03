// Сторінка замовлення «Тов-баннера» — /advertising/product-banner/:orderNumber/pay
//
// ОДИН ЕКРАН НА ВСЮ ОПЛАТУ. Сюди веде кнопка «Оформити замовлення», сюди ж
// повертає посилання з листа, з кабінету й пошук «за номером і телефоном».
// Гість відкриває її ключем у адресі (?token=…), зареєстрований — своєю сесією,
// власник — токеном панелі; вирішує це сервер, а не ця сторінка.
//
// ЩО ТУТ МОЖНА ЗРОБИТИ: побачити суму й реквізити, скопіювати призначення
// платежу (у ньому номер замовлення), прикріпити квитанцію, сказати «я
// переказав(ла)» і — поки нічого не сплачено — закрити замовлення.
//
// ЧОГО ТУТ НЕ МОЖНА ЗРОБИТИ: увімкнути банер. Показ починається тільки після
// того, як власник підтвердить переказ у панелі; доти сторінка чесно каже
// «очікує оплати». Стан читається з сервера (GET /api/product-banner/orders/…),
// тому відкрита вкладка не може показати «показується» для неоплаченого банера.
//
// ПОКИ ТРИВАЄ ПЕРЕВІРКА, сторінка тихо перечитує себе раз на 30 секунд: покупець
// бачить «банер показується» без жодного натискання. В інших станах кнопка
// «Оновити статус» робить те саме, коли покупець сам захоче.
//
// РЕКВІЗИТИ ЧИТАЮТЬСЯ, А НЕ ЗАШИТІ. Картка приходить із сервера — або з копії,
// замороженої в самому замовленні (саме її покупець бачив, коли оформлював), або
// з поточної сторінки реквізитів у панелі, якщо замовлення старше за цю копію.
// Номер картки не живе ні в цьому файлі, ні в браузері.
//
// КОЛИ ВЛАСНИК ЗУПИНИВ ПРИЙОМ ОПЛАТИ, сторінка не показує ні картки, ні кнопки
// «я переказав(ла)», ні завантаження квитанції: замість них — чесний напис із
// причиною. Сервер відмовляє тим самим правилом, тож відкрита вкладка не може
// відкрити платіж, якого власник не приймає.

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../store/authStore.jsx'
import PageShell, { PageHead } from '../../components/layout/PageShell.jsx'
import CopyField from '../../components/ui/CopyField.jsx'
import { scrollToTop } from '../../lib/scroll.js'
import { formatKyivDateTime } from '../../lib/productBanner.js'
import {
  BANNER_ORDER_ACCESS_MESSAGE,
  bannerOrderAcceptsPayment,
  bannerOrderSummary,
} from '../../lib/bannerOrder.js'
import {
  bannerReceiptUrl,
  cancelBannerOrder,
  claimBannerPayment,
  fetchBannerOrder,
  uploadBannerReceipt,
} from '../../services/bannerOrdersApi.js'
import useBannerPaymentSettings from '../../hooks/useBannerPaymentSettings.js'
import BannerOrderSummary, { BannerOrderPills } from './BannerOrderSummary.jsx'
import PaymentRequisitesBlock from '../payment/PaymentRequisitesBlock.jsx'
import ReceiptUploader from '../payment/ReceiptUploader.jsx'

/** Куди веде «замовити ще» і «продовжити показ» — та сама публічна форма. */
const ORDER_FORM_PATH = '/advertising/product-banner'

/** Де гість шукає своє замовлення, якщо загубив посилання. */
const STATUS_PATH = '/advertising/order-status'

/** «12.11.2026, 14:20» уже приходить зі сервера — тут лише його відсутність. */
const dash = (value) => value || '—'

/**
 * Реквізити з відповіді сервера → форма, яку малює PaymentRequisitesBlock.
 * Сервер віддає або копію, заморожену в замовленні (`source: 'order'`), або
 * поточний рядок реквізитів (`source: 'live'`), або — коли власник зупинив
 * прийом оплати — сам лише напис без картки (`enabled: false`).
 * Блок друкує `recipientName`/`bankName`; старіші відповіді звали ті поля
 * `cardHolder`/`bank`, і обидва варіанти приймаються, щоб жоден рядок не зник.
 */
function requisitesOf(payment) {
  if (!payment) return null
  return {
    // The name of the SERVICE the transfer buys — «MARKET.COM.UA» — printed
    // above the card and never in place of the card holder's own name.
    serviceName: String(payment.serviceName || ''),
    cardNumber: String(payment.cardNumber || ''),
    recipientName: String(payment.recipientName || payment.cardHolder || ''),
    iban: String(payment.iban || ''),
    bankName: String(payment.bankName || payment.bank || ''),
    instructions: String(payment.instructions || ''),
    enabled: payment.enabled !== false,
    notice: String(payment.notice || ''),
    hasFrozenCopy: Boolean(payment.hasFrozenCopy),
    frozenAt: String(payment.frozenAt || ''),
    source: String(payment.source || ''),
  }
}

function CheckGlyph({ size = 14 }) {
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

function ClockGlyph({ size = 14 }) {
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

function CrossGlyph({ size = 14 }) {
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

/** The one sentence «що зараз відбувається і що робити» — над усією сторінкою. */
function StateBanner({ summary, closed = false, closedNotice = '' }) {
  const status = summary.status
  const review = summary.paymentState === 'review'

  if (status === 'active') {
    return (
      <div
        id="banner-state"
        role="status"
        className="mt-2.5 flex items-start gap-2.5 rounded-xl border border-buy/35 bg-buy/[0.07] px-3 py-2.5"
      >
        <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-buy text-white">
          <CheckGlyph size={11} />
        </span>
        <div className="min-w-0">
          <p className="font-sans text-[12px] font-extrabold text-text">
            Оплату підтверджено — банер показується на сторінках оголошень
          </p>
          <p className="mt-0.5 font-sans text-[12px] leading-snug text-text-muted">
            Строк {summary.termLabel} · реклама до {dash(summary.endsAtLabel)} · лишилось{' '}
            {summary.daysLeft} дн. Після цієї дати банер знімається з сайту сам.
          </p>
        </div>
      </div>
    )
  }

  if (status === 'paid') {
    return (
      <div
        id="banner-state"
        role="status"
        className="mt-2.5 flex items-start gap-2.5 rounded-xl border border-primary/35 bg-primary/[0.07] px-3 py-2.5"
      >
        <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-primary text-white">
          <ClockGlyph size={11} />
        </span>
        <div className="min-w-0">
          <p className="font-sans text-[12px] font-extrabold text-text">
            Оплату підтверджено — показ почнеться {dash(summary.startsAtLabel)}
          </p>
          <p className="mt-0.5 font-sans text-[12px] leading-snug text-text-muted">
            Строк {summary.termLabel} · реклама до {dash(summary.endsAtLabel)}.
          </p>
        </div>
      </div>
    )
  }

  if (status === 'expired') {
    return (
      <div
        id="banner-state"
        role="status"
        className="mt-2.5 flex items-start gap-2.5 rounded-xl border border-line bg-surface px-3 py-2.5"
      >
        <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-bg text-text-muted">
          <ClockGlyph size={11} />
        </span>
        <div className="min-w-0">
          <p className="font-sans text-[12px] font-extrabold text-text">Термін показу минув</p>
          <p className="mt-0.5 font-sans text-[12px] leading-snug text-text-muted">
            Банер знято зі сторінок оголошень {dash(summary.endsAtLabel)}. Можна замовити новий
            строк — зображення й посилання доведеться завантажити знову.
          </p>
          <Link
            to={ORDER_FORM_PATH}
            className="mt-1.5 inline-flex rounded-lg border border-line bg-surface px-2.5 py-1.5 font-sans text-[11px] font-bold text-text transition-colors hover:border-primary/50 hover:text-primary"
          >
            Замовити знову
          </Link>
        </div>
      </div>
    )
  }

  if (status === 'cancelled') {
    return (
      <div
        id="banner-state"
        role="status"
        className="mt-2.5 rounded-xl border border-line bg-surface px-3 py-2.5"
      >
        <p className="font-sans text-[12px] font-extrabold text-text">Замовлення скасовано</p>
        <p className="mt-0.5 font-sans text-[12px] leading-snug text-text-muted">
          Гроші за ним не списувались, банер не показувався. Новий строк замовляється як завжди —
          без реєстрації.
        </p>
      </div>
    )
  }

  if (status === 'rejected') {
    return (
      <div
        id="banner-state"
        role="alert"
        className="mt-2.5 flex items-start gap-2.5 rounded-xl border border-sold/35 bg-sold/[0.07] px-3 py-2.5"
      >
        <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-sold text-white">
          <CrossGlyph size={11} />
        </span>
        <div className="min-w-0">
          <p className="font-sans text-[12px] font-extrabold text-text">Оплату відхилено</p>
          <p className="mt-0.5 font-sans text-[12px] leading-snug text-text-muted">
            {summary.rejectReason ? (
              <>
                <span className="font-bold text-text">Причина: </span>
                {summary.rejectReason}.{' '}
              </>
            ) : null}
            Замовлення те саме: якщо переказ уже зроблено, платити вдруге не потрібно —
            прикріпіть іншу квитанцію й позначте оплату ще раз.
          </p>
        </div>
      </div>
    )
  }

  if (review) {
    return (
      <div
        id="banner-state"
        role="status"
        className="mt-2.5 flex items-start gap-2.5 rounded-xl border border-primary/35 bg-primary/[0.07] px-3 py-2.5"
      >
        <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-primary text-white">
          <ClockGlyph size={11} />
        </span>
        <div className="min-w-0">
          <p className="font-sans text-[12px] font-extrabold text-text">
            Оплату надіслано на перевірку
          </p>
          <p className="mt-0.5 font-sans text-[12px] leading-snug text-text-muted">
            Власник сайту звірить переказ — зазвичай це кілька годин у робочий час. Банер
            увімкнеться на куплений строк одразу після підтвердження, і ця сторінка покаже
            «показується» сама: тримати її відкритою не потрібно.
          </p>
        </div>
      </div>
    )
  }

  if (closed) {
    return (
      <div
        id="banner-state"
        role="status"
        className="mt-2.5 flex items-start gap-2.5 rounded-xl border border-sold/35 bg-sold/[0.07] px-3 py-2.5"
      >
        <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-sold text-white">
          <ClockGlyph size={11} />
        </span>
        <div className="min-w-0">
          <p className="font-sans text-[12px] font-extrabold text-text">
            Прийом оплати реклами тимчасово зупинено
          </p>
          <p className="mt-0.5 font-sans text-[12px] leading-snug text-text-muted">
            {closedNotice ||
              'Нові перекази зараз не приймаються. Замовлення збережено — номер і сума ті самі, і оплатити його можна буде, щойно власник відновить прийом оплати.'}
          </p>
          <p className="mt-1 font-sans text-[11px] leading-snug text-text-muted">
            Номер замовлення {summary.orderNumber ? `№${summary.orderNumber}` : ''} · сума{' '}
            <span className="font-bold tabular-nums text-text">{summary.totalPriceLabel}</span> ·
            гроші за ним не списувались.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div
      id="banner-state"
      role="status"
      className="mt-2.5 rounded-xl border border-primary/30 bg-primary/[0.06] px-3 py-2.5"
    >
      <p className="font-sans text-[12px] font-extrabold text-text">
        Замовлення чекає на оплату
      </p>
      <p className="mt-0.5 font-sans text-[12px] leading-snug text-text-muted">
        Перекажіть {summary.totalPriceLabel} на реквізити праворуч (на телефоні — нижче) й
        обов’язково вкажіть у призначенні платежу номер замовлення. Потім прикріпіть квитанцію
        й натисніть «Я переказав(ла)». Показ почнеться лише після підтвердження оплати.
      </p>
    </div>
  )
}

function Notice({ title, text, children }) {
  return (
    <div className="mx-auto w-full max-w-md overflow-hidden rounded-xl border border-line bg-surface card-lit">
      <div className="px-4 py-5 text-center">
        <p className="font-sans text-[9.5px] font-bold uppercase tracking-[0.2em] text-primary">
          Тов-баннер
        </p>
        <h1 className="mt-1 font-serif text-xl font-extrabold leading-tight text-text">{title}</h1>
        <p className="mt-1.5 font-sans text-[12.5px] leading-relaxed text-text-muted">{text}</p>
        <div className="mt-3 space-y-2">{children}</div>
      </div>
    </div>
  )
}

/**
 * «Скасувати замовлення» — одна й та сама кнопка з підтвердженням у двох станах:
 * коли покупець може платити і коли власник зупинив прийом оплати. Замкнене
 * замовлення, яке неможливо ні оплатити, ні закрити, — це глухий кут, а не
 * обережність.
 */
function CancelOrder({ summary, error = '', cancelling, confirm, onAsk, onKeep, onCancel }) {
  return (
    <div className="mt-2">
      {error ? (
        <p
          role="alert"
          className="mb-2 rounded-lg border border-sold/30 bg-sold/10 px-2.5 py-2 font-sans text-[11.5px] leading-snug text-sold"
        >
          {error}
        </p>
      ) : null}

      {confirm ? (
        <div className="rounded-lg border border-line bg-bg/60 p-2.5">
          <p className="font-sans text-[11px] leading-snug text-text">
            Закрити замовлення? Банер не показуватиметься, а номер
            {summary?.orderNumber ? ` №${summary.orderNumber}` : ''} більше не відкриється для
            оплати.
          </p>
          <div className="mt-2 flex gap-1.5">
            <button
              type="button"
              onClick={onCancel}
              disabled={cancelling}
              className="flex-1 rounded-lg border border-sold/40 bg-sold/[0.07] px-2.5 py-1.5 font-sans text-[11.5px] font-bold text-sold transition-colors hover:bg-sold/10 disabled:opacity-60"
            >
              {cancelling ? 'Закриваємо…' : 'Так, скасувати'}
            </button>
            <button
              type="button"
              onClick={onKeep}
              disabled={cancelling}
              className="flex-1 rounded-lg border border-line bg-surface px-2.5 py-1.5 font-sans text-[11.5px] font-semibold text-text-muted transition-colors hover:border-primary/50 hover:text-primary disabled:opacity-60"
            >
              Залишити
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={onAsk}
          disabled={cancelling}
          className="w-full rounded-lg border border-line px-3 py-2 font-sans text-[11.5px] font-semibold text-text-muted transition-colors hover:border-sold/40 hover:text-sold disabled:opacity-60"
        >
          Скасувати замовлення
        </button>
      )}
    </div>
  )
}

function LoadingSlip() {
  return (
    <>
      {/* The skeleton keeps the page's own head: a screen that is still loading
          is still named. Without it the first paint had no <h1> at all, and a
          visitor landing on a slow connection saw an untitled grey rectangle. */}
      <p className="font-sans text-[9.5px] font-bold uppercase tracking-[0.18em] text-text-muted">
        Реклама · Тов-баннер
      </p>
      <h1 className="mt-0.5 font-serif text-xl font-extrabold leading-tight tracking-tight text-text sm:text-2xl">
        Замовлення
      </h1>
      <div className="mt-3 grid animate-pulse gap-3 md:grid-cols-[minmax(0,1fr)_340px]">
        <div className="rounded-xl border border-line bg-surface p-4">
          <div className="h-3 w-24 rounded bg-bg" />
          <div className="mt-3 h-5 w-1/2 rounded bg-bg" />
          <div className="mt-4 h-20 rounded-xl bg-bg" />
          <div className="mt-3 space-y-2">
            <div className="h-3.5 rounded bg-bg" />
            <div className="h-3.5 w-2/3 rounded bg-bg" />
          </div>
        </div>
        <div className="space-y-3">
          <div className="h-32 rounded-xl border border-line bg-surface" />
          <div className="h-40 rounded-xl border border-line bg-surface" />
        </div>
      </div>
    </>
  )
}

export default function ProductBannerPayPage({
  // Handed in by a server-side render (and by the check script): the first
  // paint then shows a real order instead of a skeleton. A browser never
  // passes these — the page fetches its own order below.
  initialPayload = null,
  initialError = '',
  initialErrorStatus = 0,
}) {
  const { orderNumber = '' } = useParams()
  const [params] = useSearchParams()
  const { user } = useAuth()

  // The guest's key travels in the address: without an account it is the only
  // thing that proves this order is his to open.
  const token = params.get('token') || params.get('key') || ''

  const [payload, setPayload] = useState(initialPayload)
  const [loading, setLoading] = useState(!initialPayload && !initialError)
  const [error, setError] = useState(initialError)
  const [errorStatus, setErrorStatus] = useState(initialErrorStatus)
  const [attempt, setAttempt] = useState(0)

  const [claiming, setClaiming] = useState(false)
  const [claimError, setClaimError] = useState('')
  const [sending, setSending] = useState(false)
  const [uploadError, setUploadError] = useState('')
  const [cancelling, setCancelling] = useState(false)
  const [confirmCancel, setConfirmCancel] = useState(false)
  const [cancelError, setCancelError] = useState('')

  useEffect(() => {
    scrollToTop('auto')
  }, [])

  // A payload handed in (server rendering, the check script) is the truth for
  // the first paint; every later attempt reads the server again.
  const handed = Boolean(initialPayload)

  useEffect(() => {
    if (attempt === 0 && handed) return undefined

    let alive = true
    setLoading(true)
    setError('')

    fetchBannerOrder(orderNumber, token)
      .then((data) => {
        if (!alive) return
        setPayload(data || null)
        setErrorStatus(0)
        setLoading(false)
      })
      .catch((err) => {
        if (!alive) return
        setError(err?.message || 'Не вдалося відкрити замовлення')
        setErrorStatus(Number(err?.status) || 0)
        setLoading(false)
      })

    return () => {
      alive = false
    }
  }, [orderNumber, token, attempt, handed])

  const order = payload?.order || null
  const summary = useMemo(() => (order ? bannerOrderSummary(order) : null), [order])
  const requisites = useMemo(() => requisitesOf(payload?.payment), [payload])

  // The owner's switch, read again HERE and not only with the order: a page that
  // has been open for an hour must not keep inviting a transfer the owner has
  // stopped accepting. `open === null` means «перевірити не вдалося» — that is
  // NOT «закрито», so a lost signal never hides a card.
  const livePayment = useBannerPaymentSettings()
  const reloadLivePayment = livePayment.reload

  /** Both the order and the switch are re-read: one button, one truth. */
  const refresh = useCallback(() => {
    setAttempt((value) => value + 1)
    reloadLivePayment()
  }, [reloadLivePayment])

  // Closed if the ORDER's own answer says so (the server composed it a moment
  // ago) or if the live switch now says the same.
  const paymentsClosed =
    payload?.paymentsOpen === false || payload?.payment?.enabled === false || livePayment.open === false
  const closedNotice = requisites?.notice || livePayment.notice || ''

  // What the paused page promises: the order — and, if it has one, the FROZEN
  // copy of the requisites it was shown — is kept, not lost.
  const frozenHint = !summary
    ? ''
    : requisites?.hasFrozenCopy
      ? `Реквізити, які ви бачили при оформленні${
          requisites.frozenAt ? ` (${formatKyivDateTime(requisites.frozenAt)})` : ''
        }, збережено в замовленні — вони з’являться тут, щойно власник відновить прийом оплати.`
      : `Замовлення${summary.orderNumber ? ` №${summary.orderNumber}` : ''} збережено: номер, сума й строк не змінилися. Оплатити його можна буде після відновлення прийому оплати.`

  // While the owner is checking the transfer the page re-reads itself quietly:
  // the buyer keeps the tab open and sees «показується» without pressing
  // anything. Only in that one state — everywhere else the button is enough.
  const reviewing = summary?.paymentState === 'review'
  useEffect(() => {
    if (!reviewing) return undefined
    const timer = setInterval(() => setAttempt((value) => value + 1), 30_000)
    return () => clearInterval(timer)
  }, [reviewing])

  const purpose = order ? `Оплата Тов-баннера №${order.orderNumber || order.id}` : ''
  const receiptUrl = order ? bannerReceiptUrl(order.orderNumber || orderNumber, token) : ''

  async function sendReceipt(file) {
    if (!order || sending) return
    setSending(true)
    setUploadError('')
    try {
      // The slip is bound to THIS order: sending again replaces the file, it
      // never opens a second order or a second charge.
      const data = await uploadBannerReceipt(order.orderNumber || orderNumber, file, { token })
      if (data?.order) {
        setPayload({ order: data.order, payment: data.payment || payload?.payment || null })
        document.getElementById('banner-state')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      }
    } catch (err) {
      setUploadError(err?.message || 'Не вдалося прикріпити квитанцію')
    } finally {
      setSending(false)
    }
  }

  async function claim() {
    if (!order || claiming) return
    setClaiming(true)
    setClaimError('')
    try {
      const data = await claimBannerPayment(order.orderNumber || orderNumber, {
        token,
        method: 'card',
      })
      if (data?.order) {
        setPayload({ order: data.order, payment: data.payment || payload?.payment || null })
        document.getElementById('banner-state')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      }
    } catch (err) {
      setClaimError(err?.message || 'Не вдалося позначити оплату')
    } finally {
      setClaiming(false)
    }
  }

  async function cancel() {
    if (!order || cancelling) return
    setCancelling(true)
    setCancelError('')
    try {
      const data = await cancelBannerOrder(order.orderNumber || orderNumber, { token })
      if (data?.order) setPayload({ order: data.order, payment: payload?.payment || null })
      setConfirmCancel(false)
    } catch (err) {
      setCancelError(err?.message || 'Не вдалося скасувати замовлення')
    } finally {
      setCancelling(false)
    }
  }

  // «Можна платити» — це дві умови: замовлення ще приймає гроші І власник їх
  // приймає. Друга перевіряється на сервері теж, тож сторінка лише повторює
  // його відповідь, а не вирішує сама.
  const canPay = summary ? bannerOrderAcceptsPayment(order) : false
  const payReady = canPay && !paymentsClosed

  let content = null

  if (loading && !order) {
    content = <LoadingSlip />
  } else if (!order && error) {
    const closed = errorStatus === 403 || errorStatus === 404
    content = (
      <Notice
        title={closed ? 'Замовлення не відкрито' : 'Не вдалося відкрити замовлення'}
        text={closed ? `${BANNER_ORDER_ACCESS_MESSAGE} ${error}` : error}
      >
        <Link
          to={STATUS_PATH}
          className="inline-flex w-full items-center justify-center rounded-lg bg-buy px-4 py-2.5 font-sans text-[13px] font-bold text-white transition-all duration-200 hover:bg-buy-dark active:scale-[0.99]"
        >
          Знайти за номером і телефоном
        </Link>
        {closed ? null : (
          <button
            type="button"
            onClick={refresh}
            className="inline-flex w-full items-center justify-center rounded-lg border border-line px-4 py-2.5 font-sans text-[13px] font-semibold text-text transition-colors hover:border-primary/50 hover:text-primary"
          >
            Спробувати ще
          </button>
        )}
        <Link
          to={ORDER_FORM_PATH}
          className="inline-flex w-full items-center justify-center rounded-lg border border-line px-4 py-2.5 font-sans text-[13px] font-semibold text-text-muted transition-colors hover:border-primary/50 hover:text-primary"
        >
          Оформити нове замовлення
        </Link>
      </Notice>
    )
  } else if (!order) {
    content = (
      <Notice
        title="Замовлення порожнє"
        text="Ми не отримали даних замовлення. Відкрийте його ще раз або оформіть нове — ціни ті самі."
      >
        <Link
          to={ORDER_FORM_PATH}
          className="inline-flex w-full items-center justify-center rounded-lg bg-buy px-4 py-2.5 font-sans text-[13px] font-bold text-white transition-all duration-200 hover:bg-buy-dark active:scale-[0.99]"
        >
          До форми замовлення
        </Link>
      </Notice>
    )
  } else {
    content = (
      <>
        <nav
          aria-label="Навігація"
          className="flex flex-wrap items-center gap-1.5 font-sans text-[11.5px] text-text-muted"
        >
          <Link to={ORDER_FORM_PATH} className="transition-colors hover:text-primary">
            Тов-баннер
          </Link>
          <span aria-hidden="true">/</span>
          <span className="font-semibold text-text">Замовлення та оплата</span>
        </nav>

        <PageHead
          className="mt-2"
          kicker="Реклама · Тов-баннер"
          title={`Замовлення №${summary.orderNumber || summary.id}`}
          lead={`${summary.termLabel} показу на сторінках оголошень · ${summary.totalPriceLabel}${
            summary.hasDiscount ? ` (замість ${summary.basePriceLabel})` : ''
          }`}
          aside={
            <>
              <BannerOrderPills order={summary} />
              <button
                type="button"
                onClick={refresh}
                disabled={loading}
                className="rounded-lg border border-line bg-surface px-2.5 py-1.5 font-sans text-[10.5px] font-bold text-text-muted transition-colors hover:border-primary/50 hover:text-primary disabled:opacity-60"
              >
                {loading ? 'Оновлюємо…' : 'Оновити статус'}
              </button>
            </>
          }
        />

        <StateBanner summary={summary} closed={paymentsClosed} closedNotice={closedNotice} />

        {/* On a phone the money sits two screens below the amount. One chip
            takes the buyer straight to the card instead of hunting for it. */}
        {payReady ? (
          <div className="mt-2 flex md:hidden">
            <button
              type="button"
              onClick={() =>
                document
                  .getElementById('banner-pay-block')
                  ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
              }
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

        <div className="mt-3 grid items-start gap-3 md:grid-cols-[minmax(0,1fr)_340px]">
          <BannerOrderSummary order={order} receiptUrl={receiptUrl} />

          <div className="space-y-3">
            {canPay && !paymentsClosed ? (
              <>
                <section className="overflow-hidden rounded-xl border border-line bg-surface card-lit">
                  <header className="flex flex-wrap items-center justify-between gap-1.5 border-b border-line px-3 py-2">
                    <h2 className="font-sans text-[10px] font-bold uppercase tracking-[0.16em] text-primary">
                      Призначення платежу
                    </h2>
                    <span className="font-sans text-[10px] font-bold text-text-muted">
                      обов’язково в коментарі
                    </span>
                  </header>
                  <div className="p-3">
                    <CopyField
                      variant="row"
                      label="Призначення платежу"
                      value={purpose}
                      hint="Саме за ним власник знайде ваш переказ"
                    />
                    <p className="mt-2 font-sans text-[10.5px] leading-snug text-text-muted">
                      Перекажіть рівно{' '}
                      <span className="font-bold tabular-nums text-price">
                        {summary.totalPriceLabel}
                      </span>{' '}
                      — сума зафіксована в замовленні й не змінюється, навіть якщо акція
                      закінчиться.
                    </p>
                  </div>
                </section>

                <div id="banner-pay-block">
                  <PaymentRequisitesBlock
                    settings={requisites}
                    serviceName={requisites?.serviceName}
                    amount={summary.totalPrice}
                    pending={summary.paymentState !== 'review'}
                  />
                </div>

                <ReceiptUploader
                  sending={sending}
                  error={uploadError}
                  actionLabel={
                    summary.hasReceipt ? 'Надіслати нову квитанцію' : 'Відправити оплату на перевірку'
                  }
                  hint="Квитанція — скріншот або PDF із застосунку банку: на ній видно суму, дату й отримувача. Так власник швидше знайде ваш переказ; без квитанції позначити оплату теж можна."
                  notice="Банер увімкнеться лише після того, як адміністратор перевірить переказ."
                  onSubmit={sendReceipt}
                />

                <div className="rounded-xl border border-line bg-surface p-3 card-lit">
                  {claimError ? (
                    <p
                      role="alert"
                      className="mb-2 rounded-lg border border-sold/30 bg-sold/10 px-2.5 py-2 font-sans text-[11.5px] leading-snug text-sold"
                    >
                      {claimError}
                    </p>
                  ) : null}

                  <button
                    type="button"
                    onClick={claim}
                    disabled={claiming || sending}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-buy px-4 py-3 font-sans text-[13px] font-bold text-white transition-all duration-200 hover:bg-buy-dark active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {claiming ? 'Надсилаємо…' : 'Я переказав(ла)'}
                  </button>

                  <p className="mt-1.5 font-sans text-[10px] leading-snug text-text-muted">
                    Натисніть, коли переказ зроблено: замовлення перейде на перевірку оплати.
                    Гроші не списуються з сайту — ви переказуєте їх самі.
                  </p>

                  {cancelError ? (
                    <p
                      role="alert"
                      className="mt-2 rounded-lg border border-sold/30 bg-sold/10 px-2.5 py-2 font-sans text-[11.5px] leading-snug text-sold"
                    >
                      {cancelError}
                    </p>
                  ) : null}

                  <CancelOrder
                    summary={summary}
                    cancelling={cancelling}
                    confirm={confirmCancel}
                    onAsk={() => setConfirmCancel(true)}
                    onKeep={() => setConfirmCancel(false)}
                    onCancel={cancel}
                  />
                </div>
              </>
            ) : canPay ? (
              /* THE SWITCH IS OFF. The order still exists, its number, sum and
                 length are untouched, and the card it was quoted at is frozen
                 inside it — but no money may be sent right now, so no card is
                 printed and nothing can be claimed or attached. */
              <>
                <div id="banner-pay-block">
                  <PaymentRequisitesBlock
                    closed
                    settings={requisites}
                    serviceName={requisites?.serviceName}
                    notice={closedNotice}
                    closedHint={frozenHint}
                    amount={summary.totalPrice}
                    pending={summary.paymentState !== 'review'}
                  />
                </div>

                <div className="rounded-xl border border-line bg-surface p-3 card-lit">
                  <button
                    type="button"
                    onClick={refresh}
                    disabled={loading}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-primary/40 bg-primary/[0.06] px-3 py-2.5 font-sans text-[12px] font-bold text-primary transition-colors hover:border-primary/70 disabled:opacity-60"
                  >
                    {loading ? 'Перевіряємо…' : 'Перевірити, чи оплата вже відкрита'}
                  </button>

                  <p className="mt-1.5 font-sans text-[10px] leading-snug text-text-muted">
                    Щойно власник відновить прийом оплати, на цій сторінці з’являться реквізити,
                    призначення платежу й квитанція — номер замовлення лишається тим самим.
                  </p>

                  {livePayment.error ? (
                    <p className="mt-1.5 font-sans text-[10px] leading-snug text-text-muted">
                      Не вдалося перевірити прийом оплати ({livePayment.error}). Натисніть
                      «Перевірити» ще раз, коли буде зв’язок.
                    </p>
                  ) : null}

                  <CancelOrder
                    summary={summary}
                    error={cancelError}
                    cancelling={cancelling}
                    confirm={confirmCancel}
                    onAsk={() => setConfirmCancel(true)}
                    onKeep={() => setConfirmCancel(false)}
                    onCancel={cancel}
                  />
                </div>
              </>
            ) : (
              <div className="overflow-hidden rounded-xl border border-line bg-surface card-lit">
                <div className="p-3.5">
                  {summary.status === 'active' ? (
                    <p className="inline-flex items-center gap-1.5 rounded-full border border-buy/25 bg-buy/10 px-2.5 py-1 font-sans text-[9.5px] font-bold uppercase tracking-[0.1em] text-buy">
                      Банер показується
                    </p>
                  ) : null}
                  <p className="mt-2 font-sans text-[12.5px] leading-relaxed text-text-muted">
                    {summary.status === 'active'
                      ? `Реклама йде до ${dash(summary.endsAtLabel)} (${summary.daysLeft} дн. із ${summary.termLabel}). Щоб строк не переривався, новий замовляють до цієї дати.`
                      : summary.status === 'expired'
                        ? 'Строк минув — банер знято зі сторінок оголошень. Новий строк замовляється тією самою формою, без реєстрації.'
                        : summary.status === 'cancelled'
                          ? 'Замовлення закрито, гроші не списувались.'
                          : 'Показ уже оплачено — реквізити й квитанція більше не потрібні.'}
                  </p>

                  <Link
                    to={
                      summary.status === 'active'
                        ? `${ORDER_FORM_PATH}?days=${encodeURIComponent(summary.termDays || '')}`
                        : ORDER_FORM_PATH
                    }
                    className="mt-2.5 inline-flex w-full items-center justify-center rounded-lg bg-primary px-4 py-2.5 font-sans text-[12.5px] font-bold text-white transition-all duration-200 hover:brightness-110 active:scale-[0.99]"
                  >
                    {summary.status === 'active' ? 'Продовжити показ' : 'Замовити ще'}
                  </Link>
                </div>
              </div>
            )}

            <p className="px-1 font-sans text-[10px] leading-relaxed text-text-muted">
              Оплату підтверджує власник сайту вручну — сайт не бачить банківської виписки. Дані
              картки сайт не зберігає. Замовлення зберігається за номером
              {summary.orderNumber ? ` ${summary.orderNumber}` : ''} —{' '}
              {user ? (
                <Link
                  to="/account?tab=bannerOrders"
                  className="font-bold text-primary underline decoration-primary/30 underline-offset-2 hover:decoration-primary"
                >
                  воно є в кабінеті
                </Link>
              ) : (
                <Link
                  to={STATUS_PATH}
                  className="font-bold text-primary underline decoration-primary/30 underline-offset-2 hover:decoration-primary"
                >
                  перевірити стан без акаунта
                </Link>
              )}
              .
            </p>
          </div>
        </div>
      </>
    )
  }

  return (
    <PageShell
      className="pb-10 pt-4 sm:pt-5"
      // A receipt dropped NEXT to the upload block must not make the browser
      // open the file and throw away the half-filled page.
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => event.preventDefault()}
    >
      {content}
    </PageShell>
  )
}
