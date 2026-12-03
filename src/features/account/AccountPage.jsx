import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../store/authStore.jsx'
import { useSiteTexts } from '../../store/siteTexts.jsx'
import { useAuthSettings } from '../../store/authSettings.jsx'
import { useWallet } from '../../store/walletStore.jsx'
import { getMyShop } from '../../services/sellersApi.js'
import { listConversations } from '../../services/chatApi.js'
import { fetchMyTariff } from '../../services/tariffsApi.js'
import { money } from '../../lib/wallet.js'
import PresenceAvatar from '../../components/ui/PresenceAvatar.jsx'
import AccountSettings from './AccountSettings.jsx'
import ViewHistoryPanel from './ViewHistoryPanel.jsx'
import AccountShopSection from './AccountShopSection.jsx'
import PromotionsPanel from './PromotionsPanel.jsx'
import PaymentsPage from './PaymentsPage.jsx'
import AccountOverviewPanel from './AccountOverviewPanel.jsx'
import BannersAdPanel from './BannersAdPanel.jsx'
import AccountChatPanel from './AccountChatPanel.jsx'
import AccountReviewsPanel from './AccountReviewsPanel.jsx'
import AccountProfilePanel from './AccountProfilePanel.jsx'
import AccountTariffPanel from './AccountTariffPanel.jsx'
import AccountPromotionsPanel from './AccountPromotionsPanel.jsx'
import AccountBannerOrdersPanel from './AccountBannerOrdersPanel.jsx'
import AccountAdsPanel from './AccountAdsPanel.jsx'
import SellerProductForm from '../seller/SellerProductForm.jsx'

// The ONE account (/account) — оновлений особистий кабінет із бічною навігацією,
// швидкими діями, статистикою, поданням оголошень (до 8 фото + 1 відео до 60 с),
// балансом, просуванням VIP/ТОП, банерною рекламою, чатом та відгуками.

