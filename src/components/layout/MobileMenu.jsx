import { Link, useLocation, useSearchParams } from 'react-router-dom'
import Container from '../ui/Container.jsx'
import Eyebrow from '../ui/Eyebrow.jsx'
import { MenuIcon } from './HeaderActions.jsx'
import { CATALOG_SECTIONS } from '../../features/catalog/catalogSections.js'
import { useSiteTexts } from '../../store/siteTexts.jsx'
import { useAuth } from '../../store/authStore.jsx'
import { useAuthSettings } from '../../store/authSettings.jsx'
import { useCart } from '../../store/cartStore.js'

// ── The site map of the marketplace ───────────────────────────────────────
// One panel, opened by the menu button in the bar, on every screen size: the
// catalogue by section, the pages of the site and the visitor's own account.
// It is the counterpart of the removed desktop link row — the bar now belongs
// to the search, so the navigation lives one tap away instead of squeezing
// nine labels next to it.
//
// The panel sits INSIDE the sticky header, so it scrolls with the bar and is
// capped to the visible viewport height (`dvh`) — on a 320×568 phone the list
// scrolls inside itself instead of pushing the header taller than the screen.
//
// Three columns on a wide screen, one on a phone, and the categories always in
// two narrow columns: eleven sections listed one under another would be a
// 350px wall between a visitor and the second half of the menu.
//
// The current page is marked with the design's own signature — a short gold
// rule under the label — never with a filled button.

const SITE_LINKS = [
  { to: '/catalog', labelKey: 'nav.catalog', fallback: 'Усі оголошення', match: 'exact' },
  { to: '/tariffs', labelKey: 'nav.tariffs', fallback: 'Тарифи та просування' },
  { to: '/sellers', labelKey: 'nav.sellers', fallback: 'Магазини', sellerOnly: true },
  { to: '/jobs', labelKey: 'nav.jobs', fallback: 'Робота' },
  { to: '/articles', labelKey: 'nav.articles', fallback: 'Статті' },
  { to: '/faq', labelKey: 'nav.faq', fallback: 'Часті питання' },
]

function MenuLink({ to, active = false, children, className = '', onClick }) {
  return (
    <Link
      to={to}
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={`relative inline-block py-1.5 font-sans text-[13.5px] font-medium leading-snug transition-colors duration-200 ${
        active
          ? 'text-gold after:absolute after:inset-x-0 after:bottom-0.5 after:h-px after:bg-gold'
          : 'text-white/75 hover:text-gold'
      } ${className}`}
    >
      {children}
    </Link>
  )
}

function ColumnHead({ children }) {
  return (
    <Eyebrow tone="dark" rule className="mb-1">
      {children}
    </Eyebrow>
  )
}

