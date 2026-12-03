// «Де моє замовлення?» — /advertising/order-status
//
// THE GUEST'S DOOR. A buyer who ordered the «Тов-баннер» strip without an
// account has no cabinet to look into — he has an order number and his own
// phone or e-mail. Those two things open the order: the number alone does not
// (anybody could type it), and the contact alone does not either.
//
// The answer is the same document the payment page prints — the recap from
// BannerOrderSummary — plus the road back to the payment page. The lookup
// returns a fresh access key, so the buyer can go on to pay without typing the
// contact again; the key lives in this screen's state and in the address of the
// next page, never in stored site data.
//
// ONE SENTENCE FOR «НЕМА ТАКОГО» AND «НЕ ВАШ». A form that answered «номер є,
// але контакт не той» would let a stranger discover other people's orders. The
// server answers both cases with the same words, and this screen prints them.

import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../store/authStore.jsx'
import PageShell, { PageHead } from '../../components/layout/PageShell.jsx'
import { scrollToTop } from '../../lib/scroll.js'
import {
  BANNER_ORDER_ACCESS_MESSAGE,
  bannerOrderAcceptsPayment,
  bannerOrderSummary,
  normalizeContact,
} from '../../lib/bannerOrder.js'
import { bannerReceiptUrl, lookupBannerOrder } from '../../services/bannerOrdersApi.js'
import BannerOrderSummary from './BannerOrderSummary.jsx'
import { bannerPaymentPath } from './useBannerQuote.js'

const ORDER_FORM_PATH = '/advertising/product-banner'

/** «TBN-100001» — whatever the buyer typed, in the form the server stores. */
const normalizeNumber = (value) => String(value || '').trim().toUpperCase().replace(/\s+/g, '')

function Field({ id, label, hint = '', children }) {
  return (
    <div className="min-w-0">
      <label
        htmlFor={id}
        className="block font-sans text-[9.5px] font-bold uppercase tracking-[0.14em] text-primary"
      >
        {label}
      </label>
      <div className="mt-1">{children}</div>
      {hint ? (
        <p className="mt-1 font-sans text-[10px] leading-snug text-text-muted">{hint}</p>
      ) : null}
    </div>
  )
}

/** One line of the lookup form — the same framing as every field of the site. */
const inputClass =
  'w-full rounded-lg border border-line bg-surface px-3 py-2.5 font-sans text-[13px] text-text outline-none transition-colors placeholder:text-text-muted/70 focus:border-primary/60'

