import { Link, useLocation } from 'react-router-dom'
import { useSiteTexts } from '../../store/siteTexts.jsx'
import { useAuth } from '../../store/authStore.jsx'
import { useAuthSettings } from '../../store/authSettings.jsx'
import { postListingPath } from '../../lib/listingEntry.js'
import { useCart } from '../../store/cartStore.js'
import { CATALOG_SECTIONS } from '../../features/catalog/catalogSections.js'

// ── The phone's own navigation ────────────────────────────────────────────
// A fixed bar at the bottom edge on every page below `md`, holding the five
// things a phone visitor actually does: go home, browse the catalogue, post a
// listing, read messages, open the account. It replaces nothing that already
// exists — the hamburger still opens the full sitemap and the bar above still
// carries the search — it simply puts the five most-reached destinations under
// the thumb, where a phone can reach them without scrolling back up.
//
// FIVE RULES
//
// 1. It never covers the page. `Layout` reserves the bar's height (plus the
//    phone's home-bar inset) below the content, so the last line of a page and
//    the footer contacts stay readable, and the robot dock is lifted above the
//    bar in RobotGreeter.jsx.
// 2. Nothing here is a dead end. «Подати» asks `postListingPath()`, so a guest
//    is sent to sign in, a shop awaiting approval to its status page, and an
//    approved seller straight to the composer. «Повідомлення» becomes
//    «Обране» when the owner switched the chat off, and the profile cell
//    becomes «Тарифи» when accounts are closed — the bar never offers a door
//    that opens onto a wall.
// 3. The active section is gold — the design's own signature, a 2px gold rule
//    on the top edge of the cell plus the gold label. No filled pill: a
//    screenshot of the bar still reads as one material.
// 4. Compact. 56px of graphite on a 320px phone: four 20px glyphs around one
//    32px gold action, with 10px labels that stay legible at that size.
// 5. It is desktop-invisible (`md:hidden`), so the wide layout keeps its own
//    single header row and nothing is duplicated there.

// Stroke glyphs, drawn inline — the bar must not wait for an icon file.
const ICONS = {
  home: ['M3 10.5 12 3l9 7.5', 'M5.5 9.5V21h13V9.5'],
  grid: [
    'M4 4.5h6.2v6.2H4z',
    'M13.8 4.5H20v6.2h-6.2z',
    'M4 13.3h6.2v6.2H4z',
    'M13.8 13.3H20v6.2h-6.2z',
  ],
  plus: ['M12 5.5v13', 'M5.5 12h13'],
  cart: [
    'M2.6 3.4h2.5l2.3 10.6a1.7 1.7 0 0 0 1.7 1.4h7.8a1.7 1.7 0 0 0 1.7-1.3L21 7.2H6',
    'M9.4 20.4h.01',
    'M17.4 20.4h.01',
  ],
  chat: ['M21 14.5a2 2 0 0 1-2 2H8l-4 3.4V5.5a2 2 0 0 1 2-2h13a2 2 0 0 1 2 2z'],
  heart: [
    'M20.8 5.6a5 5 0 0 0-7.1 0L12 7.3l-1.7-1.7a5 5 0 1 0-7.1 7.1L12 21.4l8.8-8.7a5 5 0 0 0 0-7.1z',
  ],
  user: ['M20 21v-1.8a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4V21', 'M12 3.4a4 4 0 1 0 0 8 4 4 0 0 0 0-8'],
  plan: ['M12 2.8 21 12l-9 9.2L3 12z'],
}

function TabIcon({ name, size = 20 }) {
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
      {(ICONS[name] || ICONS.home).map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  )
}

// A product page belongs to the catalogue, so its tab stays lit there too. The
// segments come from `CATALOG_SECTIONS` — /box, /pallet, /electronics … — so a
// new section lights the tab without touching this file.
const PRODUCT_SEGMENTS = CATALOG_SECTIONS.map((section) => section.basePath)

const isCatalogueRoute = (pathname) =>
  pathname === '/catalog' || PRODUCT_SEGMENTS.some((base) => pathname === base || pathname.startsWith(`${base}/`))

