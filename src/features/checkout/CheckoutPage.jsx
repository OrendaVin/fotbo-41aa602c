import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useCart } from '../../store/cartStore.js'
import { useAuth } from '../../store/authStore.jsx'
import { useSiteTexts } from '../../store/siteTexts.jsx'
import { formatUaPhone, UA_PHONE_PREFIX } from '../../lib/format.js'
import useCheckoutSettings from '../../hooks/useCheckoutSettings.js'
import { StepHeading, TextField, TextArea, OptionCards } from './CheckoutField.jsx'
import CheckoutSummary from './CheckoutSummary.jsx'
import {
  deliveryMethodById,
  paymentMethodById,
  deliveryPriceFor,
  freeDeliveryFromFor,
  palletsInCart,
  unitsInCart,
  isWholesaleCart,
  PALLETS_FOR_FREE_DELIVERY,
  WHOLESALE_FROM_QTY,
  validateCheckout,
  money,
} from './checkoutOptions.js'

// The checkout page («Покладна»).
//
// It reads like a printed invoice: the left column is a numbered form
// (01 Контакти, 02 Доставка, 03 Оплата, 04 Коментар) separated by thin brass
// rules, the right column is a sticky paper card with the line items and the
// total. One green button confirms — the same green the catalog uses for
// «Купити», so a purchase reads as one continuous action.
//
// EVERY word on this page, the delivery and payment methods with their prices,
// and the confirmation message are edited by the owner in the admin panel
// («Оформлення замовлення»). They arrive through useCheckoutSettings, which
// falls back to the defaults while loading, so the page is never empty.
//
// The order itself is placed through the shared cart store (submitOrder), which
// stores it in the `carts` collection — the owner sees it in the admin panel
// («Замовлення») with the status «Нове».
//
// Confirming does NOT end the purchase: the buyer is handed straight to
// /payment/:orderId, where the card to transfer to is shown. The order details
// travel in the router state, plus a sessionStorage snapshot for the same tab
// (a display cache only — the order itself lives on the server), so a reload of
// the payment page still shows the number and the amount.
//
// The BALANCE is never used here: it is a wallet for promoting listings, not for
// buying goods. A purchase is paid by card, exactly as the payment methods the
// owner configured say.

const today = () =>
  new Date().toLocaleDateString('uk-UA', { day: '2-digit', month: '2-digit', year: 'numeric' })

/** Where the payment page looks for the order it should show. */
const LAST_ORDER_KEY = 'boxamazon.lastOrder.v1'

/**
 * The sentence a refused /api call carries, or ''.
 *
 * `api.js` throws «POST /api/carts failed (400) {"error":"Вкажіть місто
 * доставки."}» — a request line, not something a buyer can act on. Only the
 * server's own `error` field is a sentence written for a person.
 */
function serverMessage(err) {
  const raw = String(err?.message || '')
  const start = raw.indexOf('{')
  if (start === -1) return ''
  try {
    return String(JSON.parse(raw.slice(start))?.error || '').trim()
  } catch {
    return ''
  }
}

