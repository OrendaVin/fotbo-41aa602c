import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { adminSchema, list } from '../../services/api.js'
import { AdminAuthProvider, useAdminAuth } from '../../store/adminAuth.jsx'
import { useSiteTexts } from '../../store/siteTexts.jsx'
import AdminLogin from './AdminLogin.jsx'
import Dashboard from './Dashboard.jsx'
import ResourceForm from './ResourceForm.jsx'
import ResourceList from './ResourceList.jsx'
import SellerModeration from './SellerModeration.jsx'
import ProductModeration from './ProductModeration.jsx'
import ModerationQueue from './ModerationQueue.jsx'
import BlocklistPanel from './BlocklistPanel.jsx'
import ChatViewer from './ChatViewer.jsx'
import SecurityPanel from './SecurityPanel.jsx'
import ProtectionOverview from './ProtectionOverview.jsx'
import AuthAccessPanel from './AuthAccessPanel.jsx'
import PromotionSettingsPanel from './PromotionSettingsPanel.jsx'
import ListingVisibilityPanel from './ListingVisibilityPanel.jsx'
import HomeHeroPanel from './HomeHeroPanel.jsx'
import HomeBlocksPanel from './HomeBlocksPanel.jsx'
import HomeCategoriesPanel from './HomeCategoriesPanel.jsx'
import TopupRequestsPanel from './TopupRequestsPanel.jsx'
import PaymentRequestsPanel from './PaymentRequestsPanel.jsx'
import TariffsPanel from './TariffsPanel.jsx'
// The money side of a purchase: the receipt queue, the bank requisites every
// invoice prints, the Telegram bot that announces it and the journal of every
// decision. All four hang under the pinned «Тарифи та просування» block.
import TariffOrdersPanel from './TariffOrdersPanel.jsx'
import PaymentSettingsPanel from './PaymentSettingsPanel.jsx'
import TelegramSettingsPanel from './TelegramSettingsPanel.jsx'
import TariffJournalPanel from './TariffJournalPanel.jsx'
import AdsSectionPage from './AdsSectionPage.jsx'
// «Банерна реклама» — the consolidated banner section: one door, four tabs
// (див. bannerAdsNav.js / BannerAdsSectionPage.jsx). The old «Реклама» section
// (AdsSectionPage.jsx) is now only a redirect into it.
import BannerAdsSectionPage from './BannerAdsSectionPage.jsx'
import { adminFetchNotifications, adminFetchOrders } from '../../services/tariffsApi.js'
import {
  AdminIcon,
  CUSTOM_LINKS,
  TARIFF_OVERVIEW_PATH,
  TARIFF_SPOTLIGHT,
  buildNav,
  splitTariffSection,
  toneFor,
} from './adminNav.js'
import { moderationCounts, PRODUCT_SECTIONS } from './panels.js'
import {
  BANNER_ADS_HUB,
  BANNER_ADS_ICON,
  BANNER_ADS_ROOT_PATH,
  BANNER_ADS_TABS,
  bannerAdsPath,
  bannerAdsScreenTitle,
  bannerTabById,
} from './bannerAdsNav.js'

// The admin panel's shell: a fixed, grouped sidebar on a wide screen and a
// drawer on a phone, a slim top bar, and the routes for the dashboard, every
// resource list and every record form.
//
// The panel renders whatever admin.config.json declares under `resources` and
// `groups`, so a new collection is a few lines of JSON — never a new screen.
// Reached only by typing /admin: it is never linked from the site.

// One sidebar row: a bright icon square in the colour of its section, the name,
// and — when there is work waiting — a counter. The open screen is filled with
// the section's gradient, so the owner always sees where they are.
function NavItem({ to, end, icon, label, badge = 0, tone, onNavigate }) {
  return (
    <NavLink
      to={to}
      end={end}
      onClick={onNavigate}
      className={({ isActive }) =>
        `group relative flex items-center gap-2.5 rounded-xl px-2 py-1.5 text-sm transition-all duration-200 ${
          isActive
            ? `bg-gradient-to-r ${tone.active} font-semibold text-white shadow-md ${tone.shadow}`
            : `text-text-muted ${tone.hover} hover:text-text hover:shadow-sm`
        }`
      }
    >
      {({ isActive }) => (
        <>
          <span
            className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg transition-transform duration-200 ${
              isActive
                ? 'bg-white/25 text-white'
                : `${tone.tile} group-hover:scale-105`
            }`}
          >
            <AdminIcon paths={icon} className="h-4 w-4" />
          </span>
          <span className="truncate">{label}</span>
          {badge > 0 && (
            <span
              className={`ml-auto shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                isActive ? 'bg-white text-text' : 'bg-primary text-white'
              }`}
            >
              {badge}
            </span>
          )}
        </>
      )}
    </NavLink>
  )
}

// One sidebar section: a heading the owner can fold away, and the screens
// inside it. The heading carries the section's colour dot, how many screens it
// holds, and — while folded — how much work is waiting inside, so a closed
// group never hides a queue that needs a decision.
function NavGroup({ section, tone, collapsed, waiting, onToggle, children }) {
  return (
    <div className="mt-3 border-t border-line/70 pt-2">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={!collapsed}
        className="group flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left transition-colors hover:bg-bg/70"
      >
        <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${tone.dot}`} />
        <span className="min-w-0 flex-1 truncate text-[10px] font-bold uppercase tracking-[0.16em] text-text-muted">
          {section.label}
        </span>
        {collapsed && waiting > 0 ? (
          <span className="shrink-0 rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
            {waiting}
          </span>
        ) : null}
        <span className="shrink-0 text-[10px] font-semibold tabular-nums text-text-muted">
          {section.items.length}
        </span>
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className={`h-3 w-3 shrink-0 text-text-muted transition-transform duration-200 ${
            collapsed ? '-rotate-90' : ''
          }`}
        >
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>
      {!collapsed ? <div className="mt-1 space-y-1">{children}</div> : null}
    </div>
  )
}

