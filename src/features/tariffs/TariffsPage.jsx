import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../store/authStore.jsx'
import { useSiteTexts } from '../../store/siteTexts.jsx'
import { createTariffOrder, fetchMyTariff, fetchTariffCatalog } from '../../services/tariffsApi.js'
import { FREE_LISTINGS, hryvnia, isOpenOrder, listingsLabel } from '../../lib/tariffs.js'
import useAdOffers, { offerRow } from '../../hooks/useAdOffers.js'
import { orderStatusLabel, statusBadgeClass, statusDotClass } from '../../lib/orderStatus.js'
import PlanLadder from './PlanLadder.jsx'
import ComparePlans from './ComparePlans.jsx'
import PromotionServicesTable from './PromotionServicesTable.jsx'
import CompareRules from './CompareRules.jsx'
import TariffFaq from './TariffFaq.jsx'
import BuyCtaBar from './BuyCtaBar.jsx'
import TariffBuyDialog from './TariffBuyDialog.jsx'
import AdSlotMount from '../../components/ads/AdSlotMount.jsx'
import { PageColumn } from '../../components/layout/PageShell.jsx'

// «Тарифи та просування» — the page where a seller decides how much of the
// marketplace to take and pays for it.
//
// The whole purchase is ONE click. The page never asks the buyer to describe
// what he wants: «Купити» names a package id, the server prices it from the
// owner's own row, freezes the conditions into an order and answers with its
// number — and the browser then opens the ready invoice
// (/payment/tariff/:orderId), where the amount, the payment purpose, the bank
// details and the receipt uploader are already filled in.
//
// Nothing is priced here. A price, a quota, a term and the bundled placements
// are printed from the rows the owner saved in the panel, and the server
// charges exactly those rows — a manipulated request can only ask for a
// different package, never for a different amount.
//
// The purchase survives a detour through the sign-in form: «Купити» while
// signed out leaves the package id in the address (`/tariffs?buy=start`), the
// login form returns the visitor to that address, and the invoice is created
// and opened without a second press.
//
// Everything on the page is deliberately compact: one screen of orientation,
// the ladder of packages, then the paid services, the rules and the questions.

const STEPS = [
  'Обрали пакет — рахунок уже готовий',
  'Переказали суму на картку з призначенням платежу',
  'Прикріпили квитанцію й надіслали на перевірку',
  'Власник підтвердив — тариф активовано',
]

function QuotaRow({ label, value, tone = 'text-text' }) {
  return (
    <div className="flex items-baseline justify-between gap-2 py-[2px]">
      <dt className="font-sans text-[10.5px] leading-tight text-text-muted">{label}</dt>
      <dd className={`font-sans text-[11px] font-bold leading-tight tabular-nums ${tone}`}>
        {value}
      </dd>
    </div>
  )
}

function shortDate(iso) {
  if (!iso) return ''
  const date = new Date(iso)
  if (!Number.isFinite(date.getTime())) return ''
  return date.toLocaleDateString('uk-UA', { day: 'numeric', month: 'short', year: 'numeric' })
}