function SidebarContent({
  brandName,
  user,
  mainNav,
  settingsNav,
  activeTab,
  onSelect,
  onLogout,
  signingOut,
  onCloseMobile,
}) {
  return (
    <div className="flex h-full flex-col gap-4 bg-dark p-3.5 text-white sm:p-4">
      <div className="flex items-center justify-between gap-2 px-0.5">
        <Link
          to="/"
          className="font-serif text-xl font-extrabold tracking-tight text-white transition-opacity hover:opacity-90"
        >
          {brandName}
          <span className="text-brass-light">.</span>
        </Link>
        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Закрити меню кабінету"
            className="grid h-8 w-8 place-items-center rounded-lg border border-white/15 bg-white/5 text-white/80 transition-colors hover:bg-white/15 hover:text-white lg:hidden"
          >
            ✕
          </button>
        )}
      </div>

      {/* User mini card */}
      <div className="flex items-center gap-2.5 rounded-lg border border-white/10 bg-white/[0.07] p-2">
        <PresenceAvatar
          name={user.name}
          avatarUrl={user.avatarUrl}
          lastSeenAt={user.lastSeenAt}
          isOnline={user.isOnline}
          size="sm"
        />
        <div className="min-w-0 flex-1">
          <p className="truncate font-sans text-[12px] font-bold text-white">{user.name}</p>
          <p className="truncate font-sans text-[10.5px] text-white/60">
            {user.login ? `@${user.login}` : user.email}
          </p>
        </div>
      </div>

      {/* Main nav */}
      <div className="space-y-2">
        <p className="px-2.5 font-sans text-[10px] font-bold uppercase tracking-[0.16em] text-white/45">
          Мій простір
        </p>
        <nav className="grid gap-1" aria-label="Мій простір">
          {mainNav.map((item) => {
            const active = activeTab === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelect(item.id)}
                className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left font-sans text-[13px] font-semibold transition-all duration-150 ${
                  active
                    ? 'bg-white/15 text-white shadow-sm'
                    : 'text-white/70 hover:bg-white/[0.08] hover:text-white'
                }`}
              >
                <span className="w-5 text-center text-sm opacity-90" aria-hidden="true">
                  {item.icon}
                </span>
                <span className="min-w-0 flex-1 truncate">{item.label}</span>
                {item.badge != null && item.badge !== '' && (
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 font-sans text-[10px] font-extrabold ${
                      item.badgeTone === 'gold'
                        ? 'bg-brass-light text-dark'
                        : item.badgeTone === 'green'
                          ? 'bg-buy text-white'
                          : 'bg-white/15 text-white/90'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            )
          })}
        </nav>
      </div>

      {/* Settings nav */}
      <div className="space-y-2">
        <p className="px-2.5 font-sans text-[10px] font-bold uppercase tracking-[0.16em] text-white/45">
          Налаштування
        </p>
        <nav className="grid gap-1" aria-label="Налаштування">
          {settingsNav.map((item) => {
            const active = activeTab === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelect(item.id)}
                className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left font-sans text-[13px] font-semibold transition-all duration-150 ${
                  active
                    ? 'bg-white/15 text-white shadow-sm'
                    : 'text-white/70 hover:bg-white/[0.08] hover:text-white'
                }`}
              >
                <span className="w-5 text-center text-sm opacity-90" aria-hidden="true">
                  {item.icon}
                </span>
                <span className="min-w-0 flex-1 truncate">{item.label}</span>
              </button>
            )
          })}
        </nav>
      </div>

      {/* Footer & logout */}
      <div className="mt-auto space-y-3 border-t border-white/10 pt-4">
        <button
          type="button"
          onClick={onLogout}
          disabled={signingOut}
          className="flex w-full items-center gap-2.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 text-left font-sans text-[13px] font-semibold text-white/75 transition-colors hover:border-sold/50 hover:bg-sold/15 hover:text-white disabled:opacity-50"
        >
          <span className="w-5 text-center" aria-hidden="true">
            ⎋
          </span>
          {signingOut ? 'Вихід…' : 'Вийти з акаунта'}
        </button>
        <p className="px-2 font-sans text-[11px] leading-relaxed text-white/45">
          {brandName} · Особистий кабінет
          <br />
          Зручно. Просто. В одному місці.
        </p>
      </div>
    </div>
  )
}

