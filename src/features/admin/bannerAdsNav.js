// «БАНЕРНА РЕКЛАМА» — ONE page, FIVE tabs. This file is the map, not a screen.
//
// Banner advertising used to be scattered over half the panel: the paid bands of
// the front page lived under «Рекламні банери», the place on a listing page
// under РЕКЛАМА › Тов-баннер, the price list under «Ціни», the campaigns under
// «Знижки», the queue of orders and the money behind them under «Замовлення та
// оплати», the slots in a generic list, and the statistics on a screen of their
// own. Six doors for one idea — a banner and the place it stands in.
//
// So the section has exactly five tabs, in the owner's own words:
//
//   Усі банери        every banner the site shows, plus the requests it received;
//   Місця розміщення  the real public pages of the site, and where advertising
//                     is possible on each of them;
//   Ціни та знижки    the price list, the campaigns, the orders and the money;
//   Статистика        what the advertising brought in;
//   Оплата реклами    the card buyers transfer to, the switch that opens or
//                     stops taking money, and the journal of who changed it.
//                     Its row and its journal live in `bannerPaymentSettings`
//                     and `bannerPaymentSettingsHistory` and are served by
//                     server-banner-payment-settings.js — a fifth tab, never a
//                     sixth door in the sidebar.
//
// NOTHING WAS REWRITTEN TO GET HERE. Every tab mounts the component that already
// did the job — HomeBannersPanel, ProductBannerPanel, AdsPricingPanel,
// AdsPromotionsPanel, AdsOrdersPanel, AdsPaymentsPanel, AdsStatsPanel. This
// reorganisation removes DOORS, not functions: no banner, order, price,
// campaign, receipt or image was deleted or moved in db.json, and the separate
// promotion system (VIP/ТОП on a listing) is not touched at all.
//
// THE ADDRESSES OF THE OLD SECTION STILL OPEN A REAL SCREEN — see
// legacyBannerPath below. A bookmark, an old link or a row in a journal keeps
// working after the door it pointed at is gone.

import { ICONS } from './adminNav.js'

export const BANNER_ADS_ROOT_PATH = '/admin/banner-ads'

// The megaphone-less mark: a strip, because this section is about strips on a
// page. The gold rule of the head and the underline of the open tab carry the
// colour, exactly like the rest of the panel.
export const BANNER_ADS_ICON = ICONS.banners

export const BANNER_ADS_HUB = {
  eyebrow: 'Платні смуги сайту',
  label: 'Банерна реклама',
  hint: 'Банери, місця, ціни та статистика',
  icon: ICONS.banners,
}

/** The five tabs, in the owner's order. The first one is what the section opens on. */
export const BANNER_ADS_TABS = [
  {
    id: 'banners',
    label: 'Усі банери',
    hint: 'Смуги на головній, банер на сторінці оголошення, заявки користувачів',
    icon: ICONS.banners,
  },
  {
    id: 'slots',
    label: 'Місця розміщення',
    hint: 'Сторінки сайту, на яких може стояти банер',
    icon: ICONS.topBanner,
  },
  {
    id: 'pricing',
    label: 'Ціни та знижки',
    hint: 'Прайс послуг, акції, замовлення й оплати',
    icon: ICONS.tariff,
  },
  {
    id: 'stats',
    label: 'Статистика',
    hint: 'Покази, дохід і розміщення',
    icon: ICONS.chart,
  },
  {
    // THE MONEY THE SECTION ITSELF TAKES. A card, one switch and the journal of
    // who changed what — inside this section, not a sixth door in the sidebar:
    // «де стоїть банер», «скільки він коштує» and «куди переказати гроші» are
    // three questions about one purchase, so they live behind one door.
    // `bannerAds/BannerPaymentSettingsTab.jsx`.
    id: 'payment',
    label: 'Оплата реклами',
    hint: 'Налаштування оплати реклами: реквізити, прийом оплати, журнал змін',
    icon: ICONS.card,
  },
]

/**
 * The views inside a tab. A tab with nothing here is one screen; a tab with a
 * list of them wears a second, quieter rail and remembers which view is open —
 * so «Усі банери» can hold three kinds of banner without three sidebar rows.
 */