export default function CheckoutPage() {
  const { t } = useSiteTexts()
  const { user } = useAuth()
  const { items, count, total, submitOrder } = useCart()
  const { settings, deliveryMethods, paymentMethods } = useCheckoutSettings()
  const navigate = useNavigate()

  const [values, setValues] = useState({
    name: user?.name || '',
    phone: formatUaPhone(user?.phone || ''),
    email: user?.email || '',
    deliveryMethod: '',
    city: '',
    branch: '',
    paymentMethod: '',
    companyName: '',
    taxId: '',
    comment: '',
  })
  const [errors, setErrors] = useState({})
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState('')
  // Placing the order empties the cart, which would otherwise flash the
  // "empty cart" screen for a frame before the payment page takes over.
  const [redirecting, setRedirecting] = useState(false)

  // The account already knows the buyer's name, phone and e-mail — but the
  // session may still be loading when the form is created, so the fields start
  // empty. They are filled in once the account arrives (and only while the
  // buyer has not typed anything into them), so a reload of the invoice never
  // asks for the same three things twice.
  const prefilled = useRef(false)
  useEffect(() => {
    if (prefilled.current || !user) return
    prefilled.current = true
    setValues((prev) => ({
      ...prev,
      name: prev.name || user.name || '',
      phone: prev.phone || formatUaPhone(user.phone || ''),
      email: prev.email || user.email || '',
    }))
  }, [user])

  // The chosen method, or the first one the owner left switched on.
  const method = deliveryMethodById(values.deliveryMethod, deliveryMethods)
  const payment = paymentMethodById(values.paymentMethod, paymentMethods)
  // Two pallets ship free, ten units make it a wholesale order — both promises
  // are made in the catalog, so they are computed here from the real cart.
  const pallets = palletsInCart(items)
  const units = unitsInCart(items)
  const wholesale = isWholesaleCart(items)
  const delivery = deliveryPriceFor(method.id, total, deliveryMethods, pallets)
  const freeFrom = freeDeliveryFromFor(method.id, deliveryMethods)
  const grandTotal = total + delivery

  const deliveryOptions = useMemo(
    () =>
      deliveryMethods.map((option) => ({
        id: option.id,
        label: option.label,
        hint: option.hint,
        meta:
          option.price === 0 || pallets >= PALLETS_FOR_FREE_DELIVERY
            ? 'Безкоштовно'
            : money(option.price),
      })),
    [deliveryMethods, pallets]
  )

  const paymentOptions = useMemo(
    () =>
      paymentMethods.map((option) => ({
        id: option.id,
        label: option.label,
        hint: option.hint,
      })),
    [paymentMethods]
  )

  const set = (key) => (event) => {
    const value = event?.target ? event.target.value : event
    setValues((prev) => ({ ...prev, [key]: value }))
    setErrors((prev) => (prev[key] ? { ...prev, [key]: undefined } : prev))
  }

  // Hand the placed order to the payment page. The router state carries it, and
  // a sessionStorage snapshot keeps it across a reload in the same tab — the
  // order itself already lives on the server, this is display data only.
  function goToPayment(saved) {
    setRedirecting(true)
    const order = {
      id: saved?.id,
      number: `№${String(saved?.id || '').slice(-6).toUpperCase()}`,
      total: Number(saved?.total ?? grandTotal),
      name: saved?.userName || values.name,
      phone: saved?.phone || values.phone,
      email: saved?.userEmail || values.email,
      itemsSummary: saved?.itemsSummary || '',
      deliveryLabel: saved?.deliveryLabel || method.label,
      paymentLabel: saved?.paymentLabel || payment.label,
    }
    try {
      window.sessionStorage.setItem(LAST_ORDER_KEY, JSON.stringify(order))
    } catch {
      // A blocked storage must not stop the payment step.
    }
    navigate(`/payment/${saved.id}`, { state: { order } })
  }

  async function onSubmit(event) {
    event.preventDefault()
    setSendError('')

    const found = validateCheckout(values, { deliveryMethods, paymentMethods })
    const clean = Object.fromEntries(Object.entries(found).filter(([, message]) => Boolean(message)))
    setErrors(clean)

    if (Object.keys(clean).length) {
      const first = document.querySelector('[data-error="true"]')
      if (first) first.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }

    setSending(true)
    try {
      const saved = await submitOrder({
        user,
        name: values.name,
        phone: values.phone,
        email: values.email,
        deliveryMethod: method.id,
        deliveryLabel: method.label,
        city: values.city,
        branch: values.branch,
        paymentMethod: payment.id,
        paymentLabel: payment.label,
        companyName: values.companyName,
        taxId: values.taxId,
        comment: values.comment,
        deliveryPrice: delivery,
        wholesale,
        wholesaleQty: units,
        pallets,
      })

      // The order goes to /payment/:id, where the card to transfer to is shown.
      // The balance is never touched: it is a wallet for promoting listings, not
      // for buying goods.
      goToPayment(saved)
    } catch (err) {
      console.error(err)
      // The server explains what exactly is wrong («Вкажіть місто доставки.»,
      // «Цей спосіб оплати недоступний.»). api.js throws the raw request line,
      // which is not a sentence for a buyer, so only its `error` field is shown;
      // without one the owner's generic text stands.
      setSendError(serverMessage(err) || settings.errorSend)
    } finally {
      setSending(false)
    }
  }

  // ---- Empty cart ---------------------------------------------------------
  if (!items.length && !redirecting) {
    return (
      <section className="bg-bg pb-10 pt-4 sm:pt-5">
        <div className="mx-auto max-w-3xl px-4 text-center sm:px-6 lg:px-8">
          <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl border border-line bg-surface">
            <svg
              width="28"
              height="28"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="text-text-muted"
              aria-hidden="true"
            >
              <circle cx="9" cy="21" r="1" />
              <circle cx="20" cy="21" r="1" />
              <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
            </svg>
          </div>
          <h1 className="mt-6 font-serif text-2xl font-extrabold tracking-tight text-text sm:text-4xl">
            {settings.emptyTitle}
          </h1>
          <p className="mt-3 text-text-muted">{settings.emptyText}</p>
          <Link
            to="/catalog"
            className="mt-8 inline-flex items-center gap-2 rounded-lg bg-buy px-6 py-3 font-sans text-sm font-bold text-white transition-all hover:bg-buy-dark active:scale-[0.98]"
          >
            {settings.emptyButton}
          </Link>
        </div>
      </section>
    )
  }

  // ---- The invoice form ---------------------------------------------------
  return (
    <section className="bg-bg pb-10 pt-4 sm:pt-5">
      <div className="page-col">
        {/* Invoice head */}
        <header className="border-b border-line pb-6">
          <p className="font-sans text-[11px] font-bold uppercase tracking-[0.24em] text-primary">
            {settings.badge}
          </p>
          <h1 className="mt-2 font-serif text-2xl font-extrabold tracking-tight text-text sm:text-4xl">
            {settings.title}
          </h1>
          <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-text-muted">
            {settings.intro}
          </p>
          <div className="mt-4 flex flex-wrap gap-x-6 gap-y-1 font-mono text-[11px] uppercase tracking-[0.08em] text-text-muted">
            <span>Дата: {today()}</span>
            <span>Позицій: {count}</span>
            <span>До сплати: {money(grandTotal)}</span>
          </div>
        </header>

        {/* The two standing conditions of the shop, computed from this cart */}
        <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
          <div
            className={`flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 font-sans text-[12.5px] leading-snug ${
              pallets >= PALLETS_FOR_FREE_DELIVERY
                ? 'border-buy/40 bg-buy/[0.08] text-buy-dark'
                : 'border-line bg-surface text-text-muted'
            }`}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className="mt-0.5 shrink-0"
            >
              <path d="M1 3h15v13H1z" />
              <path d="M16 8h4l3 3v5h-7z" />
              <circle cx="5.5" cy="18.5" r="2.5" />
              <circle cx="18.5" cy="18.5" r="2.5" />
            </svg>
            <span>
              {pallets >= PALLETS_FOR_FREE_DELIVERY
                ? t(
                    'checkout.freeDeliveryOn',
                    'Доставка безкоштовна — у замовленні {count} палети'
                  ).replace('{count}', pallets)
                : t(
                    'checkout.freeDeliveryHint',
                    'Від 2 палет — доставка безкоштовна. У кошику зараз {count}.'
                  ).replace('{count}', pallets)}
            </span>
          </div>

          <div
            className={`flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 font-sans text-[12.5px] leading-snug ${
              wholesale
                ? 'border-primary/40 bg-primary/[0.07] text-primary'
                : 'border-line bg-surface text-text-muted'
            }`}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className="mt-0.5 shrink-0"
            >
              <path d="M20.59 13.41 13.42 20.58a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
              <circle cx="7" cy="7" r="1.2" />
            </svg>
            <span>
              {wholesale
                ? t(
                    'checkout.wholesaleOn',
                    'Оптова закупівля: {count} одиниць — ціну перерахуємо індивідуально і надішлемо рахунок.'
                  ).replace('{count}', units)
                : t(
                    'checkout.wholesaleHint',
                    'Від 10 одиниць — оптова ціна. Залишилось {count} до оптової закупівлі.'
                  ).replace('{count}', Math.max(0, WHOLESALE_FROM_QTY - units))}
            </span>
          </div>
        </div>

        <form onSubmit={onSubmit} noValidate className="mt-8 grid items-start gap-8 lg:grid-cols-[1fr_380px]">
          <div className="space-y-9">
            {/* 01 Контакти */}
            <section className="space-y-4">
              <StepHeading
                index="01"
                title={t('checkout.stepContacts', 'Контакти')}
                hint={t('checkout.stepContactsHint', 'Щоб підтвердити замовлення та надіслати номер відправлення.')}
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <TextField
                  id="checkout-name"
                  label={settings.nameLabel}
                  required
                  value={values.name}
                  onChange={set('name')}
                  error={errors.name}
                  autoComplete="name"
                  placeholder={settings.namePlaceholder}
                />
                <TextField
                  id="checkout-phone"
                  label={settings.phoneLabel}
                  required
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  value={values.phone}
                  onChange={(event) => set('phone')(formatUaPhone(event.target.value))}
                  onFocus={() => {
                    if (!values.phone.trim()) set('phone')(`${UA_PHONE_PREFIX} `)
                  }}
                  error={errors.phone}
                  hint={settings.phoneHint}
                  placeholder={settings.phonePlaceholder}
                />
                <TextField
                  id="checkout-email"
                  label={settings.emailLabel}
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  className="sm:col-span-2"
                  value={values.email}
                  onChange={set('email')}
                  error={errors.email}
                  hint={settings.emailHint}
                  placeholder={settings.emailPlaceholder}
                />
              </div>
            </section>

            {/* 02 Доставка */}
            <section className="space-y-4">
              <StepHeading
                index="02"
                title={t('checkout.stepDelivery', 'Доставка')}
                hint={t('checkout.stepDeliveryHint', 'Нова Пошта по всій Україні або самовивіз зі складу.')}
              />
              <OptionCards
                name="deliveryMethod"
                options={deliveryOptions}
                value={method.id}
                onChange={(id) => {
                  set('deliveryMethod')(id)
                  setErrors((prev) => ({ ...prev, city: undefined, branch: undefined }))
                }}
              />

              {method.city || method.branch ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  {method.city ? (
                    <TextField
                      id="checkout-city"
                      label={settings.cityLabel}
                      required
                      value={values.city}
                      onChange={set('city')}
                      error={errors.city}
                      autoComplete="address-level2"
                      placeholder={settings.cityPlaceholder}
                    />
                  ) : null}
                  {method.branch ? (
                    <TextField
                      id="checkout-branch"
                      label={method.branchLabel}
                      required
                      value={values.branch}
                      onChange={set('branch')}
                      error={errors.branch}
                      placeholder={method.branchPlaceholder}
                    />
                  ) : null}
                </div>
              ) : (
                <div className="rounded-lg border border-line bg-surface px-3.5 py-3">
                  <p className="font-sans text-sm font-semibold text-text">{settings.pickupTitle}</p>
                  <p className="mt-1 font-sans text-xs leading-relaxed text-text-muted">
                    {settings.pickupAddress}
                    {settings.pickupHours ? ` · ${settings.pickupHours}` : ''}
                  </p>
                  {settings.pickupNote ? (
                    <p className="mt-1.5 font-sans text-xs leading-relaxed text-text-muted">
                      {settings.pickupNote}
                    </p>
                  ) : null}
                </div>
              )}
            </section>

            {/* 03 Оплата */}
            <section className="space-y-4">
              <StepHeading
                index="03"
                title={t('checkout.stepPayment', 'Оплата')}
                hint={t('checkout.stepPaymentHint', 'Оберіть зручний спосіб — реквізити надішлемо після підтвердження.')}
              />

              <OptionCards
                name="paymentMethod"
                options={paymentOptions}
                value={payment.id}
                onChange={(id) => {
                  set('paymentMethod')(id)
                  setErrors((prev) => ({ ...prev, companyName: undefined, taxId: undefined }))
                }}
              />

              {payment.requiresInvoice ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField
                    id="checkout-company"
                    label={settings.companyLabel}
                    required
                    value={values.companyName}
                    onChange={set('companyName')}
                    error={errors.companyName}
                    placeholder={settings.companyPlaceholder}
                  />
                  <TextField
                    id="checkout-taxid"
                    label={settings.taxIdLabel}
                    required
                    inputMode="numeric"
                    value={values.taxId}
                    onChange={set('taxId')}
                    error={errors.taxId}
                    placeholder={settings.taxIdPlaceholder}
                  />
                </div>
              ) : null}
            </section>

            {/* 04 Коментар */}
            <section className="space-y-4">
              <StepHeading
                index="04"
                title={t('checkout.stepComment', 'Коментар')}
                hint={t('checkout.stepCommentHint', 'Необов’язково — побажання щодо відправлення чи упаковки.')}
              />
              <TextArea
                id="checkout-comment"
                label={settings.commentLabel}
                rows={3}
                value={values.comment}
                onChange={set('comment')}
                placeholder={settings.commentPlaceholder}
              />
            </section>

            {/* Confirm */}
            <div className="space-y-4 border-t border-line pt-6">
              {sendError ? (
                <p className="rounded-lg border border-accent/40 bg-accent/[0.08] px-3.5 py-2.5 font-sans text-sm text-accent">
                  {sendError}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={sending}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-buy px-6 py-4 font-sans text-base font-bold text-white shadow-lg shadow-buy/20 transition-all hover:bg-buy-dark active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {sending ? (
                  settings.sendingLabel
                ) : (
                  <>
                    {settings.submitLabel}
                    <span className="font-mono text-sm font-semibold tabular-nums opacity-90">
                      · {money(grandTotal)}
                    </span>
                  </>
                )}
              </button>

              <ul className="grid gap-2 font-sans text-xs leading-relaxed text-text-muted sm:grid-cols-3">
                {[settings.trust1, settings.trust2, settings.trust3]
                  .filter(Boolean)
                  .map((line) => (
                    <li key={line} className="flex items-start gap-2">
                      <span className="mt-1 h-1 w-1 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                      {line}
                    </li>
                  ))}
              </ul>

              {settings.legal ? (
                <p className="font-sans text-[11px] leading-relaxed text-text-muted">{settings.legal}</p>
              ) : null}
            </div>
          </div>

          <CheckoutSummary
            items={items}
            count={count}
            subtotal={total}
            delivery={delivery}
            total={grandTotal}
            deliveryLabel={method.label}
            freeFrom={freeFrom}
            pallets={pallets}
            wholesale={wholesale}
            badge={settings.badge}
          />
        </form>
      </div>
    </section>
  )
}