export default function MobileMenu({ open = false, onClose = () => {} }) {
  const { t } = useSiteTexts()
  const { user, seller, logout } = useAuth()
  const { canLogin, accountsEnabled, sellerFeaturesEnabled, chatEnabled } = useAuthSettings()
  const { count: cartCount } = useCart()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const category = searchParams.get('category') || ''
  const tab = searchParams.get('tab') || ''

  if (!open) return null

  const path = location.pathname
  const showAccountEntry = accountsEnabled && (Boolean(user) || canLogin)

  const addProductTo = !user
    ? '/login?next=/seller/register'
    : seller?.status === 'approved'
      ? '/account?tab=listings&new=1'
      : seller
        ? '/seller/pending'
        : '/seller/register'

  const isActive = (to) => {
    if (to === '/catalog') return path === '/catalog'
    if (to === '/') return path === '/'
    return path === to || path.startsWith(`${to}/`)
  }

  const handleLogout = async () => {
    onClose()
    await logout()
  }

  return (
    <div
      id="site-menu"
      className="border-t border-line-dark bg-dark shadow-lift shadow-black/40"
    >
      {/* The panel is capped to the space the screen actually has left: the
          sticky bar above it AND, below `md`, the fixed tab bar below it. A
          list that runs under the tab bar would hide its own last rows. */}
      <Container className="max-h-[calc(100dvh-11rem)] overflow-y-auto overscroll-contain py-3 md:max-h-[calc(100dvh-8rem)] sm:py-4">
        {/* The two actions of a phone visitor, above the lists: the marketplace
            earns on the first one, and the second is the way into a bought
            package. Neither is a decorative duplicate — the bar carries the
            bare glyphs, this panel carries the words. */}
        <div className="mb-3 flex flex-col gap-1.5 sm:flex-row sm:items-center lg:hidden">
          {sellerFeaturesEnabled && (
            <Link
              to={addProductTo}
              onClick={onClose}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-gold px-3 py-2.5 font-sans text-[13px] font-extrabold text-dark transition-all duration-200 hover:brightness-105 active:scale-[0.99]"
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
                <path d="M12 5v14" />
                <path d="M5 12h14" />
              </svg>
              Подати оголошення
            </Link>
          )}
          <Link
            to="/tariffs"
            onClick={onClose}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-gold/40 px-3 py-2.5 font-sans text-[13px] font-bold text-gold transition-colors duration-200 hover:bg-gold/10"
          >
            <MenuIcon name="tag" size={15} />
            Тарифи та просування
          </Link>
        </div>

        <div className="grid gap-x-6 gap-y-4 sm:grid-cols-3">
          {/* ── 1. The catalogue by section ── */}
          <section aria-labelledby="menu-cats">
            <ColumnHead>
              <span id="menu-cats">Категорії</span>
            </ColumnHead>
            <ul className="grid grid-cols-2 gap-x-4 sm:grid-cols-1">
              <li>
                <MenuLink to="/catalog" active={path === '/catalog' && !category} onClick={onClose}>
                  {t('nav.catalog', 'Усі оголошення')}
                </MenuLink>
              </li>
              {CATALOG_SECTIONS.map((section) => (
                <li key={section.collection}>
                  <MenuLink
                    to={`/catalog?category=${section.collection}`}
                    active={path === '/catalog' && category === section.collection}
                    onClick={onClose}
                  >
                    {section.label}
                  </MenuLink>
                </li>
              ))}
            </ul>
          </section>

          {/* ── 2. The pages of the site ── */}
          <section aria-labelledby="menu-pages">
            <ColumnHead>
              <span id="menu-pages">Розділи сайту</span>
            </ColumnHead>
            <ul className="grid grid-cols-2 gap-x-4 sm:grid-cols-1">
              {SITE_LINKS.filter((link) => !link.sellerOnly || sellerFeaturesEnabled).map(
                (link) => (
                  <li key={link.to}>
                    <MenuLink to={link.to} active={isActive(link.to)} onClick={onClose}>
                      {t(link.labelKey, link.fallback)}
                    </MenuLink>
                  </li>
                )
              )}
              <li>
                <MenuLink to="/cart" active={path === '/cart'} onClick={onClose}>
                  {t('header.cart', 'Кошик')}
                  {cartCount > 0 && (
                    <span className="ml-1.5 inline-grid h-[16px] min-w-[16px] place-items-center rounded-full bg-gold px-1 align-middle font-sans text-[9.5px] font-extrabold leading-none text-dark">
                      {cartCount > 99 ? '99+' : cartCount}
                    </span>
                  )}
                </MenuLink>
              </li>
            </ul>
          </section>

          {/* ── 3. The visitor's own account ── */}
          <section aria-labelledby="menu-account">
            <ColumnHead>
              <span id="menu-account">{user ? 'Мій акаунт' : 'Вхід і реєстрація'}</span>
            </ColumnHead>

            {user ? (
              <ul className="grid grid-cols-2 gap-x-4 sm:grid-cols-1">
                <li>
                  <MenuLink to="/account" active={path === '/account' && !tab} onClick={onClose}>
                    {t('header.account', 'Мій кабінет')}
                  </MenuLink>
                </li>
                <li>
                  <MenuLink
                    to="/account/payments"
                    active={path === '/account/payments'}
                    onClick={onClose}
                  >
                    Платежі та баланс
                  </MenuLink>
                </li>
                <li>
                  <MenuLink
                    to="/account?tab=tariff"
                    active={path === '/account' && tab === 'tariff'}
                    onClick={onClose}
                  >
                    Мій тариф
                  </MenuLink>
                </li>
                <li>
                  <MenuLink
                    to="/account?tab=promotions"
                    active={path === '/account' && tab === 'promotions'}
                    onClick={onClose}
                  >
                    Мої просування
                  </MenuLink>
                </li>
                <li>
                  <MenuLink to="/favorites" active={path === '/favorites'} onClick={onClose}>
                    {t('nav.favorites', 'Обрані')}
                  </MenuLink>
                </li>
                {chatEnabled && (
                  <li>
                    <MenuLink
                      to="/messages"
                      active={path.startsWith('/messages')}
                      onClick={onClose}
                    >
                      {t('nav.messages', 'Повідомлення')}
                    </MenuLink>
                  </li>
                )}
                {sellerFeaturesEnabled && (
                  <li>
                    <MenuLink
                      to={seller ? '/account?tab=listings' : '/seller/register'}
                      active={path.startsWith('/seller')}
                      onClick={onClose}
                    >
                      {seller ? 'Мої товари' : t('nav.sellerJoin', 'Стати продавцем')}
                    </MenuLink>
                  </li>
                )}
                <li>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="inline-flex items-center gap-1.5 py-1.5 text-left font-sans text-[13.5px] font-medium text-white/55 transition-colors duration-200 hover:text-sold"
                  >
                    <MenuIcon name="out" size={14} />
                    {t('nav.logout', 'Вийти')}
                  </button>
                </li>
              </ul>
            ) : showAccountEntry ? (
              <div className="flex flex-col gap-1.5">
                {/* A guest gets BOTH doors — sign in is the quieter one, because
                    the person who has no account yet needs the invitation. */}
                <Link
                  to="/login"
                  onClick={onClose}
                  className="inline-flex items-center gap-2 rounded-lg border border-line-dark px-3 py-2 font-sans text-[13px] font-bold text-white/85 transition-colors duration-200 hover:border-gold/50 hover:text-gold"
                >
                  <MenuIcon name="user" size={15} />
                  {t('header.login', 'Увійти')}
                </Link>
                <Link
                  to="/register"
                  onClick={onClose}
                  className="inline-flex items-center justify-center rounded-lg bg-primary px-3 py-2 font-sans text-[13px] font-bold text-white transition-colors duration-200 hover:brightness-110"
                >
                  Зареєструватися
                </Link>
                <p className="mt-1 font-sans text-[11.5px] leading-snug text-pewter">
                  Два оголошення — безкоштовно кожному новому акаунту.
                </p>
              </div>
            ) : (
              <p className="font-sans text-[11.5px] leading-snug text-pewter">
                Власник сайту тимчасово вимкнув акаунти. Каталог і замовлення працюють як звичайно.
              </p>
            )}
          </section>
        </div>
      </Container>
    </div>
  )
}