export const BANNER_TAB_VIEWS = {
  banners: [
    {
      // FIRST, because the tab is called «Усі банери» and an owner opening it is
      // asking one question: «де мій банер і що з ним зараз?». The ledger of the
      // whole `adBanners` collection answers it in one compact table — every
      // banner, whatever made it (this form, the legacy home editor, a paid
      // order), with the four moves (publish · pause · resume · unpublish), an
      // «Редагувати» that opens this same form on `?id=<banner>`, and «Історія».
      // The other views below are narrower doors onto the SAME rows, kept
      // because they hold controls the owner already uses — they are no longer
      // the first thing the tab shows, so the panel never presents the same
      // banner twice in the same breath.
      // `scripts/banner-list-actions-check.mjs` and
      // `scripts/banner-publish-flow-check.mjs` read this screen.
      id: 'list',
      label: 'Список банерів',
      hint: 'Усі банери сайту: публікація, пауза, зняття й історія',
      icon: ICONS.journal,
    },
    {
      // The legacy editor of the front page's paid bands. It writes the same
      // `adBanners` rows, so it is NOT a second list — it is the narrow screen
      // that also offers deletion and the front-page-only fields. Kept whole and
      // kept second: everything it can do, the list above now shows next to the
      // banner's state and history.
      id: 'home',
      label: 'Головна й сторінки',
      hint: 'Платні смуги на головній і в каталозі',
      icon: ICONS.card,
    },
    {
      id: 'listing',
      label: 'Сторінка оголошення',
      hint: 'Банер над «Інші оголошення продавця»',
      icon: ICONS.topBanner,
    },
    {
      id: 'requests',
      label: 'Заявки користувачів',
      hint: 'Кампанії, які надіслали з особистого кабінету',
      icon: ICONS.journal,
    },
    {
      // The narrow strips in the page rails and above the footer — the `banners`
      // collection, which used to be a sidebar row of its own («Банери»). It is
      // a banner like any other, so it is edited here: the view mounts the
      // generic list of that collection unchanged, and its edit form is the same
      // form as before.
      id: 'rails',
      label: 'Поля й підвал',
      hint: 'Вузькі банери зліва, справа й над підвалом',
      icon: ICONS.topBanner,
    },
    {
      // The banner form itself: page → place → one picture → link, price and
      // period → draft or publish (bannerAds/BannerFormPanel.jsx). It is a VIEW
      // of this tab rather than a fifth tab or a screen of its own, because a
      // banner is created from the list it will appear in.
      // `?id=<banner>` opens it on an existing banner for editing.
      id: 'form',
      label: 'Новий банер',
      hint: 'Форма: сторінка, рекламне місце, один файл, строк показу',
      icon: ICONS.banners,
    },
  ],
  // The money side of one purchase, in the order an owner reads it: what a place
  // costs, what is discounted, who ordered, who paid.
  pricing: [
    { id: 'prices', label: 'Ціни', hint: 'Прайс рекламних послуг', icon: ICONS.tariff },
    { id: 'promotions', label: 'Знижки', hint: 'Акції на послуги', icon: ICONS.gift },
    { id: 'orders', label: 'Замовлення', hint: 'Черга замовлень реклами', icon: ICONS.orders },
    { id: 'payments', label: 'Оплати', hint: 'Гроші, квитанції, історія', icon: ICONS.receipt },
  ],
}

export const bannerTabById = (id) =>
  BANNER_ADS_TABS.find((tab) => tab.id === String(id || '')) || null

/** The views of a tab — an empty list for a tab that is one screen. */
export const bannerViewsOf = (tabId) => BANNER_TAB_VIEWS[String(tabId || '')] || []

export const bannerViewById = (tabId, viewId) =>
  bannerViewsOf(tabId).find((view) => view.id === String(viewId || '')) || null

/** The view a tab opens on — none for a one-screen tab. */
export const bannerDefaultView = (tabId) => bannerViewsOf(tabId)[0]?.id || ''

/**
 * What a URL says: an address that does not exist returns null, and the page
 * then sends the owner to the first tab instead of showing an empty screen.
 *
 * `view` is the segment after the tab. Omitting it opens the tab's own first
 * view — so «/admin/banner-ads/banners» and «/admin/banner-ads/banners/home»
 * are the same screen, and only a NON-default view needs a third segment.
 */