// The pinned «Тарифи та просування» block.
//
// The owner opens the panel for two reasons: to see what came in, and to change
// a price. Orders already have their own counters; prices had nothing but a
// plain list buried among forty others. So this section is lifted out of the
// flat navigation and painted as a solid brass block with a gold left rule —
// the one saturated surface in a white sidebar — because the screen behind it
// decides what the whole site earns.
//
// It is the FIRST thing in the sidebar, above the dashboard, and it holds the
// whole money side of the shop: the tariff screen, the queue of receipts waiting
// for a decision, the bank requisites the invoices print, the Telegram bot and
// the journal. A collection shows how many records it holds; a screen with a
// `badge` shows only WORK WAITING (orders on review, unread notices) and stays
// quiet at zero, so the block never cries wolf.
function TariffSpotlight({ section, counts = {}, onNavigate }) {
  if (!section) return null

  const overview = section.items.find((item) => item.to === TARIFF_OVERVIEW_PATH) || null
  const lists = section.items.filter((item) => item !== overview)
  const countOf = (item) =>
    item.badge ? Number(counts[item.badge]) || 0 : item.name ? Number(counts[item.name]) || 0 : 0
  // Receipts waiting for a decision. When there are any, the whole block gains a
  // second gold ring and the header says how many — the one signal in the panel
  // that means «money is sitting here, someone is waiting».
  const pending = Number(counts.pendingTariffOrders) || 0

  return (
    <div
      className={`relative mt-3 overflow-hidden rounded-2xl bg-brass-deep shadow-lg shadow-primary/40 ring-1 ring-brass-light/50 ${
        pending ? 'ring-2 ring-brass-light' : ''
      }`}
    >
      {/* The gold rule that breaks the flat list of ordinary sections. */}
      <span
        aria-hidden="true"
        className="absolute inset-y-0 left-0 w-1.5 bg-gradient-to-b from-brass-light via-brass-light to-primary"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-10 -top-12 h-32 w-32 rounded-full bg-brass-light/20 blur-2xl"
      />

      <div className="relative py-3 pl-3 pr-2.5">
        <div className="flex items-center gap-1.5 pl-1">
          <span className="rounded bg-brass-light px-1.5 py-0.5 text-[9px] font-extrabold uppercase leading-none tracking-[0.12em] text-dark">
            Головне
          </span>
          <span className="min-w-0 truncate text-[9px] font-bold uppercase tracking-[0.14em] text-white/75">
            {TARIFF_SPOTLIGHT.eyebrow}
          </span>
          {pending > 0 && (
            <span className="ml-auto shrink-0 rounded-full bg-brass-light px-1.5 py-0.5 text-[9px] font-extrabold uppercase leading-none tracking-[0.06em] text-dark">
              {pending} на перевірці
            </span>
          )}
        </div>

        {overview && (
          <NavLink
            to={overview.to}
            onClick={onNavigate}
            className={({ isActive }) =>
              `mt-2 flex items-center gap-2.5 rounded-xl px-1.5 py-1.5 transition-colors ${
                isActive ? 'bg-white/20' : 'hover:bg-white/10'
              }`
            }
          >
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brass-light text-dark shadow-sm">
              <AdminIcon paths={TARIFF_SPOTLIGHT.icon} className="h-4 w-4" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] font-bold leading-tight text-white">
                {TARIFF_SPOTLIGHT.label}
              </span>
              <span className="mt-0.5 block truncate text-[10px] leading-tight text-white/80">
                {TARIFF_SPOTLIGHT.hint}
              </span>
            </span>
            <AdminIcon paths={['M9 18l6-6-6-6']} className="h-3.5 w-3.5 shrink-0 text-white/70" />
          </NavLink>
        )}

        {lists.length > 0 && (
          <div className="mt-2 border-t border-white/20 pt-1.5">
            {lists.map((item) => {
              const to = item.to || `/admin/${item.name}`
              const count = countOf(item)
              return (
                <NavLink
                  key={item.id || item.name}
                  to={to}
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    `flex items-center gap-2 rounded-lg px-2 py-1 text-[11px] font-semibold transition-colors ${
                      isActive ? 'bg-white/20 text-white' : 'text-white/85 hover:bg-white/10 hover:text-white'
                    }`
                  }
                >
                  <AdminIcon paths={item.icon} className="h-3 w-3 shrink-0" />
                  <span className="min-w-0 flex-1 truncate">{item.label}</span>
                  {/* Only a real number is printed: what is waiting in a queue,
                      in brass, or the size of a collection. A settings row
                      («Реквізити оплати», «Telegram-бот») has nothing to count,
                      and a permanent «0» next to it would read as an empty queue
                      that needs a decision. At zero the block stays calm. */}
                  {count > 0 && (
                    <span
                      className={`shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-bold leading-none ${
                        item.badge ? 'bg-brass-light text-dark' : 'bg-white/15 text-white'
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </NavLink>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

// The gold «БАНЕРНА РЕКЛАМА» block — the ONE door to banner advertising.
//
// It is painted in the brand's brass rather than in a section colour, because it
// is not a group of ordinary collection lists: it is ONE page with FIVE tabs
// (усі банери, місця розміщення, ціни та знижки, статистика, оплата реклами).
// The five rows are the section's own tabs, so the owner reaches any part of the
// banner business in one click from anywhere — and the fifth one, «Оплата
// реклами», holds the card buyers transfer to, the switch that opens or stops
// taking money, and the journal of who changed it.
//
// FIVE ROWS, NOT SIX DOORS. Banner advertising used to be spread over «Банери»,
// «Заявки на банери», «Рекламні місця», «Рекламні банери головної», «Рекламні
// банери» and the whole «Реклама» block above this one. The screens are
// unchanged — every tab mounts the component that already did the job (see
// BannerAdsSectionPage.jsx) — and the collections still exist in
// admin.config.json. Only the doors were reduced to the four the owner asked
// for; the old addresses redirect into these tabs (see adsNav.js).
//
// The heading is a link to the section AND a button folds the list away, like
// every other group. The counter is WORK WAITING — banner campaigns sent from a
// user's account and nobody's decision yet — so the block stays quiet at zero.
function BannerAdsNavGroup({ expanded, activeId, waiting = 0, onToggle, onNavigate }) {
  return (
    <div className="relative mt-3 overflow-hidden rounded-2xl border border-primary/30 bg-primary/[0.06] shadow-sm shadow-primary/10">
      <span
        aria-hidden="true"
        className="absolute inset-y-0 left-0 w-1 bg-gradient-to-b from-gold via-primary to-brass-deep"
      />

      <div className="flex items-center gap-1 pl-3 pr-1.5 pt-2.5">
        <Link
          to={BANNER_ADS_ROOT_PATH}
          onClick={onNavigate}
          className="flex min-w-0 flex-1 items-center gap-2 rounded-lg py-1 transition-colors hover:bg-primary/10"
        >
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-gold to-primary text-dark shadow-sm shadow-primary/30">
            <AdminIcon paths={BANNER_ADS_ICON} className="h-4 w-4" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[11px] font-extrabold uppercase leading-none tracking-[0.14em] text-primary">
              {BANNER_ADS_HUB.label}
            </span>
            <span className="mt-1 block truncate text-[10px] leading-none text-text-muted">
              {BANNER_ADS_HUB.hint}
            </span>
          </span>
        </Link>

        {waiting > 0 ? (
          <span
            title="Заявки на банер, які чекають рішення"
            className="shrink-0 rounded-full bg-primary px-1.5 py-0.5 text-[9px] font-bold leading-none text-white"
          >
            {waiting}
          </span>
        ) : (
          <span className="shrink-0 rounded-full bg-primary/15 px-1.5 py-0.5 text-[9px] font-bold leading-none text-primary">
            {BANNER_ADS_TABS.length}
          </span>
        )}
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={expanded}
          aria-label={expanded ? 'Згорнути розділ «Банерна реклама»' : 'Розгорнути розділ «Банерна реклама»'}
          className="grid h-6 w-5 shrink-0 place-items-center rounded text-primary/70 transition-colors hover:text-primary"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className={`h-3 w-3 transition-transform duration-200 ${expanded ? '' : '-rotate-90'}`}
          >
            <path d="M6 9l6 6 6-6" />
          </svg>
        </button>
      </div>

      {expanded ? (
        <div className="mb-2 ml-3.5 mt-1.5 space-y-0.5 border-t border-primary/15 pt-1.5 pr-1.5">
          {BANNER_ADS_TABS.map((tab) => (
            <NavLink
              key={tab.id}
              to={bannerAdsPath(tab.id)}
              end
              title={tab.hint}
              onClick={onNavigate}
              className={({ isActive }) =>
                `flex items-center gap-2 rounded-lg px-2 py-1 text-[11px] font-semibold transition-colors ${
                  isActive || tab.id === activeId
                    ? 'bg-gradient-to-r from-primary to-brass-deep text-white shadow-sm shadow-primary/25'
                    : 'text-text-muted hover:bg-primary/10 hover:text-primary'
                }`
              }
            >
              <AdminIcon paths={tab.icon} className="h-3 w-3 shrink-0" />
              <span className="min-w-0 flex-1 truncate">{tab.label}</span>
              {tab.id === 'banners' && waiting > 0 ? (
                <span className="shrink-0 rounded-full bg-white/25 px-1.5 py-0.5 text-[9px] font-bold leading-none">
                  {waiting}
                </span>
              ) : null}
            </NavLink>
          ))}
        </div>
      ) : null}
    </div>
  )
}

function SidebarContent({
  sections,
  pinned,
  tariffCounts = {},
  newOrders,
  ordersResource,
  counts = {},
  onNavigate,
  onSignOut,
}) {
  const location = useLocation()
  // One section open at a time. The sidebar is a list of headings: clicking one
  // drops its screens open and folds the others away, so the whole map of the
  // panel always fits on one screen. Nothing is open on a first visit.
  const [openId, setOpenId] = useState(null)

  // A resource counts its unopened orders; a custom screen names its own
  // counter (pending shops, pending products, unread chats).
  const badgeOf = (item) =>
    item.badge ? Number(counts[item.badge]) || 0 : item.name === ordersResource ? newOrders : 0

  // The section holding the open screen is always expanded, so the highlighted
  // entry can never disappear behind a folded heading.
  const activeSectionId = useMemo(() => {
    const path = location.pathname
    const match = sections.find((section) =>
      section.items.some((item) => {
        const to = item.to || `/admin/${item.name}`
        return path === to || path.startsWith(`${to}/`)
      }),
    )
    return match?.id || null
  }, [sections, location.pathname])

  // Opening a screen opens its section — the owner never has to hunt for the
  // page they just clicked in the top bar.
  useEffect(() => {
    if (activeSectionId) setOpenId(activeSectionId)
  }, [activeSectionId])

  const toggle = (id) => setOpenId((prev) => (prev === id ? null : id))

  // «БАНЕРНА РЕКЛАМА» keeps its own fold and highlights the tab it is on. It
  // opens by itself the moment the owner steps inside the section, so the four
  // rows are never hidden behind a fold on a screen that belongs to them.
  const [bannerAdsOpen, setBannerAdsOpen] = useState(false)
  const bannerSegment = location.pathname.startsWith(`${BANNER_ADS_ROOT_PATH}/`)
    ? location.pathname.slice(BANNER_ADS_ROOT_PATH.length + 1).split('/')[0]
    : ''
  const insideBannerAds = location.pathname === BANNER_ADS_ROOT_PATH || Boolean(bannerSegment)
  // The section's own address has no segment, and a view inside a tab is not a
  // tab of its own — so the highlight asks which TAB an address belongs to, and
  // the first tab when there is none. The owner always sees where they stand.
  const bannerActiveId =
    bannerTabById(bannerSegment)?.id || (insideBannerAds ? BANNER_ADS_TABS[0].id : null)
  useEffect(() => {
    if (insideBannerAds) setBannerAdsOpen(true)
  }, [insideBannerAds])

  return (
    <div className="flex h-full flex-col">
      {/* Brand */}
      <Link
        to="/admin"
        onClick={onNavigate}
        className="flex items-center gap-3 border-b border-line px-5 py-4 transition-colors hover:bg-bg/60"
      >
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-primary via-brass-light to-brass-deep font-serif text-[13px] font-extrabold leading-none text-white shadow-md shadow-primary/30">
          M
        </span>
        <span className="min-w-0">
          <span className="block truncate font-serif text-sm font-extrabold leading-none tracking-tight text-text">
            Market
          </span>
          <span className="mt-1 block text-[10px] font-semibold uppercase leading-none tracking-[0.18em] text-text-muted">
            Адмінпанель
          </span>
        </span>
      </Link>

      {/* Sections */}
      <nav className="flex-1 overflow-y-auto px-3 py-4">
        {/* The pinned brass block — the money screen, first in the list. */}
        <TariffSpotlight section={pinned} counts={tariffCounts} onNavigate={onNavigate} />

        <div className="mt-3">
          <NavItem
            to="/admin"
            end
            icon={['M3 3h7v7H3z', 'M14 3h7v7h-7z', 'M14 14h7v7h-7z', 'M3 14h7v7H3z']}
            label="Панель керування"
            tone={toneFor('dashboard')}
            onNavigate={onNavigate}
          />
        </div>

        {/* The ONE gold banner section — above every ordinary group, because
            advertising is what the shop sells first (see BannerAdsNavGroup). */}
        <BannerAdsNavGroup
          expanded={bannerAdsOpen}
          activeId={bannerActiveId}
          waiting={Number(counts.pendingBannerRequests) || 0}
          onToggle={() => setBannerAdsOpen((prev) => !prev)}
          onNavigate={onNavigate}
        />

        {sections.map((section) => {
          const tone = toneFor(section.id)
          const waiting = section.items.reduce((sum, item) => sum + badgeOf(item), 0)
          const isCollapsed = openId !== section.id
          return (
            <NavGroup
              key={section.id}
              section={section}
              tone={tone}
              collapsed={isCollapsed}
              waiting={waiting}
              onToggle={() => toggle(section.id)}
            >
              {section.items.map((item) => (
                <NavItem
                  key={item.id || item.name}
                  to={item.to || `/admin/${item.name}`}
                  icon={item.icon}
                  label={item.label}
                  badge={badgeOf(item)}
                  // A screen may carry its own accent colour inside a section.
                  tone={item.tone ? toneFor(item.tone) : tone}
                  onNavigate={onNavigate}
                />
              ))}
            </NavGroup>
          )
        })}
      </nav>

      {/* Footer actions */}
      <div className="space-y-1 border-t border-line p-3">
        <a
          href="/"
          target="_blank"
          rel="noreferrer"
          className="group flex items-center gap-2.5 rounded-xl px-2 py-1.5 text-sm text-text-muted transition-all duration-200 hover:bg-primary/10 hover:text-text hover:shadow-sm"
        >
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-bg text-primary transition-transform duration-200 group-hover:scale-105">
            <AdminIcon
              paths={['M14 3h7v7', 'M21 3l-9 9', 'M19 14v6a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h6']}
              className="h-4 w-4"
            />
          </span>
          Відкрити сайт
        </a>
        <button
          type="button"
          onClick={() => onSignOut()}
          className="group flex w-full items-center gap-2.5 rounded-xl px-2 py-1.5 text-left text-sm text-text-muted transition-all duration-200 hover:bg-danger/10 hover:text-danger hover:shadow-sm"
        >
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-danger/10 text-danger transition-transform duration-200 group-hover:scale-105">
            <AdminIcon paths={['M9 21H5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h4', 'M16 17l5-5-5-5', 'M21 12H9']} className="h-4 w-4" />
          </span>
          Вийти
        </button>
      </div>
    </div>
  )
}

function AdminShell() {
  const { signOut, remainingMs } = useAdminAuth()
  const location = useLocation()
  const [schema, setSchema] = useState(null)
  const [error, setError] = useState('')
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [newOrders, setNewOrders] = useState(0)
  const [counts, setCounts] = useState({})
  // Sizes of the two tariff collections and the purchase log — the numbers
  // printed inside the pinned «Тарифи та просування» block.
  const [tariffCounts, setTariffCounts] = useState({})
  // Bumped when the browser tab regains focus — the counter effects below listen
  // to it, so returning to the panel re-reads the queues.
  const [focusTick, setFocusTick] = useState(0)

  useEffect(() => {
    let alive = true
    adminSchema()
      .then((data) => {
        if (!alive) return
        setSchema({ resources: data.resources || {}, groups: data.groups || [] })
      })
      .catch((err) => {
        if (!alive) return
        // A 401 here means the token died (expired, revoked, or the server was
        // restarted) — send the owner back to the door instead of an error page.
        if (String(err?.message || '').includes('(401)')) {
          signOut('Сесія завершилася. Увійдіть знову, щоб продовжити.')
          return
        }
        setError(String(err.message || err))
      })
    return () => {
      alive = false
    }
  }, [signOut])

  // One small read for the sidebar badge: how many orders nobody has opened yet.
  // The collection is called "carts" in this project, but the badge follows
  // whichever orders resource the config declares.
  const ordersResource = useMemo(() => {
    const names = Object.keys(schema?.resources || {})
    return names.find((name) => name === 'carts') || names.find((name) => name === 'orders') || null
  }, [schema])

  useEffect(() => {
    if (!ordersResource) return
    let alive = true
    list(ordersResource)
      .then((rows) => {
        if (!alive) return
        setNewOrders((Array.isArray(rows) ? rows : []).filter((row) => String(row.status || 'new') === 'new').length)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [ordersResource, location.pathname, focusTick])

  // Badges for the marketplace screens: shops and products waiting for a
  // decision, threads with unread messages. One read per collection, and a
  // missing collection simply contributes nothing.
  //
  // The read runs again on every screen change and when the tab regains focus.
  // It used to run once, when the panel opened, so a shop approved on the
  // moderation screen left its badge behind and the owner came back to work that
  // was already done — a counter must describe the queue as it is, not as it was
  // ten screens ago.
  useEffect(() => {
    let alive = true
    // Every catalog section is read, so a listing waiting in «Автомобілі» is
    // counted exactly like one waiting in «Бокси».
    const names = [
      'sellers',
      ...PRODUCT_SECTIONS.map((section) => section.collection),
      'conversations',
      'messages',
      'blocks',
      'topupRequests',
      'paymentRequests',
      // Banner campaigns users sent from their account — the counter of the
      // «Банерна реклама» block, the one door banner advertising has now.
      'bannerRequests',
    ]
    Promise.all(names.map((name) => list(name).catch(() => [])))
      .then((results) => {
        if (!alive) return
        const data = Object.fromEntries(names.map((name, index) => [name, results[index]]))
        setCounts(moderationCounts(data))
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [location.pathname, focusTick])

  // Counts inside the pinned tariff block: how many packages and services are
  // on sale, how many purchases the log holds, how many receipts are waiting for
  // a decision and how many notices nobody has read. The block shows them next
  // to each screen, so the owner sees the state of the money side at a glance. A
  // missing collection contributes 0 and never hides the block.
  useEffect(() => {
    let alive = true
    Promise.all([
      list('tariffPlans').catch(() => []),
      list('promotionServices').catch(() => []),
      list('tariffPurchases').catch(() => []),
      adminFetchOrders({ status: 'on_review' }).catch(() => null),
      adminFetchNotifications().catch(() => null),
    ])
      .then(([plans, services, purchases, orders, notices]) => {
        if (!alive) return
        const rows = (value) => (Array.isArray(value) ? value : [])
        setTariffCounts({
          tariffPlans: rows(plans).filter((row) => row.active !== false).length,
          promotionServices: rows(services).filter((row) => row.active !== false).length,
          tariffPurchases: rows(purchases).length,
          // What is waiting: a receipt the buyer already sent and nobody has
          // confirmed, plus the notices announcing it.
          pendingTariffOrders: Number(orders?.totals?.onReview) || 0,
          unreadTariffNotices: Number(notices?.unread) || 0,
        })
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [location.pathname, focusTick])

  // The owner often confirms a payment in their banking app and comes back to
  // the browser — the counters follow that return instead of showing the queue
  // from before the transfer.
  //
  // The same counter also follows the work done ON a money screen: confirming
  // the last receipt in the queue clears its badge at once, through the
  // `market:tariff-changed` event the tariff screens raise (see
  // TariffOrdersPanel.jsx / TariffsPanel.jsx). A badge that kept saying
  // «1 на перевірці» after the decision was made would send the owner looking
  // for an order that no longer waits.
  useEffect(() => {
    const onFocus = () => {
      setFocusTick((value) => value + 1)
    }
    const onVisible = () => {
      if (document.visibilityState === 'visible') onFocus()
    }
    const onTariffChanged = () => onFocus()
    window.addEventListener('focus', onFocus)
    window.addEventListener('market:tariff-changed', onTariffChanged)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.removeEventListener('focus', onFocus)
      window.removeEventListener('market:tariff-changed', onTariffChanged)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [])

  // A navigation always closes the mobile drawer.
  useEffect(() => {
    setDrawerOpen(false)
  }, [location.pathname])

  const resources = schema?.resources || {}
  const groups = schema?.groups || []
  const sections = useMemo(() => buildNav(resources, groups), [resources, groups])
  // «Тарифи та просування» is drawn as the pinned brass block, never as one of
  // the flat sections below it.
  const { pinned, rest: ordinarySections } = useMemo(() => splitTariffSection(sections), [sections])

  // What the top bar calls the current screen.
  const current = useMemo(() => {
    // «Банерна реклама» names itself: «Банерна реклама · Усі банери», and
    // «Банерна реклама · Ціни та знижки · Замовлення» for a view inside a tab.
    const bannerAds = bannerAdsScreenTitle(location.pathname)
    if (bannerAds) return bannerAds
    const custom = CUSTOM_LINKS.find((link) => link.to === location.pathname)
    if (custom) return custom.label
    // A record screen of a custom section («/admin/blocks/:id») keeps the
    // section's name in the top bar instead of falling back to the dashboard.
    const parent = CUSTOM_LINKS.find((link) => location.pathname.startsWith(`${link.to}/`))
    if (parent) return parent.label
    // A custom screen nested under a resource path («/admin/promotions/topup»)
    // is not a record of that resource — the static route wins, so the top bar
    // must not call it «Редагування · Просування».
    const nested = CUSTOM_LINKS.find((link) => {
      const parts = link.to.replace(/^\/admin\//, '').split('/')
      return parts.length > 1 && location.pathname.startsWith(`/admin/${parts[0]}/`)
    })
    if (nested) return nested.label
    const parts = location.pathname.replace(/^\/admin\/?/, '').split('/').filter(Boolean)
    if (!parts.length) return 'Панель керування'
    const spec = resources[parts[0]]
    if (!spec) return 'Панель керування'
    if (parts.length === 1) return spec.label || parts[0]
    if (parts[1] === 'new') return `Новий запис · ${spec.labelSingular || spec.label || parts[0]}`
    return `Редагування · ${spec.labelSingular || spec.label || parts[0]}`
  }, [location.pathname, resources])

  if (error) {
    return (
      <div className="grid min-h-screen place-items-center bg-bg px-6 text-text">
        <div className="max-w-md rounded-2xl border border-line bg-surface p-6 text-center">
          <p className="font-serif text-lg font-bold">Не вдалося завантажити панель</p>
          <p className="mt-2 text-sm text-text-muted">{error}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-5 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white transition hover:brightness-110"
          >
            Спробувати ще раз
          </button>
        </div>
      </div>
    )
  }

  if (!schema) {
    return (
      <div className="grid min-h-screen place-items-center bg-bg text-text">
        <div className="flex items-center gap-3 text-sm text-text-muted">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
          Завантаження панелі…
        </div>
      </div>
    )
  }

  const names = Object.keys(resources)
  if (!names.length) {
    return (
      <div className="grid min-h-screen place-items-center bg-bg px-6 text-text">
        <div className="max-w-md rounded-2xl border border-line bg-surface p-6 text-center">
          <p className="font-serif text-lg font-bold">Панель порожня</p>
          <p className="mt-2 text-sm text-text-muted">
            У файлі <code className="rounded bg-bg px-1">admin.config.json</code> не описано жодного розділу.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-bg text-text" data-admin-theme="dark">
      {/* Fixed sidebar — wide screens */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[264px] flex-col border-r border-line bg-surface lg:flex">
        <SidebarContent
          sections={ordinarySections}
          pinned={pinned}
          tariffCounts={tariffCounts}
          newOrders={newOrders}
          ordersResource={ordersResource}
          counts={counts}
          onSignOut={signOut}
        />
      </aside>

      {/* Drawer — phones and tablets */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Закрити меню"
            onClick={() => setDrawerOpen(false)}
            className="absolute inset-0 bg-dark/40 backdrop-blur-[2px]"
          />
          <div className="absolute inset-y-0 left-0 w-[280px] max-w-[85vw] border-r border-line bg-surface shadow-lift">
            <SidebarContent
              sections={ordinarySections}
              pinned={pinned}
              tariffCounts={tariffCounts}
              newOrders={newOrders}
              ordersResource={ordersResource}
              counts={counts}
              onNavigate={() => setDrawerOpen(false)}
              onSignOut={signOut}
            />
          </div>
        </div>
      )}

      <div className="lg:pl-[264px]">
        {/* Top bar */}
        <header className="sticky top-0 z-30 border-b border-line bg-bg/85 backdrop-blur">
          <div className="flex items-center gap-3 px-4 py-3 sm:px-6 lg:px-8">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Відкрити меню"
              className="grid h-9 w-9 place-items-center rounded-lg border border-line bg-surface text-text transition-colors hover:border-primary/40 hover:text-primary lg:hidden"
            >
              <AdminIcon paths={['M3 6h18', 'M3 12h18', 'M3 18h18']} className="h-4 w-4" />
            </button>

            <p className="min-w-0 flex-1 truncate text-sm font-semibold text-text">{current}</p>

            {/* How long this session stays open. The server closes it after the
                same idle window, so the number is not decoration. */}
            <span
              title="Сесія закриється після 30 хвилин без дій"
              className={`hidden items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold sm:inline-flex ${
                remainingMs > 0 && remainingMs < 5 * 60 * 1000
                  ? 'border-danger/30 bg-danger/10 text-danger'
                  : 'border-line bg-surface text-text-muted'
              }`}
            >
              <AdminIcon paths={['M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z', 'M9 12l2 2 4-4']} className="h-3.5 w-3.5" />
              {remainingMs > 0 ? `${Math.max(1, Math.ceil(remainingMs / 60000))} хв` : 'сесія'}
            </span>

            <Link
              to="/"
              target="_blank"
              rel="noreferrer"
              className="hidden items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-text-muted transition-colors hover:border-primary/40 hover:text-primary sm:inline-flex"
            >
              На сайт
              <AdminIcon paths={['M14 3h7v7', 'M21 3l-9 9']} className="h-3.5 w-3.5" />
            </Link>
            <button
              type="button"
              onClick={() => signOut()}
              className="rounded-lg px-3 py-1.5 text-xs font-semibold text-text-muted transition-colors hover:bg-danger/10 hover:text-danger"
            >
              Вийти
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-wide px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Routes>
            <Route index element={<Dashboard resources={resources} />} />
            {/* Screens of their own — the moderation queues and the chat viewer.
                Static paths win over ":resource", so they never collide. */}
            <Route path="moderation/sellers" element={<SellerModeration />} />
            <Route path="moderation/products" element={<ProductModeration />} />
            <Route path="moderation/queue" element={<ModerationQueue />} />
            {/* «БАНЕРНА РЕКЛАМА» — the ONE section for the whole banner business:
                the banners, the places they stand in, the prices and discounts,
                the orders, the money and the statistics (see
                BannerAdsSectionPage.jsx), plus «Оплата реклами» for the
                requisites the buyer transfers to and the journal of their
                changes. Five tabs inside one page, so the panel has one door
                instead of six. The `resources`/`groups` are passed
                down because the «Поля й підвал» view mounts the generic list of
                the `banners` collection. Static paths, so they never collide with
                ":resource". */}
            <Route path="banner-ads" element={<Navigate to={bannerAdsPath('banners')} replace />} />
            <Route
              path="banner-ads/:tab"
              element={<BannerAdsSectionPage resources={resources} groups={groups} />}
            />
            <Route
              path="banner-ads/:tab/:view"
              element={<BannerAdsSectionPage resources={resources} groups={groups} />}
            />
            {/* The old «РЕКЛАМА» section — every address still opens the tab of
                «Банерна реклама» that holds the same work (see AdsSectionPage.jsx
                and the LEGACY_ADDRESSES map in bannerAdsNav.js). */}
            <Route path="ads" element={<AdsSectionPage />} />
            <Route path="ads/:tab" element={<AdsSectionPage />} />
            <Route path="ads/:tab/:view" element={<AdsSectionPage />} />
            {/* The old addresses of the banner collections themselves. Each was a
                row in the sidebar; now they are tabs, so a bookmark or a link in
                an old journal opens the screen that replaced them. */}
            <Route
              path="home-banners"
              element={<Navigate to={bannerAdsPath('banners', 'home')} replace />}
            />
            <Route path="adBanners" element={<Navigate to={bannerAdsPath('banners', 'home')} replace />} />
            <Route path="adSlots" element={<Navigate to={bannerAdsPath('slots')} replace />} />
            <Route
              path="bannerRequests"
              element={<Navigate to={bannerAdsPath('banners', 'requests')} replace />}
            />
            {/* The rail and footer strips (`banners`): the list itself now lives
                in the section's «Поля й підвал» view, so the old address opens it
                there instead of showing a second copy of the same table outside
                the section. The record forms (/admin/banners/new and
                /admin/banners/:id) stay exactly as they were. */}
            <Route path="banners" element={<Navigate to={bannerAdsPath('banners', 'rails')} replace />} />
            {/* The pinned «Тарифи та просування» screen: the packages, their
                prices and the paid services, edited in place — see
                TariffsPanel.jsx. A static path, so it never collides with the
                generic ":resource" list below. */}
            <Route path="tariffs" element={<TariffsPanel />} />
            {/* The rest of the money side, all under the pinned block:
                the receipts waiting for a decision, the bank details the invoice
                prints, the Telegram bot, and the journal of every decision.
                Static paths, so they never collide with ":resource". */}
            <Route path="tariffs/orders" element={<TariffOrdersPanel />} />
            <Route path="tariffs/requisites" element={<PaymentSettingsPanel />} />
            <Route path="tariffs/telegram" element={<TelegramSettingsPanel />} />
            <Route path="tariffs/journal" element={<TariffJournalPanel />} />
            <Route path="promotions/settings" element={<PromotionSettingsPanel />} />
            {/* «Банер головної» — the first screen of the shop: headline,
                subtitle, two buttons and a photo, with the real banner as a live
                preview (see HomeHeroPanel.jsx). A static path, so it never
                collides with the generic ":resource" list below. */}
            <Route path="home-hero" element={<HomeHeroPanel />} />
            {/* The rest of the front page, each screen one job: the order and
                visibility of the bands (HomeBlocksPanel) and the category tiles
                and their chips (HomeCategoriesPanel). The paid advertising bands
                moved into «Банерна реклама» — /admin/home-banners redirects there
                (see the banner routes above), because a banner and the place it
                stands in are managed in one section now. Static paths, so they
                never collide with the generic ":resource" list below. */}
            <Route path="home-blocks" element={<HomeBlocksPanel />} />
            <Route path="home-categories" element={<HomeCategoriesPanel />} />
            {/* One switch for every listing users published — see
                ListingVisibilityPanel.jsx. A static path, so it never collides
                with the generic ":resource" list below. */}
            <Route path="visibility" element={<ListingVisibilityPanel />} />
            {/* The bonus on a top-up is one number on the «Просування» screen,
                so the old address of the campaign list leads there instead of
                showing a switch the site would not read. */}
            <Route path="promotions/topup" element={<Navigate to="/admin/promotions/settings" replace />} />
            <Route path="payments/topup" element={<TopupRequestsPanel />} />
            <Route path="payments/card" element={<PaymentRequestsPanel />} />
            <Route path="blocks" element={<BlocklistPanel />} />
            <Route path="chats" element={<ChatViewer />} />
            <Route path="protection" element={<ProtectionOverview />} />
            <Route path="access" element={<AuthAccessPanel />} />
            <Route path="security" element={<SecurityPanel />} />
            <Route path=":resource" element={<ResourceList resources={resources} groups={groups} />} />
            {/* Both routes reach the same form: ResourceForm treats id="new" as a create. */}
            <Route path=":resource/new" element={<ResourceForm resources={resources} groups={groups} />} />
            <Route path=":resource/:id" element={<ResourceForm resources={resources} groups={groups} />} />
            <Route path="*" element={<Navigate to="/admin" replace />} />
          </Routes>
        </main>
      </div>
    </div>
  )
}

function Gate() {
  const { authed } = useAdminAuth()
  return authed ? <AdminShell /> : <AdminLogin />
}

export default function AdminApp() {
  return (
    <AdminAuthProvider>
      <Gate />
    </AdminAuthProvider>
  )
}
