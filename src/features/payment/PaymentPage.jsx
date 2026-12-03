import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import useCheckoutSettings from '../../hooks/useCheckoutSettings.js'
import { create, markOrderPaid } from '../../services/api.js'
import { createOrderCardPayment, getMyOrder } from '../../services/paymentsApi.js'
import { useAuth } from '../../store/authStore.jsx'
import { useWallet } from '../../store/walletStore.jsx'
import { money } from '../checkout/checkoutOptions.js'
import { money as walletMoney } from '../../lib/payments.js'
import { scrollToTop } from '../../lib/scroll.js'
import PaymentCardBlock from './PaymentCardBlock.jsx'
import PaymentThanks from './PaymentThanks.jsx'
import CardPaymentPanel from './CardPaymentPanel.jsx'

// The payment page (/payment/:orderId) — the step between «Підтвердити
// замовлення» and a finished purchase.
//
// The order itself is already stored in the `carts` collection (the owner sees
// it in the admin panel), so this page does not create anything.
//
// The CARD is the way to pay here. The balance of the account is a wallet for
// promoting listings, not for buying goods, so it is never offered on this page:
// the buyer transfers the sum to the shop's card, writes the reference code in
// the comment and presses «Я переказав(ла)». The owner checks the bank and
// confirms — a transfer cannot confirm itself, because the site never sees the
// bank statement.
//
// The order details arrive from the checkout page through the router state.
// A reload keeps them for the same tab through a small sessionStorage snapshot
// (a display cache only — the order itself lives on the server), and the page
// also asks the server for the buyer's own order, so an order already paid
// shows a receipt instead of asking for money again.
//
// Every word on this page is edited by the owner in the admin panel
// («Оформлення замовлення» → «Оплата карткою»).

const LAST_ORDER_KEY = 'boxamazon.lastOrder.v1'

/** Marks, for this tab only, that the buyer already pressed «Я оплатив(ла)» —
 *  so a reload shows the thank-you state instead of the card again, which
 *  would invite a second transfer. */
const paidKey = (orderId) => `boxamazon.paid.${orderId}`

function readPaidFlag(orderId) {
  if (typeof window === 'undefined') return false
  try {
    return window.sessionStorage.getItem(paidKey(orderId)) === '1'
  } catch {
    return false
  }
}

function writePaidFlag(orderId) {
  try {
    window.sessionStorage.setItem(paidKey(orderId), '1')
  } catch {
    // A blocked storage only costs the reload state, never the confirmation.
  }
}

/** The order the buyer just placed, as the checkout page handed it over. */
function readCachedOrder(orderId) {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.sessionStorage.getItem(LAST_ORDER_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed || String(parsed.id) !== String(orderId)) return null
    return parsed
  } catch {
    return null
  }
}