export function bannerAdsScreen(tabSegment = '', viewSegment = '') {
  const tab = bannerTabById(tabSegment)
  if (!tab) return null

  const views = bannerViewsOf(tab.id)
  const wanted = String(viewSegment || '').trim()
  if (!wanted) return { tab, view: views[0] || null }

  const view = bannerViewById(tab.id, wanted)
  return view ? { tab, view } : null
}

/** The address of a tab or of one of its views. */
export function bannerAdsPath(tabId, viewId = '') {
  const tab = bannerTabById(tabId) || BANNER_ADS_TABS[0]
  const views = bannerViewsOf(tab.id)
  const first = views[0]?.id || ''
  const view = views.some((one) => one.id === String(viewId || '')) ? String(viewId) : first
  return view && view !== first
    ? `${BANNER_ADS_ROOT_PATH}/${tab.id}/${view}`
    : `${BANNER_ADS_ROOT_PATH}/${tab.id}`
}

/** «Усі банери · Сторінка оголошення» — the words the page head and the top bar use. */
export function bannerAdsScreenLabel(screen) {
  if (!screen?.tab) return ''
  return screen.view ? `${screen.tab.label} · ${screen.view.label}` : screen.tab.label
}

/**
 * The addresses the OLD advertising section had, and where each one lands now.
 * Removing a door must not break a bookmark or a link in a journal: the redirect
 * on the old route asks this map and opens the tab that holds the same work.
 *
 * `banners` is the interesting one — under the old section it meant the banner
 * on a listing page («Тов-баннер»), so it lands on that view, not on the first
 * tab that happens to share the name.
 */
const LEGACY_ADDRESSES = {
  stats: { tab: 'stats', view: '' },
  overview: { tab: 'stats', view: '' },
  vip: { tab: 'stats', view: '' },
  top: { tab: 'stats', view: '' },
  bumps: { tab: 'stats', view: '' },
  highlight: { tab: 'stats', view: '' },
  prices: { tab: 'pricing', view: 'prices' },
  pricing: { tab: 'pricing', view: 'prices' },
  promotions: { tab: 'pricing', view: 'promotions' },
  promotion: { tab: 'pricing', view: 'promotions' },
  orders: { tab: 'pricing', view: 'orders' },
  payments: { tab: 'pricing', view: 'payments' },
  banner: { tab: 'banners', view: 'listing' },
  'top-banner': { tab: 'banners', view: 'listing' },
  banners: { tab: 'banners', view: 'listing' },
  'home-banners': { tab: 'banners', view: 'home' },
  slots: { tab: 'slots', view: '' },
  'ad-slots': { tab: 'slots', view: '' },
  requests: { tab: 'banners', view: 'requests' },
  // The requisites of advertising used to have no screen of their own; these
  // two addresses point a bookmark at the tab that owns them now.
  payment: { tab: 'payment', view: '' },
  'payment-settings': { tab: 'payment', view: '' },
  'banner-payment-settings': { tab: 'payment', view: '' },
}

/** The new address of an old advertising address, or the section's front door. */
export function legacyBannerPath(segment = '') {
  const target = LEGACY_ADDRESSES[String(segment || '').trim()]
  if (!target) return bannerAdsPath(BANNER_ADS_TABS[0].id)
  return bannerAdsPath(target.tab, target.view)
}

/**
 * What the top bar calls the current screen: «Банерна реклама» on the section's
 * own door, «Банерна реклама · Ціни та знижки» inside a tab — and null when the
 * visitor is somewhere else entirely, so the shell keeps its own rule.
 */
export function bannerAdsScreenTitle(pathname) {
  if (pathname !== BANNER_ADS_ROOT_PATH && !pathname.startsWith(`${BANNER_ADS_ROOT_PATH}/`)) {
    return null
  }
  const rest = pathname.slice(BANNER_ADS_ROOT_PATH.length + 1)
  const [tabSegment, viewSegment] = rest.split('/')
  const screen = bannerAdsScreen(tabSegment || BANNER_ADS_TABS[0].id, viewSegment || '')
  return screen ? `${BANNER_ADS_HUB.label} · ${bannerAdsScreenLabel(screen)}` : BANNER_ADS_HUB.label
}
