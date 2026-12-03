import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useSiteTexts } from '../../store/siteTexts.jsx'
import { useAuth } from '../../store/authStore.jsx'
import { useAuthSettings } from '../../store/authSettings.jsx'
import { useCart } from '../../store/cartStore.js'
import { useFavorites } from '../../store/favoritesStore.jsx'
import { useWallet } from '../../store/walletStore.jsx'
import { money } from '../../lib/wallet.js'
import { postListingPath } from '../../lib/listingEntry.js'

// ── The right-hand zone of the header bar ─────────────────────────────────
// Everything a visitor can DO from the bar: post a listing, open messages, the
// cart and the account (or the sign-in door). With the sitemap trigger removed
// from the bar, these four are the whole right-hand zone — they close up on the
// right edge with no empty gap where the ☰ used to be.
//
// The order is deliberate — the gold action first (it is what the marketplace
// earns on), then the two counters a buyer checks, then identity. On a 320px
// phone only the icons survive: the CTA keeps a 「＋」 glyph and the account
// turns into a single person icon, so the row never wraps and never pushes the
// page sideways. Messages join that row from `sm`, where three glass controls
// and the gold key fit beside the logo; on the narrowest phones the fixed tab
// bar (MobileTabBar.jsx) carries «Повідомлення» under the thumb instead, which
// is why the bar itself does not try to squeeze a fourth icon in.
//
// The account dropdown lives here, not in Header.jsx, because it needs the
// same four stores as the bar itself — one component, one set of numbers, and
// the balance it shows can never disagree with the cabinet's.

// Small stroke icons — kept inline so the header stays self-contained and
// nothing has to wait for an icon font. Exported because the site menu renders
// the same marks next to the same destinations.
export const MENU_ICONS = {
  user: ['M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2', 'M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8'],
  heart: [
    'M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z',
  ],
  chat: ['M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z'],
  store: ['M3 9l1.6-5h14.8L21 9', 'M4 9v11h16V9', 'M9 20v-6h6v6'],
  card: [
    'M3 6h18a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1z',
    'M2 10h20',
    'M6 15h4',
  ],
  out: ['M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4', 'M16 17l5-5-5-5', 'M21 12H9'],
  tag: [
    'M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z',
    'M7.5 7.5h.01',
  ],
  plan: ['M12 2.6 21 12l-9 9.4L3 12z'],
}

