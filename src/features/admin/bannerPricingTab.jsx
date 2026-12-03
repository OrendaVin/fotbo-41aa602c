import { NavLink } from 'react-router-dom'
import { AdminIcon } from './adminNav.js'
import { BANNER_TAB_VIEWS, bannerAdsPath } from './bannerAdsNav.js'
import AdsPricingPanel from './AdsPricingPanel.jsx'
import AdsPromotionsPanel from './AdsPromotionsPanel.jsx'
import AdsOrdersPanel from './AdsOrdersPanel.jsx'
import AdsPaymentsPanel from './AdsPaymentsPanel.jsx'

// «ЦІНИ ТА ЗНИЖКИ» — the third tab of the banner section: one purchase seen
// from four sides, in the order an owner reads it.
//
//   Ціни        AdsPricingPanel     what a place costs, per service and per term;
//   Знижки      AdsPromotionsPanel  the campaigns that sit on top of that price list;
//   Замовлення  AdsOrdersPanel      who ordered which place, and what it costs;
//   Оплати      AdsPaymentsPanel    the money that arrived and the receipts behind it.
//
// NOTHING HERE IS A NEW SCREEN. The four panels are the ones the old advertising
// section already used, mounted unchanged — the reorganisation removes doors, not
// functions, so a price the owner set yesterday is still the price on sale today
// and every receipt keeps its history.
//
// THE FOUR ARE ONE TAB because they answer one question — «скільки це коштує і
// хто вже заплатив?» — and an owner changing a price usually wants to see the
// orders it produced in the same breath. The rail switches between them without
// leaving the page; each panel keeps its own edit, filters and journal.

const CHIP =
  'flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors'
const CHIP_ON = 'border-primary bg-gradient-to-r from-primary to-brass-deep text-white shadow-sm shadow-primary/25'
const CHIP_OFF = 'border-line bg-surface text-text-muted hover:border-primary/40 hover:text-primary'

function ViewRail({ activeId }) {
  return (
    <nav aria-label="Ціни, знижки, замовлення й оплати" className="rounded-xl border border-line bg-surface p-1.5">
      <div className="table-scroll" tabIndex={0}>
        <div className="flex w-max gap-1.5 sm:w-auto sm:flex-wrap">
          {BANNER_TAB_VIEWS.pricing.map((view) => {
            const active = view.id === activeId
            return (
              <NavLink
                key={view.id}
                to={bannerAdsPath('pricing', view.id)}
                title={view.hint}
                aria-current={active ? 'page' : undefined}
                className={`${CHIP} ${active ? CHIP_ON : CHIP_OFF}`}
              >
                <AdminIcon paths={view.icon} className="h-3.5 w-3.5 shrink-0" />
                {view.label}
              </NavLink>
            )
          })}
        </div>
      </div>
    </nav>
  )
}

export default function BannerPricingTab({ view = '' }) {
  const active =
    BANNER_TAB_VIEWS.pricing.find((one) => one.id === view) || BANNER_TAB_VIEWS.pricing[0]

  return (
    <div className="space-y-3">
      <ViewRail activeId={active.id} />
      {active.id === 'prices' ? <AdsPricingPanel /> : null}
      {active.id === 'promotions' ? <AdsPromotionsPanel /> : null}
      {active.id === 'orders' ? <AdsOrdersPanel /> : null}
      {active.id === 'payments' ? <AdsPaymentsPanel /> : null}
    </div>
  )
}