export default function BannerOrderStatusPage({ initialResult = null }) {
  const [params] = useSearchParams()
  const { user } = useAuth()

  const [orderNumber, setOrderNumber] = useState(() => normalizeNumber(params.get('order') || ''))
  const [contact, setContact] = useState('')
  const [result, setResult] = useState(initialResult)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [missing, setMissing] = useState(false)

  useEffect(() => {
    scrollToTop('auto')
  }, [])

  const order = result?.order || null
  const token = result?.accessToken || ''
  const summary = order ? bannerOrderSummary(order) : null
  // The switch comes with the same answer as the order, so this page never has to
  // guess: «прийом оплати зупинено» is printed by the server that owns the row.
  const paymentsOpen = result?.paymentsOpen !== false && result?.payment?.enabled !== false
  const paymentNotice =
    String(result?.payment?.notice || '') ||
    'Прийом оплати реклами тимчасово зупинено. Замовлення збережено — оплатити його можна буде, щойно власник відновить прийом оплати.'

  async function submit(event) {
    event?.preventDefault()
    if (loading) return

    const number = normalizeNumber(orderNumber)
    if (!number) {
      setMissing(false)
      setError('Вкажіть номер замовлення — він є в листі та в кабінеті.')
      return
    }
    if (!normalizeContact(contact)) {
      setMissing(false)
      setError('Вкажіть телефон або електронну пошту, які ви писали при оформленні.')
      return
    }

    setLoading(true)
    setError('')
    setMissing(false)
    try {
      const data = await lookupBannerOrder({ orderNumber: number, contact })
      setResult(data || null)
      setOrderNumber(normalizeNumber(data?.order?.orderNumber || number))
    } catch (err) {
      setResult(null)
      setError(err?.message || BANNER_ORDER_ACCESS_MESSAGE)
      setMissing(Number(err?.status) === 404)
    } finally {
      setLoading(false)
    }
  }

  function reset() {
    setResult(null)
    setError('')
    setMissing(false)
    setContact('')
  }

  return (
    <PageShell className="pb-10 pt-4 sm:pt-5">
      <PageHead
        kicker="Реклама · Тов-баннер"
        title="Стан замовлення банера"
        lead="Введіть номер замовлення й телефон або пошту, які ви вказали при оформленні, — і побачите строк, суму, стан оплати та дату завершення показу. Акаунт не потрібен."
        aside={
          <Link
            to={ORDER_FORM_PATH}
            className="inline-flex items-center rounded-lg border border-line bg-surface px-2.5 py-1.5 font-sans text-[10.5px] font-bold text-text transition-colors hover:border-primary/50 hover:text-primary"
          >
            Замовити банер
          </Link>
        }
      />

      <div className="mt-3 grid items-start gap-3 lg:grid-cols-[340px_minmax(0,1fr)]">
        <form
          onSubmit={submit}
          className="overflow-hidden rounded-xl border border-line bg-surface card-lit"
        >
          <header className="flex flex-wrap items-center justify-between gap-1.5 border-b border-line px-3 py-2">
            <h2 className="font-sans text-[10px] font-bold uppercase tracking-[0.16em] text-primary">
              Знайти замовлення
            </h2>
            <span className="font-sans text-[10px] font-bold text-text-muted">
              без реєстрації
            </span>
          </header>

          <div className="space-y-2.5 p-3">
            <Field
              id="banner-order-number"
              label="Номер замовлення"
              hint="Формат TBN-100001 — саме так він надходить у листі."
            >
              <input
                id="banner-order-number"
                name="orderNumber"
                value={orderNumber}
                onChange={(event) => setOrderNumber(event.target.value)}
                placeholder="TBN-100001"
                autoComplete="off"
                spellCheck="false"
                className={`${inputClass} font-mono uppercase tracking-[0.04em]`}
              />
            </Field>

            <Field
              id="banner-order-contact"
              label="Телефон або пошта"
              hint="Ті самі, що в замовленні: +380 XX XXX XX XX або name@example.com."
            >
              <input
                id="banner-order-contact"
                name="contact"
                value={contact}
                onChange={(event) => setContact(event.target.value)}
                placeholder="+380 50 123 45 67"
                autoComplete="tel"
                className={inputClass}
              />
            </Field>

            {error ? (
              <p
                role="alert"
                className="rounded-lg border border-sold/30 bg-sold/10 px-2.5 py-2 font-sans text-[11.5px] leading-snug text-sold"
              >
                {error}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={loading}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-buy px-3 py-2.5 font-sans text-[12.5px] font-bold text-white transition-all duration-200 hover:bg-buy-dark active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? (
                <>
                  <span
                    aria-hidden="true"
                    className="h-3 w-3 animate-spin rounded-full border-2 border-white/60 border-t-white"
                  />
                  Шукаємо…
                </>
              ) : (
                'Показати замовлення'
              )}
            </button>

            {missing ? (
              <p className="rounded-lg border border-line bg-bg/60 px-2.5 py-2 font-sans text-[10.5px] leading-snug text-text-muted">
                Номер і контакт мають бути з одного замовлення. Перевірте, чи не вказали ви інший
                телефон під час оформлення — і спробуйте ще раз.
              </p>
            ) : null}

            <p className="font-sans text-[10px] leading-snug text-text-muted">
              Номер замовлення не дає доступу сам по собі — потрібен ще ваш контакт. Так чужі
              замовлення не можна переглянути.
            </p>

            {user ? (
              <p className="border-t border-line pt-2 font-sans text-[10.5px] leading-snug text-text-muted">
                Ви увійшли в акаунт —{' '}
                <Link
                  to="/account?tab=bannerOrders"
                  className="font-bold text-primary underline decoration-primary/30 underline-offset-2 hover:decoration-primary"
                >
                  ваші замовлення є в кабінеті
                </Link>
                .
              </p>
            ) : null}
          </div>
        </form>

        <div className="min-w-0 space-y-3">
          {summary ? (
            <>
              <BannerOrderSummary
                order={order}
                receiptUrl={bannerReceiptUrl(order.orderNumber, token)}
                showCustomer
              />

              <div className="flex flex-wrap gap-2 rounded-xl border border-line bg-surface p-3 card-lit">
                {bannerOrderAcceptsPayment(order) ? (
                  paymentsOpen ? (
                    <Link
                      to={bannerPaymentPath(order.orderNumber, token)}
                      className="inline-flex flex-1 items-center justify-center rounded-lg bg-buy px-3 py-2.5 font-sans text-[12.5px] font-bold text-white transition-all duration-200 hover:bg-buy-dark active:scale-[0.99]"
                    >
                      {summary.paymentState === 'review'
                        ? 'Сторінка оплати та квитанція'
                        : `Оплатити ${summary.totalPriceLabel}`}
                    </Link>
                  ) : (
                    /* No «Оплатити» link while the owner is not taking money:
                       it would open a page with no card on it. The sentence that
                       explains WHY takes its place. */
                    <p className="flex-1 rounded-lg border border-sold/30 bg-sold/[0.07] px-3 py-2.5 font-sans text-[11.5px] font-semibold leading-snug text-sold">
                      {paymentNotice}
                    </p>
                  )
                ) : (
                  <Link
                    to={ORDER_FORM_PATH}
                    className="inline-flex flex-1 items-center justify-center rounded-lg bg-primary px-3 py-2.5 font-sans text-[12.5px] font-bold text-white transition-all duration-200 hover:brightness-110 active:scale-[0.99]"
                  >
                    {summary.status === 'active' ? 'Продовжити показ' : 'Замовити новий строк'}
                  </Link>
                )}

                <button
                  type="button"
                  onClick={reset}
                  className="inline-flex flex-1 items-center justify-center rounded-lg border border-line px-3 py-2.5 font-sans text-[12.5px] font-semibold text-text transition-colors hover:border-primary/50 hover:text-primary"
                >
                  Інше замовлення
                </button>
              </div>

              {summary.status === 'pending_payment' && summary.paymentState === 'unpaid' ? (
                <p className="px-1 font-sans text-[10.5px] leading-relaxed text-text-muted">
                  Показ ще не почався: банер увімкнеться після підтвердження оплати й триватиме
                  рівно {summary.termLabel}. До того часу на сторінках оголошень нічого не
                  показується.
                </p>
              ) : null}
            </>
          ) : (
            <section className="rounded-xl border border-line bg-surface p-3.5 card-lit">
              <h2 className="font-serif text-[14px] font-extrabold text-text">
                Що покаже ця сторінка
              </h2>
              <dl className="mt-2 divide-y divide-line">
                {[
                  ['Стан замовлення', 'очікує оплати, на перевірці, показується, термін минув'],
                  ['Оплата', 'переказ, квитанція, підтвердження власником'],
                  ['Строк показу', 'скільки куплено, з якої дати й до якої'],
                  ['Сума', 'ціна, знижка за акцією та підсумок'],
                ].map(([label, text]) => (
                  <div key={label} className="flex items-baseline gap-2 py-1.5">
                    <dt className="shrink-0 font-sans text-[11.5px] text-text-muted">{label}</dt>
                    <span
                      aria-hidden="true"
                      className="mx-0.5 mb-1 min-w-3 flex-1 border-b border-dotted border-line"
                    />
                    <dd className="max-w-[62%] text-right font-sans text-[11.5px] font-semibold leading-snug text-text">
                      {text}
                    </dd>
                  </div>
                ))}
              </dl>
              <p className="mt-2 font-sans text-[10.5px] leading-snug text-text-muted">
                Замовляли з акаунта? Тоді все це є в кабінеті, у вкладці «Мої банери» — без
                номера й контакту.
              </p>
            </section>
          )}

          <p className="px-1 font-sans text-[10px] leading-relaxed text-text-muted">
            Загубили номер замовлення? Він є в листі, який прийшов на вашу пошту після
            оформлення. Знайшли — введіть його разом із телефоном або поштою з того ж
            замовлення.
          </p>
        </div>
      </div>
    </PageShell>
  )
}