export default function PaymentPage() {
  const { orderId } = useParams()
  const location = useLocation()
  const { settings } = useCheckoutSettings()
  const { user } = useAuth()
  const { claimPaymentRequest, cancelPaymentRequest, refresh: refreshWallet } = useWallet()

  const [paid, setPaid] = useState(() => readPaidFlag(orderId))
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  // The card payment opened for this order, with the card it goes to.
  const [payment, setPayment] = useState(null)
  const [card, setCard] = useState(null)
  const [opening, setOpening] = useState(false)

  // The order as the SERVER knows it: what it costs and whether it is already
  // paid (a confirmed top-up pays it automatically, so a reload must not ask
  // for the money twice).
  const [serverOrder, setServerOrder] = useState(null)
  const [orderLoading, setOrderLoading] = useState(Boolean(user?.id))

  // Router state first (the freshest), then the tab's snapshot.
  const order = useMemo(() => {
    const fromState = location.state?.order
    if (fromState && String(fromState.id) === String(orderId)) return fromState
    return readCachedOrder(orderId)
  }, [location.state, orderId])

  const orderNumber = order?.number || serverOrder?.number || `№${String(orderId || '').slice(-6)}`

  // The amount to pay: from the checkout hand-over, or from the server.
  const amount = useMemo(() => {
    const fromOrder = Number(order?.total)
    if (order?.total !== null && order?.total !== undefined && Number.isFinite(fromOrder)) {
      return fromOrder
    }
    const fromServer = Number(serverOrder?.total)
    return Number.isFinite(fromServer) ? fromServer : null
  }, [order, serverOrder])

  // An order paid from the balance BEFORE the wallet became a promotion-only
  // wallet: the page is a receipt, not a request for money.
  const paidFromBalance =
    Boolean(order?.paidFromBalance) ||
    (serverOrder?.paymentStatus === 'paid' && serverOrder?.paymentMethod === 'balance')

  // Paid by a card transfer the owner confirmed.
  const paidByCard = serverOrder?.paymentStatus === 'paid' && !paidFromBalance

  const balanceAfter = order?.balanceAfter ?? null

  // The instructions are written as numbered lines in the admin panel; each
  // non-empty line becomes one step.
  const steps = useMemo(
    () =>
      String(settings.paymentInstructions || '')
        .split('\n')
        .map((line) => line.replace(/^\s*\d+[.)]\s*/, '').trim())
        .filter(Boolean),
    [settings.paymentInstructions]
  )

  useEffect(() => {
    scrollToTop('auto')
  }, [orderId])

  // What the server knows about this order. A failure is not an error: the page
  // still works from the hand-over data.
  useEffect(() => {
    if (!user?.id) {
      setOrderLoading(false)
      return undefined
    }
    let alive = true
    setOrderLoading(true)
    getMyOrder(orderId)
      .then((row) => {
        if (alive) setServerOrder(row)
      })
      .catch(() => {})
      .finally(() => {
        if (alive) setOrderLoading(false)
      })
    return () => {
      alive = false
    }
  }, [orderId, user?.id])

  // Open the card payment for this order. The card is the ONLY way to pay for
  // goods — the balance is a wallet for promoting listings — so the request is
  // opened as soon as the page knows who the buyer is.
  useEffect(() => {
    if (paid || paidFromBalance || !user?.id) return undefined
    let alive = true
    setOpening(true)
    createOrderCardPayment(orderId)
      .then((data) => {
        if (!alive) return
        setPayment(data?.request || null)
        setCard(data?.card || null)
      })
      .catch(() => {
        // A failed request must not block the page: the card block below still
        // shows the requisites and the buyer can still say they paid.
      })
      .finally(() => {
        if (alive) setOpening(false)
      })
    return () => {
      alive = false
    }
  }, [orderId, user?.id, paid, paidFromBalance])

  async function onConfirm() {
    setError('')
    setSending(true)
    try {
      // Two records, both useful to the owner: the order itself is flagged
      // «Очікує підтвердження оплати» (so it stands out in «Замовлення»), and a
      // claim row lands in «Підтвердження оплат» with the amount and contacts.
      // Either one alone is enough for the owner to act, so only a double
      // failure is reported to the buyer.
      const results = await Promise.allSettled([
        markOrderPaid(orderId),
        create('paymentClaims', {
          orderId: String(orderId),
          orderNumber,
          amount: amount ?? 0,
          customerName: order?.userName || order?.name || '',
          phone: order?.phone || '',
          email: order?.userEmail || order?.email || '',
          itemsSummary: order?.itemsSummary || '',
          status: 'awaiting',
          paidRequestedAt: new Date().toISOString(),
        }),
      ])
      if (results.every((result) => result.status === 'rejected')) {
        throw results[0].reason || new Error('Payment confirmation failed')
      }
      setPaid(true)
      writePaidFlag(orderId)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (err) {
      console.error(err)
      setError(
        'Не вдалося надіслати підтвердження. Спробуйте ще раз — або напишіть нам, ми перевіримо оплату вручну.'
      )
    } finally {
      setSending(false)
    }
  }

  // «Я переказав(ла)» on a real payment request: the owner's queue, not a flag.
  // The receipt attached in the panel goes with it.
  async function onClaimPayment(id, receiptUrl = '') {
    const row = await claimPaymentRequest(id, receiptUrl)
    setPayment((current) => (current ? { ...current, ...row } : row))
    await refreshWallet?.()
    return row
  }

  async function onCancelPayment(id) {
    const row = await cancelPaymentRequest(id)
    setPayment((current) => (current ? { ...current, ...row } : row))
    return row
  }

  if (paid || paidByCard) {
    return <PaymentThanks settings={settings} orderNumber={orderNumber} />
  }

  // --- The balance already paid: a receipt, not a request for money ---------
  if (paidFromBalance) {
    return (
      <section className="bg-bg pb-10 pt-4 sm:pt-5">
        <div className="mx-auto max-w-2xl px-4 sm:px-6 lg:px-8">
          <div className="overflow-hidden rounded-2xl border border-buy/35 bg-surface shadow-lg shadow-buy/10">
            <div className="h-1.5 w-full bg-buy" />
            <div className="px-6 py-10 text-center sm:px-10">
              <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-buy/12 text-buy">
                <svg
                  width="30"
                  height="30"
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
              </span>

              <h1 className="mt-6 font-serif text-2xl font-extrabold tracking-tight text-text sm:text-3xl">
                Замовлення оплачено з балансу
              </h1>
              <p className="mx-auto mt-3 max-w-lg text-[15px] leading-relaxed text-text-muted">
                Гроші списано з вашого балансу — переказувати нічого не потрібно. Ми вже бачимо
                оплату й беремо замовлення в роботу.
              </p>

              <dl className="mx-auto mt-6 grid max-w-md gap-2 text-left">
                <div className="flex items-baseline justify-between gap-3 rounded-xl border border-line bg-bg px-4 py-3">
                  <dt className="font-sans text-[12px] text-text-muted">Номер замовлення</dt>
                  <dd className="font-mono text-[13px] font-semibold text-text">{orderNumber}</dd>
                </div>
                {amount !== null ? (
                  <div className="flex items-baseline justify-between gap-3 rounded-xl border border-line bg-bg px-4 py-3">
                    <dt className="font-sans text-[12px] text-text-muted">Сплачено</dt>
                    <dd className="font-sans text-base font-extrabold tabular-nums text-price">
                      {money(amount)}
                    </dd>
                  </div>
                ) : null}
                {balanceAfter !== null && balanceAfter !== undefined ? (
                  <div className="flex items-baseline justify-between gap-3 rounded-xl border border-line bg-bg px-4 py-3">
                    <dt className="font-sans text-[12px] text-text-muted">Залишок на балансі</dt>
                    <dd className="font-sans text-base font-extrabold tabular-nums text-buy">
                      {walletMoney(balanceAfter)}
                    </dd>
                  </div>
                ) : null}
              </dl>

              <div className="mt-8 flex flex-wrap items-center justify-center gap-2">
                <Link
                  to="/account/payments"
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-buy px-6 py-3 font-sans text-sm font-bold text-white transition-all hover:bg-buy-dark active:scale-[0.98]"
                >
                  Мої платежі
                </Link>
                <Link
                  to="/catalog"
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-line px-6 py-3 font-sans text-sm font-semibold text-text transition-colors hover:border-primary/50 hover:text-primary"
                >
                  {settings.paymentBackLabel}
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    )
  }

  // --- Checking the order with the server ----------------------------------
  if (orderLoading && !order) {
    return (
      <section className="bg-bg pb-10 pt-4 sm:pt-5">
        <div className="mx-auto max-w-2xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-2xl border border-line bg-surface p-10 text-center shadow-lg shadow-primary/5">
            <p className="font-sans text-sm text-text-muted">Перевіряємо стан замовлення…</p>
          </div>
        </div>
      </section>
    )
  }

  return (
    <section className="bg-bg pb-10 pt-4 sm:pt-5">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        {/* Head */}
        <header className="border-b border-line pb-6">
          <p className="font-sans text-[11px] font-bold uppercase tracking-[0.24em] text-primary">
            {settings.paymentBadge}
          </p>
          <h1 className="mt-2 font-serif text-2xl font-extrabold tracking-tight text-text sm:text-4xl">
            {settings.paymentTitle}
          </h1>
          <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-text-muted">
            {settings.paymentIntro}
          </p>
        </header>

        <div className="mt-8 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          {/* The way to pay */}
          <div className="space-y-4">
            {/* The card transfer — the only way to pay for goods. A signed-in
                buyer gets a real payment request (with its own reference code
                and the owner's queue); a guest sees the requisites and flags
                the order with the button below. */}
            {payment ? (
              <CardPaymentPanel
                request={payment}
                card={card}
                onClaim={onClaimPayment}
                onCancel={onCancelPayment}
              />
            ) : (
              <PaymentCardBlock settings={settings} />
            )}

            {steps.length ? (
              <div className="rounded-2xl border border-line bg-surface p-6">
                <h2 className="font-serif text-lg font-bold text-text">Як оплатити</h2>
                <ol className="mt-4 space-y-3">
                  {steps.map((step, index) => (
                    <li key={step} className="flex gap-3">
                      <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-primary/10 font-mono text-[11px] font-bold text-primary">
                        {index + 1}
                      </span>
                      <p className="font-sans text-sm leading-relaxed text-text-muted">{step}</p>
                    </li>
                  ))}
                </ol>
              </div>
            ) : null}
          </div>

          {/* Order summary + confirmation */}
          <aside className="space-y-4 lg:sticky lg:top-28">
            <div className="rounded-2xl border border-line bg-surface p-5">
              <dl className="divide-y divide-dashed divide-line font-sans text-sm">
                <div className="flex items-baseline justify-between gap-4 pb-3">
                  <dt className="text-text-muted">{settings.paymentOrderLabel}</dt>
                  <dd className="font-mono tabular-nums text-text">{orderNumber}</dd>
                </div>
                {amount !== null ? (
                  <div className="flex items-baseline justify-between gap-4 pt-3">
                    <dt className="font-semibold text-text">{settings.paymentAmountLabel}</dt>
                    <dd className="font-serif text-2xl font-semibold tabular-nums text-text">
                      {money(amount)}
                    </dd>
                  </div>
                ) : null}
              </dl>
            </div>

            {/* A guest has no payment request, so the button flags the order for
                the owner instead. A signed-in buyer uses the panel's own button
                — «Я переказав(ла)» puts the payment in the owner's queue. */}
            {!payment ? (
              <button
                type="button"
                onClick={onConfirm}
                disabled={sending}
                className="w-full rounded-lg bg-buy px-5 py-3.5 font-sans text-sm font-bold text-white shadow-lg shadow-buy/20 transition-all hover:bg-buy-dark active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {sending ? settings.sendingLabel : settings.paymentConfirmLabel}
              </button>
            ) : null}

            {opening ? (
              <p className="text-center font-sans text-[11px] text-text-muted">
                Готуємо реквізити…
              </p>
            ) : null}

            {error ? (
              <p className="rounded-lg border border-accent/30 bg-accent/5 px-3.5 py-3 font-sans text-xs leading-relaxed text-accent">
                {error}
              </p>
            ) : null}

            {settings.paymentNote ? (
              <p className="font-sans text-xs leading-relaxed text-text-muted">{settings.paymentNote}</p>
            ) : null}

            <Link
              to="/catalog"
              className="inline-flex items-center gap-1.5 font-sans text-xs font-semibold text-text-muted transition-colors hover:text-primary"
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <line x1="19" y1="12" x2="5" y2="12" />
                <polyline points="12 19 5 12 12 5" />
              </svg>
              {settings.paymentBackLabel}
            </Link>
          </aside>
        </div>
      </div>
    </section>
  )
}