export default function MobileTabBar() {
  const { t } = useSiteTexts()
  const { user, seller } = useAuth()
  const { canLogin, accountsEnabled, sellerFeaturesEnabled, chatEnabled } = useAuthSettings()
  const { count: cartCount } = useCart()
  const { pathname } = useLocation()

  // «Подати» leads exactly where the header's gold button leads.
  const postTo = postListingPath({ user, seller })

  // The message cell keeps its place even when the owner switched the chat
  // off: favourites are the same kind of "my things" destination and a bar
  // with a hole in it looks broken.
  const messagesTab = chatEnabled
    ? {
        key: 'messages',
        to: user ? '/messages' : '/login?next=/messages',
        label: t('tabbar.messages', 'Чати'),
        icon: 'chat',
        active: pathname.startsWith('/messages'),
      }
    : {
        key: 'favorites',
        to: '/favorites',
        label: t('tabbar.favorites', 'Обране'),
        icon: 'heart',
        active: pathname === '/favorites',
      }

  // Same idea for identity: with accounts closed there is nobody to open, so
  // the cell points at the price list instead of a shut door.
  const profileTab = accountsEnabled
    ? {
        key: 'profile',
        to: user ? '/account' : canLogin ? '/login' : '/register',
        label: user ? t('tabbar.profile', 'Профіль') : t('header.login', 'Увійти'),
        icon: 'user',
        active: pathname.startsWith('/account') || pathname === '/login' || pathname === '/register',
      }
    : {
        key: 'tariffs',
        to: '/tariffs',
        label: t('tabbar.tariffs', 'Тарифи'),
        icon: 'plan',
        active: pathname.startsWith('/tariffs'),
      }

  const sideTabs = [
    {
      key: 'home',
      to: '/',
      label: t('tabbar.home', 'Головна'),
      icon: 'home',
      active: pathname === '/',
    },
    {
      key: 'catalog',
      to: '/catalog',
      label: t('tabbar.catalog', 'Категорії'),
      icon: 'grid',
      active: isCatalogueRoute(pathname),
    },
    messagesTab,
    profileTab,
  ]

  const cell =
    'relative flex h-full flex-col items-center justify-center gap-0.5 px-0.5 font-sans text-[11px] font-semibold leading-none transition-colors duration-200'

  const renderSide = (tab) => (
    <Link
      key={tab.key}
      to={tab.to}
      aria-current={tab.active ? 'page' : undefined}
      className={`${cell} ${tab.active ? 'text-gold' : 'text-white/60 hover:text-white'}`}
    >
      {/* The gold rule on the top edge — how the bar says «you are here». */}
      <span
        aria-hidden="true"
        className={`absolute inset-x-3 top-0 h-[2px] rounded-full transition-opacity duration-200 ${
          tab.active ? 'bg-gold opacity-100' : 'opacity-0'
        }`}
      />
      <TabIcon name={tab.icon} />
      <span className="max-w-full truncate">{tab.label}</span>
    </Link>
  )

  return (
    <nav
      aria-label={t('tabbar.label', 'Основна навігація')}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line-dark bg-dark/95 pb-[env(safe-area-inset-bottom,0px)] backdrop-blur md:hidden"
    >
      <div className="page-col grid h-14 grid-cols-5 items-stretch">
        {renderSide(sideTabs[0])}
        {renderSide(sideTabs[1])}

        {/* ── The one gold action ── */}
        {sellerFeaturesEnabled ? (
          <Link
            to={postTo}
            aria-label={t('tabbar.post', 'Подати оголошення')}
            className={`${cell} text-gold`}
          >
            <span className="grid h-8 w-8 place-items-center rounded-full bg-gold text-dark shadow-[0_6px_16px_-8px_rgba(201,162,39,0.9)] transition-transform duration-200 active:scale-95">
              <TabIcon name="plus" size={18} />
            </span>
            <span className="max-w-full truncate font-extrabold">{t('tabbar.post', 'Подати')}</span>
          </Link>
        ) : (
          // With the shop side switched off nobody can post, so the middle cell
          // carries the basket instead of a second «Категорії» — a bar never
          // shows the same destination twice.
          <Link
            to="/cart"
            aria-current={pathname === '/cart' ? 'page' : undefined}
            className={`${cell} ${pathname === '/cart' ? 'text-gold' : 'text-white/60 hover:text-white'}`}
          >
            <span className="relative">
              <TabIcon name="cart" />
              {cartCount > 0 && (
                <span className="absolute -right-2 -top-1.5 grid h-[15px] min-w-[15px] place-items-center rounded-full bg-gold px-1 font-sans text-[9px] font-extrabold leading-none text-dark">
                  {cartCount > 99 ? '99+' : cartCount}
                </span>
              )}
            </span>
            <span className="max-w-full truncate">{t('header.cart', 'Кошик')}</span>
          </Link>
        )}

        {renderSide(sideTabs[2])}
        {renderSide(sideTabs[3])}
      </div>
    </nav>
  )
}