/** The seller's own state: the running package and what is left of it. */
function MyPlanBox({ user, mine }) {
  if (!user) {
    return (
      <div className="rounded-xl border border-line bg-surface p-2.5">
        <p className="font-sans text-[9.5px] font-bold uppercase tracking-[0.16em] text-text-muted">
          Купівля пакета
        </p>
        <p className="mt-1 font-sans text-[11.5px] leading-relaxed text-text-muted">
          Пакет прив’язується до акаунта — увійдіть, і рахунок відкриється одразу після натискання
          «Купити».
        </p>
        <div className="mt-2 flex gap-1.5">
          <Link
            to="/login?next=%2Ftariffs"
            className="inline-flex flex-1 items-center justify-center rounded-lg bg-primary px-3 py-1.5 font-sans text-[11.5px] font-bold text-white transition-all duration-200 hover:brightness-110 active:scale-[0.98]"
          >
            Увійти
          </Link>
          <Link
            to="/register?next=%2Ftariffs"
            className="inline-flex flex-1 items-center justify-center rounded-lg border border-line px-3 py-1.5 font-sans text-[11.5px] font-bold text-text-muted transition-colors duration-200 hover:border-primary/45 hover:text-primary"
          >
            Реєстрація
          </Link>
        </div>
      </div>
    )
  }

  const quota = mine?.quota || null
  const subscription = mine?.subscription || null
  const available = quota
    ? Math.max(0, Number(quota.freeRemaining) || 0) + Math.max(0, Number(quota.paidRemaining) || 0)
    : null

  return (
    <div className="rounded-xl border border-line bg-surface p-2.5">
      <div className="flex items-baseline justify-between gap-2">
        <p className="font-sans text-[9.5px] font-bold uppercase tracking-[0.16em] text-text-muted">
          Ваш тариф
        </p>
        <span className="font-sans text-[10px] tabular-nums text-text-muted">
          {subscription?.endsAt ? `до ${shortDate(subscription.endsAt)}` : 'без строку'}
        </span>
      </div>

      <p className="mt-0.5 font-serif text-lg font-semibold uppercase leading-none tracking-[0.05em] text-primary">
        {subscription?.planName || 'FREE'}
      </p>

      <dl className="mt-2 border-t border-line pt-1.5">
        <QuotaRow
          label="Доступно публікацій"
          value={available === null ? '—' : String(available)}
        />
        <QuotaRow
          label="Безкоштовних залишилось"
          value={quota ? `${quota.freeRemaining} із ${quota.freeLimit}` : '—'}
          tone={quota && Number(quota.freeRemaining) > 0 ? 'text-primary' : 'text-text-muted'}
        />
        <QuotaRow
          label="VIP / ТОП"
          value={
            subscription
              ? `${Math.max(0, (quota?.vipTotal || 0) - (quota?.vipUsed || 0))} / ${Math.max(
                  0,
                  (quota?.topTotal || 0) - (quota?.topUsed || 0)
                )}`
              : 'немає'
          }
          tone={subscription ? 'text-primary' : 'text-text-muted'}
        />
      </dl>

      {/* Two shortcuts into the cabinet: what the buyer already has is managed
          there, not here — the page only sells. Kept as one thin line, so the
          package ladder below still starts on the first screen of a phone. */}
      <div className="mt-1.5 flex items-center gap-3 border-t border-line pt-1.5">
        <Link
          to="/account/tariff"
          className="inline-flex items-center gap-1 font-sans text-[11px] font-bold text-primary transition-colors duration-200 hover:text-primary/75"
        >
          Мій тариф
          <svg
            width="10"
            height="10"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M5 12h14" />
            <path d="M13 6l6 6-6 6" />
          </svg>
        </Link>
        <Link
          to="/account/promotions"
          className="inline-flex items-center gap-1 font-sans text-[11px] font-bold text-text-muted transition-colors duration-200 hover:text-primary"
        >
          Мої просування
        </Link>
      </div>
    </div>
  )
}

