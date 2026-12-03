import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../store/authStore.jsx'
import { useWallet } from '../../store/walletStore.jsx'
import { useSiteTexts } from '../../store/siteTexts.jsx'
import { scrollToTop } from '../../lib/scroll.js'
import ServiceCheckoutReceipt from './ServiceCheckoutReceipt.jsx'
import useAdOffers, { offerRow } from '../../hooks/useAdOffers.js'
import { receiptFileCheck } from '../../lib/orderStatus.js'
import {
  cancelServicePayment,
  claimServicePayment,
  createServicePayment,
  loadOwnListing,
  normalizeServiceQuote,
  openListingPayment,
  payFromBalance,
  prepareServicePayment,
  purchaseKey,
  safeTerm,
  serviceKind,
  servicePayload,
  termOf,
  uploadPaymentReceipt,
} from './serviceCheckout.js'

// «Оплата послуги» — /payment/:kind/:id
//
// A seller who chose a paid service for a listing used to finish inside a small
// dialog. Now they land here: one page, one receipt, one green button. The page
// owns every step of the conversation with the server —
//
//   1. price the service (nothing is created yet),
//   2. record the payment request and give it a code,
//   3. take the proof of transfer,
//   4. «Я переказав(ла)» → the owner's queue.
//
// — and keeps the address meaningful: ?tier=vip|top picks the paid row,
// ?plan=…&placement=… the plan placement. The price is never computed here; the
// server answers with it, so the slip can only print what will really be
// charged. Nothing on this page can activate a service: only the owner's
// confirmation in the panel does that.

// Where «До моїх товарів» leads. The seller cabinet now lives inside the one
// account (/account), and its listings tab is «Мої оголошення» — the old
// /seller/dashboard?tab=products address redirects there and drops the tab.
const PRODUCTS_TO = '/account?tab=listings'

