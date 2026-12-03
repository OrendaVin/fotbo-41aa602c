import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../store/authStore.jsx'
import { useWallet } from '../../store/walletStore.jsx'
import BalanceCard from './BalanceCard.jsx'
import TopUpForm from './TopUpForm.jsx'
import TopupRequests from './TopupRequests.jsx'
import CardPayments from './CardPayments.jsx'
import WalletHistory from './WalletHistory.jsx'
import TopupPromoBanner from './TopupPromoBanner.jsx'
import PromoTerms from './PromoTerms.jsx'
import { isOpenPayment } from '../../lib/payments.js'

// «Платежі» — the money section of the cabinet. It is rendered twice from the
// same component: as the «Платежі» tab of /account and as its own page
// /account/payments (see AccountPaymentsPage.jsx), so the two can never show
// different numbers.
//
// Everything about the balance in one place: what is on it, how to add more,
// what the running promotion gives on top, and the two histories — top-ups and
// expenses. The same balance pays for promoting a listing, so the page also
// links straight to the listings that can be pushed up.

// `showHeading` is false when the section is rendered by its own page
// (/account/payments), which already carries the heading.
export default function PaymentsPage({ showHeading = true }) {
  const { user, seller } = useAuth()
  const {
    balance,
    totals,
    pending,
    transactions,
    topupRequests,
    payments,
    promotion,
    loading,
    transactionsLoading,
    error,
    requestTopUp,
    claimRequest,
    cancelRequest,
    claimPaymentRequest,
    cancelPaymentRequest,
    refresh,
    refreshRequests,
    refreshPayments,
    updatedAt,
  } = useWallet()
  const [flash, setFlash] = useState('')
  const formRef = useRef(null)
  // The page can be opened with the amount already filled in — the checkout and
  // the promotion sheet send a buyer here with exactly what is missing on the
  // balance (/account/payments?amount=1150), so nobody has to work it out.
  const [params] = useSearchParams()
  const presetAmount = String(params.get('amount') || '').replace(/[^\d]/g, '')

  // The balance is read once when the section opens, so a top-up confirmed by
  // the owner in another tab is picked up as soon as the visitor comes back.
  useEffect(() => {
    if (user) {
      refresh()
      refreshRequests()
      refreshPayments()
    }
  }, [user, refresh, refreshRequests, refreshPayments])

  // The card payments still waiting for the owner's check — an order or a
  // promotion the balance could not cover. The balance card names them next to
  // the top-ups, so both kinds of money in flight are visible at a glance.
  const pendingPayments = useMemo(() => {
    const open = (Array.isArray(payments) ? payments : []).filter(isOpenPayment)
    return {
      count: open.length,
      amount: open.reduce((sum, row) => sum + (Number(row.amount) || 0), 0),
    }
  }, [payments])

  const scrollToForm = () => {
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  // The confirmation is a moment, not a permanent banner: it fades out on its
  // own, while the receipt inside the form stays until the next top-up.
  useEffect(() => {
    if (!flash) return
    const timer = setTimeout(() => setFlash(''), 8000)
    return () => clearTimeout(timer)
  }, [flash])

  // The section can also be opened by its own address (/account/payments), so a
  // visitor who is not signed in gets a calm prompt instead of an empty balance.
  if (!user) {
    return (
      <div className="space-y-6">
        <div className="rounded-2xl border border-line bg-surface p-6 text-center shadow-lg shadow-primary/5 sm:p-10">
          <h2 className="font-serif text-2xl font-extrabold text-text">Платежі та баланс</h2>
          <p className="mx-auto mt-2 max-w-md font-sans text-[13px] leading-relaxed text-text-muted">
            Баланс, історія поповнень і витрат доступні після входу в акаунт.
          </p>
          <Link
            to="/login"
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 font-sans text-sm font-bold text-white transition-all duration-200 hover:brightness-110 active:scale-[0.98]"
          >
            Увійти в акаунт
          </Link>
        </div>

        {/* The bonus is public: a visitor who is not signed in yet still sees
            what a top-up would give them today. */}
        {promotion && <TopupPromoBanner promotion={promotion} />}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {showHeading && (
        <div>
          <h2 className="font-serif text-2xl font-extrabold text-text sm:text-3xl">
            Платежі та баланс
          </h2>
          <p className="mt-1.5 font-sans text-[13px] leading-relaxed text-text-muted">
            Поповнюйте баланс, слідкуйте за бонусами й бачте, на що пішли гроші — усе в одному
            місці.
          </p>
        </div>
      )}

      <BalanceCard
        balance={balance}
        totals={totals}
        pending={pending}
        pendingPayments={pendingPayments}
        loading={loading}
        updatedAt={updatedAt}
        promotion={promotion}
        onTopUp={scrollToForm}
      />

      {promotion && <TopupPromoBanner promotion={promotion} />}

      {error && (
        <p className="rounded-xl border border-sold/30 bg-sold/10 px-4 py-3 font-sans text-[13px] text-sold">
          {error}
        </p>
      )}

      {flash && (
        <p className="rounded-xl border border-buy/30 bg-buy/10 px-4 py-3 font-sans text-[13px] font-semibold text-buy">
          {flash}
        </p>
      )}

      <div ref={formRef} className="scroll-mt-32">
        <TopUpForm
          promotion={promotion}
          initialAmount={presetAmount}
          onRequest={requestTopUp}
          onClaim={claimRequest}
          onCancel={cancelRequest}
          onDone={(result) => {
            const request = result?.request
            setFlash(
              request
                ? `Заявку ${request.code} створено — перекажіть ${Number(request.amount).toLocaleString(
                    'uk-UA'
                  )} ₴ на картку нижче.`
                : 'Заявку на поповнення створено.'
            )
          }}
        />
      </div>

      <TopupRequests
        requests={topupRequests}
        loading={loading}
        onClaim={claimRequest}
        onCancel={cancelRequest}
      />

      {/* Purchases paid by card — an order or a promotion the balance could not
          cover. Rendered only when such a payment exists. */}
      <CardPayments
        payments={payments}
        loading={loading}
        onClaim={claimPaymentRequest}
        onCancel={cancelPaymentRequest}
      />

      <div id="history" className="scroll-mt-32">
        <WalletHistory transactions={transactions} loading={transactionsLoading} />
      </div>

      {promotion && <PromoTerms promotion={promotion} />}

      {/* Where the money goes */}
      <div className="rounded-2xl border border-line bg-surface p-6 shadow-lg shadow-primary/5 sm:p-8">
        <h2 className="font-serif text-xl font-extrabold text-text sm:text-2xl">
          На що витрачається баланс
        </h2>
        <p className="mt-1.5 font-sans text-[13px] leading-relaxed text-text-muted">
          Баланс — гаманець для реклами: з нього оплачується підняття ваших об’явлень у ТОП і
          VIP, одразу й без переказу. Покупки в магазині оплачуються карткою, тому гроші, відкладені
          на рекламу, не витрачаються випадково. Кожна витрата одразу видно в історії витрат.
        </p>

        <div className="mt-5 flex flex-wrap gap-2">
          {seller ? (
            <Link
              to="/account?tab=promotions"
              className="inline-flex items-center gap-2 rounded-xl bg-buy px-5 py-3 font-sans text-sm font-bold text-white transition-all duration-200 hover:bg-buy-dark active:scale-[0.98]"
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M12 19V5" />
                <path d="M5 12l7-7 7 7" />
              </svg>
              Рекламувати об’явлення
            </Link>
          ) : (
            <Link
              to="/seller/register"
              className="inline-flex items-center gap-2 rounded-xl bg-buy px-5 py-3 font-sans text-sm font-bold text-white transition-all duration-200 hover:bg-buy-dark active:scale-[0.98]"
            >
              Стати продавцем
            </Link>
          )}

          <Link
            to="/account?tab=promotions"
            className="inline-flex items-center gap-2 rounded-xl border border-line bg-black/5 px-5 py-3 font-sans text-sm font-semibold text-text transition-all duration-200 hover:border-primary/50 hover:text-primary"
          >
            Мої рекламні об’явлення
          </Link>
        </div>
      </div>
    </div>
  )
}
