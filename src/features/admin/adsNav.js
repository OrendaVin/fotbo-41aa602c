// The OLD advertising section — kept only as a map from its addresses to the
// new «Банерна реклама» section.
//
// «Реклама» used to be a gold block of its own in the sidebar with four tabs
// (статистика, ціни, знижки, замовлення та оплати) and six addresses. Every one
// of those screens is banner advertising — a banner, the place it stands in, the
// price of that place, the campaign on top of the price, the order, the money —
// so they now live inside ONE section with four tabs of its own
// (see bannerAdsNav.js / BannerAdsSectionPage.jsx).
//
// Removing a door must not break anything that points at it: the panels mounted
// inside the new section still link «до цін», «до оплат», «до банерів», and a
// bookmark or a journal row may still hold an old address. So this module keeps
// exactly the one function those callers use:
//
//   adsPath(segment)   the NEW address of an old advertising address.
//
// Every old address opens the tab that holds the same work — the map itself
// lives in bannerAdsNav.js (LEGACY_ADDRESSES), next to the tabs it points at, so
// there is one list of old names and not two that can drift apart.
//
// The panels themselves (AdsStatsPanel, AdsPricingPanel, AdsPromotionsPanel,
// AdsOrdersPanel, AdsPaymentsPanel, ProductBannerPanel) are untouched and are
// still the working screens — the reorganisation removed doors, not functions.

import { BANNER_ADS_ROOT_PATH, bannerAdsPath, legacyBannerPath } from './bannerAdsNav.js'

/** The old prefix. Still routed — as a redirect into the new section. */
export const ADS_ROOT_PATH = '/admin/ads'

/**
 * The new address of an old advertising address.
 *
 * `adsPath('prices')` → «Ціни та знижки › Ціни» of «Банерна реклама»;
 * `adsPath('orders')` → «Ціни та знижки › Замовлення»; and so on for every
 * segment the panels pass (see LEGACY_ADDRESSES in bannerAdsNav.js). A segment
 * nobody knows lands on the section's front door instead of a dead screen.
 */
export function adsPath(segment = '') {
  return legacyBannerPath(segment)
}

/** Where the old section's own door opens now: the numbers, as it always did. */
export const ADS_LANDING_PATH = bannerAdsPath('stats')

/** True for an address that belongs to the old advertising section. */
export function isOldAdsPath(pathname) {
  return pathname === ADS_ROOT_PATH || String(pathname || '').startsWith(`${ADS_ROOT_PATH}/`)
}

/** The new section's own prefix — kept here so callers need one import only. */
export const BANNER_ADS_PREFIX = BANNER_ADS_ROOT_PATH