export function MenuIcon({ name, size = 16 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="shrink-0"
      aria-hidden="true"
    >
      {(MENU_ICONS[name] || MENU_ICONS.user).map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  )
}

// The one stroke look of every control in the bar: 36px of glass on a phone,
// 40px from `sm` up — small enough to sit four in a row at 320px, big enough
// for a thumb.
const ICON_BUTTON =
  'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line-dark text-white/80 transition-all duration-200 hover:border-gold/50 hover:text-gold active:scale-95 sm:h-10 sm:w-10'

export default function HeaderActions() {
  const { t } = useSiteTexts()
  const { user, seller, loading: authLoading, logout } = useAuth()
  // The owner may close the user side of the site from the panel
  // («Доступ і реєстрація»). A button that leads to a closed door is worse than
  // no button, so the whole account zone follows those switches.
  const { canLogin, accountsEnabled, sellerFeaturesEnabled, chatEnabled } = useAuthSettings()
  const { count: cartCount } = useCart()
  const { count: favCount } = useFavorites()
  const { balance } = useWallet()

  const [accountOpen, setAccountOpen] = useState(false)
  const accountRef = useRef(null)
  const location = useLocation()

  const showAccountEntry = accountsEnabled && (Boolean(user) || canLogin)

  const accountInitial = user ? (String(user.name || '?').trim()[0] || '?').toUpperCase() : null
  const accountLabel = user
    ? String(user.name || '').split(' ')[0] || t('header.account', 'Кабінет')
    : t('header.login', 'Увійти')

  // «Подати оголошення» always leads somewhere real: sign in, open a shop,
  // check the application, or the new-product form inside the same account.
  // The rule lives in src/lib/listingEntry.js, so the home page banner and this
  // bar can never offer two different destinations.
  const addProductTo = postListingPath({ user, seller })

  // A signed-in visitor's own destinations. Entries whose feature the owner
  // switched off simply do not appear — the dropdown never lists a dead end.
  const accountMenu = user
    ? [
        { to: '/account', label: t('header.account', 'Мій кабінет'), icon: 'user' },
        { to: '/account/payments', label: 'Платежі та баланс', icon: 'card' },
        { to: '/account?tab=tariff', label: 'Мій тариф', icon: 'plan' },
        { to: '/account?tab=promotions', label: 'Мої просування', icon: 'tag' },
        { to: '/favorites', label: t('nav.favorites', 'Обрані'), icon: 'heart', badge: favCount },
        ...(chatEnabled
          ? [{ to: '/messages', label: t('nav.messages', 'Повідомлення'), icon: 'chat' }]
          : []),
        ...(sellerFeaturesEnabled
          ? [
              seller
                ? { to: '/account?tab=listings', label: 'Мої товари', icon: 'store' }
                : { to: '/seller/register', label: t('nav.sellerJoin', 'Стати продавцем'), icon: 'store' },
            ]
          : []),
      ]
    : []

  // Click anywhere outside closes the dropdown; Escape does the same and hands
  // focus back to the button.
  useEffect(() => {
    if (!accountOpen) return undefined
    const onDown = (event) => {
      if (accountRef.current && !accountRef.current.contains(event.target)) setAccountOpen(false)
    }
    const onKey = (event) => {
      if (event.key === 'Escape') setAccountOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [accountOpen])

  // A navigation closes it — a menu left open over the next page is a lie.
  useEffect(() => {
    setAccountOpen(false)
  }, [location.pathname, location.search])

  const handleLogout = async () => {
    setAccountOpen(false)
    await logout()
  }

  return (
    <div className="flex items-center gap-1 sm:gap-2">
      {/* ── The gold action: post a listing ── */}
      {sellerFeaturesEnabled && (
        <Link
          to={addProductTo}
          aria-label="Подати оголошення"
          title="Подати оголошення"
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-gold px-1.5 font-sans text-[12.5px] font-extrabold text-dark shadow-sm shadow-black/30 transition-all duration-200 hover:brightness-105 active:scale-[0.98] sm:h-10 sm:px-3"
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
            className="shrink-0"
            aria-hidden="true"
          >
            <path d="M12 5v14" />
            <path d="M5 12h14" />
          </svg>
          {/* The label appears as soon as the row has room for it — the bar no
              longer spends that space on the removed pickers. */}
          <span className="hidden sm:inline">Подати</span>
        </Link>
      )}

      {/* ── Messages — one tap from the bar, on the widths that have room ── */}
      {user && chatEnabled && (
        <Link
          to="/messages"
          aria-label={t('nav.messages', 'Повідомлення')}
          title={t('nav.messages', 'Повідомлення')}
          className={`${ICON_BUTTON} hidden sm:inline-flex ${
            location.pathname.startsWith('/messages') ? 'border-gold/60 text-gold' : ''
          }`}
        >
          <MenuIcon name="chat" size={18} />
        </Link>
      )}

      {/* ── Cart — always, because every listing ends in it ── */}
      <Link
        to="/cart"
        aria-label={t('header.cart', 'Кошик')}
        title={t('header.cart', 'Кошик')}
        className={`${ICON_BUTTON} relative ${
          location.pathname === '/cart' ? 'border-gold/60 text-gold' : ''
        }`}
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="9" cy="21" r="1" />
          <circle cx="20" cy="21" r="1" />
          <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
        </svg>
        {cartCount > 0 && (
          <span className="absolute -right-1 -top-1 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-gold px-1 font-sans text-[10px] font-extrabold leading-none text-dark">
            {cartCount > 99 ? '99+' : cartCount}
          </span>
        )}
      </Link>

      {/* ── Identity: the account dropdown, or the two doors of a guest ── */}
      {showAccountEntry &&
        (user ? (
          <div className="relative shrink-0" ref={accountRef}>
            <button
              type="button"
              onClick={() => setAccountOpen((open) => !open)}
              aria-haspopup="menu"
              aria-expanded={accountOpen}
              aria-label={t('header.accountMenu', 'Мій акаунт')}
              className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-1.5 font-sans text-[12.5px] font-semibold transition-all duration-200 active:scale-95 sm:h-10 sm:px-2 ${
                accountOpen
                  ? 'border-gold/60 text-gold'
                  : 'border-line-dark text-white/80 hover:border-gold/50 hover:text-gold'
              }`}
            >
              <span
                className={`grid h-6 w-6 shrink-0 place-items-center overflow-hidden rounded-full bg-white/12 font-sans text-[11px] font-extrabold text-white ring-1 ring-white/20 ${
                  authLoading ? 'opacity-60' : ''
                }`}
              >
                {user.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt=""
                    width={24}
                    height={24}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  accountInitial
                )}
              </span>
              <span className="hidden max-w-[7rem] truncate lg:inline">{accountLabel}</span>
              <svg
                width="11"
                height="11"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                className={`hidden shrink-0 transition-transform duration-200 lg:block ${
                  accountOpen ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              >
                <path d="M6 9l6 6 6-6" />
              </svg>
            </button>

            {accountOpen && (
              <div
                role="menu"
                className="absolute right-0 top-full z-50 mt-2 w-60 overflow-hidden rounded-xl border border-line bg-surface shadow-lift shadow-black/20"
              >
                <div className="border-b border-line px-3.5 py-2.5">
                  <p className="truncate font-sans text-[13px] font-bold text-text">
                    {user.name || t('header.account', 'Мій кабінет')}
                  </p>
                  <p className="mt-0.5 truncate font-sans text-[11.5px] text-text-muted">
                    {user.email || ''}
                  </p>
                  <Link
                    to="/account/payments"
                    onClick={() => setAccountOpen(false)}
                    className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-line bg-bg px-2.5 py-1.5 transition-colors duration-150 hover:border-primary/40"
                  >
                    <span className="font-sans text-[9.5px] font-bold uppercase tracking-[0.14em] text-text-muted">
                      Баланс
                    </span>
                    <span className="font-sans text-[13px] font-bold tabular-nums text-price">
                      {money(balance)}
                    </span>
                  </Link>
                </div>
                <ul className="py-1">
                  {accountMenu.map((item) => (
                    <li key={item.to}>
                      <Link
                        to={item.to}
                        role="menuitem"
                        onClick={() => setAccountOpen(false)}
                        className="flex items-center gap-2.5 px-3.5 py-2 font-sans text-[13px] font-medium text-text transition-colors duration-150 hover:bg-bg hover:text-primary"
                      >
                        <MenuIcon name={item.icon} />
                        {item.label}
                        {item.badge > 0 && (
                          <span className="ml-auto min-w-[18px] rounded-full bg-primary px-1.5 py-0.5 text-center font-sans text-[10px] font-bold text-white">
                            {item.badge > 99 ? '99+' : item.badge}
                          </span>
                        )}
                      </Link>
                    </li>
                  ))}
                  <li className="mt-1 border-t border-line pt-1">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left font-sans text-[13px] font-medium text-text-muted transition-colors duration-150 hover:bg-bg hover:text-sold"
                    >
                      <MenuIcon name="out" />
                      {t('nav.logout', 'Вийти')}
                    </button>
                  </li>
                </ul>
              </div>
            )}
          </div>
        ) : (
          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <Link
              to="/login"
              aria-label={accountLabel}
              title={accountLabel}
              className={`${ICON_BUTTON} ${
                location.pathname === '/login' ? 'border-gold/60 text-gold' : ''
              } sm:w-auto sm:px-2.5`}
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                <circle cx="12" cy="7" r="4" />
              </svg>
              <span className="hidden lg:inline">{accountLabel}</span>
            </Link>
            {/* Registration is a real door and stays visible beside sign-in —
                but as text, so the bar keeps ONE filled action. */}
            <Link
              to="/register"
              className="hidden shrink-0 rounded-lg px-1.5 py-2 font-sans text-[12.5px] font-bold text-white/70 transition-colors duration-200 hover:text-gold xl:inline"
            >
              Реєстрація
            </Link>
          </div>
        ))}

    </div>
  )
}