export default function TariffsPage() {
  const { t } = useSiteTexts()
  const { user, seller, loading: authLoading } = useAuth()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()

  const [plans, setPlans] = useState([])
  const [services, setServices] = useState([])
  const [freeListings, setFreeListings] = useState(FREE_LISTINGS)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [mine, setMine] = useState(null)
  const [buyingId, setBuyingId] = useState('')
  const [buyError, setBuyError] = useState('')
  const [dialogItem, setDialogItem] = useState(null)
  // The campaigns of the advertising services (РЕКЛАМА › Акції та знижки). A row
  // wears a discount only when the campaign's base price is the price of THIS
  // row, so a campaign can never be printed next to a price it does not apply
  // to — and the server charges the same amount from the same engine.
  const { offers: adOffers } = useAdOffers()
  const promoOf = useCallback(
    (service) => {
      if (!service) return null
      const quote = offerRow(adOffers, service.id, service.durationDays)
      const saving = Math.max(0, Math.round(Number(quote?.discountAmount) || 0))
      if (!quote || !saving) return null
      if (Math.round(Number(quote.basePrice) || 0) !== Math.round(Number(service.price) || 0)) return null
      return {
        basePrice: Math.round(Number(quote.basePrice) || 0),
        price: Math.round(Number(quote.finalPrice) || 0),
        saving,
        title: quote.promotionTitle || '',
        endsLabel: quote.endsLabel || '',
      }
    },
    [adOffers],
  )
  // The handle of the invoice being created. A dropped connection is retried
  // with the SAME handle, so the server answers with the order it already froze
  // instead of leaving a second invoice in the owner's panel.
  const buyKeyRef = useRef({ planId: '', key: '' })

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const catalog = await fetchTariffCatalog()
      setPlans(catalog.plans)
      setServices(catalog.services)
      setFreeListings(catalog.freeListings)
    } catch {
      setError('Не вдалося завантажити тарифи')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  // The seller's own plan, counters and unfinished invoices.
  const loadMine = useCallback(async () => {
    if (!user) {
      setMine(null)
      return
    }
    try {
      setMine(await fetchMyTariff())
    } catch {
      setMine(null)
    }
  }, [user])

  useEffect(() => {
    loadMine()
  }, [loadMine])

  const currentPlanId =
    mine?.subscription?.planId ||
    (user && mine ? plans.find((plan) => Number(plan.price) === 0)?.id || '' : '')
  const paidPlans = useMemo(() => plans.filter((plan) => Number(plan.price) > 0), [plans])
  const cheapestPlan = paidPlans[0] || null
  const cheapestService = services[0] || null
  const openOrders = useMemo(
    () => (mine?.orders || []).filter(isOpenOrder).slice(0, 3),
    [mine]
  )
  // Packages this buyer already has an unfinished invoice for. Their card says
  // «Відкрити рахунок» instead of «Купити», because the server hands the same
  // order back — the press never charges twice and never opens a second one.
  const openPlanIds = useMemo(() => {
    const ids = new Set()
    for (const order of mine?.orders || []) {
      if (isOpenOrder(order) && order.planId) ids.add(String(order.planId))
    }
    return ids
  }, [mine])

  /**
   * «Купити» — one click, one order, one ready invoice.
   *
   * Only the package id leaves the browser. Everything the buyer then reads on
   * the invoice (amount, term, publications, VIP/ТОП, payment purpose, bank
   * details) is the server's answer, frozen in the order.
   */
  const handleBuy = useCallback(
    async (plan) => {
      if (!plan || buyingId) return
      setBuyError('')

      // The free allowance is handed out automatically — it is not an invoice.
      // Reaching this point with a zero-price row means the catalogue changed
      // under the button, so send the seller to the listing form instead of
      // creating an order the server would refuse.
      if (Number(plan.price) <= 0) {
        const target = user
          ? seller
            ? '/account?tab=create'
            : '/seller/register'
          : '/register'
        navigate(target)
        return
      }

      // The package is chosen before signing in as often as after it. The
      // choice travels in the address, so a visitor who has to log in comes
      // back to the same page and the invoice opens by itself — instead of
      // hunting for the button he already pressed.
      const wantsPlan = String(plan.id)
      const backTo = `/tariffs?buy=${encodeURIComponent(wantsPlan)}`

      if (!user) {
        navigate(`/login?next=${encodeURIComponent(backTo)}`)
        return
      }

      setBuyingId(plan.id)
      // One handle per purchase attempt of this package; re-pressing after a
      // failure re-uses it, so the retry cannot create a second invoice.
      if (buyKeyRef.current.planId !== wantsPlan) {
        buyKeyRef.current = {
          planId: wantsPlan,
          key: `tariff-${wantsPlan}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        }
      }
      try {
        const data = await createTariffOrder(plan.id, {
          idempotencyKey: buyKeyRef.current.key,
        })
        const orderId = data?.order?.id
        if (!orderId) throw new Error('Сервер не повернув номер рахунку — спробуйте ще раз')
        buyKeyRef.current = { planId: '', key: '' }
        navigate(`/payment/tariff/${orderId}`)
      } catch (err) {
        setBuyingId('')
        // The session expired while the page was open: the same round trip
        // through the login form brings the buyer back to this package.
        if (err?.status === 401) {
          buyKeyRef.current = { planId: '', key: '' }
          navigate(`/login?next=${encodeURIComponent(backTo)}`)
          return
        }
        setBuyError(err?.message || 'Не вдалося створити рахунок')
      }
    },
    [buyingId, navigate, seller, user]
  )

  // ── The package the visitor asked for before signing in ─────────────────
  //
  // Arriving back from the login form with ?buy=start means the choice was
  // already made: the invoice is created and the browser is sent to it, so the
  // whole path from «Купити» to the payment page is one press even when the
  // press happened while signed out.
  const wantedPlanId = String(params.get('buy') || '')
  const autoBuyRef = useRef('')

  const clearWantedPlan = useCallback(() => {
    if (!params.has('buy')) return
    const next = new URLSearchParams(params)
    next.delete('buy')
    setParams(next, { replace: true })
  }, [params, setParams])

  useEffect(() => {
    if (!wantedPlanId || autoBuyRef.current === wantedPlanId) return
    // The catalogue or the session is still on its way.
    if (loading || authLoading || error) return
    // Signed out: the address keeps the choice, and the login form brings the
    // visitor straight back to it.
    if (!user) return

    autoBuyRef.current = wantedPlanId
    const plan = plans.find((row) => String(row.id) === wantedPlanId)
    clearWantedPlan()

    if (!plan) {
      setBuyError('Обраний тариф більше не продається — виберіть інший')
      return
    }
    if (Number(plan.price) <= 0) return // the free allowance needs no invoice
    handleBuy(plan)
  }, [
    authLoading,
    clearWantedPlan,
    error,
    handleBuy,
    loading,
    plans,
    user,
    wantedPlanId,
  ])

  const freeHref = user
    ? seller
      ? '/account?tab=create'
      : '/seller/register'
    : `/login?next=${encodeURIComponent('/seller/register')}`

  function scrollToPlans() {
    document.getElementById('plans')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <>
      {/* ── Heading — one tight block of orientation ────────────────────── */}
      {/* The header above sits in the normal flow, not over the page, so the
          head starts a compact 20/24px below it. A landing-size `pt-24` band
          here would push the prices a whole scroll further down on a phone —
          exactly the empty space the brief forbids. */}
      <section className="relative overflow-hidden border-b border-line bg-bg pb-3.5 pt-4 sm:pt-5">
        <div
          aria-hidden
          className="light-bloom light-bloom--warm animate-light-drift pointer-events-none -left-24 -top-24 h-56 w-[24rem]"
        />
        <div
          aria-hidden
          className="light-bloom light-bloom--cool animate-light-drift pointer-events-none -right-16 top-0 h-48 w-[20rem]"
          style={{ animationDelay: '-7s' }}
        />

        <PageColumn className="relative">
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start lg:gap-5">
            <div className="min-w-0">
              <p className="font-sans text-[10px] font-bold uppercase tracking-[0.2em] text-primary">
                Тарифи та просування
              </p>
              <h1 className="mt-1.5 font-serif text-2xl font-extrabold leading-[1.1] tracking-tight text-text sm:text-3xl">
                Публікуйте. Просувайте. Продавайте.
              </h1>
              <p className="mt-1.5 max-w-xl font-sans text-[12.5px] leading-relaxed text-text-muted">
                {listingsLabel(freeListings)} безкоштовно кожному акаунту, пакети публікацій для
                тих, кому потрібно більше, і просування, яке входить у старші пакети. Оплата —
                одним рахунком із реквізитами.
              </p>

              <div className="mt-2.5 flex flex-wrap gap-1.5">
                <span className="inline-flex items-center gap-1 rounded-full border border-primary/35 bg-primary/5 px-2.5 py-1 font-sans text-[10.5px] font-bold text-primary">
                  {listingsLabel(freeListings)} безкоштовно
                </span>
                {cheapestPlan && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-2.5 py-1 font-sans text-[10.5px] font-semibold text-text-muted">
                    Пакети від {hryvnia(cheapestPlan.price)}
                  </span>
                )}
                {cheapestService && (
                  <span className="hidden items-center gap-1 rounded-full border border-line bg-surface px-2.5 py-1 font-sans text-[10.5px] font-semibold text-text-muted sm:inline-flex">
                    Просування від {hryvnia(cheapestService.price)}
                  </span>
                )}
                <span className="hidden items-center gap-1 rounded-full border border-line bg-surface px-2.5 py-1 font-sans text-[10.5px] font-semibold text-text-muted sm:inline-flex">
                  Без підписки й автоплатежів
                </span>
              </div>

              {/* On a phone the ladder sits below the four steps, so «Обрати
                  пакет» is the one tap down to the prices. On a desktop the
                  cards are already in sight and the button would only repeat
                  what the page shows, so it is hidden from `lg` up. */}
              <button
                type="button"
                onClick={scrollToPlans}
                className="mt-2.5 inline-flex items-center justify-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 font-sans text-[12px] font-bold text-white transition-all duration-200 hover:brightness-110 active:scale-[0.98] lg:hidden"
              >
                Обрати пакет
                <svg
                  width="12"
                  height="12"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M12 5v14" />
                  <path d="M6 13l6 6 6-6" />
                </svg>
              </button>
            </div>

            <MyPlanBox user={user} mine={mine} />
          </div>

          {/* The four steps of the purchase, in one line each — so the buyer
              knows what happens after «Купити» before he presses it. */}
          <ol className="mt-3.5 grid gap-x-4 gap-y-1 border-t border-line pt-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((step, index) => (
              <li key={step} className="flex items-start gap-2">
                <span className="mt-[1px] grid h-4 w-4 shrink-0 place-items-center rounded-full bg-primary/10 font-sans text-[9.5px] font-extrabold tabular-nums text-primary">
                  {index + 1}
                </span>
                <span className="font-sans text-[11px] leading-snug text-text-muted">{step}</span>
              </li>
            ))}
          </ol>

          {/* Invoices already created but not finished — the buyer can return
              to the very same order instead of creating a second one. */}
          {user && openOrders.length > 0 && (
            <div className="mt-3 rounded-xl border border-primary/30 bg-primary/5 px-3 py-2.5">
              <p className="font-sans text-[10px] font-bold uppercase tracking-[0.16em] text-primary">
                Незавершені рахунки
              </p>
              <ul className="mt-1.5 divide-y divide-primary/15">
                {openOrders.map((order) => (
                  <li
                    key={order.id}
                    className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-1.5"
                  >
                    <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <span className="font-sans text-[12px] font-bold text-text">
                        №{order.number} · {order.planName}
                      </span>
                      <span className="font-sans text-[11.5px] tabular-nums text-text-muted">
                        {hryvnia(order.price)}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-1.5 py-[1px] font-sans text-[9.5px] font-bold uppercase tracking-[0.06em] ${statusBadgeClass(
                          order.status
                        )}`}
                      >
                        <span
                          aria-hidden="true"
                          className={`h-1 w-1 rounded-full ${statusDotClass(order.status)}`}
                        />
                        {orderStatusLabel(order.status)}
                      </span>
                    </div>
                    <Link
                      to={`/payment/tariff/${order.id}`}
                      className="inline-flex items-center gap-1 font-sans text-[11.5px] font-bold text-primary transition-colors hover:text-primary/80"
                    >
                      Відкрити рахунок
                      <svg
                        width="11"
                        height="11"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M5 12h14" />
                        <path d="M13 6l6 6-6 6" />
                      </svg>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {error && (
            <div className="mt-3 flex flex-wrap items-center gap-2.5 rounded-lg border border-sold/30 bg-sold/5 px-3 py-2">
              <p className="font-sans text-[12px] font-semibold text-sold">{error}</p>
              <button
                type="button"
                onClick={load}
                className="rounded-md border border-sold/40 px-2.5 py-1 font-sans text-[11px] font-bold text-sold transition-colors hover:bg-sold/10"
              >
                Спробувати ще
              </button>
            </div>
          )}
        </PageColumn>
      </section>

      {/* The opening place of informational pages (registry key `content_top`).
          It stands under the heading and above the plan ladder, because that is
          what the place PROMISES an advertiser: «під шапкою». When nothing is
          paid for it the component draws nothing at all — no frame, no gap, no
          reserved height — so the page looks exactly as it did before. With no
          mount here the place was still sold in the panel and could never be
          shown, which is the one thing an advertising place may not do. */}
      <PageColumn className="mt-4">
        <AdSlotMount slotKey="content_top" variant="inline" />
      </PageColumn>

      <PlanLadder
        plans={plans}
        loading={loading}
        currentPlanId={currentPlanId}
        buyingId={buyingId}
        guest={!user}
        error={buyError}
        freeHref={freeHref}
        freeListings={freeListings}
        freeRemaining={
          mine?.quota && Number.isFinite(Number(mine.quota.freeRemaining))
            ? Number(mine.quota.freeRemaining)
            : null
        }
        openPlanIds={openPlanIds}
        onBuy={handleBuy}
      />

      <ComparePlans plans={plans} loading={loading} />

      <PromotionServicesTable
        services={services}
        loading={loading}
        promoOf={promoOf}
        onBuy={(service) => setDialogItem({ kind: 'service', service, promo: promoOf(service) })}
      />

      <CompareRules plans={plans} services={services} freeListings={freeListings} />

      <TariffFaq plans={plans} services={services} />

      <BuyCtaBar
        telegramUrl={t('site.telegramUrl', 'https://t.me/Box_Pallet')}
        onChoose={scrollToPlans}
      />

      {/* The closing place of informational pages (registry key
          `content_bottom`). Only this one place stands on the prices page: the
          top of the page IS the plan ladder, and a strip above it would push the
          prices — the thing a seller came for — below the fold. With no paid
          banner the page ends exactly at the call to action. */}
      <AdSlotMount slotKey="content_bottom" variant="inline" className="mt-10" />

      {/* A single promotion is still bought from the balance or by a card
          transfer inside this sheet — it belongs to ONE listing, while a
          package belongs to the account and goes through its own invoice. */}
      <TariffBuyDialog
        item={dialogItem}
        onClose={() => setDialogItem(null)}
        onBought={() => {
          loadMine()
        }}
      />
    </>
  )
}
