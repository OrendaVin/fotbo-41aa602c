import { createContext, useContext } from 'react'
import { Link, Outlet, useLocation, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../store/authStore.jsx'
import { useSiteTexts } from '../../store/siteTexts.jsx'
import { useAuthSettings } from '../../store/authSettings.jsx'
import PresenceAvatar from '../../components/ui/PresenceAvatar.jsx'
import { ICONS, SELLER_LINKS, SELLER_TABS, plural } from './sellerNav.js'

// The seller cabinet shell (/seller/dashboard).
//
// It does three things and nothing else:
//   1. guards the cabinet — a guest is asked to sign in, a visitor without a
//      shop is pointed at the application form, and a shop that is still being
//      reviewed (or was rejected) is sent to the status page instead of a
//      half-working dashboard;
//   2. draws the shop card and the tab navigation;
//   3. renders the active tab's content.
//
// The active tab comes from the `?tab=` query parameter, so every tab has its
// own URL and the browser's back button behaves.

const SellerLayoutContext = createContext(false)

/** Stroke icon from the shared path set in sellerNav.js. */
export function SellerIcon({ name, size = 18, className = '' }) {
  const paths = ICONS[name] || ICONS.grid
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {paths.map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  )
}

/** The tab the seller is looking at right now. */
export function useSellerTab() {
  const [params] = useSearchParams()
  const tab = params.get('tab') || 'overview'
  return SELLER_TABS.some((item) => item.key === tab) ? tab : 'overview'
}

function Gate({ icon, title, text, children }) {
  return (
    <section className="bg-bg pb-10 pt-4 sm:pt-5">
      <div className="mx-auto max-w-2xl px-4 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-line bg-surface p-7 shadow-sm sm:p-9">
          <div className="grid h-12 w-12 place-items-center rounded-xl border border-line bg-bg text-primary">
            <SellerIcon name={icon} size={22} />
          </div>
          <h1 className="mt-5 font-serif text-2xl font-extrabold tracking-tight text-text sm:text-3xl">
            {title}
          </h1>
          <p className="mt-3 text-[15px] leading-relaxed text-text-muted">{text}</p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row">{children}</div>
        </div>
      </div>
    </section>
  )
}

const primaryButton =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-buy px-6 py-3 font-sans text-sm font-bold text-white transition-all duration-200 hover:bg-buy-dark active:scale-[0.98]'
const ghostButton =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-line bg-surface px-6 py-3 font-sans text-sm font-semibold text-text transition-all duration-200 hover:border-primary/50 hover:text-primary'

export default function SellerLayout({ children }) {
  // A page that already sits inside the shell (nested routes) must not draw a
  // second sidebar — it just renders its own content.
  const nested = useContext(SellerLayoutContext)
  const { pathname } = useLocation()
  const tab = useSellerTab()
  const { user, seller, loading, sellerLoading, refreshSeller } = useAuth()
  // The shop's name comes from the owner's site texts, so renaming the site in
  // the panel renames it here too.
  const { t } = useSiteTexts()
  // The «Повідомлення» entry of the cabinet follows the chat switch: with the
  // chat off the seller sees no link to a page that would only explain itself.
  const { chatEnabled } = useAuthSettings()

  if (nested) return children ?? <Outlet />

  // --- Session still being checked ----------------------------------------
  if (loading || (user && sellerLoading && !seller)) {
    return (
      <section className="bg-bg pb-10 pt-4 sm:pt-5">
        <div className="page-col animate-pulse">
          <div className="h-8 w-64 rounded bg-surface" />
          <div className="mt-8 grid gap-6 lg:grid-cols-[260px_1fr]">
            <div className="h-64 rounded-2xl bg-surface" />
            <div className="h-64 rounded-2xl bg-surface" />
          </div>
        </div>
      </section>
    )
  }

  // --- Guest ---------------------------------------------------------------
  if (!user) {
    return (
      <Gate
        icon="lock"
        title="Кабінет продавця"
        text="Увійдіть у свій акаунт — кабінет показує товари, замовлення та повідомлення саме вашого магазину."
      >
        <Link to="/login" className={primaryButton}>
          Увійти
        </Link>
        <Link to="/seller/register" className={ghostButton}>
          Стати продавцем
        </Link>
      </Gate>
    )
  }

  // --- Signed in, but no shop yet -----------------------------------------
  if (!seller) {
    return (
      <Gate
        icon="store"
        title="Магазину ще немає"
        text={`Ви увійшли як покупець. Щоб продавати на ${t('brand.name', 'сайті')}, заповніть заявку: ми перевіримо назву магазину та телефон і відкриємо кабінет.`}
      >
        <Link to="/seller/register" className={primaryButton}>
          Подати заявку продавця
        </Link>
        <Link to="/catalog" className={ghostButton}>
          До каталогу
        </Link>
      </Gate>
    )
  }

  // --- Shop waiting for the owner's decision ------------------------------
  if (seller.status !== 'approved') {
    const rejected = seller.status === 'rejected'
    return (
      <Gate
        icon={rejected ? 'alert' : 'refresh'}
        title={rejected ? 'Заявку відхилено' : 'Магазин на перевірці'}
        text={
          rejected
            ? 'Власник не зміг підтвердити магазин. Причина та подальші кроки — на сторінці статусу заявки.'
            : 'Ми перевіряємо назву магазину та телефон. Щойно заявку схвалять, тут з’являться товари, замовлення та повідомлення.'
        }
      >
        <Link to="/seller/pending" className={primaryButton}>
          Статус заявки
        </Link>
        <button type="button" onClick={() => refreshSeller()} className={ghostButton}>
          <SellerIcon name="refresh" size={16} />
          Оновити
        </button>
      </Gate>
    )
  }

  // --- The cabinet ---------------------------------------------------------
  const isMessages = pathname.startsWith('/messages')

  return (
    <SellerLayoutContext.Provider value={true}>
      <section className="bg-bg pb-10 pt-4 sm:pt-5">
        <div className="page-col">
          {/* Head */}
          <header className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
            <div>
              <p className="font-sans text-[11px] font-bold uppercase tracking-[0.24em] text-primary">
                Кабінет продавця
              </p>
              <h1 className="mt-2 font-serif text-2xl font-extrabold tracking-tight text-text sm:text-4xl">
                {seller.name}
              </h1>
              <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 font-sans text-sm text-text-muted">
                <span className="inline-flex items-center gap-1.5">
                  <SellerIcon name="pin" size={14} />
                  {seller.city || 'Місто не вказано'}
                </span>
                <span className="text-line">•</span>
                <span className="inline-flex items-center gap-1.5">
                  <SellerIcon name="star" size={14} className="text-primary" />
                  {seller.rating ? Number(seller.rating).toFixed(1) : '—'}
                  <span className="text-text-muted/70">
                    ({seller.reviewsCount || 0}{' '}
                    {plural(seller.reviewsCount || 0, ['відгук', 'відгуки', 'відгуків'])})
                  </span>
                </span>
                <span className="text-line">•</span>
                <span className="inline-flex items-center gap-1.5">
                  <SellerIcon name="box" size={14} />
                  {seller.productsCount || 0}{' '}
                  {plural(seller.productsCount || 0, ['товар', 'товари', 'товарів'])} у каталозі
                </span>
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                to={`/seller/${seller.slug}`}
                className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-4 py-2.5 font-sans text-sm font-semibold text-text transition-all duration-200 hover:border-primary/50 hover:text-primary"
              >
                <SellerIcon name="external" size={15} />
                Мій профіль
              </Link>
              <Link
                to="/account?tab=listings&new=1"
                className="inline-flex items-center gap-2 rounded-lg bg-buy px-4 py-2.5 font-sans text-sm font-bold text-white transition-all duration-200 hover:bg-buy-dark active:scale-[0.98]"
              >
                <SellerIcon name="plus" size={15} />
                Створити оголошення
              </Link>
            </div>
          </header>

          <div className="mt-7 grid gap-6 lg:grid-cols-[248px_1fr] lg:gap-8">
            {/* Sidebar */}
            <aside className="lg:sticky lg:top-28 lg:self-start">
              <div className="rounded-2xl border border-line bg-surface p-4">
                <div className="flex items-center gap-3">
                  <PresenceAvatar
                    name={seller.name}
                    avatarUrl={seller.avatarUrl}
                    lastSeenAt={seller.lastSeenAt}
                    isOnline={seller.isOnline}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <p className="truncate font-sans text-sm font-bold text-text">{seller.name}</p>
                    <p className="mt-0.5 inline-flex items-center gap-1 font-sans text-[11px] font-semibold uppercase tracking-[0.1em] text-buy">
                      <span className="h-1.5 w-1.5 rounded-full bg-buy" />
                      Магазин схвалено
                    </p>
                  </div>
                </div>

                <nav className="mt-4 flex gap-1 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0">
                  {SELLER_TABS.map((item) => {
                    const active = tab === item.key && !isMessages
                    return (
                      <Link
                        key={item.key}
                        to={item.to}
                        className={`inline-flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2.5 font-sans text-sm transition-all duration-200 ${
                          active
                            ? 'bg-primary/10 font-bold text-primary'
                            : 'font-medium text-text-muted hover:bg-bg hover:text-text'
                        }`}
                      >
                        <SellerIcon name={item.icon} size={16} />
                        {item.label}
                      </Link>
                    )
                  })}
                  {SELLER_LINKS.filter((item) => chatEnabled || item.key !== 'messages').map((item) => (
                    <Link
                      key={item.key}
                      to={item.to}
                      className={`inline-flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2.5 font-sans text-sm transition-all duration-200 ${
                        isMessages
                          ? 'bg-primary/10 font-bold text-primary'
                          : 'font-medium text-text-muted hover:bg-bg hover:text-text'
                      }`}
                    >
                      <SellerIcon name={item.icon} size={16} />
                      {item.label}
                    </Link>
                  ))}
                </nav>

                <div className="mt-4 hidden rounded-xl border border-line bg-bg/70 p-3 lg:block">
                  <p className="font-sans text-[11px] font-bold uppercase tracking-[0.12em] text-text-muted">
                    Публікація товару
                  </p>
                  <p className="mt-1 text-[12px] leading-snug text-text-muted">
                    Кожен новий або відредагований товар проходить перевірку власника — зазвичай до
                    24 годин.
                  </p>
                </div>
              </div>
            </aside>

            {/* Active tab */}
            <div className="min-w-0">{children ?? <Outlet />}</div>
          </div>
        </div>
      </section>
    </SellerLayoutContext.Provider>
  )
}