export default function AccountPage() {
  const { user, seller, sellerStatus, loading, logout, refreshSeller } = useAuth()
  const { t } = useSiteTexts()
  const { balance } = useWallet()
  const { chatEnabled, sellerFeaturesEnabled } = useAuthSettings()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()

  const [signingOut, setSigningOut] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [products, setProducts] = useState([])
  const [orders, setOrders] = useState([])
  const [conversations, setConversations] = useState([])
  const [myTariff, setMyTariff] = useState(null)
  const [createNotice, setCreateNotice] = useState('')

  const brandName = t('brand.name', 'Market')
  const hasShop = Boolean(seller) && sellerFeaturesEnabled
  const hasApprovedShop = Boolean(seller && sellerStatus === 'approved' && sellerFeaturesEnabled)

  const refreshCabinetData = useCallback(async () => {
    if (!user) return
    const tasks = []
    if (seller && sellerFeaturesEnabled) {
      tasks.push(
        getMyShop()
          .then((data) => {
            setProducts(Array.isArray(data?.products) ? data.products : [])
            setOrders(Array.isArray(data?.orders) ? data.orders : [])
          })
          .catch(() => {})
      )
    } else {
      setProducts([])
      setOrders([])
    }
    if (chatEnabled) {
      tasks.push(
        listConversations()
          .then((rows) => setConversations(Array.isArray(rows) ? rows : []))
          .catch(() => {})
      )
    } else {
      setConversations([])
    }
    tasks.push(
      fetchMyTariff()
        .then((data) => setMyTariff(data || null))
        .catch(() => {})
    )
    await Promise.all(tasks)
  }, [user, seller, sellerFeaturesEnabled, chatEnabled])

  const unreadMessages = useMemo(
    () => conversations.reduce((sum, row) => sum + (Number(row.unread) || 0), 0),
    [conversations]
  )

  const mainNav = useMemo(
    () =>
      [
        { id: 'overview', icon: '⌂', label: 'Огляд кабінету', show: true },
        {
          id: 'listings',
          icon: '▤',
          label: 'Мої оголошення',
          badge: hasShop && products.length > 0 ? String(products.length) : '',
          show: sellerFeaturesEnabled,
        },
        { id: 'create', icon: '＋', label: 'Подати оголошення', show: sellerFeaturesEnabled },
        {
          // «Мій тариф» — the package the seller is running on, what is left of
          // it and every purchase. The badge carries the package's name, so the
          // seller sees it from any other section of the cabinet.
          id: 'tariff',
          icon: '◆',
          label: 'Мій тариф',
          badge: myTariff?.subscription?.planName || '',
          badgeTone: 'gold',
          show: true,
        },
        {
          id: 'payments',
          icon: '◉',
          label: 'Баланс і платежі',
          badge: balance > 0 ? money(balance) : '',
          badgeTone: 'green',
          show: true,
        },
        {
          // VIP and ТОП placements bundled with the package — spent by hand on a
          // chosen listing, right above the paid advertising.
          id: 'promotions',
          icon: '✦',
          label: 'Мої просування',
          show: sellerFeaturesEnabled,
        },
        { id: 'banners', icon: '▧', label: 'Банерна реклама', show: true },
        {
          // «Тов-баннер» — the paid strip on the listing pages. Its own tab: the
          // seller's orders, their terms and what is showing right now live
          // apart from the site-wide banner campaigns above.
          id: 'bannerOrders',
          icon: '◫',
          label: 'Тов-баннер',
          show: true,
        },
        {
          // «Моя реклама» — the ledger of EVERY advertising order of this
          // account: VIP, ТОП, підняття, виділення, банери на сайті й
          // тов-баннер, зі строком, ціною та двома станами. The tabs above are
          // pages of this one, so a seller no longer has to remember which tab a
          // purchase lives in.
          id: 'ads',
          icon: '◈',
          label: 'Моя реклама',
          show: true,
        },
        {
          id: 'messages',
          icon: '✉',
          label: 'Повідомлення',
          badge: unreadMessages > 0 ? String(unreadMessages) : '',
          badgeTone: 'gold',
          show: chatEnabled,
        },
        { id: 'reviews', icon: '★', label: 'Відгуки та рейтинг', show: true },
        { id: 'history', icon: '◷', label: 'Історія перегляду', show: true },
        {
          id: 'orders',
          icon: '🧾',
          label: 'Замовлення',
          badge: orders.length > 0 ? String(orders.length) : '',
          show: hasShop,
        },
      ].filter((item) => item.show),
    [
      hasShop,
      products.length,
      sellerFeaturesEnabled,
      balance,
      unreadMessages,
      chatEnabled,
      orders.length,
      myTariff,
    ]
  )

  const settingsNav = useMemo(
    () => [
      { id: 'profile', icon: '◎', label: 'Мій профіль' },
      { id: 'settings', icon: '⚙', label: 'Налаштування' },
    ],
    []
  )

  const allNav = useMemo(() => [...mainNav, ...settingsNav], [mainNav, settingsNav])
  const rawTab = params.get('tab') || 'overview'
  const normalizedTab = rawTab === 'shop' ? 'profile' : rawTab === 'wallet' ? 'payments' : rawTab
  const activeTab = allNav.some((item) => item.id === normalizedTab) ? normalizedTab : 'overview'
  const activeTitle =
    allNav.find((item) => item.id === activeTab)?.label || 'Огляд кабінету'

  // The sidebar counters must describe the cabinet as it is NOW. They used to be
  // read once, when the cabinet opened: after a buyer's message had been opened
  // (the server clears its unread mark) or a listing submitted, the badge kept
  // the number from the page load. One read per tab keeps them honest.
  useEffect(() => {
    refreshCabinetData()
  }, [refreshCabinetData, activeTab])

  const setTab = useCallback(
    (id) => {
      const next = new URLSearchParams(params)
      next.set('tab', id)
      next.delete('new')
      setParams(next, { replace: true })
      setMobileMenuOpen(false)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    },
    [params, setParams]
  )

  useEffect(() => {
    if (!mobileMenuOpen) return
    const onKey = (e) => {
      if (e.key === 'Escape') setMobileMenuOpen(false)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [mobileMenuOpen])

  const handleSignOut = async () => {
    setSigningOut(true)
    try {
      await logout()
      navigate('/')
    } finally {
      setSigningOut(false)
    }
  }

  // --- Loading -------------------------------------------------------------
  if (loading) {
    return (
      <section className="bg-bg pt-4 pb-10 sm:pt-5">
        <div className="mx-auto max-w-page px-3 sm:px-6 lg:px-8">
          <div className="grid animate-pulse gap-3 lg:grid-cols-[250px_1fr]">
            <div className="h-[420px] rounded-xl bg-dark/15" />
            <div className="h-[420px] rounded-xl bg-surface" />
          </div>
        </div>
      </section>
    )
  }

  // --- Guest ---------------------------------------------------------------
  if (!user) {
    return (
      <section className="bg-bg pt-4 pb-10 sm:pt-5">
        <div className="mx-auto max-w-narrow px-3 sm:px-6 lg:px-8">
          {/* Compact sign-in prompt: a ruled sheet, not a landing hero — the
              cabinet must not open with a poster-size headline. */}
          <div className="overflow-hidden rounded-xl border border-line bg-surface">
            <div className="rule-gold border-b border-line px-3.5 py-2.5 sm:px-4">
              <p className="font-sans text-[9.5px] font-bold uppercase tracking-[0.18em] text-text-muted">
                {t('account.badge', 'Особистий кабінет')}
              </p>
              <h1 className="mt-0.5 font-serif text-lg font-extrabold leading-tight tracking-tight text-text sm:text-xl">
                {t('account.guestTitle', 'Спочатку увійдіть')}
              </h1>
              <p className="mt-1 font-sans text-[12px] leading-snug text-text-muted">
                {t(
                  'account.guestText',
                  'Кабінет доступний після входу. Увійдіть у свій акаунт або створіть новий — це займе хвилину.'
                )}
              </p>
            </div>
            <div className="flex flex-col gap-1.5 p-3.5 sm:flex-row sm:p-4">
              <Link
                to="/login"
                className="rounded-lg bg-primary px-3.5 py-2 text-center font-sans text-[12.5px] font-bold text-white transition-all duration-200 hover:brightness-110 active:scale-[0.98]"
              >
                {t('account.guestLogin', 'Увійти')}
              </Link>
              <Link
                to="/register"
                className="rounded-lg border border-line bg-bg px-3.5 py-2 text-center font-sans text-[12.5px] font-semibold text-text transition-all duration-200 hover:border-primary/50 hover:text-primary"
              >
                {t('account.guestRegister', 'Зареєструватися')}
              </Link>
            </div>
          </div>
        </div>
      </section>
    )
  }

  // --- Signed in -----------------------------------------------------------
  return (
    <section className="bg-bg pt-3 pb-8 sm:pt-4 sm:pb-10">
      {/* The cabinet is the same compact column as the rest of the site
          (`max-w-page` = 70rem, see src/index.css). A 1440px shell stretched
          the sidebar away from the panels and made the whole cabinet read as
          a dashboard instead of a page of the shop. */}
      <div className="mx-auto max-w-page px-3 sm:px-6 lg:px-8">
        <div className="grid min-h-[520px] overflow-hidden rounded-xl border border-line bg-surface lg:grid-cols-[250px_1fr]">
          {/* Desktop Sidebar */}
          <aside className="hidden border-r border-white/10 bg-dark lg:block">
            <SidebarContent
              brandName={brandName}
              user={user}
              mainNav={mainNav}
              settingsNav={settingsNav}
              activeTab={activeTab}
              onSelect={setTab}
              onLogout={handleSignOut}
              signingOut={signingOut}
            />
          </aside>

          {/* Mobile Drawer */}
          {mobileMenuOpen && (
            <div className="fixed inset-0 z-50 flex lg:hidden">
              <div
                className="fixed inset-0 bg-dark/60 backdrop-blur-xs"
                onClick={() => setMobileMenuOpen(false)}
                aria-hidden="true"
              />
              <aside className="relative z-10 h-full w-72 max-w-[85vw] overflow-y-auto shadow-lift">
                <SidebarContent
                  brandName={brandName}
                  user={user}
                  mainNav={mainNav}
                  settingsNav={settingsNav}
                  activeTab={activeTab}
                  onSelect={setTab}
                  onLogout={handleSignOut}
                  signingOut={signingOut}
                  onCloseMobile={() => setMobileMenuOpen(false)}
                />
              </aside>
            </div>
          )}

          {/* Main Area */}
          <div className="flex min-w-0 flex-col bg-bg/50">
            {/* Cabinet Topbar */}
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface px-3 py-2 sm:px-4">
              <div className="flex min-w-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(true)}
                  aria-label="Відкрити меню кабінету"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line bg-bg font-sans text-base font-bold text-text transition-colors hover:border-primary/50 hover:text-primary lg:hidden"
                >
                  ☰
                </button>
                <div className="min-w-0">
                  <p className="font-sans text-[9px] font-bold uppercase tracking-[0.14em] text-text-muted">
                    Особистий кабінет
                  </p>
                  <p className="truncate font-serif text-[13.5px] font-extrabold leading-tight text-text sm:text-[14.5px]">
                    {activeTitle}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {/* The running package, in one word — the same fact the sidebar
                    badge carries, for the narrow screen where the sidebar hides. */}
                {myTariff?.subscription?.planName && (
                  <button
                    type="button"
                    onClick={() => setTab('tariff')}
                    className="hidden items-center gap-1 rounded-lg border border-primary/35 bg-primary/[0.07] px-2.5 py-1 font-sans text-[10.5px] font-bold text-primary transition-colors hover:bg-primary/10 sm:inline-flex"
                  >
                    <span aria-hidden="true">◆</span>
                    Тариф: {myTariff.subscription.planName}
                  </button>
                )}

                {chatEnabled && (
                  <button
                    type="button"
                    onClick={() => setTab('messages')}
                    className="hidden items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1 font-sans text-[10.5px] font-semibold text-text transition-colors hover:border-primary/50 hover:text-primary sm:inline-flex"
                  >
                    <span>✉ Повідомлення</span>
                    {unreadMessages > 0 && (
                      <span className="rounded-full bg-buy px-1.5 py-[1px] text-[9px] font-extrabold text-white">
                        {unreadMessages}
                      </span>
                    )}
                  </button>
                )}

                {sellerFeaturesEnabled && (
                  <button
                    type="button"
                    onClick={() => setTab('create')}
                    className="inline-flex items-center gap-1 rounded-lg bg-buy px-2.5 py-1 font-sans text-[10.5px] font-bold text-white transition-all hover:bg-buy-dark active:scale-[0.98] sm:text-[11.5px]"
                  >
                    <span>＋</span>
                    <span>Подати оголошення</span>
                  </button>
                )}
              </div>
            </header>

            {/* Active Section Content */}
            <div className="flex-1 p-3 sm:p-4 lg:p-5">
              {createNotice && (
                <div className="mb-3 flex items-start justify-between gap-3 rounded-lg border border-buy/30 bg-buy/10 px-3 py-2">
                  <p className="font-sans text-[12px] font-medium leading-snug text-buy">
                    {createNotice}
                  </p>
                  <button
                    type="button"
                    onClick={() => setCreateNotice('')}
                    className="shrink-0 font-sans text-[10.5px] font-bold text-buy/70 hover:text-buy"
                  >
                    Закрити
                  </button>
                </div>
              )}

              {activeTab === 'overview' && (
                <AccountOverviewPanel
                  products={products}
                  orders={orders}
                  unreadMessages={unreadMessages}
                  conversationsCount={conversations.length}
                  onNavigate={setTab}
                />
              )}

              {activeTab === 'listings' && <AccountShopSection section="listings" />}

              {activeTab === 'create' &&
                (hasApprovedShop ? (
                  <div className="space-y-3">
                    {/* The allowance is checked by the SERVER when the listing is
                        submitted. Warning here, before a long form is typed, is
                        the difference between a calm detour and losing the work. */}
                    {myTariff?.quota && myTariff.quota.canPublish === false && (
                      <div className="flex flex-col gap-2 rounded-lg border border-primary/35 bg-primary/[0.06] px-3 py-2 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0">
                          <p className="font-sans text-[12px] font-bold text-primary">
                            Безкоштовні публікації використані
                          </p>
                          <p className="mt-0.5 font-sans text-[11px] leading-snug text-text-muted">
                            Без активного тарифу оголошення не опублікується. Оберіть пакет — і
                            публікуйте далі в межах пакета.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setTab('tariff')}
                          className="inline-flex shrink-0 items-center justify-center rounded-lg bg-primary px-2.5 py-1 font-sans text-[11px] font-bold text-white transition-all duration-200 hover:brightness-110 active:scale-[0.98]"
                        >
                          Обрати тариф
                        </button>
                      </div>
                    )}
                    <SellerProductForm
                      onSaved={async (saved) => {
                        const published = ['approved', 'auto_approved'].includes(
                          String(saved?.moderationStatus)
                        )
                        setCreateNotice(
                          published
                            ? 'Оголошення збережено та опубліковано в каталозі.'
                            : 'Оголошення надіслано на перевірку — воно з’явиться в каталозі після схвалення.'
                        )
                        await refreshCabinetData()
                        await refreshSeller()
                        setTab('listings')
                      }}
                      onCancel={() => setTab('listings')}
                    />
                  </div>
                ) : (
                  <AccountShopSection section="listings" />
                ))}

              {activeTab === 'payments' && <PaymentsPage showHeading={false} />}

              {activeTab === 'tariff' && <AccountTariffPanel onNavigate={setTab} />}

              {activeTab === 'promotions' && (
                <div className="space-y-3">
                  {/* VIP and ТОП bundled with the running package — spent on a
                      listing the seller picks, never automatically. */}
                  <AccountPromotionsPanel onNeedPlan={setTab} />

                  {/* Then the paid advertising: buy extra VIP/ТОП for money. */}
                  {hasApprovedShop ? (
                    <PromotionsPanel />
                  ) : (
                    <AccountShopSection section="listings" />
                  )}
                </div>
              )}

              {activeTab === 'banners' && (
                <BannersAdPanel onGoPayments={() => setTab('payments')} />
              )}

              {activeTab === 'bannerOrders' && <AccountBannerOrdersPanel />}

              {activeTab === 'ads' && <AccountAdsPanel />}

              {activeTab === 'messages' && <AccountChatPanel />}

              {activeTab === 'reviews' && <AccountReviewsPanel />}

              {activeTab === 'history' && <ViewHistoryPanel />}

              {activeTab === 'orders' && <AccountShopSection section="orders" />}

              {activeTab === 'profile' && <AccountProfilePanel />}

              {activeTab === 'settings' && <AccountSettings />}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
