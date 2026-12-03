import { Link } from 'react-router-dom'

// The state the payment page switches to after the buyer pressed «Я оплатив(ла)».
//
// It replaces the card block entirely: the number is no longer needed, and
// leaving it on screen would invite a second transfer. What the buyer needs now
// is reassurance — that the payment is being checked and what happens next.
// The wording is edited by the owner in the admin panel.
export default function PaymentThanks({ settings, orderNumber }) {
  return (
    <section className="bg-bg pb-10 pt-4 sm:pt-5">
      <div className="mx-auto max-w-2xl px-4 sm:px-6 lg:px-8">
        <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-lg shadow-primary/10">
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
              {settings.paymentThanksTitle}
            </h1>

            <p className="mx-auto mt-3 max-w-lg text-[15px] leading-relaxed text-text-muted">
              {settings.paymentThanksText}
            </p>

            {orderNumber ? (
              <p className="mt-6 inline-flex max-w-full flex-wrap items-center justify-center gap-2 break-words rounded-full border border-line bg-bg px-4 py-2 font-mono text-xs uppercase tracking-[0.08em] text-text-muted">
                {settings.paymentOrderLabel}: <span className="text-text">{orderNumber}</span>
              </p>
            ) : null}

            <div className="mt-8">
              <Link
                to="/catalog"
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-buy px-6 py-3 font-sans text-sm font-bold text-white transition-all hover:bg-buy-dark active:scale-[0.98]"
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