export default function ServiceCheckoutPage() {
  const { kind: rawKind, id } = useParams()
  const { search } = useLocation()
  const [params] = useSearchParams()
  const { user, loading: authLoading } = useAuth()
  const {
    balance,
    loading: walletLoading,
    applySpend,
    refresh: refreshWallet,
    refreshPayments,
  } = useWallet()
  const { t } = useSiteTexts()
  const brand = t('brand.name', 'Market')

  const tierParam = params.get('tier') || ''
  const planParam = params.get('plan') || ''
  // The LENGTH of a paid row, when the seller picked one in the sheet. It is
  // read through `safeTerm()`: an address without a term, with a broken one or
  // with a term the price list no longer sells gives 0 — «the row's own length»
  // — instead of a null the receipt would crash on. The server still prices the
  // length it actually sells.
  const daysParam = params.get('days') || ''
  const tier = tierParam.toLowerCase() === 'top' ? 'top' : 'vip'
  const plan = planParam || '7d'
  const placement = params.get('placement') || 'top'
  const kind = serviceKind(rawKind, { plan: planParam })
  const days = safeTerm(daysParam)

  const payload = useMemo(
    () => servicePayload({ kind, id, tier, plan, placement, days }),
    [kind, id, tier, plan, placement, days]
  )

  const [service, setService] = useState(null)
  const [card, setCard] = useState(null)
  const [listing, setListing] = useState(null)
  const [request, setRequest] = useState(null)
  // The LENGTH of the request on screen, when one is shown. A request knows the
  // term it was opened for, and that term is what the receipt must print — even
  // when the seller reloads an address that no longer carries `?days=…`. 0 means
  // «nothing to override»: the quote of the server answers instead.
  const [requestDays, setRequestDays] = useState(0)
  const [paid, setPaid] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState('')
  const [receiptUrl, setReceiptUrl] = useState('')
  // «Спробувати ще» on the error panel — re-runs the very same pricing request.
  const [attempt, setAttempt] = useState(0)
  // One purchase attempt = one key. Two clicks (or a retry after a timeout)
  // send the same key, so the server answers the second call with the purchase
  // the first one already made instead of charging the balance twice. The key
  // changes only when WHAT is bought changes — a different row or a different
  // term is a different purchase.
  const purchase = useMemo(() => purchaseKey(), [kind, id, tier, plan, placement, days])
  // A click that is already on its way. The state flag below paints the button,
  // this one blocks a second call that arrives before React has re-rendered.
  const inFlightRef = useRef(false)

  // The campaigns of this service, for the end of the deal printed under the
  // amount. The numbers themselves (base price, saving, amount) are the
  // server's own quote inside `service` — the campaign only adds its name and
  // the moment it ends, so a slip can never show a discount that was not charged.
  const { offers } = useAdOffers()
  const promo = useMemo(() => {
    const base = Math.round(Number(service?.basePrice) || 0)
    const saving = Math.round(Number(service?.discountAmount) || 0)
    if (!service || saving <= 0 || base <= saving) return null
    const term = termOf(service, days)
    const row = term > 0 ? offerRow(offers, tier, term) : null
    return {
      basePrice: base,
      saving,
      title: row?.promotionTitle || service?.meta?.priceSnapshot?.promotionTitle || '',
      endsLabel: row?.endsLabel || '',
    }
  }, [service, offers, tier, days])

  useEffect(() => {
    scrollToTop('auto')
  }, [])

  // The price, the requisites and the listing — read once the account is known,
  // and again on «Спробувати ще». Nothing is created by this request.
  useEffect(() => {
    if (authLoading) return undefined
    if (!kind || !user) {
      setLoading(false)
      return undefined
    }

    let alive = true
    setLoading(true)
    setError('')

    // The balance the green button reads must be the SERVER's, not a copy the
    // header loaded minutes ago: «на балансі 3 652 ₴» has to be true at the
    // moment the seller presses «Сплатити з балансу».
    Promise.resolve(refreshWallet?.()).catch(() => {})

    Promise.all([
      prepareServicePayment(payload),
      loadOwnListing(id).catch(() => null),
      openListingPayment(id),
    ])
      .then(([prepared, own, open]) => {
        if (!alive) return
        // ONE shape for the quote, whatever the server could answer: a complete
        // object with a real length, or `null` when there is nothing to price.
        // Nothing on this page reads `.days` off an unchecked value again.
        const quote = normalizeServiceQuote(prepared?.service, { fallbackDays: days })
        setCard(prepared?.card || null)
        setListing(own)
        if (!quote) {
          setService(null)
          setError(
            'Не вдалося отримати ціну послуги. Оновіть сторінку або спробуйте ще раз — гроші не списано.'
          )
          setLoading(false)
          return
        }
        setService(quote)
        // A request opened earlier and still unpaid is shown as it is — the
        // same transfer must never be recorded twice. Only one for THIS
        // service: a plan payment must not be mistaken for a paid row, one
        // plan must not be mistaken for another, and a request for 7 days must
        // not be shown as the receipt of 14 days.
        //
        // `open` is `null` when there is none — the receipt page used to read
        // its term straight away, and that null dereference («Cannot read
        // properties of null (reading 'days')») is what broke this screen.
        const openTerm = safeTerm(open?.days) || safeTerm(open?.durationDays)
        const sameTerm = !payload.days || !openTerm || openTerm === payload.days
        if (
          open &&
          String(open.tier || '') === String(payload.tier || '') &&
          String(open.plan || '') === String(payload.plan || '') &&
          sameTerm
        ) {
          setRequest(open)
          setRequestDays(openTerm)
          setReceiptUrl(open.receiptUrl || '')
        }
        setLoading(false)
      })
      .catch((err) => {
        if (!alive) return
        setError(err?.message || 'Не вдалося підготувати оплату')
        setLoading(false)
      })

    return () => {
      alive = false
    }
  }, [authLoading, user, kind, id, payload, days, attempt, refreshWallet])

  // «Оплатити» — the request is recorded and gets its code. The money has not
  // moved: the row is written as `pending` and waits for the transfer. The
  // server answers a repeat of the same purchase with the request it already
  // has, so a double click cannot open a second one.
  async function pay() {
    if (inFlightRef.current) return
    inFlightRef.current = true
    setBusy(true)
    setError('')
    try {
      const created = await createServicePayment(payload, { submit: false })
      setRequest(created?.request || null)
      // The request carries the term it was opened for; the receipt prints that
      // term, so a later reload of an address without `?days=` still shows the
      // length that was actually bought.
      setRequestDays(
        safeTerm(created?.request?.days) ||
          safeTerm(created?.request?.durationDays) ||
          termOf(service, days)
      )
      if (created?.card) setCard(created.card)
      scrollToTop()
    } catch (err) {
      setError(err?.message || 'Не вдалося створити заявку на оплату')
    } finally {
      inFlightRef.current = false
      setBusy(false)
    }
  }

  async function uploadReceipt(file) {
    if (!file) return
    // The same rule the server applies, checked here first: a PNG, JPG or PDF up
    // to 10 MB. A wrong file is answered immediately instead of after a round
    // trip that also costs the buyer their upload.
    const local = receiptFileCheck(file)
    if (!local.ok) {
      setUploadError(local.error)
      return
    }
    setUploading(true)
    setUploadError('')
    try {
      const uploaded = await uploadPaymentReceipt(file)
      setReceiptUrl(uploaded?.url || '')
    } catch (err) {
      setUploadError(err?.message || 'Не вдалося завантажити квитанцію')
    } finally {
      setUploading(false)
    }
  }

  async function claim() {
    if (!request?.id) return
    setBusy(true)
    setError('')
    try {
      const updated = await claimServicePayment(request.id, receiptUrl)
      setRequest(updated || request)
      await refreshPayments?.()
    } catch (err) {
      setError(err?.message || 'Не вдалося позначити переказ')
    } finally {
      setBusy(false)
    }
  }

  async function withdraw() {
    if (!request?.id) return
    setBusy(true)
    setError('')
    try {
      const updated = await cancelServicePayment(request.id)
      setRequest(updated || { ...request, status: 'cancelled' })
    } catch (err) {
      setError(err?.message || 'Не вдалося скасувати заявку')
    } finally {
      setBusy(false)
    }
  }

  function restart() {
    setRequest(null)
    setRequestDays(0)
    setReceiptUrl('')
    setError('')
    setUploadError('')
    scrollToTop()
  }

  // A seller may already have money on the wallet. Then the transfer is
  // pointless, so the server pays from the balance — or answers with a card
  // request when the balance is short, and the slip continues as a transfer.
  //
  // ONE CHARGE. The attempt key is sent with the call (see `purchase` above),
  // the second click of the same purchase is blocked here before React has
  // re-rendered, and the server re-reads the balance, the price and the term
  // and closes any transfer that was opened earlier for this very service —
  // so a service is never paid twice, by one method or by two.
  async function payWithBalance() {
    if (inFlightRef.current) return
    inFlightRef.current = true
    setBusy(true)
    setError('')
    try {
      const result = await payFromBalance({
        kind,
        id,
        tier,
        plan,
        placement,
        days,
        idempotencyKey: purchase,
      })
      if (result?.needsPayment) {
        // The balance on the server turned out to be short: the purchase
        // continues as a transfer, on the request the server just opened.
        setRequest(result.request || null)
        setRequestDays(
          safeTerm(result?.request?.days) ||
            safeTerm(result?.request?.durationDays) ||
            termOf(service, days)
        )
        if (result.card) setCard(result.card)
        await refreshWallet?.().catch(() => {})
        return
      }
      setPaid(result?.promotion || null)
      // The transfer that might have been left open for this service is closed
      // on the server in the same write; the screen must not offer it again.
      setRequest(null)
      setRequestDays(0)
      setReceiptUrl('')
      await applySpend?.(result)
      scrollToTop()
    } catch (err) {
      setError(err?.message || 'Не вдалося оплатити з балансу')
    } finally {
      inFlightRef.current = false
      setBusy(false)
    }
  }

  const phase = paid
    ? 'paid'
    : request?.status === 'claimed'
      ? 'claimed'
      : request?.status === 'cancelled'
        ? 'cancelled'
        : request
          ? 'created'
          : 'ready'

  const nextPath = `/payment/${rawKind}/${id}${search || ''}`

  let content = null

  if (!kind) {
    content = (
      <Notice
        title="Такої послуги немає"
        text="Адреса сторінки стосується іншого типу оплати. Рекламу об’явлення можна замовити зі списку своїх товарів."
      />
    )
  } else if (authLoading || (loading && user)) {
    content = (
      <div className="mx-auto w-full max-w-xl animate-pulse rounded-2xl border border-line bg-surface p-6">
        <div className="h-3 w-28 rounded bg-bg" />
        <div className="mt-3 h-6 w-2/3 rounded bg-bg" />
        <div className="mt-4 h-14 rounded-xl bg-bg" />
        <div className="mt-4 space-y-2">
          <div className="h-4 rounded bg-bg" />
          <div className="h-4 rounded bg-bg" />
          <div className="h-4 w-2/3 rounded bg-bg" />
        </div>
        <div className="mt-6 h-24 rounded-xl bg-bg" />
        <div className="mt-3 h-12 rounded-xl bg-bg" />
      </div>
    )
  } else if (!user) {
    content = (
      <Notice
        title="Увійдіть, щоб оплатити"
        text="Реклама прив’язана до вашого акаунта — увійдіть, і ми повернемо вас на цю саму сторінку оплати."
        action={
          <Link
            to={`/login?next=${encodeURIComponent(nextPath)}`}
            className="inline-flex w-full items-center justify-center rounded-lg bg-buy px-4 py-3 font-sans text-sm font-bold text-white transition-all duration-200 hover:bg-buy-dark active:scale-[0.99]"
          >
            Увійти в акаунт
          </Link>
        }
      />
    )
  } else if (error && !service) {
    content = (
      <Notice
        title="Не вдалося підготувати оплату"
        text={error}
        action={
          <button
            type="button"
            onClick={() => setAttempt((value) => value + 1)}
            className="inline-flex w-full items-center justify-center rounded-lg bg-buy px-4 py-3 font-sans text-sm font-bold text-white transition-all duration-200 hover:bg-buy-dark active:scale-[0.99]"
          >
            Спробувати ще
          </button>
        }
      />
    )
  } else {
    content = (
      <ServiceCheckoutReceipt
        service={service}
        card={card}
        listing={listing}
        brand={brand}
        request={request}
        paid={paid}
        termDays={requestDays || days}
        phase={phase}
        busy={busy}
        error={service ? error : ''}
        uploading={uploading}
        uploadError={uploadError}
        receiptUrl={receiptUrl}
        balance={balance}
        walletLoading={walletLoading}
        promo={promo}
        doneTo={PRODUCTS_TO}
        onPay={pay}
        onClaim={claim}
        onCancel={withdraw}
        onRestart={restart}
        onUploadReceipt={uploadReceipt}
        onPayFromBalance={payWithBalance}
      />
    )
  }

  return (
    <section className="bg-bg pb-10 pt-4 sm:pt-5">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <div className="h-1 w-20 rounded-full bg-gradient-to-r from-primary to-secondary shadow-sm shadow-primary/30" />

        <nav
          aria-label="Навігація"
          className="mt-5 flex flex-wrap items-center gap-1.5 font-sans text-[12px] text-text-muted"
        >
          <Link to={PRODUCTS_TO} className="transition-colors hover:text-primary">
            Мої товари
          </Link>
          <span aria-hidden="true">/</span>
          <span className="font-semibold text-text">Оплата послуги</span>
        </nav>

        <div className="mt-6">{content}</div>
      </div>
    </section>
  )
}

/** The quiet panel the page shows instead of a receipt: nothing to pay, and one
 *  honest sentence about why. */
function Notice({ title, text, action = null }) {
  return (
    <div className="mx-auto w-full max-w-md rounded-2xl border border-line bg-surface p-6 text-center card-lit">
      <p className="font-sans text-[10px] font-bold uppercase tracking-[0.2em] text-primary">
        Оплата послуги
      </p>
      <h1 className="mt-2 font-serif text-xl font-extrabold leading-tight text-text">{title}</h1>
      <p className="mt-2 font-sans text-[13px] leading-relaxed text-text-muted">{text}</p>

      <div className="mt-5 space-y-2">
        {action}
        <Link
          to={PRODUCTS_TO}
          className="inline-flex w-full items-center justify-center rounded-lg border border-line px-4 py-2.5 font-sans text-[13px] font-semibold text-text transition-colors hover:border-primary/50 hover:text-primary"
        >
          До моїх товарів
        </Link>
      </div>
    </div>
  )
}
