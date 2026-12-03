import { Link, Navigate, NavLink, useParams } from 'react-router-dom'
import { AdminIcon } from './adminNav.js'
import AdsStatsPanel from './AdsStatsPanel.jsx'
import BannerBannersTab from './bannerBannersTab.jsx'
import BannerSlotsTab from './bannerSlotsTab.jsx'
import BannerPricingTab from './bannerPricingTab.jsx'
import BannerPaymentSettingsTab from './bannerAds/BannerPaymentSettingsTab.jsx'
import {
  BANNER_ADS_HUB,
  BANNER_ADS_ICON,
  BANNER_ADS_ROOT_PATH,
  BANNER_ADS_TABS,
  bannerAdsPath,
  bannerAdsScreen,
  bannerAdsScreenLabel,
} from './bannerAdsNav.js'

// «БАНЕРНА РЕКЛАМА» — ONE page, five tabs, one door in the sidebar.
//
// Every tab mounts a screen that already existed — nothing was rewritten to
// consolidate the advertising, only regrouped:
//
//   Усі банери            bannerBannersTab.jsx   HomeBannersPanel (the paid bands of
//                                                the front page) · ProductBannerPanel
//                                                (the strip on a listing page) ·
//                                                the requests users sent from their
//                                                account · the banner form;
//   Місця розміщення      bannerSlotsTab.jsx     the real public pages of the
//                                                site, their addresses, the slots
//                                                and their sizes;
//   Ціни та знижки        bannerPricingTab.jsx   AdsPricingPanel · AdsPromotionsPanel
//                                                · AdsOrdersPanel · AdsPaymentsPanel;
//   Статистика            AdsStatsPanel.jsx      money, orders, impressions;
//   Оплата реклами        bannerAds/BannerPaymentSettingsTab.jsx
//                                                the card the buyer transfers to,
//                                                the switch that opens or stops
//                                                taking money, the live preview of
//                                                the buyer's page, the journal.
//
// ── THE SHELL IS THE LEDGER'S COVER ────────────────────────────────────────
//
// The screen behind a tab is a black-and-gold ledger: a coal sheet, hairline
// rows, gold only where it decides something. The head and the tab rail above
// it are part of that same instrument, not a white card pasted on top of it —
// a light head over a graphite table read as two different products.
//
//   · the head is a COAL band with a champagne-to-brass tick on its left edge
//     (`pl-4` keeps the text clear of it), a gold uppercase eyebrow, the
//     section's ONE h1 in parchment, one sentence in pewter, and the position
//     of the open tab in monospaced figures («02 / 05») — a page number in a
//     ledger, which is where this whole panel's language comes from;
//   · the rail is a graphite strip fenced by a hairline: each tab carries its
//     own ledger number (01…05), its icon and its name, and the OPEN tab is
//     the only one with a gold gradient underline and a coal background —
//     a gold underline, never five big cards, so the working screen starts
//     above the fold on a laptop;
//   · a one-line caption under the rail says what the open tab holds, so the
//     owner never has to guess from the label alone.
//
// PHONE-SAFE. Five tabs are wider than a 320px screen, so the rail scrolls
// inside its own framed window (`.table-scroll`) instead of dragging the page
// sideways, the caption is one truncated line, and the head never grows into a
// poster: three lines of text, whatever the width.

/** 01…05 — the ledger number of a tab, always two digits. */
const figure = (index) => String(index + 1).padStart(2, '0')

