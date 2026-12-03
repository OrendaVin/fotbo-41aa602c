import { Link } from 'react-router-dom'
import PaymentsPage from './PaymentsPage.jsx'

// «Платежі та баланс» — the money section of the cabinet on its own address
// (/account/payments).
//
// The cabinet keeps the same section as a tab, and both render the very same
// <PaymentsPage>, so the balance, the top-up form and the two histories can
// never drift apart. This page only adds the frame: a way back to the cabinet
// and the heading, so a visitor who lands here from the header menu or from a
// link in a message knows where they are.

export default function AccountPaymentsPage() {
  return (
    <section className="bg-bg pt-4 sm:pt-5 pb-10">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <div className="h-1 w-20 rounded-full bg-gradient-to-r from-primary to-secondary shadow-sm shadow-primary/30" />

        {/* Breadcrumb — the cabinet is one click away, always */}
        <nav aria-label="Навігація" className="mt-5 flex flex-wrap items-center gap-1.5 font-sans text-[12px] text-text-muted">
          <Link to="/account" className="transition-colors hover:text-primary">
            Мій кабінет
          </Link>
          <span aria-hidden="true">/</span>
          <span className="font-semibold text-text">Платежі та баланс</span>
        </nav>

        <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <span className="mb-3 inline-block rounded-full border border-primary/30 bg-primary/15 px-4 py-1.5 font-sans text-xs font-bold uppercase tracking-wider text-primary">
              💳 Платежі
            </span>
            <h1 className="font-serif text-2xl font-bold leading-tight text-text sm:text-4xl md:text-5xl">
              Баланс і платежі
            </h1>
            <p className="mt-3 max-w-2xl font-sans text-base leading-relaxed text-text-muted sm:text-lg">
              Поповнюйте баланс, отримуйте бонуси за акцією та бачте кожну витрату — гроші з
              балансу йдуть лише на рекламу ваших об’явлень.
            </p>
          </div>

          <Link
            to="/account"
            className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-line bg-black/5 px-4 py-2.5 font-sans text-sm font-semibold text-text transition-all duration-200 hover:border-primary/50 hover:text-primary"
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
            >
              <line x1="19" y1="12" x2="5" y2="12" />
              <polyline points="12 19 5 12 12 5" />
            </svg>
            До кабінету
          </Link>
        </div>

        {/* Two kinds of money live in the cabinet and they are not the same: a
            publication package is paid by a bank transfer the owner confirms,
            while the balance pays for extra VIP/ТОП advertising. One compact
            strip says so and leads to both, so nobody looks for a package
            invoice among the wallet top-ups. */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface px-4 py-3">
          <div className="min-w-0">
            <p className="font-sans text-[10px] font-bold uppercase tracking-[0.14em] text-text-muted">
              Пакети публікацій
            </p>
            <p className="mt-0.5 max-w-xl font-sans text-[12px] leading-relaxed text-text-muted">
              Тариф оплачується переказом на картку: рахунок, квитанція та статус — у розділі «Мій
              тариф». Баланс нижче — для додаткових VIP і ТОП.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              to="/account?tab=tariff"
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 font-sans text-[11px] font-bold text-white transition-all hover:brightness-110 active:scale-[0.98]"
            >
              Мій тариф та оплати
            </Link>
            <Link
              to="/tariffs"
              className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-bg px-3 py-1.5 font-sans text-[11px] font-bold text-text transition-colors hover:border-primary/50 hover:text-primary"
            >
              Ціни на пакети
            </Link>
          </div>
        </div>

        <div className="mt-8">
          <PaymentsPage showHeading={false} />
        </div>
      </div>
    </section>
  )
}
