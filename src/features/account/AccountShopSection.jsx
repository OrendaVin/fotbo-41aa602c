import { Link } from 'react-router-dom'
import { useAuth } from '../../store/authStore.jsx'
import { useSiteTexts } from '../../store/siteTexts.jsx'
import { useWallet } from '../../store/walletStore.jsx'
import { money } from '../../lib/wallet.js'
import { SellerProductsPanel } from '../seller/SellerProductsPage.jsx'
import { SellerOrdersPanel } from '../seller/SellerOrdersPage.jsx'
import SellerProfileForm from '../seller/SellerProfileForm.jsx'

// The shop half of the ONE account.
//
// A buyer and a seller are the same person here: the cabinet tabs simply grow a
// «Мої товари», «Замовлення» and «Магазин» section once a shop exists, instead
// of sending the visitor to a second, separate account. Before that the same
// place offers to open a shop; while the application is being reviewed it shows
// the real status instead of an empty list.

const PRIMARY =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-buy px-5 py-2.5 font-sans text-sm font-bold text-white transition-all duration-200 hover:bg-buy-dark active:scale-[0.98]'
const GHOST =
  'inline-flex items-center justify-center gap-2 rounded-xl border border-line bg-surface px-5 py-2.5 font-sans text-sm font-semibold text-text transition-all duration-200 hover:border-primary/50 hover:text-primary'

function Notice({ icon, title, text, children }) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-6 shadow-sm sm:p-8">
      <span className="grid h-12 w-12 place-items-center rounded-xl border border-line bg-bg text-primary">
        {icon}
      </span>
      <h2 className="mt-4 font-serif text-xl font-bold text-text">{title}</h2>
      <p className="mt-2 max-w-xl text-sm leading-relaxed text-text-muted">{text}</p>
      <div className="mt-5 flex flex-col gap-2 sm:flex-row">{children}</div>
    </div>
  )
}

const STORE_ICON = (
  <svg
    width="22"
    height="22"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.7"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M3 9l1.6-5h14.8L21 9" />
    <path d="M4 9v11h16V9" />
    <path d="M9 20v-6h6v6" />
  </svg>
)

const CLOCK_ICON = (
  <svg
    width="22"
    height="22"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.7"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </svg>
)

export default function AccountShopSection({ section = 'listings' }) {
  const { seller, sellerStatus } = useAuth()
  const { t } = useSiteTexts()
  // The balance pays for promoting a listing, so it is shown above the list of
  // products — the place where a seller decides what to push.
  const { balance } = useWallet()

  // No shop yet — the account is still the place to start one.
  if (!seller) {
    return (
      <Notice
        icon={STORE_ICON}
        title={`Продавайте на ${t('brand.name', 'сайті')}`}
        text="Акаунт уже є — залишилось відкрити магазин. Заповніть коротку заявку, і після перевірки ви зможете додавати товари, бачити замовлення та відповідати покупцям у чаті."
      >
        <Link to="/seller/register" className={PRIMARY}>
          Відкрити магазин
        </Link>
        <Link to="/sellers" className={GHOST}>
          Подивитися магазини
        </Link>
      </Notice>
    )
  }

  // A shop that is still being reviewed (or was rejected) has nothing to manage
  // yet — the honest answer is its status, not an empty product list.
  if (sellerStatus !== 'approved') {
    return (
      <Notice
        icon={CLOCK_ICON}
        title={sellerStatus === 'rejected' ? 'Заявку відхилено' : 'Магазин на перевірці'}
        text={
          sellerStatus === 'rejected'
            ? seller.rejectionReason
              ? `Причина: ${seller.rejectionReason}`
              : 'Заявку відхилено. Перегляньте дані магазину та подайте її ще раз.'
            : 'Ми перевіряємо назву, телефон і опис магазину. Щойно власник схвалить заявку, тут з’являться ваші товари та замовлення — нічого робити не потрібно.'
        }
      >
        <Link to="/seller/pending" className={PRIMARY}>
          Статус заявки
        </Link>
        <Link to="/seller/register" className={GHOST}>
          Дані магазину
        </Link>
      </Notice>
    )
  }

  if (section === 'orders') return <SellerOrdersPanel />
  if (section === 'shop') return <SellerProfileForm />

  return (
    <>
      {/* Money for promotions, one slim row above the products */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-4 py-3 shadow-sm">
        <div className="flex items-center gap-2">
          <span className="font-sans text-[10px] font-bold uppercase tracking-[0.14em] text-text-muted">
            Баланс
          </span>
          <span className="font-sans text-base font-extrabold tabular-nums text-price">
            {money(balance)}
          </span>
          <span className="hidden font-sans text-[11px] text-text-muted sm:inline">
            — ним оплачується реклама об’явлень
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/account/payments"
            className="inline-flex items-center gap-1.5 rounded-lg bg-buy px-3.5 py-2 font-sans text-xs font-bold text-white transition-all hover:bg-buy-dark active:scale-[0.98]"
          >
            Поповнити
          </Link>
          <Link
            to="/account?tab=promotions"
            className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3.5 py-2 font-sans text-xs font-semibold text-text transition-colors hover:border-primary/50 hover:text-primary"
          >
            Рекламувати об’явлення
          </Link>
        </div>
      </div>
      <SellerProductsPanel />
    </>
  )
}
