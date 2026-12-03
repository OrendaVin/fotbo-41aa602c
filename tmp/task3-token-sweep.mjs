// Task 3 — move the admin/ads/payment surfaces onto the design system's tokens.
// Only the colour ramps the system forbids are touched: Tailwind red-* / amber-*
// become the `danger` / `warn` tokens (see the translation table in
// src/design-system.md). Every other class is left exactly as it was.
import { readFileSync, writeFileSync } from 'fs'

const FILES = [
  'src/features/admin/AdminApp.jsx',
  'src/features/admin/AdsSectionPage.jsx',
  'src/features/admin/adsNav.js',
  'src/features/admin/adminNav.js',
  'src/features/admin/Dashboard.jsx',
  'src/features/admin/PromotionPricingPanel.jsx',
  'src/features/admin/PromotionSettingsPanel.jsx',
  'src/features/admin/PromotionTariffRow.jsx',
  'src/features/admin/AdsOrdersPanel.jsx',
  'src/features/admin/AdsPricingPanel.jsx',
  'src/features/admin/AdsPromotionsPanel.jsx',
  'src/features/admin/TariffJournalPanel.jsx',
  'src/features/admin/PaymentRequestsPanel.jsx',
  'src/features/admin/ResourceList.jsx',
  'src/features/admin/ResourceForm.jsx',
  'src/features/admin/fields.jsx',
  'src/features/advertising/ProductBannerOrderPage.jsx',
  'src/features/advertising/BannerOrderForm.jsx',
  'src/features/advertising/BannerOrderSummary.jsx',
  'src/features/advertising/BannerTermPicker.jsx',
  'src/features/advertising/BannerOrderStatusPage.jsx',
  'src/features/advertising/ProductBannerPayPage.jsx',
  'src/features/account/AccountBannerOrdersPanel.jsx',
  'src/features/payment/ServiceCheckoutPage.jsx',
  'src/features/payment/ServiceCheckoutReceipt.jsx',
  'src/features/payment/PaymentRequisitesBlock.jsx',
  'src/features/payment/ReceiptUploader.jsx',
]

// Shade → token opacity. A light shade is a tinted background, a dark shade is
// the ink itself; both land on one of the two signal tokens.
const MAP = {
  red: {
    50: 'danger/10',
    100: 'danger/15',
    200: 'danger/30',
    300: 'danger/40',
    400: 'danger/60',
    500: 'danger',
    600: 'danger',
    700: 'danger',
    800: 'danger',
    900: 'danger',
    DEFAULT: 'danger',
  },
  amber: {
    50: 'warn/10',
    100: 'warn/15',
    200: 'warn/30',
    300: 'warn/40',
    400: 'warn/60',
    500: 'warn',
    600: 'warn',
    700: 'warn',
    800: 'warn',
    900: 'warn',
    DEFAULT: 'warn',
  },
}

// `bg-red-50/60` (a shade with its own opacity) collapses to the token tint —
// the system has one tint per meaning, not a per-screen percentage.
const PATTERN =
  /\b(bg|text|border|from|to|via|ring|shadow|fill|stroke|divide|placeholder|accent|outline|decoration)-(red|amber)-(\d{2,3})(\/\d{1,3})?\b/g

let totalHits = 0
for (const file of FILES) {
  const before = readFileSync(file, 'utf8')
  let hits = 0
  const after = before.replace(PATTERN, (match, util, family, shade) => {
    const token = MAP[family]?.[shade]
    if (!token) return match
    hits += 1
    return `${util}-${token}`
  })
  if (hits) {
    writeFileSync(file, after)
    totalHits += hits
    console.log(`${String(hits).padStart(4)}  ${file}`)
  } else {
    console.log(`   0  ${file}`)
  }
}
console.log(`\n${totalHits} colour classes moved onto tokens`)
