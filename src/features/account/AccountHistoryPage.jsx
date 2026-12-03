import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../store/authStore.jsx'
import { useWallet } from '../../store/walletStore.jsx'
import RecentTransactions from './RecentTransactions.jsx'
import WalletHistory from './WalletHistory.jsx'
import { money } from '../../lib/wallet.js'

// «Останні операції» — окрема сторінка кабінету (/account/history).
//
// У кабінеті це тепер кнопка, а не блок: гроші видно в шапці, а рух грошей
// живе тут. Сторінка показує останні операції великим списком і повну історію
// поповнень та витрат під ним — обидва списки читають ті самі рядки з гаманця,
// тому цифри не можуть розійтися з балансом.

export default function AccountHistoryPage() {
  const { user } = useAuth()
  const { balance, transactions, transactionsLoading, refresh, refreshTransactions } = useWallet()

  useEffect(() => {
    if (user) {
      refresh()
      refreshTransactions()
    }
  }, [user, refresh, refreshTransactions])

  return (
    <section className="bg-bg pt-4 sm:pt-5 pb-10">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <div className="h-1 w-20 rounded-full bg-gradient-to-r from-primary to-secondary shadow-sm shadow-primary/30" />

        <nav
          aria-label="Навігація"
          className="mt-5 flex flex-wrap items-center gap-1.5 font-sans text-[12px] text-text-muted"
        >
          <Link to="/account" className="transition-colors hover:text-primary">
            Мій кабінет
          </Link>
          <span aria-hidden="true">/</span>
          <span className="font-semibold text-text">Останні операції</span>
        </nav>

        <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <span className="mb-3 inline-block rounded-full border border-primary/30 bg-primary/15 px-4 py-1.5 font-sans text-xs font-bold uppercase tracking-wider text-primary">
              🧾 Рух грошей
            </span>
            <h1 className="font-serif text-2xl font-bold leading-tight text-text sm:text-4xl md:text-5xl">
              Останні операції
            </h1>
            <p className="mt-3 max-w-2xl font-sans text-base leading-relaxed text-text-muted sm:text-lg">
              Кожне поповнення, бонус за акцією та витрата на рекламу — з датою, сумою і
              залишком після операції.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-2 rounded-xl border border-line bg-surface px-4 py-2.5 font-sans text-sm font-semibold text-text-muted">
              На балансі
              <span className="font-serif text-base font-extrabold tabular-nums text-price">
                {money(balance)}
              </span>
            </span>
            <Link
              to="/account/payments"
              className="inline-flex items-center gap-2 rounded-xl bg-buy px-4 py-2.5 font-sans text-sm font-bold text-white transition-all duration-200 hover:bg-buy-dark active:scale-[0.98]"
            >
              Поповнити
            </Link>
          </div>
        </div>

        {!user ? (
          <div className="mt-8 rounded-2xl border border-line bg-surface p-6 text-center shadow-lg shadow-primary/5 sm:p-10">
            <h2 className="font-serif text-2xl font-extrabold text-text">Спочатку увійдіть</h2>
            <p className="mx-auto mt-2 max-w-md font-sans text-[13px] leading-relaxed text-text-muted">
              Історія операцій доступна після входу в акаунт.
            </p>
            <Link
              to="/login"
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 font-sans text-sm font-bold text-white transition-all duration-200 hover:brightness-110 active:scale-[0.98]"
            >
              Увійти в акаунт
            </Link>
          </div>
        ) : (
          <div className="mt-8 space-y-6">
            <RecentTransactions
              transactions={transactions}
              loading={transactionsLoading}
              limit={10}
            />
            <WalletHistory transactions={transactions} loading={transactionsLoading} />
          </div>
        )}
      </div>
    </section>
  )
}