/** The head: a coal band, one gold tick, three lines, the page number. */
function SectionHead({ screen }) {
  const total = BANNER_ADS_TABS.length
  const open = BANNER_ADS_TABS.findIndex((tab) => tab.id === screen.tab.id)
  const position = open >= 0 ? open + 1 : 1

  return (
    <header className="relative overflow-hidden rounded-xl border border-line-dark bg-gradient-to-r from-dark via-dark to-graphite px-3 py-2.5 pl-4">
      {/* The gold tick of the head — the same 3px rule every ledger panel wears. */}
      <span
        aria-hidden="true"
        className="absolute inset-y-0 left-0 w-[3px] bg-gradient-to-b from-champagne via-gold to-brass-deep"
      />
      {/* One warm pool of light, so the band is not a flat black rectangle. */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-16 right-8 h-32 w-32 rounded-full bg-gold/10 blur-2xl"
      />

      <div className="flex items-center gap-3">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-champagne via-gold to-primary text-dark shadow-sm shadow-gold/25">
          <AdminIcon paths={BANNER_ADS_ICON} className="h-4 w-4" />
        </span>

        <div className="min-w-0 flex-1">
          <p className="text-[9.5px] font-extrabold uppercase leading-none tracking-[0.2em] text-gold">
            {BANNER_ADS_HUB.eyebrow}
          </p>
          <h1 className="mt-1 font-display text-[14px] font-extrabold uppercase leading-none tracking-[0.02em] text-parchment sm:text-[16px]">
            {BANNER_ADS_HUB.label}
          </h1>
          <p className="mt-1 text-[11px] leading-snug text-pewter">
            Банери, місця на сайті, ціни, знижки, оплата й статистика — в одному розділі.
          </p>
        </div>

        {/* The position of the open tab, set like a page number. */}
        <p
          aria-hidden="true"
          className="hidden shrink-0 items-baseline gap-1 font-mono text-[10px] leading-none text-pewter/70 sm:flex"
        >
          <span className="text-[15px] font-semibold text-champagne">{figure(position - 1)}</span>
          <span>/</span>
          <span>{figure(total - 1)}</span>
        </p>
      </div>
    </header>
  )
}

/** The one place in the page where the five tabs are painted. */
function TabRail({ screen }) {
  const activeId = screen.tab.id

  return (
    <nav
      aria-label="Розділи банерної реклами"
      className="overflow-hidden rounded-xl border border-line-dark bg-graphite"
    >
      <div className="table-scroll" tabIndex={0}>
        <div className="flex w-max min-w-full items-stretch">
          {BANNER_ADS_TABS.map((tab, index) => {
            const active = tab.id === activeId
            return (
              <NavLink
                key={tab.id}
                to={bannerAdsPath(tab.id)}
                title={tab.hint}
                aria-current={active ? 'page' : undefined}
                className={`group relative flex shrink-0 items-center gap-1.5 border-r border-line-dark/80 px-2.5 py-2.5 text-[11px] font-bold transition-colors last:border-r-0 sm:px-3 ${
                  active
                    ? 'bg-dark text-champagne'
                    : 'text-pewter hover:bg-dark/70 hover:text-champagne'
                }`}
              >
                <span
                  className={`font-mono text-[9px] font-medium leading-none transition-colors ${
                    active ? 'text-gold' : 'text-pewter/50 group-hover:text-gold/80'
                  }`}
                >
                  {figure(index)}
                </span>
                <AdminIcon paths={tab.icon} className="h-3.5 w-3.5 shrink-0" />
                <span className="whitespace-nowrap">{tab.label}</span>
                {/* The gold underline of the open tab — the only gold fill in the rail. */}
                <span
                  aria-hidden="true"
                  className={`absolute inset-x-0 bottom-0 h-[2px] ${
                    active
                      ? 'bg-gradient-to-r from-champagne via-gold to-brass-deep'
                      : 'bg-transparent'
                  }`}
                />
              </NavLink>
            )
          })}
        </div>
      </div>

      {/* What the open tab holds — one truncated line, never a second head. */}
      <p className="flex items-center gap-1.5 border-t border-line-dark/80 px-2.5 py-[5px] text-[10px] leading-snug text-pewter">
        <span aria-hidden="true" className="h-1 w-1 shrink-0 rounded-full bg-gold" />
        <span className="min-w-0 truncate">{screen.tab.hint}</span>
      </p>
    </nav>
  )
}

/** The working screen behind an address. Each one already existed. */
function TabContent({ screen, resources, groups }) {
  if (screen.tab.id === 'banners') {
    return <BannerBannersTab view={screen.view?.id || ''} resources={resources} groups={groups} />
  }
  if (screen.tab.id === 'slots') return <BannerSlotsTab />
  if (screen.tab.id === 'pricing') return <BannerPricingTab view={screen.view?.id || ''} />
  if (screen.tab.id === 'payment') return <BannerPaymentSettingsTab />
  return <AdsStatsPanel />
}

export default function BannerAdsSectionPage({ resources = {}, groups = [] }) {
  const { tab, view } = useParams()

  // An address that is not on the map opens the first tab instead of an empty
  // screen — a stale link can never leave the owner staring at nothing.
  const screen = bannerAdsScreen(tab || BANNER_ADS_TABS[0].id, view || '')
  if (!screen) return <Navigate to={bannerAdsPath(BANNER_ADS_TABS[0].id)} replace />

  return (
    <div className="min-w-0 space-y-2.5">
      {/* Breadcrumb — where this tab sits in the panel. */}
      <nav aria-label="Навігація" className="flex flex-wrap items-center gap-1.5 text-[11px] text-pewter">
        <Link to="/admin" className="transition-colors hover:text-champagne">
          Панель
        </Link>
        <span className="text-pewter/40">/</span>
        <Link to={BANNER_ADS_ROOT_PATH} className="transition-colors hover:text-champagne">
          {BANNER_ADS_HUB.label}
        </Link>
        <span className="text-pewter/40">/</span>
        <span className="min-w-0 font-semibold text-parchment">{bannerAdsScreenLabel(screen)}</span>
      </nav>

      <SectionHead screen={screen} />

      <TabRail screen={screen} />

      <TabContent screen={screen} resources={resources} groups={groups} />
    </div>
  )
}
